import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Banknote,
  Building2,
  Compass,
  FileText,
  Handshake,
  Headphones,
  Landmark,
  ListChecks,
  MapPin,
  MessageCircle,
  Phone,
  Receipt,
  ShieldCheck,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import { Header } from "@/components/layout/Header";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { Footer } from "@/components/layout/Footer";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { PageHero } from "@/components/common/PageHero";
import { CreditResolutionCallout } from "@/components/common/CreditResolutionCallout";
import { MAPS_URL, OFFICE_ADDRESS_LINES, PHONE, PHONE_DISPLAY, waLink } from "@/lib/contact";

const CANONICAL = "https://www.credunique.com/business-banking-solutions";

const faqs = [
  {
    q: "What are Business Banking Solutions?",
    a: "Business banking solutions are structured banking facilities that help businesses manage working capital, cash flow, trade transactions and operational liquidity. CredUnique offers guidance, documentation support and lender coordination across these facilities.",
  },
  {
    q: "Is CredUnique a bank or NBFC?",
    a: "No. CredUnique is an independent financial consultancy and advisory platform. We help businesses understand banking facilities, prepare documentation, assess readiness and coordinate with lending institutions.",
  },
  {
    q: "What is the difference between a Business Loan and a Cash Credit (CC) facility?",
    a: "A Business Loan is typically sanctioned as a fixed amount with repayment over a defined tenure. A Cash Credit facility supports ongoing working capital requirements and allows businesses to draw funds within an approved limit as needed.",
  },
  {
    q: "What is an Overdraft (OD) facility?",
    a: "An Overdraft facility allows eligible businesses to access funds beyond the available account balance up to an approved limit, helping manage short-term cash flow and operational requirements.",
  },
  {
    q: "What is a Line Overdraft (LOD)?",
    a: "A Line Overdraft provides flexible access to sanctioned funds based on approved limits and agreed banking terms, helping businesses manage operational liquidity through changing cycles.",
  },
  {
    q: "Can CredUnique assist with Cash Credit and Overdraft facilities?",
    a: "Yes. CredUnique helps eligible businesses understand facility requirements, documentation expectations and available lender options for working capital facilities.",
  },
  {
    q: "What is Invoice Financing?",
    a: "Invoice financing allows businesses to unlock working capital against eligible invoices or receivables instead of waiting for payment cycles to complete.",
  },
  {
    q: "Can CredUnique assist with Purchase Invoice and Sales Invoice Funding?",
    a: "Yes. We assist businesses in understanding financing options linked to procurement, receivables and operational cash-flow requirements.",
  },
  {
    q: "What is Trade Finance?",
    a: "Trade finance refers to banking facilities that support procurement, supplier payments, imports, exports and working capital management across business transactions.",
  },
  {
    q: "Can CredUnique assist with Bank Guarantees (BG) and Letters of Credit (LC)?",
    a: "Yes. We help businesses understand eligibility, documentation requirements and lender processes related to BG and LC facilities.",
  },
  {
    q: "What is Working Capital Finance?",
    a: "Working capital finance helps businesses manage day-to-day operational expenses such as inventory, supplier payments, salaries and cash-flow requirements.",
  },
  {
    q: "Can CredUnique assist with Term Loans for business?",
    a: "Yes. We help eligible businesses understand term loan structuring, documentation expectations and suitable lender options based on the requirement.",
  },
  {
    q: "Do you assist MSMEs and small business owners?",
    a: "Yes. CredUnique supports micro, small and medium enterprises with funding readiness, banking facility guidance, documentation support and lender coordination.",
  },
  {
    q: "Do you assist traders, manufacturers and contractors?",
    a: "Yes. We support traders, manufacturers, contractors, builders and growing enterprises with working capital, trade finance and banking facility guidance suited to their operations.",
  },
  {
    q: "What documents are usually required for business banking facilities?",
    a: "Documentation varies by facility and lender. Common documents may include identity and address proof, bank statements, GST records, financial statements, business registration and transaction-related documents.",
  },
  {
    q: "Does CredUnique guarantee approval of banking facilities?",
    a: "No. Approval is solely at the discretion of the respective bank, NBFC or financial institution. CredUnique focuses on improving readiness, documentation quality and lender alignment.",
  },
  {
    q: "How does CredUnique improve my banking facility readiness?",
    a: "We review documentation, financial profile and facility requirements to help identify gaps and prepare a clearer proposal before approaching financial institutions.",
  },
  {
    q: "Do you only assist businesses in Hyderabad?",
    a: "No. While office consultations are available in Hyderabad, CredUnique supports eligible businesses across India depending on the requirement and lender availability.",
  },
  {
    q: "Is CredUnique a lending platform?",
    a: "No. CredUnique is an independent financial consultancy and advisory platform. We assist with guidance, documentation support, readiness assessment and lender coordination.",
  },
  {
    q: "Why should I consult CredUnique before approaching a bank?",
    a: "A structured review of your requirement, documentation and funding readiness can help improve clarity, identify gaps and support more informed discussions with financial institutions.",
  },
];

