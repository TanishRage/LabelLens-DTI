"use client";

import { useMemo, useState } from "react";
import { ArrowRight, ArrowUpRight, BarChart3, Leaf, Search, ScanLine, Sparkles } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { ScanList } from "@/components/scan-list";
import { Button, SectionHeading } from "@/components/ui";
import { useAppState } from "@/lib/app-state";
import { defaultPreferences } from "@/lib/mock-data";

export function DashboardContent() {
  const { scans, savedProductIds, isReady, preferences, account, remoteMode } = useAppState();
  const dashboardSections = preferences.dashboardSections ?? defaultPreferences.dashboardSections;
  const [query, setQuery] = useState("");
  const filteredScans = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    if (!normalizedQuery) return scans;
    return scans.filter((scan) => `${scan.name} ${scan.brand} ${scan.category}`.toLocaleLowerCase().includes(normalizedQuery));
  }, [query, scans]);
  const topCategory = scans.reduce<Record<string, number>>((categories, scan) => {
    categories[scan.category] = (categories[scan.category] ?? 0) + 1;
    return categories;
  }, {});
  const leadingCategory = Object.entries(topCategory).sort((a, b) => b[1] - a[1])[0];
  const firstName = account?.fullName.trim().split(/\s+/)[0] || (remoteMode ? "there" : "Alex");

  return (
    <AppShell>
      <div className="mb-8 rounded-[24px] bg-[#eaf3e9] p-6 sm:p-8 lg:flex lg:items-center lg:justify-between lg:px-9">
        <div><p className="text-xs font-semibold uppercase tracking-[.12em] text-forest">Your LabelLens space</p><h1 className="mt-2 text-[28px] font-semibold tracking-[-1px] text-ink sm:text-[34px]">A little more informed, {firstName}.</h1><p className="mt-2 text-sm text-[#69776e]">What are you curious about today?</p></div>
        <Button href="/scan" className="mt-5 !min-h-12 !px-5 lg:mt-0"><ScanLine size={17} /> Scan a product <ArrowRight size={15} /></Button>
      </div>

      {dashboardSections.statistics && <div className="grid gap-4 sm:grid-cols-3">
        {[
          { label: "Products explored", value: isReady ? String(scans.length) : "—", detail: "Across your scan history", icon: ScanLine, color: "bg-[#edf5ef] text-forest" },
          { label: "Top category", value: leadingCategory?.[0] ?? "Not yet", detail: leadingCategory ? `${leadingCategory[1]} product${leadingCategory[1] === 1 ? "" : "s"} scanned` : "Scan a product to get started", icon: Leaf, color: "bg-[#f4f1e9] text-[#94784b]" },
          { label: "Saved for later", value: isReady ? String(savedProductIds.length) : "—", detail: "Products on your list", icon: BarChart3, color: "bg-[#f1eef5] text-[#806996]" },
        ].map(({ label, value, detail, icon: Icon, color }) => <article key={label} className="rounded-2xl border border-[#e9ece8] bg-white p-5"><div className="flex items-center justify-between"><p className="text-xs font-medium text-muted">{label}</p><span className={`grid h-9 w-9 place-items-center rounded-xl ${color}`}><Icon size={17} /></span></div><p className="mt-4 text-[24px] font-semibold tracking-[-.8px] text-ink">{value}</p><p className="mt-1 text-xs text-[#87928b]">{detail}</p></article>)}
      </div>}

      {(dashboardSections.history || dashboardSections.scanShelf) && <div className="mt-9 grid min-w-0 gap-7 xl:grid-cols-[1.45fr_.75fr]">
        {dashboardSections.history && <section className="min-w-0">
          <SectionHeading title="Product history" link="/profile" />
          <label className="mb-3 flex items-center gap-2 rounded-xl border border-[#e6eae5] bg-white px-3.5 py-3 focus-within:border-[#a6c3aa]">
            <Search size={16} className="text-[#87938a]" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search products, brands, or categories" aria-label="Search product history" className="w-full bg-transparent text-xs text-ink outline-none placeholder:text-[#9aa39c]" />
            {query && <button type="button" onClick={() => setQuery("")} className="text-[11px] font-semibold text-forest">Clear</button>}
          </label>
          <ScanList scans={filteredScans} />
        </section>}
        {dashboardSections.scanShelf && <section className="min-w-0 rounded-2xl border border-[#e9ece8] bg-white p-5 sm:p-6">
          <div className="flex items-center gap-2 text-forest"><Sparkles size={17} /><span className="text-xs font-semibold uppercase tracking-[.1em]">Your scan shelf</span></div>
          <h2 className="mt-4 text-xl font-semibold tracking-[-.6px] text-ink">A growing collection.</h2>
          <p className="mt-2 text-sm leading-6 text-muted">You have {scans.length} products in your scan history. Save products you’d like to revisit.</p>
          <div className="mt-5 flex items-end gap-1.5 border-b border-[#edf0ed] pb-5">
            {Array.from({ length: 12 }, (_, index) => {
              const height = scans.length ? 18 + ((index * 17 + scans.length * 11) % 38) : 5;
              return <span key={index} className={`h-12 flex-1 rounded-t-md ${index === 11 && scans.length ? "bg-forest" : "bg-[#dceade]"}`} style={{ height: `${height}px` }} />;
            })}
          </div>
          <div className="mt-3 flex justify-between text-[10px] text-[#9aa39d]"><span>Your history</span><span>{scans.length} products</span></div>
          <a href="/profile" className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-forest">View your profile <ArrowUpRight size={14} /></a>
        </section>}
      </div>}
      {dashboardSections.suggestions && <section className="mt-9 rounded-2xl border border-[#e9ece8] bg-white p-5 sm:p-6">
        <SectionHeading title="A good place to start" />
        <div className="grid gap-4 md:grid-cols-2">
          <a href="/compare" className="flex items-center gap-4 rounded-xl bg-[#f7f8f5] p-4 transition hover:bg-[#eff5ef]"><span className="grid h-10 w-10 place-items-center rounded-xl bg-white text-forest"><BarChart3 size={18} /></span><span className="flex-1"><span className="block text-sm font-semibold text-ink">Compare two products</span><span className="mt-1 block text-xs text-muted">See how their labels differ.</span></span><ArrowRight size={16} className="text-forest" /></a>
          <a href="/scan" className="flex items-center gap-4 rounded-xl bg-[#f7f8f5] p-4 transition hover:bg-[#eff5ef]"><span className="grid h-10 w-10 place-items-center rounded-xl bg-white text-forest"><ScanLine size={18} /></span><span className="flex-1"><span className="block text-sm font-semibold text-ink">Try another scan</span><span className="mt-1 block text-xs text-muted">Explore a product you’re curious about.</span></span><ArrowRight size={16} className="text-forest" /></a>
        </div>
      </section>}
    </AppShell>
  );
}
