import { useEffect, useState } from "react";
import { getWebsiteGallery, type GalleryImage } from "@/lib/studio/gallery.functions";

/**
 * Auto-scrolling marquee of curated Website Gallery images.
 * - Fetches client-side (no impact on above-the-fold SSR)
 * - Renders nothing until at least one image is available
 * - Duplicates the strip for seamless CSS-only infinite scroll
 * - Respects prefers-reduced-motion
 */
export function WebsiteGallery() {
  const [images, setImages] = useState<GalleryImage[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    getWebsiteGallery()
      .then((rows) => {
        if (!cancelled) setImages(rows);
      })
      .catch(() => {
        if (!cancelled) setImages([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!images || images.length === 0) return null;

  // Duplicate for a seamless loop.
  const strip = [...images, ...images];
  // Speed scales with count so the loop pace stays comfortable.
  const durationSec = Math.max(30, images.length * 6);

  return (
    <section
      aria-label="From our creative studio"
      className="relative overflow-hidden border-y border-border/60 bg-secondary/40 py-10 sm:py-14"
    >
      <div className="mx-auto mb-6 max-w-6xl px-4 sm:px-6">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          From our studio
        </p>
        <h2 className="mt-1 text-2xl font-bold text-foreground sm:text-3xl">
          Fresh from the CredUnique gallery
        </h2>
      </div>

      <div
        className="group relative"
        style={
          {
            // Fade the edges so the loop feels continuous.
            maskImage:
              "linear-gradient(to right, transparent, black 6%, black 94%, transparent)",
            WebkitMaskImage:
              "linear-gradient(to right, transparent, black 6%, black 94%, transparent)",
          } as React.CSSProperties
        }
      >
        <ul
          className="flex w-max gap-4 sm:gap-6 motion-reduce:animate-none"
          style={{
            animation: `credunique-gallery-scroll ${durationSec}s linear infinite`,
          }}
        >
          {strip.map((img, i) => (
            <li
              key={`${img.id}-${i}`}
              className="relative h-40 w-64 shrink-0 overflow-hidden rounded-xl bg-muted shadow-[var(--shadow-card)] sm:h-52 sm:w-80"
            >
              <img
                src={img.url}
                alt={img.title ?? "Creative Studio image"}
                loading="lazy"
                decoding="async"
                width={img.width ?? undefined}
                height={img.height ?? undefined}
                className="h-full w-full object-cover"
                draggable={false}
              />
            </li>
          ))}
        </ul>
      </div>

      <style>{`
        @keyframes credunique-gallery-scroll {
          from { transform: translateX(0); }
          to { transform: translateX(-50%); }
        }
        @media (prefers-reduced-motion: reduce) {
          [aria-label="From our creative studio"] ul {
            animation: none !important;
          }
        }
      `}</style>
    </section>
  );
}