type Solution = {
  slug: string;
  title: string;
  description: string;
  items: string[];
  icon: React.ComponentType<{ className?: string }>;
};

const solutions: Solution[] = [
  {
    slug: "working-capital-facilities",
    title: "Working Capital Facilities",
    description:
      "Banking facilities that support day-to-day operations and seasonal cash-flow requirements.",
    items: [
      "Cash Credit (CC) Facilities",
      "Overdraft (OD) Facilities",
      "Line Overdraft (LOD) Solutions",
      "Working Capital Limits",
      "Drop-Line Overdraft Guidance",
    ],
    icon: Wallet,
  },
  {
    slug: "invoice-receivables-financing",
    title: "Invoice & Receivables Financing",
    description:
      "Unlock working capital against eligible invoices and receivables instead of waiting for payment cycles.",
    items: [
      "Sales Invoice Discounting",
      "Purchase Invoice Financing",
      "Receivables-Based Funding",
      "Channel & Vendor Finance Guidance",
    ],
    icon: Receipt,
  },
  {
    slug: "trade-finance-solutions",
    title: "Trade Finance Solutions",
    description:
      "Facilities that support procurement, supplier payments, imports and exports across trade transactions.",
    items: [
      "Bank Guarantee (BG) Assistance",
      "Letter of Credit (LC) Assistance",
      "Import & Export Finance Guidance",
      "Supplier & Buyer Credit Support",
    ],
    icon: Landmark,
  },
  {
    slug: "term-structured-funding",
    title: "Term & Structured Funding",
    description:
      "Structured funding aligned to business expansion, asset acquisition and operational continuity.",
    items: [
      "Business Term Loans",
      "Machinery & Equipment Finance",
      "Loan Structuring Guidance",
      "Facility Renewal & Enhancement Support",
    ],
    icon: TrendingUp,
  },
  {
    slug: "banking-advisory-coordination",
    title: "Banking Advisory & Coordination",
    description:
      "Advisory support to evaluate facilities, prepare documentation and coordinate with financial institutions.",
    items: [
      "Funding Readiness Assessment",
      "Documentation Review",
      "Proposal Preparation Support",
      "Lender Coordination",
      "Banking Consultation",
    ],
    icon: Compass,
  },
];

const whyItems = [
  {
    icon: Compass,
    title: "Advisory-Led Approach",
    desc: "Requirement-focused banking guidance instead of product pushing.",
  },
  {
    icon: Landmark,
    title: "Business Banking Understanding",
    desc: "Support across working capital, trade finance and operational banking facilities.",
  },
  {
    icon: FileText,
    title: "Structured Documentation Support",
    desc: "Helping businesses improve readiness before approaching lenders.",
  },
  {
    icon: Handshake,
    title: "Relationship-Based Service",
    desc: "Long-term support beyond sanctions and disbursals.",
  },
  {
    icon: ListChecks,
    title: "Practical Financial Guidance",
    desc: "Real-world advice based on business profile, requirement and suitability.",
  },
  {
    icon: Headphones,
    title: "Single Point Coordination",
    desc: "One trusted advisor throughout the banking facility journey.",
  },
];

const segments = [
  "MSMEs",
  "Business Owners",
  "Traders & Distributors",
  "Manufacturers",
  "Contractors",
  "Builders & Developers",
  "Importers & Exporters",
  "Service Businesses",
  "Professionals",
  "Growing Enterprises",
];

function bankingWaLink(title: string) {
  return waLink(`Hello CredUnique, I would like guidance on ${title}.`);
}

