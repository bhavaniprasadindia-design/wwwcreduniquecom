import { createFileRoute } from "@tanstack/react-router";
import { ModulePlaceholder } from "@/components/studio/ModulePlaceholder";

export const Route = createFileRoute("/studio/publishing")({
  component: () => (
    <ModulePlaceholder
      title="Publishing"
      description="Schedule and publish approved posts; produce downloadable assets for channels where APIs forbid posting."
      points={[
        "Pluggable publisher adapters: Meta (Facebook/Instagram) activates first; others stay manual until approved.",
        "Manual adapters (e.g. WhatsApp Status) output correctly formatted assets + copy for quick manual posting.",
        "A secured scheduling runner publishes only due, approved posts.",
      ]}
    />
  ),
});
