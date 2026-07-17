import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { CheckCircle2, Phone, ShieldCheck, Award, Users, MapPin, ArrowDown } from "lucide-react";
import logoHorizontal from "@/assets/logo-horizontal.svg";
import { PHONE, PHONE_DISPLAY } from "@/lib/contact";
import { trackContact } from "@/lib/meta-pixel";
import { trackAdsConversion } from "@/lib/ga4";
import { LpLeadForm } from "@/components/lp/LpLeadForm";
import type { LpOffer } from "@/lib/lp/offers";
import { getLandingHeroImage } from "@/lib/studio/landing-hero.functions";

const trustStats = [
  { icon: Award, label: "8+ years of experience" },
  { icon: Users, label: "5,000+ clients assisted" },
  { icon: MapPin, label: "Ameerpet, Hyderabad" },
  { icon: ShieldCheck, label: "Advisor-led & confidential" },
];

const FALLBACK_HERO = "/images/main-hero.jpg";

/**
 * Conversion-only landing page used by all /lp/* Google Ads routes.
 * Deliberately minimal chrome — logo + click-to-call only, no site nav — so
 * paid visitors stay focused on a single offer and a single form.
 *
 * Layout (Phase-8 redesign):
 *   1) Top photo hero  — headline + single static photo + primary CTA
 *      (photo comes from `studio_landing_hero` per slug; falls back to
 *      /images/main-hero.jpg when unset).
 *   2) Sub-hero + form — original hero content with the lead form.
 *   3) Benefits, trust strip, footer — unchanged.
 */
