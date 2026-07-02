import { MessageCircle, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PHONE, waLink } from "@/lib/contact";
import { trackContact } from "@/lib/meta-pixel";
import { trackAdsConversion } from "@/lib/ga4";

export function WhatsAppBanner() {
  return (
    <section className="relative overflow-hidden bg-primary py-20 text-primary-foreground">
      <div
        className="absolute inset-0 opacity-40"
        style={{ background: "var(--gradient-hero)" }}
        aria-hidden
      />
      <div
        className="absolute inset-0 opacity-[0.06]"
        style={{
          backgroundImage:
            "linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)",
          backgroundSize: "56px 56px",
          maskImage: "radial-gradient(70% 60% at 50% 50%, black, transparent)",
        }}
        aria-hidden
      />
      <div className="relative mx-auto max-w-3xl px-4 text-center sm:px-6">
        <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.22em] text-white/85">
          <span className="size-1.5 rounded-full bg-[var(--gold)]" />
          Start a conversation
        </span>
        <h2 className="mt-5 text-balance text-3xl font-bold tracking-tight sm:text-[2.4rem]">
          Have a question? Start with a short WhatsApp message.
        </h2>
        <p className="mx-auto mt-5 max-w-xl text-primary-foreground/75">
          Share your funding, banking or financial requirement in a few lines. An advisor will
          respond during working hours with guidance tailored to your situation.
        </p>
        <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <a
            href={waLink()}
            target="_blank"
            rel="noreferrer"
            onClick={() => {
              trackContact({ content_name: "Banner WhatsApp" });
              trackAdsConversion("lead", { content_name: "Banner WhatsApp" });
            }}
          >
            <Button
              size="lg"
              className="h-12 px-6 bg-[var(--whatsapp)] text-[var(--whatsapp-foreground)] hover:bg-[var(--whatsapp)]/90"
            >
              <MessageCircle /> Chat on WhatsApp
            </Button>
          </a>
          <a
            href={`tel:+91${PHONE}`}
            onClick={() => {
              trackContact({ content_name: "Banner Call" });
              trackAdsConversion("lead", { content_name: "Banner Call" });
            }}
          >
            <Button
              size="lg"
              variant="outline"
              className="h-12 border-primary-foreground/30 bg-transparent px-6 text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
            >
              <Phone /> +91 {PHONE}
            </Button>
          </a>
        </div>
      </div>
    </section>
  );
}
