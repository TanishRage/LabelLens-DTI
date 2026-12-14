"use client";

import { useState } from "react";
import { AlertTriangle, CircleHelp, Info, Leaf, ShieldCheck, Sparkles } from "lucide-react";
import type { IndianLabelAnalysis, NutritionTable } from "@/lib/indian-label";
import type { Scan, UserPreferences } from "@/lib/app-model";

const ingredientCategories = {
  base: "Base ingredient",
  oil_fat: "Oil or fat",
  dairy: "Dairy",
  sweetener: "Sweetener",
  preservative: "Preservative",
  acidity_regulator: "Acidity regulator",
  emulsifier: "Emulsifier",
  leavening_agent: "Leavening agent",
  flavour_enhancer: "Flavour enhancer",
  other: "Other",
  unknown: "Not categorized",
};

const nutritionLabels: { key: keyof NutritionTable["values"]; label: string }[] = [
  { key: "energyKcal", label: "Energy" },
  { key: "proteinG", label: "Protein" },
  { key: "carbohydratesG", label: "Carbohydrates" },
  { key: "totalSugarsG", label: "Total sugars" },
  { key: "addedSugarsG", label: "Added sugars" },
  { key: "totalFatG", label: "Total fat" },
  { key: "saturatedFatG", label: "Saturated fat" },
  { key: "transFatG", label: "Trans fat" },
  { key: "dietaryFibreG", label: "Dietary fibre" },
  { key: "sodiumMg", label: "Sodium" },
];

const nutritionBasisLabels = {
  per_100g: "Per 100 g",
  per_100ml: "Per 100 ml",
  per_serving: "Per serving",
  unknown: "Basis not identified",
};

function FactLine({ label, value, evidence }: { label: string; value: string | null; evidence: string | null }) {
  return (
    <div className="grid gap-1 border-b border-[#eff1ee] py-3 last:border-0 sm:grid-cols-[150px_1fr]">
      <dt className="text-xs font-medium text-[#68756d]">{label}</dt>
      <dd className="text-xs leading-5 text-ink">
        {value ?? <span className="text-[#909a92]">Not identified on the provided label</span>}
        {evidence && <span className="mt-1 block text-[10px] leading-4 text-[#89948c]">Label evidence: “{evidence}”</span>}
      </dd>
    </div>
  );
}

function formatNutrition(table: NutritionTable, key: keyof NutritionTable["values"]) {
  const nutrition = table.values[key];
  if (nutrition.value === null) return "Not identified";
  return `${nutrition.value} ${nutrition.unit}`.trim();
}

