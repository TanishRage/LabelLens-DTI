"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, ChevronDown, Minus } from "lucide-react";
import { useAppState } from "@/lib/app-state";
import type { Scan, UserPreferences } from "@/lib/mock-data";
import { comparisonMetrics, formatComparisonValue, getComparableNutrition } from "@/lib/product-comparison";

function getBasisLabel(scan: Scan) {
  const metric = comparisonMetrics
    .map(({ key }) => getComparableNutrition(scan, key))
    .find((value) => value !== null);
  return metric?.basisLabel ?? "basis unavailable";
}

function getPreferenceNotes(scan: Scan, preferences: UserPreferences) {
  const labelText = `${scan.allergens.join(" ")} ${scan.ingredients.map((item) => `${item.name} ${item.detail}`).join(" ")}`.toLocaleLowerCase();
  const notes: string[] = [];
  if (preferences.allergenAlerts !== false) {
    if ((preferences.avoidLactose || preferences.dietaryPreferences.includes("Dairy-free")) && /milk|dairy|cream|lactose/.test(labelText)) {
      notes.push("Possible dairy-related detail to review.");
    }
    if (preferences.dietaryPreferences.includes("Nut-free") && /nut|almond|peanut/.test(labelText)) {
      notes.push("Possible nut-related detail to review.");
    }
    if (preferences.avoidGluten || preferences.dietaryPreferences.includes("Avoid gluten")) {
      if (/gluten|wheat|barley|rye|oats/.test(labelText)) notes.push("Possible gluten-related detail to review.");
    }
  }
  if (preferences.vegan && /milk|dairy|cream|egg|honey|gelatin/.test(labelText)) {
    notes.push("Review animal-derived ingredients against your vegan preference.");
  } else if (preferences.vegetarian && /meat|fish|gelatin/.test(labelText)) {
    notes.push("Review this ingredient list against your vegetarian preference.");
  }
  const monitored = scan.ingredients
    .filter((ingredient) => preferences.monitoredIngredients.some((term) => ingredient.name.toLocaleLowerCase().includes(term.toLocaleLowerCase())))
    .map((ingredient) => ingredient.name);
  if (monitored.length) notes.push(`On your watch list: ${monitored.join(", ")}.`);
  return notes;
}

