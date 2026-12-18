import { useEffect, useState } from "react";
import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { waLink } from "@/lib/contact";
import { trackContact } from "@/lib/meta-pixel";
import { trackAdsConversion } from "@/lib/ga4";
import { getWebsiteGallery, type GalleryImage } from "@/lib/studio/gallery.functions";

/**
 * MainHero — homepage hero with a rotating background photo.
 *
 * Behaviour:
 * - Background cycles through images from `studio_website_gallery`
 *   (up to 10), auto-advancing every 3 s with a right-to-left slide.
 * - Foreground (eyebrow, headline, subcopy, CTA) is completely fixed —
 *   only the background image changes.
 * - When the gallery is empty (or hasn't loaded yet), we fall back to the
 *   static `/images/main-hero.jpg` so the hero never renders blank.
 */
export function MainHero() {
  const [images, setImages] = useState<GalleryImage[]>([]);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    let cancelled = false;
    getWebsiteGallery()
      .then((rows) => {
        if (!cancelled) setImages(rows);
      })
      .catch(() => {
        /* fallback to static bg */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (images.length <= 1) return;
    const id = setInterval(() => {
      setIndex((i) => (i + 1) % images.length);
    }, 3000);
    return () => clearInterval(id);
  }, [images.length]);

  const hasGallery = images.length > 0;

  return (
    <section
      className="relative isolate overflow-hidden border-b border-white/5 text-white"
      aria-label="CredUnique — Independent Loan and Banking Advisory"
    >
      {/* Rotating background layer — falls back to static image if empty. */}
      {hasGallery ? (
        <div className="absolute inset-0 -z-20" aria-hidden>
          {images.map((img, i) => {
            // Right-to-left slide: incoming enters from right, outgoing exits left.
            let translate = "0%";
            if (i < index) translate = "-100%";
            else if (i > index) translate = "100%";
            return (
              <div
                key={img.id}
                className="absolute inset-0 bg-cover bg-[position:70%_12%] transition-transform duration-1000 ease-in-out md:bg-center"
                style={{
                  backgroundImage: `url('${img.url}')`,
                  transform: `translateX(${translate})`,
                }}
              />
            );
          })}
        </div>
      ) : (
        <div
          className="absolute inset-0 -z-20 bg-cover bg-[position:70%_12%] md:bg-center"
          style={{ backgroundImage: "url('/images/main-hero.jpg')" }}
          aria-hidden
        />
      )}

      {/* Mobile: gradient limited to the lower ~55% so the subject's face stays clear */}
      <div
        className="absolute inset-0 -z-10 md:hidden"
        style={{
          background:
            "linear-gradient(180deg, rgba(7,20,42,0) 45%, rgba(7,20,42,0.55) 60%, rgba(7,20,42,0.88) 100%)",
        }}
        aria-hidden
      />
      {/* Desktop: navy gradient overlay — darker on the left for text legibility, fades right */}
      <div
        className="absolute inset-0 -z-10 hidden md:block"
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

      <div className="relative mx-auto grid max-w-6xl px-4 pt-48 pb-6 sm:px-6 sm:py-28 lg:grid-cols-12 lg:py-36">
        <div className="lg:col-span-7">
          <span className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.28em] text-[var(--gold)]">
            <span className="h-px w-8 bg-[var(--gold)]" />
            CredUnique · Clarity before Capital
          </span>

          <h1 className="mt-4 text-balance font-bold leading-[1.05] tracking-tight text-white text-[2.25rem] sm:mt-6 sm:text-5xl md:text-[3.5rem]">
            Independent Loan &amp; Banking Advisory
            <span className="block text-[var(--gold)]">for Indian Businesses.</span>
          </h1>

          <p className="mt-4 max-w-lg text-pretty text-[15px] leading-relaxed text-white/85 sm:mt-6 sm:text-[17px]">
            <span className="md:hidden">
              Independent advisory for Indian businesses — we guide the decision first, connect you
              to the right lender second.
            </span>
            <span className="hidden md:inline">
              Independent advisory for Indian businesses and professionals — we guide the decision
              first, connect you to the right lender second.
            </span>
          </p>

          <div className="mt-6 sm:mt-10">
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
