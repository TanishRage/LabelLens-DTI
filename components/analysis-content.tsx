"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, Heart, Share2 } from "lucide-react";
import { PageTitle } from "@/components/ui";
import { IndianAnalysisView } from "@/components/indian-analysis-view";
import { useAppState } from "@/lib/app-state";

export function AnalysisContent() {
  const params = useSearchParams();
  const [shareStatus, setShareStatus] = useState("");
  const { scans, preferences, savedProductIds, toggleSaved, isReady } = useAppState();
  const requestedId = params.get("id");
  const requestedName = params.get("product");
  const product = scans.find((scan) => scan.id === requestedId) ??
    scans.find((scan) => scan.name === requestedName);
  if (!isReady) {
    return <p role="status" className="rounded-xl bg-white p-4 text-sm text-muted">Loading your saved scan details…</p>;
  }
  if (!product) {
    return (
      <section className="rounded-2xl border border-[#e8ece7] bg-white p-6 sm:p-8">
        <h1 className="text-xl font-semibold text-ink">Scan not found</h1>
        <p className="mt-2 text-sm leading-6 text-muted">This analysis is not in your saved scan history.</p>
        <Link href="/dashboard" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-forest">
          <ArrowLeft size={15} />Back to overview
        </Link>
      </section>
    );
  }
  const saved = savedProductIds.includes(product.id);
  const labelAnalysis = product.labelAnalysis;
  if (!labelAnalysis) {
    return (
      <section className="rounded-2xl border border-[#e8ece7] bg-white p-6 sm:p-8">
        <h1 className="text-xl font-semibold text-ink">Analysis unavailable</h1>
        <p className="mt-2 text-sm leading-6 text-muted">This saved scan does not contain a valid LabelLens analysis.</p>
        <Link href="/dashboard" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-forest">
          <ArrowLeft size={15} />Back to overview
        </Link>
      </section>
    );
  }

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
      <PageTitle eyebrow={product.category} title="The label, looked at more closely." description="Detected packaging facts and AI interpretation are kept distinct. Review the original label for anything important." action={<div className="flex flex-wrap items-center gap-2"><button type="button" onClick={() => toggleSaved(product.id)} aria-pressed={saved} className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${saved ? "border-[#cfe0d1] bg-[#edf5ef] text-forest" : "border-[#e4e9e4] bg-white text-[#59675f]"}`}><Heart size={14} fill={saved ? "currentColor" : "none"} />{saved ? "Saved" : "Save"}</button><button type="button" onClick={shareAnalysis} className="hidden items-center gap-2 rounded-xl border border-[#e4e9e4] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#59675f] sm:flex"><Share2 size={14} />Share</button>{shareStatus && <span role="status" className="text-[11px] text-muted">{shareStatus}</span>}</div>} />
      <nav aria-label="Analysis sections" className="mb-5 flex flex-wrap gap-2">{[["Ingredients", "#ingredients"], ["Nutrition", "#nutrition"], ["Allergens", "#allergens"], ["AI interpretation", "#insights"], ["Items to review", "#concerns"]].map(([label, href]) => <a key={href} href={href} className="rounded-full bg-[#f4f7f3] px-3 py-1.5 text-[11px] font-medium text-[#68756d] hover:bg-[#eaf3e9] hover:text-forest">{label}</a>)}</nav>
      <IndianAnalysisView scan={product} preferences={preferences} />
    </>
  );
}
