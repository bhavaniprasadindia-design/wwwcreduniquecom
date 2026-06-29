import { createFileRoute } from "@tanstack/react-router";
import { ModulePlaceholder } from "@/components/studio/ModulePlaceholder";

export const Route = createFileRoute("/studio/research")({
  component: () => (
    <ModulePlaceholder
      title="Trend Research"
      description="India-first research that produces ranked lead-opportunity recommendations — not just trends."
      points={[
        "Combines Firecrawl (finance/RBI/MSME/scheme news), SEMrush (India keyword data) and Lovable AI synthesis.",
        "Each recommendation includes an Estimated Lead Opportunity, recommended platform, format, CTA and destination page.",
        "Calendar-aware: maps to open slots and the weekly theme map.",
        "Results are saved and reused — you don't pay to re-run the same research.",
      ]}
    />
  ),
});
