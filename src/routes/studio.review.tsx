import { createFileRoute } from "@tanstack/react-router";
import { ModulePlaceholder } from "@/components/studio/ModulePlaceholder";

export const Route = createFileRoute("/studio/review")({
  component: () => (
    <ModulePlaceholder
      title="Review & Approve"
      description="A mandatory human approval gate — nothing schedules or publishes without your explicit approval."
      points={[
        "Statuses flow: draft → pending review → approved → scheduled/published.",
        "Approve, request changes or reject, with a full audit trail.",
        "The scheduling runner and publish adapters refuse anything not approved — preventing wasted publishes.",
      ]}
    />
  ),
});
