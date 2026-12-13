"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { AlertTriangle, ArrowLeft, ArrowRight, Check, ChevronRight, CircleHelp, Heart, Info, Leaf, Share2, Sparkles } from "lucide-react";
import { PageTitle, ScoreBadge } from "@/components/ui";
import { IndianAnalysisView } from "@/components/indian-analysis-view";
import { useAppState } from "@/lib/app-state";
import { recentScans, type Scan } from "@/lib/mock-data";

const categoryLabels = {
  base: "Base ingredient",
  fat: "Oil or fat",
  oil_fat: "Oil or fat",
  sweetener: "Sweetener",
  dairy: "Dairy",
  preservative: "Preservative",
  acidity_regulator: "Acidity regulator",
  emulsifier: "Emulsifier",
  leavening_agent: "Leavening agent",
  flavour_enhancer: "Flavour enhancer",
  mineral: "Salt or mineral",
  cocoa: "Cocoa",
  other: "Other",
  unknown: "Not categorized",
};

function getCategoryLabel(category: Scan["ingredients"][number]["category"], name: string) {
  const normalizedName = name.toLocaleLowerCase();
  const inferredCategory = category ??
    (/milk|cream|yogurt|cheese/.test(normalizedName) ? "dairy" :
      /sugar|syrup|honey/.test(normalizedName) ? "sweetener" :
        /oil|butter/.test(normalizedName) ? "fat" :
          /salt/.test(normalizedName) ? "mineral" :
            /cocoa/.test(normalizedName) ? "cocoa" :
              /oat|almond/.test(normalizedName) ? "base" : "other");
  return categoryLabels[inferredCategory];
}

