import { Link } from "@tanstack/react-router";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";

export type CreditResolutionCalloutProps = {
  heading: string;
  /** One or more paragraphs of advisory copy. */
  body: string | string[];
  ctaLabel: string;
};

/**
 * Contextual advisory block that links to the Credit Resolution & Funding
 * Readiness service. Reused across funding and banking pages to improve
 * internal discoverability while matching existing CredUnique card styling.
 */
export function CreditResolutionCallout({ heading, body, ctaLabel }: CreditResolutionCalloutProps) {
  const paragraphs = Array.isArray(body) ? body : [body];

  return (
    <section className="border-b border-border bg-[var(--surface)] py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="rounded-2xl border border-border bg-card p-8 shadow-[0_8px_30px_-12px_rgba(11,27,52,0.18)] sm:p-10">
          <div className="flex flex-col gap-7 lg:flex-row lg:items-center lg:justify-between lg:gap-10">
            <div className="max-w-2xl">
              <div className="flex items-center gap-2.5">
                <div
                  className="flex size-11 shrink-0 items-center justify-center rounded-lg text-white shadow-sm"
                  style={{ background: "linear-gradient(135deg, #0B1B34, #2563EB)" }}
                >
                  <ShieldCheck className="size-5" />
                </div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">
                  Credit Resolution &amp; Funding Readiness
                </p>
              </div>
              <h2 className="mt-4 text-2xl font-semibold tracking-tight text-primary sm:text-3xl">
                {heading}
              </h2>
              <div className="mt-4 space-y-3 text-muted-foreground">
                {paragraphs.map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </div>
            </div>
            <div className="shrink-0">
              <Link to="/credit-resolution-funding-readiness">
                <Button size="lg" className="h-12 px-6">
                  {ctaLabel} <ArrowRight />
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
