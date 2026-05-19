import { Building2, Home, MessageSquare, Stethoscope, User, Wallet } from "lucide-react";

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
    icon: Wallet,
    title: "Working Capital",
    desc: "Cash-flow, OD and CC facilities aligned to your operating cycle.",
  },
  {
    icon: User,
    title: "Personal Loans",
    desc: "Salaried and self-employed personal funding with clear eligibility guidance.",
  },
  {
    icon: Stethoscope,
    title: "Professional Loans",
    desc: "Practice and profession-specific funding for doctors, CAs and other professionals.",
  },
  {
    icon: MessageSquare,
    title: "Financial Consultation",
    desc: "Independent advice on structuring, eligibility and documentation — before you apply.",
  },
];

export function Services() {
  return (
    <section className="border-b border-border bg-background py-20 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="max-w-2xl">
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">What we do</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
            Guidance across the loans that matter most
          </h2>
          <p className="mt-4 text-muted-foreground">
            Each engagement starts with understanding your situation — not pushing a product.
          </p>
        </div>

        <div className="mt-12 grid gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-2 lg:grid-cols-3">
          {services.map(({ icon: Icon, title, desc }) => (
            <div key={title} className="bg-card p-7">
              <Icon className="size-5 text-accent" aria-hidden />
              <h3 className="mt-5 text-base font-semibold text-primary">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
