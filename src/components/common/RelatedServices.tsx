import { Link } from "@tanstack/react-router";
import { ArrowRight, Landmark, ShieldCheck, Wallet, Building2, Home as HomeIcon } from "lucide-react";

type RelatedService = {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  desc: string;
  to:
    | "/business-loan-consultant-hyderabad"
    | "/loan-against-property-hyderabad"
    | "/working-capital-funding-hyderabad"
    | "/business-banking-solutions"
    | "/credit-resolution-funding-readiness";
};

const RELATED_SERVICES: RelatedService[] = [
  {
    icon: Building2,
    title: "Business Loans",
    desc: "Advisor-first guidance on business expansion, working capital and MSME funding.",
    to: "/business-loan-consultant-hyderabad",
  },
  {
    icon: HomeIcon,
    title: "Loan Against Property",
    desc: "Secured funding guidance against residential or commercial property.",
    to: "/loan-against-property-hyderabad",
  },
  {
    icon: Wallet,
    title: "Working Capital Finance",
    desc: "OD, CC and cash-flow facility guidance for day-to-day operations.",
    to: "/working-capital-funding-hyderabad",
  },
  {
    icon: Landmark,
    title: "Business Banking Solutions",
    desc: "Cash credit, overdraft, trade finance, BG and LC facility guidance.",
    to: "/business-banking-solutions",
  },
  {
    icon: ShieldCheck,
    title: "Credit Resolution & Funding Readiness",
    desc: "Structured guidance on credit challenges and funding readiness for individuals and businesses.",
    to: "/credit-resolution-funding-readiness",
  },
];

export type RelatedServicesProps = {
  /** Optional eyebrow / heading overrides. */
  eyebrow?: string;
  heading?: string;
  /** Hide a service whose route matches this path (e.g. the current page). */
  excludePath?: string;
};

/**
 * Reusable Related Services grid using the existing CredUnique service-card
 * pattern. Provides crawlable, descriptive internal links across the core
 * funding, banking and credit-readiness pages.
 */
export function RelatedServices({
  eyebrow = "Explore more",
  heading = "Related Services",
  excludePath,
}: RelatedServicesProps) {
  const services = RELATED_SERVICES.filter((s) => s.to !== excludePath);

  return (
    <section className="border-b border-border bg-[var(--surface)] py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="max-w-2xl">
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
            {eyebrow}
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
            {heading}
          </h2>
        </div>
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {services.map(({ icon: Icon, title, desc, to }) => (
            <Link
              key={title}
              to={to}
              className="group flex flex-col rounded-xl border border-border bg-card p-6 transition-all hover:-translate-y-1 hover:border-accent/60 hover:shadow-[0_12px_30px_-12px_rgba(11,27,52,0.25)]"
            >
              <div
                className="flex size-11 items-center justify-center rounded-lg text-white shadow-sm"
                style={{ background: "linear-gradient(135deg, #0B1B34, #2563EB)" }}
              >
                <Icon className="size-5" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-primary">{title}</h3>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">{desc}</p>
              <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-accent">
                View Guidance
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
