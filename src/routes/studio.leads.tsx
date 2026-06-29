import { createFileRoute } from "@tanstack/react-router";
import { ModulePlaceholder } from "@/components/studio/ModulePlaceholder";

export const Route = createFileRoute("/studio/leads")({
  component: () => (
    <ModulePlaceholder
      title="Leads & Learning"
      description="Source-tagged enquiries flowing into your existing database and Google Sheet, plus a performance learning loop."
      points={[
        "Every lead is tagged with its source (Website, Facebook, Instagram, LinkedIn, X, YouTube).",
        "No new forms — reuses native capture; website tagging is live, social webhooks activate as apps are approved.",
        "Engagement and lead outcomes feed back into Trend Research to improve recommendations over time.",
      ]}
    />
  ),
});
