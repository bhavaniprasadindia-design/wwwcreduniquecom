import { BadgeCheck, MessageCircle, ShieldCheck, Building2, Lock } from "lucide-react";
import { waLink } from "@/lib/contact";
import { trackContact } from "@/lib/meta-pixel";
import { trackAdsConversion } from "@/lib/ga4";

/**
 * Sub Hero — compressed trust strip that sits directly beneath <MainHero />.
 * Deliberately slim: a single secondary CTA + one row of trust indicators,
 * plus a low-emphasis trust bar. Uses a light navy-tinted background so the
 * page reads photo hero → light strip → white Services, avoiding a jarring
 * double-navy stack.
 */
export function Hero() {
  return (
    <section
      className="relative border-b border-black/[0.06] bg-[var(--surface)] text-[color:var(--foreground)]"
      aria-label="Trust indicators"
    >
      <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-6 sm:px-6 sm:py-7 lg:flex-row lg:items-center lg:justify-between lg:gap-8">
        {/* Trust indicators — single row */}
        <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-[color:var(--muted-foreground)]">
          {[
            "Structured Consultation",
            "Business Banking Solutions",
            "Documentation Support",
            "Relationship-Driven",
          ].map((t) => (
            <li key={t} className="inline-flex items-center gap-1.5">
              <BadgeCheck className="size-4 shrink-0 text-[var(--gold)]" />
              <span>{t}</span>
            </li>
          ))}
        </ul>

        {/* Secondary CTA — soft-conversion path */}
        <a
          href={waLink("Hi, I'd like to check my loan eligibility")}
          target="_blank"
          rel="noreferrer"
          onClick={() => {
            trackContact({ content_name: "Hero Eligibility WhatsApp" });
            trackAdsConversion("lead", { content_name: "Hero Eligibility WhatsApp" });
          }}
          className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-md border border-[color:var(--primary)]/15 bg-white px-4 text-sm font-medium text-[color:var(--primary)] shadow-sm transition-colors hover:border-[color:var(--primary)]/30 hover:bg-[color:var(--tint-blue)]"
        >
          <MessageCircle className="size-4 shrink-0" />
          Not sure yet? Check eligibility in 2 minutes
        </a>
      </div>

      {/* Low-emphasis trust bar */}
      <div className="border-t border-black/[0.05]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 text-[11px] uppercase tracking-[0.18em] text-[color:var(--muted-foreground)] sm:px-6">
          <span className="inline-flex items-center gap-1.5"><Lock className="size-3.5" /> Confidential Process</span>
          <span className="inline-flex items-center gap-1.5"><Building2 className="size-3.5" /> Multi-Bank Network</span>
          <span className="inline-flex items-center gap-1.5"><ShieldCheck className="size-3.5" /> Advisor-Led</span>
          <span className="inline-flex items-center gap-1.5"><BadgeCheck className="size-3.5" /> MSME Funding Support</span>
        </div>
      </div>
    </section>
  );
}
