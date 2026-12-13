import { AppShell } from "@/components/app-shell";
import { Comparison } from "@/components/comparison";
import { PageTitle } from "@/components/ui";

export default function ComparePage() {
  return <AppShell><PageTitle eyebrow="Product comparison" title="Two labels. A clearer choice." description="Compare the details side by side and see what stands out to you." /><Comparison /></AppShell>;
}
