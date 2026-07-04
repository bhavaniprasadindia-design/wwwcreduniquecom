import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

export interface NextStepLink {
  to: string;
  label: string;
  hint?: string;
  /** Optional search params carried to the destination (e.g. handoff data). */
  search?: Record<string, unknown>;
}

/**
 * Consistent "what's next" footer CTA shared across Studio modules so the
 * lead-gen funnel (Research → Plan → Create → Reuse → Review → Publish →
 * Leads → Learn) connects end to end instead of dead-ending at each step.
 */
export function StudioNextStep({
  title = "Next step",
  steps,
}: {
  title?: string;
  steps: NextStepLink[];
}) {
  if (steps.length === 0) return null;
  return (
    <div className="mt-8 rounded-2xl border border-border bg-card p-5 shadow-card">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </p>
      <div className="mt-3 flex flex-wrap gap-3">
        {steps.map((step) => (
          <Link
            key={step.to}
            to={step.to}
            search={step.search}
            className="group flex min-w-[200px] flex-1 items-center justify-between gap-3 rounded-xl border border-border bg-background px-4 py-3 transition-colors hover:border-[var(--gold)] hover:bg-muted/50"
          >
            <span className="min-w-0">
              <span className="block text-sm font-medium text-foreground">{step.label}</span>
              {step.hint && (
                <span className="mt-0.5 block text-xs text-muted-foreground">{step.hint}</span>
              )}
            </span>
            <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--gold)]" />
          </Link>
        ))}
      </div>
    </div>
  );
}
