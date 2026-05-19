import { CalendarCheck, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { waLink } from "@/lib/contact";

export function Hero() {
  return (
    <section className="border-b border-border bg-background">
      <div className="mx-auto max-w-4xl px-4 py-20 sm:px-6 sm:py-28">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">
          Strategic Loan Guidance
        </p>

        <h1 className="mt-5 text-balance text-4xl font-semibold leading-[1.1] tracking-tight text-primary sm:text-5xl md:text-[3.25rem]">
          Considered loan guidance for businesses and professionals.
        </h1>
        <p className="mt-6 max-w-2xl text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg">
          We help you understand your options, prepare the right documents, and coordinate with the
          appropriate lender — at your pace, without pressure.
        </p>

        <div className="mt-10 flex flex-col gap-3 sm:flex-row">
          <a href={waLink()} target="_blank" rel="noreferrer">
            <Button
              size="lg"
              className="h-12 w-full px-6 bg-[var(--whatsapp)] text-[var(--whatsapp-foreground)] hover:bg-[var(--whatsapp)]/90 sm:w-auto"
            >
              <MessageCircle /> Talk on WhatsApp
            </Button>
          </a>
          <a href={waLink("Hi CredUnique, I'd like to book a consultation.")} target="_blank" rel="noreferrer">
            <Button size="lg" variant="outline" className="h-12 w-full px-6 sm:w-auto">
              <CalendarCheck /> Book Consultation
            </Button>
          </a>
        </div>

        <div className="mt-10 flex flex-wrap gap-x-8 gap-y-2 text-xs uppercase tracking-[0.16em] text-muted-foreground">
          <span>Transparent process</span>
          <span>Personal advisor</span>
          <span>Professional support</span>
        </div>
      </div>
    </section>
  );
}
