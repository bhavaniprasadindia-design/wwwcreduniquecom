import { createFileRoute } from "@tanstack/react-router";
import { ModulePlaceholder } from "@/components/studio/ModulePlaceholder";

export const Route = createFileRoute("/studio/calendar")({
  component: () => (
    <ModulePlaceholder
      title="Editorial Calendar"
      description="A lightweight month/week planning view with a weekly theme map and drag-to-reschedule."
      points={[
        "Shows scheduled, draft and published posts with platform and campaign indicators.",
        "Editable weekly theme map (Mon – Business Loans, Wed – Credit/CIBIL, Sat – Case Studies…) already seeded.",
        "Drag-and-drop updates the planned date; non-approved posts still can't publish until approved.",
      ]}
    />
  ),
});