export function LandingTemplate({ offer }: { offer: LpOffer }) {
  const [heroUrl, setHeroUrl] = useState<string>(FALLBACK_HERO);

  useEffect(() => {
    let cancelled = false;
    getLandingHeroImage({ data: { slug: offer.slug } })
      .then((row) => {
        if (!cancelled && row?.url) setHeroUrl(row.url);
      })
      .catch(() => {
        /* fall back to static image */
      });
    return () => {
      cancelled = true;
    };
  }, [offer.slug]);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      {/* Minimal top bar: logo + click-to-call (no nav). */}
      <header className="sticky top-0 z-40 border-b border-border bg-card/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <Link to="/" aria-label="CredUnique — Home" className="flex items-center">
            <img src={logoHorizontal} alt="CredUnique" className="h-8 w-auto" />
          </Link>
          <a
            href={`tel:+91${PHONE}`}
            onClick={() => {
              trackContact({ content_name: "LP Header Call" });
              trackAdsConversion("lead", { content_name: "LP Header Call" });
            }}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-3.5 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            <Phone className="size-4" />
            <span className="hidden sm:inline">{PHONE_DISPLAY}</span>
            <span className="sm:hidden">Call</span>
          </a>
        </div>
      </header>

      <main className="flex-1">
        {/* NEW: top photo hero — fixed headline, single static photo, primary CTA. */}
        <section
          className="relative isolate overflow-hidden border-b border-white/5 text-white"
          aria-label={`${offer.eyebrow} — hero`}
        >
          <div
            className="absolute inset-0 -z-20 bg-cover bg-center"
            style={{ backgroundImage: `url('${heroUrl}')` }}
            aria-hidden
          />
          <div
            className="absolute inset-0 -z-10"
            style={{
              background:
                "linear-gradient(90deg, rgba(7,20,42,0.90) 0%, rgba(11,27,52,0.75) 40%, rgba(11,27,52,0.35) 75%, rgba(11,27,52,0.10) 100%)",
            }}
            aria-hidden
          />
          <div className="relative mx-auto grid max-w-6xl px-4 py-20 sm:px-6 sm:py-24 lg:grid-cols-12 lg:py-28">
            <div className="lg:col-span-7">
              <span className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.28em] text-[var(--gold)]">
                <span className="h-px w-8 bg-[var(--gold)]" />
                {offer.eyebrow}
              </span>
              <h1 className="mt-5 text-balance font-bold leading-[1.08] tracking-tight text-white text-[2.25rem] sm:text-5xl md:text-[3.5rem]">
                {offer.heroTitle}
              </h1>
              <p className="mt-4 text-lg font-medium text-[var(--gold)]">{offer.heroHighlight}</p>
              <div className="mt-8">
                <a
                  href="#lp-form"
                  onClick={() => {
                    trackContact({ content_name: "LP Top Hero CTA" });
                    trackAdsConversion("lead", { content_name: "LP Top Hero CTA" });
                  }}
                  className="inline-flex items-center gap-2 rounded-full bg-[var(--gold)] px-6 py-3 text-sm font-semibold text-primary shadow-xl shadow-black/40 transition-colors hover:bg-[var(--gold)]/90"
                >
                  {offer.ctaLabel}
                  <ArrowDown className="size-4" />
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Sub-hero + form (previously the top hero — unchanged content, just repositioned). */}
        <section id="lp-form" className="relative overflow-hidden bg-primary text-primary-foreground scroll-mt-20">
          <div
            className="absolute inset-0 opacity-40"
            style={{ background: "var(--gradient-hero)" }}
            aria-hidden
          />
          <div className="relative mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-[1.1fr_1fr] lg:items-start lg:gap-14">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.22em] text-white/85">
                <span className="size-1.5 rounded-full bg-[var(--gold)]" />
                {offer.eyebrow}
              </span>
              <h2 className="mt-5 text-balance text-3xl font-bold tracking-tight sm:text-[2.6rem] sm:leading-[1.1]">
                {offer.heroTitle}
              </h2>
              <p className="mt-3 text-lg font-medium text-[var(--gold)]">{offer.heroHighlight}</p>
              <p className="mt-5 max-w-xl text-primary-foreground/80">{offer.heroDescription}</p>

              <ul className="mt-8 grid gap-3 sm:grid-cols-2">
                {offer.trustPoints.map((point) => (
                  <li key={point} className="flex items-start gap-2.5 text-sm text-primary-foreground/90">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[var(--gold)]" />
                    {point}
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:pt-2">
              <LpLeadForm
                source={offer.slug}
                heading={offer.formHeading}
                subtext={offer.formSubtext}
                ctaLabel={offer.ctaLabel}
                waMessage={offer.waMessage}
                offerName={offer.eyebrow}
              />
            </div>
          </div>
        </section>

        {/* Benefits */}
        <section className="border-b border-border bg-background py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                How we help
              </p>
              <h2 className="mt-3 text-2xl font-semibold tracking-tight text-primary sm:text-3xl">
                Advisor-first guidance, every step
              </h2>
            </div>
            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {offer.benefits.map((b) => (
                <div key={b.title} className="rounded-xl border border-border bg-card p-6">
                  <div
                    className="flex size-11 items-center justify-center rounded-lg text-white shadow-sm"
                    style={{ background: "linear-gradient(135deg, #0B1B34, #2563EB)" }}
                  >
                    <CheckCircle2 className="size-5" />
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-primary">{b.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{b.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Trust strip */}
        <section className="bg-[var(--surface)] py-12">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {trustStats.map(({ icon: Icon, label }) => (
                <div
                  key={label}
                  className="flex items-center gap-2.5 rounded-lg border border-border bg-card px-3 py-2.5 text-xs font-medium text-foreground/80"
                >
                  <Icon className="size-4 shrink-0 text-accent" />
                  {label}
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Minimal footer with compliance note + legal links. */}
      <footer className="border-t border-border bg-card py-8">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <p className="text-xs leading-relaxed text-muted-foreground">
            CredUnique provides advisory and facilitation services only. We are not a bank or
            lender. Loan approval, sanctioned amount, interest rate and terms are decided solely by
            the respective lenders, subject to their evaluation and policies.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
            <span>© {new Date().getFullYear()} CredUnique</span>
            <Link to="/privacy" className="hover:text-primary">Privacy</Link>
            <Link to="/terms" className="hover:text-primary">Terms</Link>
            <Link to="/disclaimer" className="hover:text-primary">Disclaimer</Link>
            <Link to="/contact" className="hover:text-primary">Contact</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
