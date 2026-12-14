"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, ChevronRight, Trash2 } from "lucide-react";
import type { Scan } from "@/lib/app-model";
import { ScoreBadge } from "./ui";
import { useAppState } from "@/lib/app-state";

export function ScanList({ scans }: { scans: Scan[] }) {
  const { deleteScan, remoteMode } = useAppState();
  const [deletingId, setDeletingId] = useState("");
  const [error, setError] = useState("");

  async function removeScan(id: string) {
    if (!window.confirm("Delete this scan and its private image? This cannot be undone.")) return;
    setDeletingId(id);
    setError("");
    try {
      await deleteScan(id);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The scan could not be deleted.");
    } finally {
      setDeletingId("");
    }
  }

  if (!scans.length) {
    return <div className="rounded-2xl border border-dashed border-[#dfe5df] bg-white px-6 py-12 text-center"><p className="text-sm font-semibold text-ink">No scans yet</p><p className="mt-1 text-sm text-muted">Your next scan will show up here.</p></div>;
  }
  return (
    <div>
      {error && <p role="alert" className="mb-3 rounded-xl bg-[#fff4f1] px-3 py-2 text-xs leading-5 text-[#914538]">{error}</p>}
      <div className="overflow-hidden rounded-2xl border border-[#e9ece8] bg-white">
      {scans.map((scan, index) => (
        <div key={scan.id} className={`flex items-center gap-2 px-3 sm:px-4 ${index ? "border-t border-[#eff1ee]" : ""}`}>
          <Link href={`/analysis?id=${encodeURIComponent(scan.id)}`} className="flex min-w-0 flex-1 items-center gap-3 py-3.5 transition hover:bg-[#fafbf9] sm:gap-4">
            <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl text-xl ${scan.color}`}>{scan.icon}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-ink">{scan.name}</span>
              <span className="mt-1 block truncate text-xs text-muted">{scan.brand} <span className="mx-1">·</span> {scan.date}</span>
            </span>
            {scan.score !== null
              ? <><span className="hidden sm:block"><ScoreBadge score={scan.score} /></span><span className="flex items-center gap-1 text-[11px] font-medium text-muted sm:hidden">{scan.score}<span className="text-forest">/100</span></span></>
              : <span className="hidden text-[10px] font-medium text-[#718078] sm:block">Analysis</span>}
            <ChevronRight size={16} className="shrink-0 text-[#9aa49c]" />
          </Link>
          <button type="button" aria-label={`Delete scan of ${scan.name}`} disabled={deletingId === scan.id} onClick={() => void removeScan(scan.id)} className="rounded-lg p-2 text-[#89948c] hover:bg-[#fff4f1] hover:text-[#9a4337] disabled:opacity-50"><Trash2 size={15} /></button>
        </div>
      ))}
      <Link href="/profile" className="flex items-center justify-center gap-1.5 border-t border-[#eff1ee] py-3 text-xs font-semibold text-forest hover:bg-[#fafbf9]">View all scan history <ArrowUpRight size={14} /></Link>
      </div>
      {remoteMode && <p className="mt-2 text-[10px] leading-4 text-muted">Deleting a scan also removes its private uploaded image.</p>}
    </div>
  );
}
