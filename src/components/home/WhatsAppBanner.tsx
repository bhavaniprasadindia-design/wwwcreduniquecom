import { MessageCircle, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PHONE, waLink } from "@/lib/contact";

export function WhatsAppBanner() {
  return (
    <section className="bg-primary py-20 text-primary-foreground">
      <div className="mx-auto max-w-3xl px-4 text-center sm:px-6">
        <h2 className="text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
          Have a question? Start with a short WhatsApp message.
        </h2>
        <p className="mx-auto mt-5 max-w-xl text-primary-foreground/70">
          Share your requirement in a few lines. An advisor will respond during working hours —
          no obligation, no follow-up calls unless you ask.
        </p>
        <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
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
              className="h-12 border-primary-foreground/25 bg-transparent px-6 text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
            >
              <Phone /> +91 {PHONE}
            </Button>
          </a>
        </div>
      </div>
    </section>
  );
}
