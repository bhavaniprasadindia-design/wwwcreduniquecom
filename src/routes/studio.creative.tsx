import { createFileRoute } from "@tanstack/react-router";
import { ModulePlaceholder } from "@/components/studio/ModulePlaceholder";

export const Route = createFileRoute("/studio/creative")({
  component: () => (
    <ModulePlaceholder
      title="Creative Studio"
      description="AI images, infographics, carousels and short videos — plus uploads — at platform-correct aspect ratios."
      points={[
        "AI creatives via Lovable image/video models; manual uploads (JPG, PNG, WebP, MP4, MOV) supported.",
        "Stored in the private studio-assets bucket; every asset is previewable and downloadable.",
        "Generate on demand only — no automatic batch rendering.",
      ]}
    />
  ),
});
