import { CalendarCheck, FileCheck2, MessageCircle, ShieldCheck, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { waLink } from "@/lib/contact";

export function Hero() {
  return (
    <section className="relative overflow-hidden border-b border-border text-primary-foreground">
      {/* Premium navy gradient backdrop */}
      <div
        className="absolute inset-0 -z-10"
        style={{ background: "var(--gradient-hero)" }}
        aria-hidden
      />
      {/* Soft grid texture */}
      <div
        className="absolute inset-0 -z-10 opacity-[0.07]"
        style={{
          backgroundImage:
            "linear-gradient(to right, white 1px, transparent 1px), linear-gradient(to bottom, white 1px, transparent 1px)",
          backgroundSize: "56px 56px",
          maskImage: "radial-gradient(80% 60% at 50% 40%, black, transparent)",
        }}
        aria-hidden
      />
      {/* Subtle glow */}
      <div
        className="pointer-events-none absolute -right-32 -top-32 -z-10 h-[28rem] w-[28rem] rounded-full blur-3xl"
        style={{ background: "radial-gradient(circle, oklch(0.55 0.18 255 / 0.45), transparent 70%)" }}
        aria-hidden
      />

      <div className="mx-auto grid max-w-6xl gap-12 px-4 py-20 sm:px-6 sm:py-28 lg:grid-cols-12 lg:gap-10 lg:py-32">
        <div className="lg:col-span-7">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-medium uppercase tracking-[0.22em] text-white/80 backdrop-blur">
            <Sparkles className="size-3.5 text-[var(--gold)]" />
            Strategic Financial Guidance
          </span>

          <h1 className="mt-6 text-balance text-4xl font-semibold leading-[1.08] tracking-tight text-white sm:text-5xl md:text-[3.5rem]">
            Guidance across the loans that{" "}
            <span className="bg-gradient-to-r from-white via-white to-[var(--gold)] bg-clip-text text-transparent">
              matter most.
            </span>
          </h1>

          <p className="mt-6 max-w-xl text-pretty text-base leading-relaxed text-white/75 sm:text-lg">
            Structured loan consulting for businesses and professionals — from clear documentation
            to the right banking coordination, at your pace and without pressure.
          </p>

          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <a href={waLink()} target="_blank" rel="noreferrer">
              <Button
                size="lg"
                className="h-12 w-full px-6 bg-[var(--whatsapp)] text-[var(--whatsapp-foreground)] shadow-lg shadow-black/20 hover:bg-[var(--whatsapp)]/90 sm:w-auto"
              >
                <MessageCircle /> Talk on WhatsApp
              </Button>
            </a>
            <a href={waLink("Hi CredUnique, I'd like to book a consultation.")} target="_blank" rel="noreferrer">
              <Button
                size="lg"
                variant="outline"
                className="h-12 w-full border-white/25 bg-white/5 px-6 text-white backdrop-blur hover:bg-white/10 hover:text-white sm:w-auto"
              >
                <CalendarCheck /> Book Consultation
              </Button>
            </a>
          </div>

          <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-2 text-[11px] uppercase tracking-[0.18em] text-white/55">
            <span>Transparent process</span>
            <span className="h-1 w-1 rounded-full bg-[var(--gold)]/70" />
            <span>Personal advisor</span>
            <span className="h-1 w-1 rounded-full bg-[var(--gold)]/70" />
            <span>Professional support</span>
          </div>
        </div>

        {/* Floating premium info cards */}
        <div className="relative lg:col-span-5">
          <div className="relative mx-auto max-w-sm lg:max-w-none">
            <FloatingCard className="ml-auto w-[88%] sm:w-[72%]" icon={<ShieldCheck className="size-5" />} title="Trusted Guidance" desc="Advisor-first approach, no pushy sales." accent />
            <FloatingCard className="mt-4 w-[88%] sm:w-[80%]" icon={<FileCheck2 className="size-5" />} title="Documentation Support" desc="Reviewed, organised, ready for the bank." />
            <FloatingCard className="ml-auto mt-4 w-[88%] sm:w-[70%]" icon={<CalendarCheck className="size-5" />} title="Banking Coordination" desc="End-to-end follow-up until disbursal." />
          </div>
        </div>
      </div>
    </section>
  );
}

function FloatingCard({
  icon,
  title,
  desc,
  className = "",
  accent = false,
}: {
  icon: React.ReactNode;
  title: string;
  desc: string;
  className?: string;
  accent?: boolean;
}) {
  return (
    <div
      className={`relative rounded-2xl border border-white/12 bg-white/[0.06] p-5 backdrop-blur-md ${className}`}
      style={{ boxShadow: "0 12px 40px -12px rgba(0,0,0,0.5)" }}
    >
      <div className="flex items-start gap-3">
        <div
          className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${accent ? "bg-[var(--gold)]/15 text-[var(--gold)]" : "bg-white/10 text-white"}`}
        >
          {icon}
        </div>
        <div>
          <p className="text-sm font-semibold text-white">{title}</p>
          <p className="mt-1 text-xs leading-relaxed text-white/65">{desc}</p>
        </div>
      </div>
    </div>
  );
}
