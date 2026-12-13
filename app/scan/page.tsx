import { AppShell } from "@/components/app-shell";
import { PageTitle } from "@/components/ui";
import { Scanner } from "@/components/scanner";

export default function ScanPage() {
  return <AppShell><PageTitle eyebrow="Product scanner" title="Let’s take a closer look." description="Upload a clear photo of the ingredients or nutrition panel. We’ll help make sense of the details." /><Scanner /></AppShell>;
}
