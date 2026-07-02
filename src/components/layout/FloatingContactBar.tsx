import { useEffect, useRef, useState } from "react";
import { MessageCircle, Phone, CalendarCheck, Headset, X } from "lucide-react";
import { PHONE, waLink, openCalendly } from "@/lib/contact";
import { trackContact } from "@/lib/meta-pixel";
import { trackAdsConversion } from "@/lib/ga4";

/**
 * Site-wide floating contact trigger. A single persistent button that expands
 * into a small menu with WhatsApp, Call and Consultation — instead of three
 * separate persistent buttons competing for attention. Loan buyers often
 * prefer calling over forms, so those high-intent actions stay one tap away.
 *
 * Mounted once in src/routes/__root.tsx (hidden on Studio / login routes).
 */
export function FloatingContactBar() {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Close on outside click / Escape so the menu never lingers over content.
  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div
      ref={containerRef}
      className="fixed bottom-4 right-4 z-50 flex flex-col items-end gap-2.5 sm:bottom-6 sm:right-6 sm:gap-3"
    >
      {/* Expanding menu */}
      {open && (
        <div className="flex flex-col items-end gap-2.5 sm:gap-3">
          {/* WhatsApp */}
          <a
            href={waLink()}
            target="_blank"
            rel="noreferrer"
            aria-label="Chat on WhatsApp"
            onClick={() => {
              trackContact({ content_name: "Floating WhatsApp" });
              trackAdsConversion("lead", { content_name: "Floating WhatsApp" });
              setOpen(false);
            }}
            className="flex items-center gap-2 rounded-full bg-[var(--whatsapp)] px-3.5 py-3 text-sm font-semibold text-[var(--whatsapp-foreground)] shadow-lg shadow-black/20 ring-1 ring-black/5 transition-transform hover:-translate-y-0.5 active:translate-y-0"
          >
            <MessageCircle className="size-5" />
            <span>Chat on WhatsApp</span>
          </a>

          {/* Call */}
          <a
            href={`tel:+91${PHONE}`}
            aria-label="Call CredUnique"
            onClick={() => {
              trackContact({ content_name: "Floating Call" });
              trackAdsConversion("lead", { content_name: "Floating Call" });
              setOpen(false);
            }}
            className="flex items-center gap-2 rounded-full bg-primary px-3.5 py-3 text-sm font-semibold text-primary-foreground shadow-lg shadow-black/20 ring-1 ring-black/5 transition-transform hover:-translate-y-0.5 active:translate-y-0"
          >
            <Phone className="size-5" />
            <span>Call Now</span>
          </a>

          {/* Consultation */}
          <button
            type="button"
            onClick={() => {
              trackContact({ content_name: "Floating Consultation" });
              trackAdsConversion("lead", { content_name: "Floating Consultation" });
              openCalendly();
              setOpen(false);
            }}
            aria-label="Book a free consultation"
            className="flex items-center gap-2 rounded-full border border-[var(--gold)]/30 bg-card px-3.5 py-3 text-sm font-semibold text-primary shadow-lg shadow-black/15 ring-1 ring-black/5 transition-transform hover:-translate-y-0.5 active:translate-y-0"
          >
            <CalendarCheck className="size-5 text-[var(--gold)]" />
            <span>Free Consultation</span>
          </button>
        </div>
      )}

      {/* Single persistent trigger */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? "Close contact menu" : "Contact us"}
        aria-expanded={open}
        className="group relative flex items-center gap-2 rounded-full bg-primary px-4 py-3.5 text-sm font-semibold text-primary-foreground shadow-xl shadow-black/25 ring-1 ring-black/5 transition-transform hover:-translate-y-0.5 active:translate-y-0"
      >
        {!open && (
          <span
            className="absolute inset-0 -z-10 animate-ping rounded-full bg-primary/40"
            aria-hidden
          />
        )}
        {open ? <X className="size-5" /> : <Headset className="size-5" />}
        <span className="hidden sm:inline">{open ? "Close" : "Contact us"}</span>
      </button>
    </div>
  );
}
