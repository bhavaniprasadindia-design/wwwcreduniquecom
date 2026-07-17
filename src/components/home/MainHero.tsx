import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { waLink } from "@/lib/contact";
import { trackContact } from "@/lib/meta-pixel";
import { trackAdsConversion } from "@/lib/ga4";

/**
 * MainHero — new homepage hero, standalone (not wired into index.tsx yet).
 * Deliberately minimal: full-bleed photo background, headline overlaid on the
 * left negative space, single WhatsApp CTA. No trust bar, no secondary CTA.
 */
export function MainHero() {
  return (
    <section
      className="relative isolate overflow-hidden border-b border-white/5 text-white"
      aria-label="CredUnique — Clarity before Capital"
    >
      {/* Background photo */}
      <div
        className="absolute inset-0 -z-20 bg-cover bg-center"
        style={{ backgroundImage: "url('/images/main-hero.jpg')" }}
        aria-hidden
      />
      {/* Navy gradient overlay — darker on the left for text legibility, fades right */}
      <div
        className="absolute inset-0 -z-10"
        style={{
          background:
            "linear-gradient(90deg, rgba(7,20,42,0.92) 0%, rgba(11,27,52,0.78) 35%, rgba(11,27,52,0.35) 65%, rgba(11,27,52,0.10) 100%)",
        }}
        aria-hidden
      />
      {/* Subtle gold vignette bottom-left, for brand warmth */}
      <div
        className="pointer-events-none absolute -bottom-32 -left-24 h-[22rem] w-[22rem] rounded-full blur-3xl -z-10"
        style={{ background: "radial-gradient(circle, rgba(200,169,107,0.18), transparent 70%)" }}
        aria-hidden
      />

      <div className="relative mx-auto grid max-w-6xl px-4 py-24 sm:px-6 sm:py-28 lg:grid-cols-12 lg:py-36">
        <div className="lg:col-span-7">
          {/* Small gold eyebrow to distinguish from Sub Hero visually */}
          <span className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.28em] text-[var(--gold)]">
            <span className="h-px w-8 bg-[var(--gold)]" />
            CredUnique
          </span>

          <h1 className="mt-6 text-balance font-bold leading-[1.05] tracking-tight text-white text-[2.5rem] sm:text-6xl md:text-[4rem]">
            Clarity before
            <span className="block text-[var(--gold)]">Capital.</span>
          </h1>

          <p className="mt-6 max-w-lg text-pretty text-[15px] leading-relaxed text-white/80 sm:text-[17px]">
            Independent advisory for Indian businesses and professionals — we guide the decision
            first, connect you to the right lender second.
          </p>

          <div className="mt-10">
            <a
              href={waLink()}
              target="_blank"
              rel="noreferrer"
              onClick={() => {
                trackContact({ content_name: "Main Hero WhatsApp" });
                trackAdsConversion("lead", { content_name: "Main Hero WhatsApp" });
              }}
            >
              <Button
                size="lg"
                className="h-14 px-8 text-base bg-[var(--whatsapp)] text-[var(--whatsapp-foreground)] shadow-xl shadow-black/40 hover:bg-[var(--whatsapp)]/90"
              >
                <MessageCircle /> Talk on WhatsApp
              </Button>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
