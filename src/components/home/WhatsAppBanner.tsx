import { MessageCircle, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PHONE, waLink } from "@/lib/contact";

export function WhatsAppBanner() {
  return (
    <section className="relative overflow-hidden bg-primary py-16 text-primary-foreground sm:py-20">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-30"
        style={{ background: "var(--gradient-trust)" }}
      />
      <div className="relative mx-auto flex max-w-5xl flex-col items-center gap-6 px-4 text-center sm:px-6">
        <h2 className="text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
          Have a question? Start with a quick WhatsApp chat.
        </h2>
        <p className="max-w-xl text-primary-foreground/75">
          Share your requirement in a few lines. An advisor will respond within working hours — no
          obligation, no pressure.
        </p>
        <div className="flex flex-col items-center gap-3 sm:flex-row">
          <a href={waLink()} target="_blank" rel="noreferrer">
            <Button
              size="lg"
              className="h-12 px-6 bg-[var(--whatsapp)] text-[var(--whatsapp-foreground)] hover:bg-[var(--whatsapp)]/90"
            >
              <MessageCircle /> Chat on WhatsApp
            </Button>
          </a>
          <a href={`tel:+91${PHONE}`}>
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
