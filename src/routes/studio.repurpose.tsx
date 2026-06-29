import { createFileRoute } from "@tanstack/react-router";
import { ModulePlaceholder } from "@/components/studio/ModulePlaceholder";

export const Route = createFileRoute("/studio/repurpose")({
  component: () => (
    <ModulePlaceholder
      title="Reuse & Repurpose Engine"
      description="Turn one article, video or infographic into many channel-ready variants with a single action."
      points={[
        "Source → targets you pick: e.g. an article becomes a LinkedIn post, IG carousel, WhatsApp Status, Shorts script and more.",
        "Text targets reuse the Knowledge-Base-grounded content provider; visual targets use the creative generators.",
        "Each variant becomes an editable draft — nothing skips the approval gate.",
      ]}
    />
  ),
});
