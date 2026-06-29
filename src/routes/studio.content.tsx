import { createFileRoute } from "@tanstack/react-router";
import { ModulePlaceholder } from "@/components/studio/ModulePlaceholder";

export const Route = createFileRoute("/studio/content")({
  component: () => (
    <ModulePlaceholder
      title="Content Studio"
      description="Generate trust-building, lead-focused content for every channel, grounded in the Knowledge Base."
      points={[
        "Per-channel variants: Facebook, Instagram, LinkedIn, X, WhatsApp Status, YouTube Community & Shorts, Educational Article.",
        "English & Telugu now; a data-driven language list adds more later with no code change.",
        "Defaults to fast, low-cost AI models to keep generation inexpensive.",
        "Every variant is fully editable and saved onto a draft post.",
      ]}
    />
  ),
});
