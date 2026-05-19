import { CalendarCheck, MessageCircle, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { waLink } from "@/lib/contact";

export function Hero() {
  return (
    <section className="relative overflow-hidden border-b border-border bg-[var(--surface)]">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.06]"
        style={{ background: "var(--gradient-trust)" }}
      />
      <div className="relative mx-auto max-w-5xl px-4 py-20 text-center sm:px-6 sm:py-28">
        <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-border bg-background/80 px-3 py-1 text-xs font-medium text-muted-foreground">
          <ShieldCheck className="size-3.5 text-accent" />
          Advisor-first · Not a loan reseller
        </div>

        <h1 className="mt-6 text-balance text-4xl font-semibold tracking-tight text-primary sm:text-5xl md:text-6xl">
          Structured Loan Guidance for Businesses &amp; Professionals
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-pretty text-base text-muted-foreground sm:text-lg">
          We help you understand options, prepare documents, and coordinate with the right lender —
          calmly, transparently, and at your pace.
        </p>

        <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <a href={waLink()} target="_blank" rel="noreferrer">
            <Button
              size="lg"
              className="h-12 px-6 bg-[var(--whatsapp)] text-[var(--whatsapp-foreground)] hover:bg-[var(--whatsapp)]/90"
            >
              <MessageCircle /> Talk on WhatsApp
            </Button>
          </a>
          <a href={waLink("Hi CredUnique, I'd like to book a consultation.")} target="_blank" rel="noreferrer">
            <Button size="lg" variant="outline" className="h-12 px-6">
              <CalendarCheck /> Book Consultation
            </Button>
          </a>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs uppercase tracking-[0.15em] text-muted-foreground">
          <span>Transparent Process</span>
          <span aria-hidden>·</span>
          <span>Personal Advisor</span>
          <span aria-hidden>·</span>
          <span>Professional Support</span>
        </div>
      </div>
    </section>
  );
}
