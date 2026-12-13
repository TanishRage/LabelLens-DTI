import { Suspense } from "react";
import { AppShell } from "@/components/app-shell";
import { AnalysisContent } from "@/components/analysis-content";

export default function AnalysisPage() {
  return <AppShell><Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-white" />}><AnalysisContent /></Suspense></AppShell>;
}
