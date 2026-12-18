import { Link } from "@tanstack/react-router";
import {
  ArrowUpRight,
  Banknote,
  Building2,
  FileText,
  Landmark,
  ShieldCheck,
  TrendingUp,
  User,
} from "lucide-react";

const services = [
  {
    icon: User,
    title: "Individual Funding Solutions",
    desc: "Personal, home, education, vehicle and property-backed funding guidance.",
    to: "/services",
  },
  {
    icon: Building2,
    title: "Business Funding Solutions",
    desc: "Business loans, MSME funding, machinery finance and working capital support.",
    to: "/business-loan-consultant-hyderabad",
  },
  {
    icon: Landmark,
    title: "Business Banking Solutions",
    desc: "Cash Credit (CC), Overdraft (OD), Invoice Financing, Trade Finance, BG and LC guidance.",
    to: "/business-banking-solutions",
  },
  {
    icon: TrendingUp,
    title: "Growth & Expansion Funding",
    desc: "Project finance, builder funding, industrial expansion and growth planning.",
    to: "/services",
  },
  {
    icon: Banknote,
    title: "Banking & Financial Advisory",
    desc: "Funding readiness assessments, financial evaluation and lender coordination.",
    to: "/services",
  },
  {
    icon: FileText,
    title: "Documentation & Structuring Support",
    desc: "Professional documentation review, proposal preparation and submission support.",
    to: "/contact",
  },
  {
    icon: ShieldCheck,
    title: "Credit Resolution & Funding Readiness",
    desc: "Helping individuals and businesses understand credit challenges, improve funding readiness and explore future funding through structured guidance.",
    to: "/credit-resolution-funding-readiness",
  },
] as const;

export function Services() {
  return (
    <section className="border-b border-border bg-background py-20 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-accent">What we do</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-primary sm:text-[2.4rem]">
            What we help you with
          </h2>
          <p className="mt-4 text-muted-foreground">
            Every engagement starts with understanding your requirement, evaluating suitability and
            identifying appropriate funding, banking or advisory solutions before discussing lenders
            or documentation.
          </p>
        </div>

        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {services.map(({ icon: Icon, title, desc, to }) => (
            <Link
              key={title}
              to={to}
              className="group relative block overflow-hidden rounded-2xl border border-border bg-card p-7 transition-all duration-300 hover:-translate-y-1 hover:border-accent/60"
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
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