export function IndianAnalysisView({ scan, preferences }: { scan: Scan; preferences: UserPreferences }) {
  const analysis: IndianLabelAnalysis | undefined = scan.labelAnalysis;
  const [signedImageUrl, setSignedImageUrl] = useState("");
  const [imageError, setImageError] = useState("");
  const [loadingImage, setLoadingImage] = useState(false);
  if (!analysis) return null;
  const isRemoteScan = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(scan.id);
  const { facts, interpretation, reliability } = analysis;
  const veggieLabel = {
    vegetarian: "Vegetarian",
    non_vegetarian: "Non-vegetarian",
    uncertain: "Uncertain",
  }[facts.vegetarian.status];
  const veggieMark = {
    green: "Green symbol detected",
    brown: "Brown symbol detected",
    not_detected: "No symbol detected",
    uncertain: "Symbol unclear",
  }[facts.vegetarian.mark];
  const monitoredMatches = facts.ingredients.filter((ingredient) =>
    preferences.monitoredIngredients.some((name) => ingredient.name.toLocaleLowerCase().includes(name.toLocaleLowerCase())),
  );
  const hasAllergenDetails = facts.allergens.declared.length > 0 || facts.allergens.precautionary.length > 0;

  async function retrievePrivateImage() {
    setLoadingImage(true);
    setImageError("");
    try {
      const response = await fetch(`/api/scans/${encodeURIComponent(scan.id)}`, { cache: "no-store" });
      const payload: unknown = await response.json();
      if (!response.ok || typeof payload !== "object" || payload === null || !("signedUrl" in payload) || typeof payload.signedUrl !== "string") {
        const message = typeof payload === "object" && payload !== null && "error" in payload && typeof payload.error === "string"
          ? payload.error
          : "The private image could not be retrieved.";
        throw new Error(message);
      }
      setSignedImageUrl(payload.signedUrl);
    } catch (error) {
      setImageError(error instanceof Error ? error.message : "The private image could not be retrieved.");
    } finally {
      setLoadingImage(false);
    }
  }

  return (
    <div className="grid gap-5 xl:grid-cols-[1.35fr_.65fr]">
      <div className="space-y-5">
        <section className="rounded-2xl border border-[#e8ece7] bg-white p-5 sm:p-7">
          <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-[#edf5ef] text-forest"><ShieldCheck size={19} /></span><div><h2 className="text-sm font-semibold text-ink">Detected label facts</h2><p className="mt-1 text-[11px] text-muted">Extracted from the provided image and corrected OCR text.</p></div></div>
          <dl className="mt-5">
            <FactLine label="Product name" value={facts.productName.value} evidence={facts.productName.evidence} />
            <FactLine label="Brand" value={facts.brand.value} evidence={facts.brand.evidence} />
            <FactLine label="Category" value={facts.category.value} evidence={facts.category.evidence} />
          </dl>
          <div className="mt-4 rounded-xl bg-[#f7f8f5] p-4">
            <p className="flex items-center gap-2 text-xs font-semibold text-ink"><Leaf size={15} className="text-forest" />Vegetarian marking</p>
            <p className="mt-2 text-sm font-medium text-ink">{veggieLabel} <span className="text-xs font-normal text-[#68756d]">· {veggieMark}</span></p>
            {facts.vegetarian.evidence.length > 0
              ? <ul className="mt-2 space-y-1">{facts.vegetarian.evidence.map((item, index) => <li key={`${item}-${index}`} className="text-[11px] leading-5 text-[#68756d]">Evidence: “{item}”</li>)}</ul>
              : <p className="mt-1 text-[11px] leading-5 text-[#89948c]">No clear symbol or ingredient evidence was found. Product name and brand are not used to infer this classification.</p>}
          </div>
          <p className="mt-4 flex items-start gap-2 text-[10px] leading-5 text-[#89948c]"><Info size={13} className="mt-0.5 shrink-0" />Detected packaging information is not independently verified. AI interpretation can be uncertain; check the original package.</p>
        </section>

        <section id="ingredients" className="scroll-mt-24 rounded-2xl border border-[#e8ece7] bg-white p-5 sm:p-7">
          <div className="mb-5 flex items-center justify-between"><div><h2 className="text-base font-semibold text-ink">Ingredients, in plain English</h2><p className="mt-1 text-xs text-muted">Explanations are AI interpretations; each listed name retains its label evidence.</p></div><Leaf size={18} className="text-forest" /></div>
          {facts.ingredients.length ? <div className="divide-y divide-[#eff1ee]">{facts.ingredients.map((ingredient, index) => <article key={`${ingredient.name}-${index}`} className="py-4 first:pt-0 last:pb-0">
            <div className="flex flex-wrap items-center gap-2"><h3 className="text-sm font-semibold text-ink">{ingredient.name}</h3><span className="rounded-full bg-[#f3f5f2] px-2 py-0.5 text-[9px] font-medium text-[#68756d]">{ingredientCategories[ingredient.category]}</span>{ingredient.additiveCode && <span className="rounded-full bg-[#edf5ef] px-2 py-0.5 text-[9px] font-medium text-forest">{ingredient.additiveCode}{ingredient.additiveCommonName ? ` · ${ingredient.additiveCommonName}` : ""}</span>}</div>
            <p className="mt-2 text-xs leading-5 text-[#66736a]">{ingredient.explanation}</p>
            {ingredient.function && <p className="mt-1 text-[11px] leading-5 text-[#68756d]">Common function: {ingredient.function}</p>}
            {ingredient.considerations.length > 0 && <p className="mt-1 text-[11px] leading-5 text-[#80643a]">Considerations: {ingredient.considerations.join("; ")}</p>}
            <p className="mt-2 text-[10px] leading-4 text-[#89948c]">Label evidence: “{ingredient.evidence}”</p>
          </article>)}</div> : <p className="rounded-xl bg-[#f7f8f5] p-4 text-xs leading-5 text-[#718078]">No ingredient list was identified. The application does not fill in missing ingredients.</p>}
        </section>

        <section id="nutrition" className="scroll-mt-24 rounded-2xl border border-[#e8ece7] bg-white p-5 sm:p-7">
          <div className="mb-5"><h2 className="text-base font-semibold text-ink">Nutritional breakdown</h2><p className="mt-1 text-xs text-muted">Values are grouped by their declared basis and are not converted between servings and 100 g/ml.</p></div>
          {facts.nutritionTables.length ? <div className="space-y-5">{facts.nutritionTables.map((table, tableIndex) => <div key={`${table.basis}-${tableIndex}`} className="overflow-hidden rounded-xl border border-[#edf0ec]">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-[#f7f8f5] px-4 py-3"><h3 className="text-xs font-semibold text-ink">{nutritionBasisLabels[table.basis]}</h3>{table.servingSize && <span className="text-[10px] text-[#68756d]">Serving size: {table.servingSize}</span>}</div>
            <dl className="px-4">{nutritionLabels.map(({ key, label }) => <div key={key} className="grid grid-cols-[1fr_auto] gap-3 border-b border-[#eff1ee] py-2.5 last:border-0"><dt className="text-xs text-[#68756d]">{label}</dt><dd className="text-right text-xs font-medium text-ink">{formatNutrition(table, key)}{table.values[key].evidence && <span className="mt-1 block max-w-[220px] text-[9px] font-normal leading-4 text-[#89948c]">{table.values[key].evidence}</span>}</dd></div>)}</dl>
            {table.evidence && <p className="border-t border-[#eff1ee] px-4 py-3 text-[10px] leading-4 text-[#89948c]">Nutrition panel evidence: “{table.evidence}”</p>}
          </div>)}</div> : <p className="rounded-xl bg-[#f7f8f5] p-4 text-xs leading-5 text-[#718078]">No nutrition table was identified on this image.</p>}
          <p className="mt-4 text-[10px] leading-5 text-[#89948c]">Missing values are shown as not identified. No nutritional recommendation or health score is inferred.</p>
        </section>

        <section id="insights" className="scroll-mt-24 rounded-2xl border border-[#e8ece7] bg-white p-5 sm:p-7">
          <div className="mb-4 flex items-center gap-2"><Sparkles size={17} className="text-forest" /><h2 className="text-base font-semibold text-ink">AI interpretation</h2></div>
          <p className="text-sm leading-6 text-[#66736a]">{interpretation.summary || "No summary could be generated from the available label evidence."}</p>
          {interpretation.dietaryCompatibility.length > 0 && <div className="mt-5 border-t border-[#eff1ee] pt-4"><h3 className="text-xs font-semibold text-ink">Preference context</h3><div className="mt-3 space-y-3">{interpretation.dietaryCompatibility.map((item, index) => <div key={`${item.preference}-${index}`} className="rounded-xl bg-[#f7f8f5] p-3"><p className="text-xs font-medium text-ink">{item.preference}: <span className="font-semibold capitalize text-forest">{item.status.replaceAll("_", " ")}</span></p>{item.evidence.length > 0 && <p className="mt-1 text-[10px] leading-4 text-[#68756d]">{item.evidence.join("; ")}</p>}</div>)}</div></div>}
          <p className="mt-4 border-t border-[#eff1ee] pt-3 text-[10px] leading-5 text-[#89948c]">Interpretation is AI-generated, may be incomplete, and is not medical advice or a guarantee of suitability.</p>
        </section>
      </div>

      <aside className="space-y-5">
        {(scan.originalLabelText || scan.labelText || isRemoteScan) && (
          <section className="rounded-2xl border border-[#e8ece7] bg-white p-5 sm:p-6">
            <h2 className="text-sm font-semibold text-ink">Original scan details</h2>
            <p className="mt-1 text-xs leading-5 text-muted">OCR text is preserved separately from the AI interpretation.</p>
            {scan.originalLabelText && <details className="mt-4 rounded-xl bg-[#f7f8f5] p-3"><summary className="cursor-pointer text-xs font-semibold text-[#46554b]">Original extracted text</summary><pre className="mt-3 max-h-64 overflow-auto whitespace-pre-wrap break-words text-[10px] leading-5 text-[#68756d]">{scan.originalLabelText || "No text was extracted."}</pre></details>}
            {scan.labelText && scan.labelText !== scan.originalLabelText && <details className="mt-3 rounded-xl bg-[#f7f8f5] p-3"><summary className="cursor-pointer text-xs font-semibold text-[#46554b]">Corrected text sent for analysis</summary><pre className="mt-3 max-h-64 overflow-auto whitespace-pre-wrap break-words text-[10px] leading-5 text-[#68756d]">{scan.labelText}</pre></details>}
            {isRemoteScan && <div className="mt-4">
              {signedImageUrl
                ? <a href={signedImageUrl} target="_blank" rel="noreferrer" className="text-xs font-semibold text-forest underline underline-offset-2">Open private label image (link expires in 60 seconds)</a>
                : <button type="button" disabled={loadingImage} onClick={() => void retrievePrivateImage()} className="rounded-lg border border-[#e4e9e4] px-3 py-2 text-xs font-semibold text-[#59675f] hover:bg-[#f7f8f5] disabled:opacity-50">{loadingImage ? "Preparing secure link…" : "Retrieve private label image"}</button>}
              {imageError && <p role="alert" className="mt-2 text-[10px] leading-4 text-[#9a4337]">{imageError}</p>}
            </div>}
          </section>
        )}
        <section id="allergens" className="scroll-mt-24 rounded-2xl border border-[#e8ece7] bg-white p-5 sm:p-6">
          <h2 className="text-sm font-semibold text-ink">Allergen information</h2><p className="mt-1 text-xs text-muted">Packaging statements are separated by their wording.</p>
          <div className="mt-4 space-y-4">
            <div className="rounded-xl bg-[#fff7eb] p-3"><p className="flex items-center gap-2 text-xs font-semibold text-ink"><AlertTriangle size={14} className="text-[#80643a]" />Declared (“Contains”)</p>{facts.allergens.declared.length ? <ul className="mt-2 space-y-2">{facts.allergens.declared.map((item, index) => <li key={`${item.name}-${index}`} className="text-[11px] leading-5 text-[#647168]">{item.name}<span className="block text-[10px] text-[#89948c]">“{item.evidence}”</span></li>)}</ul> : <p className="mt-2 text-[11px] text-[#718078]">No explicit contains statement detected.</p>}</div>
            <div className="rounded-xl bg-[#f7f8f5] p-3"><p className="flex items-center gap-2 text-xs font-semibold text-ink"><CircleHelp size={14} className="text-[#718078]" />Precautionary statements</p>{facts.allergens.precautionary.length ? <ul className="mt-2 space-y-2">{facts.allergens.precautionary.map((item, index) => <li key={`${item.name}-${index}`} className="text-[11px] leading-5 text-[#647168]"><span className="font-medium capitalize">{item.statementType.replaceAll("_", " ")}</span>: {item.name}<span className="block text-[10px] text-[#89948c]">“{item.evidence}”</span></li>)}</ul> : <p className="mt-2 text-[11px] text-[#718078]">No precautionary allergen statement detected.</p>}</div>
          </div>
          {!hasAllergenDetails && <p className="mt-3 text-[10px] leading-5 text-[#89948c]">Absence of a detected statement does not confirm allergen absence. Always read the complete package.</p>}
          {preferences.allergenAlerts === false && <p className="mt-3 text-[10px] leading-5 text-[#89948c]">Your alert emphasis setting does not hide packaging statements or change this analysis.</p>}
        </section>

        <section id="concerns" className="scroll-mt-24 rounded-2xl border border-[#e8ece7] bg-white p-5 sm:p-6">
          <div className="flex items-center gap-2"><AlertTriangle size={16} className="text-[#a17d39]" /><h2 className="text-sm font-semibold text-ink">Items to review</h2></div>
          {interpretation.ingredientsToExamine.length > 0 ? <ul className="mt-4 space-y-2">{interpretation.ingredientsToExamine.map((item, index) => <li key={`${item}-${index}`} className="flex items-start gap-2 text-xs leading-5 text-[#6d7971]"><span aria-hidden="true" className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#bd9a57]" />{item}</li>)}</ul> : <p className="mt-3 text-xs leading-5 text-[#718078]">No specific ingredient was flagged for review. This is not a safety assessment.</p>}
          {monitoredMatches.length > 0 && <div className="mt-4 rounded-xl bg-[#faf3e6] p-3"><p className="text-xs font-semibold text-[#80643a]">Matches your watch list</p><p className="mt-1 text-[11px] text-[#80643a]">{monitoredMatches.map((item) => item.name).join(", ")}</p></div>}
        </section>

        <section className="rounded-2xl border border-[#e8ece7] bg-white p-5 sm:p-6">
          <h2 className="text-sm font-semibold text-ink">Regulatory and package details</h2>
          <dl className="mt-3">
            <FactLine label="FSSAI licence" value={facts.fssai.licenceNumber} evidence={facts.fssai.evidence} />
          </dl>
          <p className="mt-2 text-[10px] leading-5 text-[#89948c]">{facts.fssai.licenceNumber ? "Number detected on label; validity has not been verified with an authoritative source." : "No FSSAI licence number detected."}</p>
          <dl className="mt-3 border-t border-[#eff1ee]">
            <FactLine label="Best before" value={facts.packaging.bestBefore.value} evidence={facts.packaging.bestBefore.evidence} />
            <FactLine label="Manufacturing date" value={facts.packaging.manufacturedDate.value} evidence={facts.packaging.manufacturedDate.evidence} />
            <FactLine label="Batch number" value={facts.packaging.batchNumber.value} evidence={facts.packaging.batchNumber.evidence} />
          </dl>
        </section>

        <section className="rounded-2xl border border-[#e8ece7] bg-white p-5 sm:p-6">
          <h2 className="text-sm font-semibold text-ink">Confidence and missing details</h2>
          <p className="mt-2 text-xs text-[#68756d]">OCR confidence: <span className="font-semibold text-ink">{reliability.ocrConfidence}%</span></p>
          {reliability.missingInformation.length > 0 && <div className="mt-3"><h3 className="text-[11px] font-semibold text-[#68756d]">Not identified</h3><ul className="mt-1 list-inside list-disc text-[10px] leading-5 text-[#89948c]">{reliability.missingInformation.map((item, index) => <li key={`${item}-${index}`}>{item}</li>)}</ul></div>}
          {reliability.uncertainNotes.length > 0 && <div className="mt-3"><h3 className="text-[11px] font-semibold text-[#68756d]">Uncertainty notes</h3><ul className="mt-1 list-inside list-disc text-[10px] leading-5 text-[#89948c]">{reliability.uncertainNotes.map((item, index) => <li key={`${item}-${index}`}>{item}</li>)}</ul></div>}
        </section>
      </aside>
    </div>
  );
}
