import { MessageCircle, Phone, CalendarCheck } from "lucide-react";
import { PHONE, waLink, openCalendly } from "@/lib/contact";
import { trackContact } from "@/lib/meta-pixel";
import { trackAdsConversion } from "@/lib/ga4";

/**
 * Site-wide floating contact stack: WhatsApp, Call and Consultation.
 * Loan buyers often prefer calling over filling forms, so these high-intent
 * actions follow the visitor on every public page. Mounted once in
 * src/routes/__root.tsx (hidden on Studio / login routes).
 *
 * Compact icon buttons on mobile that expand to labelled pills from `sm`.
 */
export function FloatingContactBar() {
  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col items-end gap-2.5 sm:bottom-6 sm:right-6 sm:gap-3">
      {/* Consultation */}
      <button
        type="button"
        onClick={() => {
          trackContact({ content_name: "Floating Consultation" });
          trackAdsConversion("lead", { content_name: "Floating Consultation" });
          openCalendly();
        }}
        aria-label="Book a free consultation"
        className="group flex items-center gap-2 rounded-full border border-[var(--gold)]/30 bg-card px-3.5 py-3 text-sm font-semibold text-primary shadow-lg shadow-black/15 ring-1 ring-black/5 transition-transform hover:-translate-y-0.5 active:translate-y-0"
      >
        <CalendarCheck className="size-5 text-[var(--gold)]" />
        <span className="hidden sm:inline">Free Consultation</span>
      </button>

      {/* Call */}
      <a
        href={`tel:+91${PHONE}`}
        aria-label="Call CredUnique"
        onClick={() => {
          trackContact({ content_name: "Floating Call" });
          trackAdsConversion("lead", { content_name: "Floating Call" });
        }}
        className="group flex items-center gap-2 rounded-full bg-primary px-3.5 py-3 text-sm font-semibold text-primary-foreground shadow-lg shadow-black/20 ring-1 ring-black/5 transition-transform hover:-translate-y-0.5 active:translate-y-0"
      >
        <Phone className="size-5" />
        <span className="hidden sm:inline">Call Now</span>
      </a>

      {/* WhatsApp */}
      <a
        href={waLink()}
        target="_blank"
        rel="noreferrer"
        aria-label="Chat on WhatsApp"
        onClick={() => {
          trackContact({ content_name: "Floating WhatsApp" });
          trackAdsConversion("lead", { content_name: "Floating WhatsApp" });
        }}
        className="group relative flex items-center gap-2 rounded-full bg-[var(--whatsapp)] px-3.5 py-3 text-sm font-semibold text-[var(--whatsapp-foreground)] shadow-xl shadow-black/25 ring-1 ring-black/5 transition-transform hover:-translate-y-0.5 active:translate-y-0"
      >
        <span
          className="absolute inset-0 -z-10 animate-ping rounded-full bg-[var(--whatsapp)]/40"
          aria-hidden
        />
        <MessageCircle className="size-5" />
        <span className="hidden sm:inline">Chat with us</span>
      </a>
    </div>
  );
}