export function AnalysisContent() {
  const params = useSearchParams();
  const [shareStatus, setShareStatus] = useState("");
  const { scans, preferences, savedProductIds, toggleSaved, isReady } = useAppState();
  const requestedId = params.get("id");
  const requestedName = params.get("product");
  const product = scans.find((scan) => scan.id === requestedId) ??
    scans.find((scan) => scan.name === requestedName) ??
    recentScans[0];
  const monitoredMatches = product.ingredients.filter((ingredient) =>
    preferences.monitoredIngredients.some((name) => ingredient.name.toLocaleLowerCase().includes(name.toLocaleLowerCase())),
  );
  const allergenText = product.allergens.join(" ").toLocaleLowerCase();
  const preferenceNotes = [
    (preferences.vegan || preferences.dietaryPreferences.includes("Dairy-free")) && /milk|dairy|cream|egg/.test(allergenText)
      ? "The sample allergen list mentions milk or dairy. Review the full package against your preference."
      : "",
    (preferences.avoidLactose || preferences.dietaryPreferences.includes("Dairy-free")) && /milk|lactose|dairy|cream/.test(allergenText)
      ? "The sample allergen list mentions milk or dairy; lactose content is not verified."
      : "",
    (preferences.avoidGluten || preferences.dietaryPreferences.includes("Avoid gluten")) && /gluten|wheat|barley|rye|oats/.test(allergenText)
      ? "The sample allergen details mention oats or gluten. Check the package for its specific gluten and cross-contact statement."
      : "",
    preferences.dietaryPreferences.includes("Nut-free") && /nut|almond|peanut/.test(allergenText)
      ? "The sample allergen details mention nuts. Verify the manufacturer’s full allergen statement."
      : "",
  ].filter(Boolean);
  const saved = savedProductIds.includes(product.id);
  const sugarAmount = product.sugar ? Number.parseFloat(product.sugar.replace(/[^\d.]/g, "")) || 0 : 0;
  const sugarScale = Math.min(100, (sugarAmount / 30) * 100);
  const sodiumScale = Math.min(100, ((product.sodium ?? 0) / 1500) * 100);
  const labelAnalysis = product.labelAnalysis;

  async function shareAnalysis() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setShareStatus("Link copied");
    } catch {
      setShareStatus("Copy isn’t available in this browser");
    }
  }

  return (
    <>
      <Link href="/dashboard" className="mb-5 inline-flex items-center gap-2 text-xs font-medium text-muted hover:text-forest"><ArrowLeft size={14} />Back to overview</Link>
      <PageTitle eyebrow={product.category} title={labelAnalysis ? "The label, looked at more closely." : "Here’s the bigger picture."} description={labelAnalysis ? "Detected packaging facts and AI interpretation are kept distinct. Review the original label for anything important." : "A clear, balanced look at what’s in your product—without the jargon or judgement."} action={<div className="flex flex-wrap items-center gap-2"><button type="button" onClick={() => toggleSaved(product.id)} aria-pressed={saved} className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${saved ? "border-[#cfe0d1] bg-[#edf5ef] text-forest" : "border-[#e4e9e4] bg-white text-[#59675f]"}`}><Heart size={14} fill={saved ? "currentColor" : "none"} />{saved ? "Saved" : "Save"}</button><button type="button" onClick={shareAnalysis} className="hidden items-center gap-2 rounded-xl border border-[#e4e9e4] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#59675f] sm:flex"><Share2 size={14} />Share</button>{shareStatus && <span role="status" className="text-[11px] text-muted">{shareStatus}</span>}</div>} />
      {!isReady && <div role="status" className="mb-4 rounded-xl bg-[#f7f8f5] p-3 text-xs text-muted">Loading your saved scan details…</div>}
      {labelAnalysis ? (
        <>
          <nav aria-label="Analysis sections" className="mb-5 flex flex-wrap gap-2">{[["Ingredients", "#ingredients"], ["Nutrition", "#nutrition"], ["Allergens", "#allergens"], ["AI interpretation", "#insights"], ["Items to review", "#concerns"]].map(([label, href]) => <a key={href} href={href} className="rounded-full bg-[#f4f7f3] px-3 py-1.5 text-[11px] font-medium text-[#68756d] hover:bg-[#eaf3e9] hover:text-forest">{label}</a>)}</nav>
          <IndianAnalysisView scan={product} preferences={preferences} />
        </>
      ) : (
      <>
      <div className="mb-5 flex items-start gap-2 rounded-xl border border-[#e5ebe3] bg-[#f7f9f5] p-3 text-xs leading-5 text-[#6d7971]"><Info size={15} className="mt-0.5 shrink-0 text-forest" /><span>This is a sample analysis for demonstration. LabelLens hasn’t read the uploaded image, and these details may not match your product.</span></div>
      <div className="grid gap-5 xl:grid-cols-[1.35fr_.65fr]">
        <div className="space-y-5">
          <section className="rounded-2xl border border-[#e8ece7] bg-white p-5 sm:p-7">
            <div className="flex flex-wrap items-center gap-4">
              <span className={`grid h-[68px] w-[68px] place-items-center rounded-2xl text-[34px] ${product.color}`}>{product.icon}</span>
              <div className="min-w-[180px] flex-1"><p className="text-[10px] font-semibold uppercase tracking-[.12em] text-[#98a29a]">{product.brand}</p><h2 className="mt-1 text-[22px] font-semibold tracking-[-.8px] text-ink">{product.name}</h2><p className="mt-1 text-xs text-muted">{product.category} <span className="mx-1">·</span> {product.date}</p>{product.uploadedFileName && <p className="mt-1 truncate text-[10px] text-[#99a39b]">Image: {product.uploadedFileName}</p>}</div>
            </div>
            <div className="mt-5 flex flex-wrap gap-2 text-[10px] font-medium">
              <span className="rounded-full bg-[#f3f5f2] px-3 py-1.5 text-[#68756d]">Example product details</span>
              <span className="rounded-full bg-[#edf5ef] px-3 py-1.5 text-forest">Plain-language interpretation</span>
            </div>
            <div className="mt-7 grid gap-5 border-t border-[#eef0ec] pt-6 sm:grid-cols-[180px_1fr] sm:items-center">
              <div className="flex items-center gap-4 sm:flex-col sm:items-start">{product.score !== null && <ScoreBadge score={product.score} size="large" />}<p className="text-xs text-[#8b958e]">A guide, not a grade</p></div>
              <div className="rounded-xl bg-[#f7f9f6] p-4"><p className="flex items-center gap-2 text-xs font-semibold text-ink"><Sparkles size={15} className="text-forest" />Product overview</p><p className="mt-2 text-sm leading-6 text-[#66736a]">{product.note}</p></div>
            </div>
            <nav aria-label="Analysis sections" className="mt-6 flex flex-wrap gap-2 border-t border-[#eef0ec] pt-4">{[["Ingredients", "#ingredients"], ["Nutrition", "#nutrition"], ["Allergens", "#allergens"], ["Insights", "#insights"], ["Concerns", "#concerns"]].map(([label, href]) => <a key={href} href={href} className="rounded-full bg-[#f4f7f3] px-3 py-1.5 text-[11px] font-medium text-[#68756d] hover:bg-[#eaf3e9] hover:text-forest">{label}</a>)}</nav>
          </section>

          <section id="ingredients" className="scroll-mt-24 rounded-2xl border border-[#e8ece7] bg-white p-5 sm:p-7">
            <div className="mb-5 flex items-center justify-between"><div><h2 className="text-base font-semibold text-ink">Ingredients, in plain English</h2><p className="mt-1 text-xs text-muted">Here’s what each one does.</p></div><Leaf size={18} className="text-forest" /></div>
            <div className="divide-y divide-[#eff1ee]">{product.ingredients.map((ingredient) => <div key={ingredient.name} className="flex items-start gap-3 py-4 first:pt-0 last:pb-0"><span className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg ${ingredient.tone === "good" ? "bg-[#edf5ef] text-forest" : ingredient.tone === "watch" ? "bg-[#faf3e6] text-[#a17d39]" : "bg-[#f1f3f0] text-[#718078]"}`}>{ingredient.tone === "good" ? <Check size={15} /> : ingredient.tone === "watch" ? <AlertTriangle size={14} /> : <CircleHelp size={15} />}</span><span className="flex-1"><span className="flex flex-wrap items-center gap-2"><span className="text-sm font-semibold text-ink">{ingredient.name}</span><span className="rounded-full bg-[#f3f5f2] px-2 py-0.5 text-[9px] font-medium text-[#68756d]">{getCategoryLabel(ingredient.category, ingredient.name)}</span><span className={`text-[9px] font-semibold ${ingredient.tone === "watch" ? "text-[#8b682d]" : "text-[#68756d]"}`}>{ingredient.tone === "watch" ? "Review" : ingredient.tone === "good" ? "Common" : "Context"}</span></span><span className="mt-1 block text-xs leading-5 text-muted">{ingredient.detail}</span></span></div>)}</div>
          </section>
          <section id="nutrition" className="scroll-mt-24 rounded-2xl border border-[#e8ece7] bg-white p-5 sm:p-7">
            <div className="mb-5"><h2 className="text-base font-semibold text-ink">Nutritional breakdown</h2><p className="mt-1 text-xs text-muted">Sample values per 100g/ml; check the package for its serving basis.</p></div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{[{ label: "Energy", value: `${product.calories}`, unit: "kcal" }, { label: "Sugars", value: product.sugar, unit: "" }, { label: "Protein", value: product.protein, unit: "" }, { label: "Sodium", value: `${product.sodium}`, unit: "mg" }].map(({ label, value, unit }) => <div key={label} className="rounded-xl bg-[#f7f8f5] p-4"><p className="text-[11px] text-muted">{label}</p><p className="mt-2 text-lg font-semibold tracking-[-.4px] text-ink">{value}<span className="ml-1 text-xs font-normal text-[#7d8981]">{unit}</span></p></div>)}</div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              {[{ label: "Sugars", value: sugarAmount, available: product.sugar !== null, unit: "g", scale: 30, width: sugarScale }, { label: "Sodium", value: product.sodium ?? 0, available: product.sodium !== null, unit: "mg", scale: 1500, width: sodiumScale }].map(({ label, value, available, unit, scale, width }) => <div key={label} className="rounded-xl border border-[#edf0ec] p-4">
                {available ? <><div className="flex items-baseline justify-between gap-2"><span className="text-xs font-semibold text-ink">{label} indicator</span><span className="text-[10px] text-muted">{value}{unit} / {scale}{unit} display scale</span></div>
                  <div role="progressbar" aria-label={`${label} visual indicator`} aria-valuemin={0} aria-valuemax={scale} aria-valuenow={Math.min(value, scale)} aria-valuetext={`${value}${unit} on a ${scale}${unit} display scale`} className="mt-3 h-2 overflow-hidden rounded-full bg-[#e9eee8]"><div className="h-full rounded-full bg-forest transition-[width] duration-300" style={{ width: `${width}%` }} /></div></> : <p className="text-xs text-muted">{label} indicator unavailable; no value identified.</p>}
              </div>)}
            </div>
            <p className="mt-4 text-[11px] leading-5 text-[#919a93]">These demonstration values are not extracted from your image. Nutrition labels and serving sizes can vary.</p>
            <p className="mt-2 text-[10px] leading-4 text-[#89948c]">Indicator scales are for visual comparison only, not dietary thresholds or recommendations.</p>
          </section>
          <section id="insights" className="scroll-mt-24 rounded-2xl border border-[#e8ece7] bg-white p-5 sm:p-7"><div className="mb-4 flex items-center gap-2"><Sparkles size={17} className="text-forest" /><h2 className="text-base font-semibold text-ink">AI-style insights</h2></div><div className="space-y-3">{product.insights.map((insight) => <p key={insight} className="flex items-start gap-2.5 text-sm leading-6 text-[#66736a]"><Check size={16} className="mt-1 shrink-0 text-forest" />{insight}</p>)}</div><p className="mt-4 border-t border-[#eff1ee] pt-3 text-[11px] leading-5 text-[#919a93]">Sample explanations only. No AI service is currently connected.</p></section>
        </div>
        <aside className="space-y-5">
          <section id="allergens" className="scroll-mt-24 rounded-2xl border border-[#e8ece7] bg-white p-5 sm:p-6"><h2 className="text-sm font-semibold text-ink">Allergen information</h2><p className="mt-1 text-xs text-muted">Listed for the sample product</p><div className={`mt-4 flex items-start gap-3 rounded-xl p-3 ${product.allergens.length && preferences.allergenAlerts !== false ? "bg-[#fff7eb]" : "bg-[#f7f8f5]"}`}><span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white text-[#80643a]"><AlertTriangle size={16} /></span><div><p className="text-xs font-semibold text-ink">{product.allergens.length ? preferences.allergenAlerts !== false ? "Allergen details to review" : "Sample allergen details" : "No allergens listed in sample"}</p><p className="mt-1 text-[10px] leading-4 text-[#647168]">{product.allergens.length ? product.allergens.join(", ") : "This is not a guarantee of allergen absence."}</p></div></div><p className="mt-4 text-[11px] leading-5 text-[#929c94]">Sample data may be incomplete. Always read the packaging and manufacturer cross-contact statement, especially if you have an allergy.</p></section>
          <section id="concerns" className="scroll-mt-24 rounded-2xl border border-[#e8ece7] bg-white p-5 sm:p-6"><div className="flex items-center gap-2"><AlertTriangle size={16} className="text-[#a17d39]" /><h2 className="text-sm font-semibold text-ink">Potential concerns</h2></div><div className="mt-4 space-y-3">{product.concerns.map((concern) => <p key={concern} className="flex items-start gap-2 text-xs leading-5 text-[#6d7971]"><span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#bd9a57]" />{concern}</p>)}</div>{preferenceNotes.length > 0 && <div className="mt-4 rounded-xl bg-[#f7f8f5] p-3"><p className="text-xs font-semibold text-ink">Check against your preferences</p><div className="mt-2 space-y-2">{preferenceNotes.map((note) => <p key={note} className="text-[11px] leading-5 text-[#68756d]">{note}</p>)}</div></div>}{monitoredMatches.length > 0 && <div className="mt-4 rounded-xl bg-[#faf3e6] p-3"><p className="text-xs font-semibold text-[#80643a]">Matches your watch list</p><p className="mt-1 text-[11px] text-[#80643a]">{monitoredMatches.map((item) => item.name).join(", ")}</p></div>}</section>
          <section className="rounded-2xl bg-[#edf4eb] p-5 sm:p-6"><span className="grid h-9 w-9 place-items-center rounded-xl bg-white text-forest"><Sparkles size={17} /></span><h2 className="mt-4 text-sm font-semibold text-ink">Your preferences, your context</h2><p className="mt-2 text-xs leading-5 text-[#67756b]">Preferences on your profile help you notice items you want to review. They don’t label a product as good or bad.</p>{(preferences.vegetarian || preferences.vegan || preferences.avoidGluten || preferences.avoidLactose) && <p className="mt-3 text-[11px] font-medium text-forest">{[preferences.vegetarian && "Vegetarian", preferences.vegan && "Vegan", preferences.avoidGluten && "Avoid gluten", preferences.avoidLactose && "Avoid lactose"].filter(Boolean).join(" · ")}</p>}<Link href="/profile" className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-forest">Update preferences <ArrowRight size={13} /></Link><p className="mt-4 border-t border-[#dce8da] pt-4 text-[11px] leading-5 text-[#758178]">General food information, not medical advice.</p></section>
          <Link href="/compare" className="flex items-center gap-3 rounded-2xl border border-[#e8ece7] bg-white p-4 transition hover:border-[#cbd8cc]"><span className="grid h-9 w-9 place-items-center rounded-xl bg-[#f2f6f1] text-forest"><ArrowRight size={17} /></span><span className="flex-1"><span className="block text-xs font-semibold text-ink">Compare with another product</span><span className="mt-1 block text-[11px] text-muted">See how two labels differ.</span></span><ChevronRight size={15} className="text-muted" /></Link>
        </aside>
      </div>
      </>
      )}
    </>
  );
}