export const Route = createFileRoute("/business-banking-solutions")({
  head: () => ({
    meta: [
      {
        title: "Business Banking Solutions Hyderabad | CredUnique",
      },
      {
        name: "description",
        content:
          "CredUnique offers advisory-led business banking guidance across Cash Credit, Overdraft, invoice financing, trade finance, BG, LC and working capital facilities for MSMEs and growing enterprises.",
      },
      {
        property: "og:title",
        content: "Business Banking Solutions — CredUnique",
      },
      {
        property: "og:description",
        content:
          "Advisory-led business banking guidance across working capital, invoice financing, trade finance and structured funding for MSMEs, traders, manufacturers and enterprises.",
      },
      { property: "og:url", content: CANONICAL },
    ],
    links: [{ rel: "canonical", href: CANONICAL }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "Service",
          name: "Business Banking Solutions",
          serviceType: "Business banking guidance and advisory",
          provider: {
            "@type": "Organization",
            name: "CredUnique",
            url: "https://www.credunique.com/",
          },
          areaServed: "IN",
          url: CANONICAL,
          hasOfferCatalog: {
            "@type": "OfferCatalog",
            name: "Business Banking Solutions",
            itemListElement: solutions.map((s) => ({
              "@type": "Offer",
              itemOffered: { "@type": "Service", name: s.title },
            })),
          },
        }),
      },
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faqs.map((f) => ({
            "@type": "Question",
            name: f.q,
            acceptedAnswer: { "@type": "Answer", text: f.a },
          })),
        }),
      },
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: "https://www.credunique.com/" },
            {
              "@type": "ListItem",
              position: 2,
              name: "Services",
              item: "https://www.credunique.com/services",
            },
            {
              "@type": "ListItem",
              position: 3,
              name: "Business Banking Solutions",
              item: CANONICAL,
            },
          ],
        }),
      },
    ],
  }),
  component: BusinessBankingPage,
});

function BusinessBankingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <Breadcrumbs
        items={[
          { label: "Home", to: "/" },
          { label: "Services", to: "/services" },
          { label: "Business Banking Solutions" },
        ]}
      />
      <main className="flex-1">
        {/* Hero */}
        <PageHero
          eyebrow="Business Banking Solutions"
          title={<>Business Banking Guidance &amp; Advisory</>}
          description="CredUnique helps MSMEs, business owners, traders, manufacturers, contractors, builders and growing enterprises understand and access structured business banking facilities through a practical, advisory-led approach."
          badges={[
            "Working Capital Facilities",
            "Invoice & Receivables Financing",
            "Trade Finance Solutions",
            "Term & Structured Funding",
            "Banking Advisory & Coordination",
          ]}
        />

        {/* Introduction */}
        <section className="border-b border-border bg-[var(--surface)] py-16 sm:py-20">
          <div className="mx-auto max-w-3xl px-4 sm:px-6">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
              How we work
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
              Structured Banking Guidance for Growing Businesses
            </h2>
            <div className="mt-6 space-y-4 text-muted-foreground">
              <p>
                CredUnique supports businesses in understanding working capital facilities, trade
                finance, invoice financing and structured funding before approaching banks or
                financial institutions.
              </p>
              <p>
                Every engagement begins with understanding the requirement, assessing readiness and
                identifying suitable banking facilities before discussing lenders or documentation.
              </p>
              <p>
                Our advisory-led approach focuses on clarity, practical guidance and long-term
                relationships rather than transactional selling.
              </p>
            </div>
          </div>
        </section>

        {/* Solutions */}
        <section className="border-b border-border bg-background py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="flex items-end justify-between gap-6">
              <div className="max-w-2xl">
                <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                  Banking solutions
                </p>
                <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
                  Guidance across key business banking facilities
                </h2>
              </div>
              <div className="hidden text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground sm:block">
                {solutions.length.toString().padStart(2, "0")} /{" "}
                {solutions.length.toString().padStart(2, "0")}
              </div>
            </div>

            <div className="mt-10 flex flex-col divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card shadow-[0_8px_30px_-12px_rgba(11,27,52,0.18)]">
              {solutions.map((c, idx) => {
                const Icon = c.icon;
                const featured = idx === 0;
                return (
                  <article
                    key={c.slug}
                    className={`group relative grid gap-5 p-5 transition-colors hover:bg-[var(--surface)] sm:p-7 lg:grid-cols-[1.1fr_1.2fr_auto] lg:items-center lg:gap-8 ${
                      featured ? "bg-[var(--surface)]/60" : ""
                    }`}
                  >
                    <span
                      className="pointer-events-none absolute inset-y-0 left-0 w-[3px] scale-y-0 bg-accent transition-transform duration-300 group-hover:scale-y-100"
                      aria-hidden
                    />
                    {/* Left: icon + title + desc */}
                    <div className="flex items-start gap-4">
                      <div
                        className="flex size-11 shrink-0 items-center justify-center rounded-lg text-white shadow-sm"
                        style={{ background: "linear-gradient(135deg, #0B1B34, #2563EB)" }}
                      >
                        <Icon className="size-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-semibold tracking-[0.2em] text-accent">
                            0{idx + 1}
                          </span>
                          {featured && (
                            <span className="rounded-full border border-accent/30 bg-accent/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-accent">
                              Most enquired
                            </span>
                          )}
                        </div>
                        <h3 className="mt-1 text-lg font-semibold tracking-tight text-primary sm:text-xl">
                          {c.title}
                        </h3>
                        <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                          {c.description}
                        </p>
                      </div>
                    </div>

                    {/* Middle: items as compact chips */}
                    <ul className="flex flex-wrap gap-1.5 lg:gap-2">
                      {c.items.map((item) => (
                        <li
                          key={item}
                          className="rounded-md border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground/80"
                        >
                          {item}
                        </li>
                      ))}
                    </ul>

                    {/* Right: CTA */}
                    <div className="flex items-center gap-2 lg:justify-end">
                      <Link
                        to="/contact"
                        search={{ interest: "business-banking-solutions" }}
                        className="flex-1 lg:flex-none"
                      >
                        <Button className="h-10 w-full px-4 lg:w-auto">
                          Discuss <ArrowRight />
                        </Button>
                      </Link>
                      <a
                        href={bankingWaLink(c.title)}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`WhatsApp about ${c.title}`}
                        className="flex size-10 shrink-0 items-center justify-center rounded-md bg-[var(--whatsapp)] text-[var(--whatsapp-foreground)] transition-colors hover:bg-[var(--whatsapp)]/90"
                      >
                        <MessageCircle className="size-4" />
                      </a>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Why CredUnique */}
        <section className="border-b border-border bg-[var(--surface)] py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                Why CredUnique
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
                Advisory-led banking guidance built on trust
              </h2>
            </div>
            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {whyItems.map(({ icon: Icon, title, desc }) => (
                <div key={title} className="rounded-xl border border-border bg-card p-6">
                  <Icon className="size-5 text-accent" />
                  <h3 className="mt-4 text-base font-semibold text-primary">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Who We Serve */}
        <section className="border-b border-border bg-background py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                Who we serve
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
                Who We Serve
              </h2>
              <p className="mt-4 text-muted-foreground">
                CredUnique supports business banking and financial guidance requirements across
                diverse business segments.
              </p>
            </div>
            <ul className="mt-10 flex flex-wrap gap-2.5 sm:gap-3">
              {segments.map((seg) => (
                <li
                  key={seg}
                  className="flex items-center gap-2 rounded-lg border border-border bg-card px-3.5 py-2 text-sm font-medium text-foreground/85 shadow-sm"
                >
                  <Users className="size-4 shrink-0 text-accent" />
                  {seg}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Hyderabad Consultation */}
        <section className="border-b border-border bg-[var(--surface)] py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid gap-10 lg:grid-cols-[1.2fr_1fr] lg:items-start">
              <div className="max-w-2xl">
                <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                  Local consultation
                </p>
                <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
                  Business Banking Guidance in Hyderabad
                </h2>
                <div className="mt-6 space-y-4 text-muted-foreground">
                  <p>
                    CredUnique supports MSMEs, business owners, traders, manufacturers and growing
                    enterprises through structured business banking guidance and advisory support.
                  </p>
                  <p>
                    Consultations are available through WhatsApp, phone, and office appointments at
                    our Ameerpet, Hyderabad office. Office consultation is available by prior
                    appointment, with PAN India guidance where applicable.
                  </p>
                </div>
                <ul className="mt-6 grid gap-3 sm:grid-cols-2">
                  {[
                    "Transparent, advisory-first guidance",
                    "Funding readiness assessment",
                    "Documentation support",
                    "Lender coordination support",
                  ].map((point) => (
                    <li key={point} className="flex items-start gap-2.5 text-sm text-foreground/80">
                      <ShieldCheck className="mt-0.5 size-4 shrink-0 text-accent" />
                      {point}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-2xl border border-border bg-card p-6 shadow-[0_8px_30px_-12px_rgba(11,27,52,0.18)]">
                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 size-5 shrink-0 text-accent" />
                  <address className="not-italic text-sm leading-relaxed text-muted-foreground">
                    {OFFICE_ADDRESS_LINES.map((line) => (
                      <span key={line} className="block">
                        {line}
                      </span>
                    ))}
                  </address>
                </div>
                <div className="mt-6 flex flex-col gap-3">
                  <a
                    href={waLink(
                      "Hello CredUnique, I would like to book a consultation about business banking solutions.",
                    )}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <Button className="h-11 w-full bg-[var(--whatsapp)] text-[var(--whatsapp-foreground)] hover:bg-[var(--whatsapp)]/90">
                      <MessageCircle /> Message on WhatsApp
                    </Button>
                  </a>
                  <a href={`tel:+91${PHONE}`}>
                    <Button variant="outline" className="h-11 w-full">
                      <Phone /> Call {PHONE_DISPLAY}
                    </Button>
                  </a>
                  <a href={MAPS_URL} target="_blank" rel="noreferrer">
                    <Button variant="outline" className="h-11 w-full">
                      <MapPin /> View on Map
                    </Button>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Credit Resolution advisory callout */}
        <CreditResolutionCallout
          heading="Credit Profile & Funding Readiness"
          body="Understanding credit-related challenges is often an important part of preparing for future banking and funding opportunities."
          ctaLabel="View Service"
        />

        {/* Related guidance */}
        <section className="border-b border-border bg-background py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                Related guidance
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
                Explore More Funding Guidance
              </h2>
            </div>
            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {[
                {
                  icon: Building2,
                  title: "Industries We Serve",
                  desc: "Funding and banking guidance tailored to your industry and operations.",
                  to: "/industries-we-serve" as const,
                },
                {
                  icon: Wallet,
                  title: "Working Capital Funding",
                  desc: "OD, CC and cash-flow facilities for day-to-day operations.",
                  to: "/working-capital-funding-hyderabad" as const,
                },
                {
                  icon: Banknote,
                  title: "All Services",
                  desc: "Explore the full range of funding, banking and advisory guidance.",
                  to: "/services" as const,
                },
              ].map(({ icon: Icon, title, desc, to }) => (
                <Link
                  key={title}
                  to={to}
                  className="flex flex-col rounded-xl border border-border bg-card p-6 transition-colors hover:bg-[var(--surface)]"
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
                    View Guidance <ArrowRight className="size-4" />
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="border-b border-border bg-[var(--surface)] py-16 sm:py-20">
          <div className="mx-auto max-w-3xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                Frequently asked questions
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
                Business banking questions, answered
              </h2>
            </div>
            <Accordion type="single" collapsible className="mt-10">
              {faqs.map((f) => (
                <AccordionItem key={f.q} value={f.q}>
                  <AccordionTrigger className="text-base font-semibold text-primary">
                    {f.q}
                  </AccordionTrigger>
                  <AccordionContent className="text-sm leading-relaxed text-muted-foreground">
                    {f.a}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </section>

        {/* WhatsApp CTA */}
        <section className="bg-primary py-20 text-primary-foreground">
          <div className="mx-auto max-w-3xl px-4 text-center sm:px-6">
            <h2 className="text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
              Need Business Banking Guidance?
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-primary-foreground/70">
              Whether you are exploring working capital facilities, invoice financing, trade finance
              or structured funding, CredUnique can help you understand suitable options through
              structured consultation and lender coordination.
            </p>

            <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <a
                href={waLink(
                  "Hello CredUnique, I would like to discuss my business banking requirement.",
                )}
                target="_blank"
                rel="noreferrer"
              >
                <Button
                  size="lg"
                  className="h-12 px-6 bg-[var(--whatsapp)] text-[var(--whatsapp-foreground)] hover:bg-[var(--whatsapp)]/90"
                >
                  <MessageCircle /> Talk on WhatsApp
                </Button>
              </a>
              <Link to="/contact" search={{ interest: "business-banking-solutions" }}>
                <Button
                  size="lg"
                  variant="outline"
                  className="h-12 border-primary-foreground/25 bg-transparent px-6 text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
                >
                  <ShieldCheck /> Schedule a Consultation
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