export function Comparison() {
  const { scans, preferences } = useAppState();
  const [leftId, setLeftId] = useState(scans[0]?.id ?? "");
  const [rightId, setRightId] = useState(scans[1]?.id ?? "");
  const left = scans.find((scan) => scan.id === leftId) ?? scans[0];
  const right = scans.find((scan) => scan.id === rightId) ?? scans.find((scan) => scan.id !== left?.id);
  const comparisonSummary = useMemo((): { differences: string[]; sharedCount: number } | null => {
    if (!left || !right) return null;
    const differences = comparisonMetrics.map(({ label, key, unit }) => {
      const first = getComparableNutrition(left, key);
      const second = getComparableNutrition(right, key);
      if (!first || !second) {
        return `${label}: not compared because a value or a reliable reference basis is missing from one or both labels`;
      }
      if (first.basisKey !== second.basisKey) {
        return `${label}: not compared because the reference quantities differ (${first.basisLabel} vs ${second.basisLabel})`;
      }
      const difference = Math.abs(first.value - second.value);
      const moreIn = first.value === second.value ? "the same amount" : first.value > second.value ? left.name : right.name;
      return first.value === second.value
        ? `${label}: both list ${formatComparisonValue(first.value, unit)}`
        : `${moreIn} lists ${formatComparisonValue(difference, unit)} more ${label.toLocaleLowerCase()}`;
    });
    const shared = left.ingredients.filter((ingredient) => right.ingredients.some((item) => item.name.toLocaleLowerCase() === ingredient.name.toLocaleLowerCase()));
    return { differences, sharedCount: shared.length };
  }, [left, right]);

  if (!left || !right || !comparisonSummary || scans.length < 2) {
    return <div className="rounded-2xl border border-dashed border-[#dfe5df] bg-white px-6 py-12 text-center"><h2 className="text-sm font-semibold text-ink">Scan another product to compare</h2><p className="mt-2 text-sm text-muted">You need two products in your scan history.</p><Link href="/scan" className="mt-5 inline-flex items-center gap-2 rounded-xl bg-forest px-4 py-2.5 text-xs font-semibold text-white"><span>Scan a product</span><ArrowRight size={14} /></Link></div>;
  }

  const leftOnly = left.ingredients.filter((item) => !right.ingredients.some((other) => other.name.toLocaleLowerCase() === item.name.toLocaleLowerCase()));
  const rightOnly = right.ingredients.filter((item) => !left.ingredients.some((other) => other.name.toLocaleLowerCase() === item.name.toLocaleLowerCase()));

  return (
    <div className="space-y-5">
      <section className="grid min-w-0 gap-4 md:grid-cols-2">
        {[{ product: left, value: left.id, change: setLeftId, label: "Product one", otherId: right.id }, { product: right, value: right.id, change: setRightId, label: "Product two", otherId: left.id }].map(({ product, value, change, label, otherId }) => (
          <div key={label} className="min-w-0 rounded-2xl border border-[#e8ece7] bg-white p-5 sm:p-6">
            <label className="text-[10px] font-semibold uppercase tracking-[.13em] text-[#929d95]" htmlFor={label}>{label}</label>
            <div className="mt-4 flex items-center gap-3">
              <span className={`grid h-14 w-14 shrink-0 place-items-center rounded-xl text-[28px] ${product.color}`}>{product.icon}</span>
              <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-ink">{product.name}</p><p className="mt-1 text-xs text-muted">{product.brand}</p></div>
              <label className="relative">
                <span className="sr-only">Choose {label.toLowerCase()}</span>
                <select id={label} value={value} onChange={(event) => change(event.target.value)} className="max-w-[120px] appearance-none rounded-lg border border-[#e6eae5] bg-white py-2 pl-3 pr-8 text-xs font-medium text-[#57645c] outline-none focus:border-[#9bbca3]">
                  {scans.filter((scan) => scan.id !== otherId).map((scan) => <option value={scan.id} key={scan.id}>{scan.name}</option>)}
                </select>
                <ChevronDown size={13} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-muted" />
              </label>
            </div>
            <p className="mt-4 line-clamp-2 text-xs leading-5 text-muted">{product.note}</p>
            <div className="mt-4 rounded-xl bg-[#f7f8f5] p-3">
              <p className="text-[10px] font-semibold uppercase tracking-[.08em] text-[#657168]">Preference review</p>
              <div className="mt-2 space-y-1.5">{getPreferenceNotes(product, preferences).length
                ? getPreferenceNotes(product, preferences).map((note) => <p key={note} className="flex items-start gap-2 text-[10px] leading-4 text-[#705c38]"><span aria-hidden="true">!</span>{note}</p>)
                : <p className="text-[10px] leading-4 text-[#68756d]">No obvious matching details found in the scan. This does not confirm suitability.</p>}</div>
            </div>
          </div>
        ))}
      </section>

      <section className="rounded-2xl border border-[#e8ece7] bg-white p-5 sm:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-sm font-semibold text-ink">Nutrition side by side</h2><p className="mt-1 text-xs text-muted">Per-serving amounts are normalized only when the serving mass or volume is clear. Missing or unlike quantities are not compared.</p></div><span className="rounded-full bg-[#f2f5f1] px-3 py-1.5 text-[10px] font-medium text-[#758178]">Differences, not a verdict</span></div>
        <div className="mb-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-[10px] text-[#89948c]"><span>{getBasisLabel(left)}</span><span className="px-2">Basis</span><span className="text-right">{getBasisLabel(right)}</span></div>
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 border-b border-[#eff1ee] pb-3 text-[10px] font-semibold uppercase tracking-[.1em] text-[#98a199]"><span className="truncate">{left.name}</span><span className="px-2">Nutrient</span><span className="truncate text-right">{right.name}</span></div>
        <div className="divide-y divide-[#eff1ee]">
          {comparisonMetrics.map(({ label, key, unit }) => {
            const first = getComparableNutrition(left, key);
            const second = getComparableNutrition(right, key);
            return <div key={label} className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 py-4"><span className="text-sm font-semibold text-ink">{formatComparisonValue(first?.value ?? null, unit)}</span><span className="text-xs text-muted">{label}</span><span className="text-right text-sm font-semibold text-ink">{formatComparisonValue(second?.value ?? null, unit)}</span></div>;
          })}
        </div>
        <div className="mt-5 space-y-4 border-t border-[#eff1ee] pt-5">
          {comparisonMetrics.map(({ label, key, unit }) => {
            const firstMetric = getComparableNutrition(left, key);
            const secondMetric = getComparableNutrition(right, key);
            if (!firstMetric || !secondMetric || firstMetric.basisKey !== secondMetric.basisKey) {
              return <p key={label} className="rounded-lg bg-[#f7f8f5] px-3 py-2 text-[10px] leading-5 text-[#718078]">{label}: visual comparison unavailable because values are missing or use different bases.</p>;
            }
            const first = firstMetric.value;
            const second = secondMetric.value;
            const max = Math.max(first, second, 1);
            return <div key={label} aria-label={`${label} visual comparison`} className="space-y-2">
              <p className="text-[10px] font-semibold uppercase tracking-[.08em] text-[#7b867f]">{label}</p>
              {[{ scan: left, value: first }, { scan: right, value: second }].map(({ scan, value }) => <div key={scan.id} className="grid grid-cols-[minmax(76px,.7fr)_2fr_auto] items-center gap-2">
                <span className="truncate text-[10px] text-[#68756d]">{scan.name}</span>
                <div role="progressbar" aria-label={`${scan.name} ${label}`} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} aria-valuetext={formatComparisonValue(value, unit)} className="h-2 overflow-hidden rounded-full bg-[#e9eee8]"><div className="h-full rounded-full bg-forest transition-[width] duration-300" style={{ width: `${(value / max) * 100}%` }} /></div>
                <span className="min-w-[48px] text-right text-[10px] font-semibold text-ink">{formatComparisonValue(value, unit)}</span>
              </div>)}
            </div>;
          })}
        </div>
        <div className="mt-4 flex items-start gap-2 rounded-xl bg-[#f7f8f5] p-3 text-[11px] leading-5 text-[#718078]"><Minus size={14} className="mt-0.5 shrink-0" /><span>{comparisonSummary.differences.join(". ")}. These are label differences, not a health rating.</span></div>
      </section>

      <section className="rounded-2xl border border-[#e8ece7] bg-white p-5 sm:p-6">
        <div className="mb-5"><h2 className="text-sm font-semibold text-ink">Ingredient differences</h2><p className="mt-1 text-xs text-muted">These lists share {comparisonSummary.sharedCount} listed ingredient{comparisonSummary.sharedCount === 1 ? "" : "s"}; these items appear in only one list.</p></div>
        <div className="grid gap-4 md:grid-cols-2">
          {[{ product: left, items: leftOnly }, { product: right, items: rightOnly }].map(({ product, items }) => <div key={product.id} className="rounded-xl bg-[#f8f9f6] p-4"><p className="text-xs font-semibold text-ink">{product.name}</p>{items.length ? <div className="mt-3 space-y-3">{items.map((item) => <div key={item.name} className="flex items-start gap-2"><span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-white text-[#718078]"><Check size={11} /></span><span><span className="block text-xs font-medium text-[#39483f]">{item.name}</span><span className="mt-0.5 block text-[10px] leading-4 text-muted">{item.detail}</span></span></div>)}</div> : <p className="mt-3 text-xs text-muted">No unique ingredients listed.</p>}</div>)}
        </div>
      </section>
      <section className="rounded-2xl border border-[#e8ece7] bg-white p-5 sm:p-6">
        <div className="mb-5"><h2 className="text-sm font-semibold text-ink">Allergens and vegetarian marking</h2><p className="mt-1 text-xs text-muted">Detected statements are compared as printed; absence of a statement is not confirmation of absence.</p></div>
        <div className="grid gap-4 md:grid-cols-2">
          {[left, right].map((scan) => {
            const vegetarian = scan.labelAnalysis?.facts.vegetarian;
            const declared = scan.labelAnalysis
              ? scan.labelAnalysis.facts.allergens.declared.map((item) => item.name)
              : scan.allergens.filter((item) => item.toLocaleLowerCase().startsWith("contains:")).map((item) => item.replace(/^contains:\s*/i, ""));
            const precautionary = scan.labelAnalysis
              ? scan.labelAnalysis.facts.allergens.precautionary.map((item) => `${item.statementType.replaceAll("_", " ")}: ${item.name}`)
              : scan.allergens.filter((item) => !item.toLocaleLowerCase().startsWith("contains:"));
            return <div key={scan.id} className="rounded-xl bg-[#f8f9f6] p-4">
              <p className="text-xs font-semibold text-ink">{scan.name}</p>
              <p className="mt-3 text-[10px] font-semibold uppercase tracking-[.08em] text-[#89948c]">Vegetarian classification</p>
              <p className="mt-1 text-xs capitalize text-[#46554b]">{vegetarian?.status.replaceAll("_", " ") ?? "Not identified"}</p>
              {vegetarian?.evidence.length ? <ul className="mt-1 list-inside list-disc text-[10px] leading-4 text-muted">{vegetarian.evidence.map((item, index) => <li key={`${item}-${index}`}>{item}</li>)}</ul> : <p className="mt-1 text-[10px] leading-4 text-muted">No label evidence available to compare.</p>}
              <p className="mt-4 text-[10px] font-semibold uppercase tracking-[.08em] text-[#89948c]">Declared allergens</p>
              <p className="mt-1 text-xs text-[#46554b]">{declared.length ? declared.join(", ") : "No declaration identified"}</p>
              <p className="mt-3 text-[10px] font-semibold uppercase tracking-[.08em] text-[#89948c]">Precautionary statements</p>
              <p className="mt-1 text-xs text-[#46554b]">{precautionary.length ? precautionary.join("; ") : "No precautionary statement identified"}</p>
            </div>;
          })}
        </div>
      </section>
      <p className="text-center text-[11px] leading-5 text-[#909a92]">Compare only values shown on the labels, and confirm the actual packaging, especially if you have an allergy.</p>
    </div>
  );
}
