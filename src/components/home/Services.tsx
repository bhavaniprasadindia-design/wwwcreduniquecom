import { ArrowUpRight, Briefcase, Building2, FileText, Home, User, Wallet } from "lucide-react";

const services = [
  {
    icon: Building2,
    title: "Business Loans",
    desc: "Growth, expansion and working-purpose funding tailored to your business profile.",
  },
  {
    icon: Home,
    title: "Loan Against Property",
    desc: "Unlock the value of residential or commercial property with structured advice.",
  },
  {
    icon: User,
    title: "Personal Loans",
    desc: "Salaried and self-employed personal funding with clear eligibility guidance.",
  },
  {
    icon: Wallet,
    title: "Working Capital",
    desc: "Cash-flow, OD and CC facilities aligned to your operating cycle.",
  },
  {
    icon: Briefcase,
    title: "Banking Guidance",
    desc: "Independent guidance on structuring, eligibility and lender selection.",
  },
  {
    icon: FileText,
    title: "Documentation Support",
    desc: "Reviewed, organised and submission-ready paperwork — handled end-to-end.",
  },
];

export function Services() {
  return (
    <section className="border-b border-border bg-background py-20 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-accent">What we do</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-primary sm:text-[2.4rem]">
            A complete spectrum of structured financing
          </h2>
          <p className="mt-4 text-muted-foreground">
            Each engagement starts with understanding your situation — not pushing a product.
          </p>
        </div>

        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {services.map(({ icon: Icon, title, desc }) => (
            <div
              key={title}
              className="group relative overflow-hidden rounded-2xl border border-border bg-card p-7 transition-all duration-300 hover:-translate-y-1 hover:border-accent/60"
              style={{ boxShadow: "var(--shadow-card)" }}
            >
              <div
                className="absolute inset-x-0 top-0 h-[3px] opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                style={{ background: "linear-gradient(90deg, var(--color-accent), #60A5FA)" }}
                aria-hidden
              />
              <div className="flex items-start justify-between">
                <div
                  className="flex size-12 items-center justify-center rounded-xl text-white shadow-md"
                  style={{ background: "linear-gradient(135deg, #0B1B34, #2563EB)" }}
                >
                  <Icon className="size-5" aria-hidden />
                </div>
                <ArrowUpRight className="size-5 text-muted-foreground/40 transition-all duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-accent" />
              </div>
              <h3 className="mt-5 text-lg font-semibold text-primary">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
