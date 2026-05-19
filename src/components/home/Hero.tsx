import { ArrowRight, BadgeCheck, FileCheck2, MessageCircle, ShieldCheck, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { waLink } from "@/lib/contact";

export function Hero() {
  return (
    <section className="relative overflow-hidden border-b border-border text-primary-foreground">
      {/* Deep navy backdrop */}
      <div className="absolute inset-0 -z-10" style={{ background: "var(--gradient-hero)" }} aria-hidden />
      {/* Engineered grid */}
      <div
        className="absolute inset-0 -z-10 opacity-[0.08]"
        style={{
          backgroundImage:
            "linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)",
          backgroundSize: "64px 64px",
          maskImage: "radial-gradient(75% 60% at 50% 40%, black, transparent)",
        }}
        aria-hidden
      />
      {/* Royal blue glow */}
      <div
        className="pointer-events-none absolute -right-32 -top-40 -z-10 h-[34rem] w-[34rem] rounded-full blur-3xl"
        style={{ background: "radial-gradient(circle, rgba(37,99,235,0.55), transparent 70%)" }}
        aria-hidden
      />
      <div
        className="pointer-events-none absolute -bottom-32 -left-24 -z-10 h-[22rem] w-[22rem] rounded-full blur-3xl"
        style={{ background: "radial-gradient(circle, rgba(200,169,107,0.18), transparent 70%)" }}
        aria-hidden
      />

      <div className="mx-auto grid max-w-6xl items-center gap-14 px-4 py-20 sm:px-6 sm:py-24 lg:grid-cols-12 lg:gap-10 lg:py-28">
        <div className="lg:col-span-7">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.22em] text-white/85 backdrop-blur">
            <span className="size-1.5 rounded-full bg-[var(--gold)]" />
            Strategic Loan Guidance
          </span>

          <h1 className="mt-6 text-balance text-4xl font-bold leading-[1.05] tracking-tight text-white sm:text-5xl md:text-[3.4rem]">
            Strategic financial guidance for{" "}
            <span className="bg-gradient-to-r from-white via-white to-[#9CC2FF] bg-clip-text text-transparent">
              individuals & businesses.
            </span>
          </h1>

          <p className="mt-6 max-w-xl text-pretty text-base leading-relaxed text-white/80 sm:text-lg">
            Customized loan solutions, banking guidance, and structured financial support designed
            for practical approvals and long-term growth.
          </p>

          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <a href={waLink()} target="_blank" rel="noreferrer">
              <Button
                size="lg"
                className="h-12 w-full px-6 bg-[var(--whatsapp)] text-[var(--whatsapp-foreground)] shadow-lg shadow-black/25 hover:bg-[var(--whatsapp)]/90 sm:w-auto"
              >
                <MessageCircle /> Talk on WhatsApp
              </Button>
            </a>
            <a href="/services">
              <Button
                size="lg"
                variant="outline"
                className="h-12 w-full border-white/25 bg-white/[0.06] px-6 text-white backdrop-blur hover:bg-white/[0.12] hover:text-white sm:w-auto"
              >
                Explore Services <ArrowRight />
              </Button>
            </a>
          </div>

          <ul className="mt-10 grid grid-cols-2 gap-x-6 gap-y-3 text-sm text-white/80 sm:grid-cols-4 sm:text-[13px]">
            {[
              "Structured Consultation",
              "Documentation Support",
              "Banking Guidance",
              "Professional Coordination",
            ].map((t) => (
              <li key={t} className="flex items-center gap-2">
                <BadgeCheck className="size-4 shrink-0 text-[var(--gold)]" />
                <span>{t}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Right: fintech dashboard mockup */}
        <div className="relative lg:col-span-5">
          <DashboardMock />
        </div>
      </div>
    </section>
  );
}

function DashboardMock() {
  return (
    <div className="relative mx-auto w-full max-w-md lg:max-w-none">
      {/* Card */}
      <div
        className="relative rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.08] to-white/[0.03] p-5 backdrop-blur-xl"
        style={{ boxShadow: "0 30px 80px -30px rgba(0,0,0,0.55), 0 1px 0 rgba(255,255,255,0.08) inset" }}
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex items-center gap-2">
            <div className="flex size-8 items-center justify-center rounded-lg bg-[var(--accent)]/20 text-[#9CC2FF]">
              <TrendingUp className="size-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-white">Loan Overview</p>
              <p className="text-[10px] uppercase tracking-wider text-white/50">Live status</p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#16A34A]/15 px-2 py-0.5 text-[10px] font-medium text-[#86EFAC]">
            <span className="size-1.5 rounded-full bg-[#22C55E]" />
            Approved
          </span>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-3">
          <Stat label="Sanction" value="₹ 75L" />
          <Stat label="Tenure" value="84 mo" />
          <Stat label="ROI" value="9.2%" accent />
        </div>

        {/* Pipeline */}
        <div className="mt-5 space-y-2.5">
          {[
            { l: "Profile Evaluation", v: 100 },
            { l: "Documentation", v: 100 },
            { l: "Bank Coordination", v: 72 },
            { l: "Disbursal", v: 30 },
          ].map((row) => (
            <div key={row.l}>
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-white/75">{row.l}</span>
                <span className="font-medium text-white/85">{row.v}%</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${row.v}%`,
                    background:
                      row.v === 100
                        ? "linear-gradient(90deg,#22C55E,#16A34A)"
                        : "linear-gradient(90deg,#2563EB,#60A5FA)",
                  }}
                />
              </div>
            </div>
          ))}
        </div>

        <div className="mt-5 flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] p-3">
          <ShieldCheck className="size-4 text-[var(--gold)]" />
          <p className="text-[11px] leading-snug text-white/75">
            Advisor-assisted process · Transparent at every step
          </p>
        </div>
      </div>

      {/* Floating chip top-right */}
      <div
        className="absolute -right-3 -top-3 hidden items-center gap-2 rounded-xl border border-white/12 bg-[#0B1B34]/90 px-3 py-2 backdrop-blur sm:flex"
        style={{ boxShadow: "0 10px 30px -10px rgba(0,0,0,0.5)" }}
      >
        <FileCheck2 className="size-4 text-[#9CC2FF]" />
        <span className="text-[11px] font-medium text-white">Docs verified</span>
      </div>

      {/* Floating chip bottom-left */}
      <div
        className="absolute -left-4 -bottom-4 hidden items-center gap-2 rounded-xl border border-white/12 bg-[#0B1B34]/90 px-3 py-2 backdrop-blur sm:flex"
        style={{ boxShadow: "0 10px 30px -10px rgba(0,0,0,0.5)" }}
      >
        <span className="flex size-2 rounded-full bg-[#22C55E]" />
        <span className="text-[11px] font-medium text-white">Lender matched</span>
      </div>
    </div>
  );
}

function Stat({ label, value, accent = false }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.04] p-3">
      <p className="text-[10px] uppercase tracking-wider text-white/55">{label}</p>
      <p className={`mt-1 text-base font-semibold ${accent ? "text-[var(--gold)]" : "text-white"}`}>
        {value}
      </p>
    </div>
  );
}
