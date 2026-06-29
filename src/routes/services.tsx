import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Award,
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
  Rocket,
  ShieldCheck,
  Stethoscope,
  TrendingUp,
  User,
  Users,
  Wallet,
  Home as HomeIcon,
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
import { MAPS_URL, OFFICE_ADDRESS_LINES, PHONE, PHONE_DISPLAY, waLink } from "@/lib/contact";


const faqs = [
  {
    q: "Is CredUnique a bank or NBFC?",
    a: "No. CredUnique is an independent financial consultancy and advisory platform. We help individuals, professionals and businesses understand funding options, prepare documentation, evaluate lender suitability and coordinate with lending institutions.",
  },
  {
    q: "Does CredUnique guarantee loan approval?",
    a: "No. Funding approval is solely at the discretion of the respective bank, NBFC or financial institution. CredUnique focuses on improving funding readiness, documentation quality and lender alignment.",
  },
  {
    q: "Can I visit the CredUnique office?",
    a: "Yes. Consultations are available by appointment. Clients may also connect through WhatsApp, phone and online discussions depending on their requirements.",
  },
  {
    q: "What types of funding solutions does CredUnique assist with?",
    a: "CredUnique assists with individual funding, business loans, working capital finance, business banking facilities, project funding, startup funding readiness and financial advisory requirements.",
  },
  {
    q: "What documents are usually required?",
    a: "Documentation varies based on the funding requirement. Common documents may include identity proof, address proof, income records, bank statements, GST records, financial statements and business-related documents.",
  },
  {
    q: "Why should I speak to an advisor before applying?",
    a: "A structured discussion can help identify suitable funding options, improve documentation readiness and reduce avoidable application errors before approaching lenders.",
  },
  {
    q: "What is the difference between a Business Loan and a Cash Credit (CC) facility?",
    a: "A Business Loan is typically sanctioned as a fixed amount with repayment over a defined tenure. A Cash Credit facility is designed to support ongoing working capital requirements and allows businesses to draw funds within an approved limit.",
  },
  {
    q: "What is an Overdraft (OD) facility?",
    a: "An Overdraft facility allows eligible businesses or individuals to access funds beyond the available account balance up to an approved limit, helping manage short-term cash flow requirements.",
  },
  {
    q: "What is a Line Overdraft (LOD)?",
    a: "A Line Overdraft provides flexible access to sanctioned funds based on approved limits and agreed banking terms, helping businesses manage operational liquidity.",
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
    q: "Can CredUnique assist with Project Finance?",
    a: "Yes. Subject to project viability, documentation and lender evaluation, we assist businesses in exploring project-based funding opportunities.",
  },
  {
    q: "Do you assist real estate builders and developers?",
    a: "Yes. CredUnique supports eligible builders and developers in exploring project funding, construction finance and expansion-related funding requirements.",
  },
  {
    q: "Can startups approach CredUnique?",
    a: "Yes. Startups can approach CredUnique for guidance related to funding readiness, business planning, financial projections and funding preparation.",
  },
  {
    q: "Does CredUnique provide Seed Funding?",
    a: "CredUnique does not directly provide seed funding. We assist startups in becoming investment-ready through planning, documentation preparation, financial projections and funding-readiness support.",
  },
  {
    q: "What is a Funding Readiness Assessment?",
    a: "A Funding Readiness Assessment evaluates documentation, financial profile, business structure and funding preparedness before approaching lenders or investors.",
  },
  {
    q: "Can CredUnique help improve my funding profile before approaching lenders?",
    a: "Yes. We help identify documentation gaps, profile weaknesses and preparation requirements to improve overall funding readiness.",
  },
  {
    q: "Do you only assist customers in Hyderabad?",
    a: "No. While office consultations are available in Hyderabad, CredUnique supports eligible individuals and businesses across India depending on the requirement and lender availability.",
  },
  {
    q: "Who can approach CredUnique for financial guidance?",
    a: "CredUnique supports salaried individuals, professionals, MSMEs, business owners, traders, manufacturers, contractors, builders, educational institutions and startups seeking structured funding and banking guidance.",
  },
  {
    q: "What is Working Capital Finance?",
    a: "Working capital finance helps businesses manage day-to-day operational expenses such as inventory, supplier payments, salaries and cash-flow requirements.",
  },
  {
    q: "What is MSME Funding?",
    a: "MSME funding refers to financial solutions designed for micro, small and medium enterprises to support growth, operations and expansion.",
  },
  {
    q: "Can CredUnique assist with Machinery and Equipment Finance?",
    a: "Yes. We help eligible businesses explore financing solutions for machinery purchases, equipment acquisition and operational expansion.",
  },
  {
    q: "How does CredUnique support business owners?",
    a: "CredUnique provides funding guidance, banking solution discussions, documentation support, lender coordination and financial advisory assistance tailored to business requirements.",
  },
  {
    q: "What industries does CredUnique support?",
    a: "We work with professionals, traders, manufacturers, contractors, builders, educational institutions, service businesses, startups and MSMEs across various sectors.",
  },
];

const categoryNames = [
  "Individual Funding Solutions",
  "Business Funding Solutions",
  "Business Banking Solutions",
  "Growth & Expansion Funding",
  "Startup Funding & Investment Readiness",
  "Banking & Financial Advisory",
];

export const Route = createFileRoute("/services")({

  head: () => ({
    meta: [
      { title: "Funding, Banking & Financial Advisory | CredUnique" },
      {
        name: "description",
        content:
          "CredUnique offers advisory-led loan guidance, business banking solutions and financial advisory for individuals, professionals, MSMEs, startups and growing enterprises.",
      },
      { property: "og:title", content: "Funding, Banking & Financial Advisory — CredUnique" },
      {
        property: "og:description",
        content:
          "Strategic loan guidance, business banking solutions and financial advisory through a practical, relationship-driven approach.",
      },
      { property: "og:url", content: "https://www.credunique.com/services" },
    ],
    links: [{ rel: "canonical", href: "https://www.credunique.com/services" }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "ItemList",
          name: "CredUnique Services",
          itemListElement: categoryNames.map((name, i) => ({
            "@type": "Service",
            position: i + 1,
            name,
            provider: {
              "@type": "Organization",
              name: "CredUnique",
              url: "https://www.credunique.com/",
            },
            areaServed: "IN",
          })),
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
    ],

  }),
  component: ServicesPage,
});

type Category = {
  slug: string;
  title: string;
  description: string;
  items: string[];
  icon: React.ComponentType<{ className?: string }>;
};

const categories: Category[] = [
  {
    slug: "individual-funding-solutions",
    title: "Individual Funding Solutions",
    description: "Funding support for personal, family, property and educational requirements.",
    items: [
      "Personal Loans",
      "Home Loans",
      "Construction Loans",
      "Education Loans",
      "Vehicle Loans",
      "Loan Against Property (LAP)",
    ],
    icon: User,
  },
  {
    slug: "business-funding-solutions",
    title: "Business Funding Solutions",
    description:
      "Funding solutions designed to support business growth, expansion and operational requirements.",
    items: [
      "Business Loans",
      "MSME Funding",
      "Working Capital Finance",
      "Equipment Finance",
      "Machinery Finance",
      "Commercial Vehicle Finance",
      "Professional Practice Funding",
      "School & Institution Funding",
    ],
    icon: Building2,
  },
  {
    slug: "business-banking-solutions",
    title: "Business Banking Solutions",
    description:
      "Structured banking facilities that support cash flow management, trade operations and business continuity.",
    items: [
      "Cash Credit (CC) Facilities",
      "Overdraft (OD) Facilities",
      "Line Overdraft Solutions",
      "Purchase Invoice Financing",
      "Sales Invoice Discounting",
      "Trade Finance Support",
      "Bank Guarantee (BG) Assistance",
      "Letter of Credit (LC) Assistance",
      "Term Loan Structuring",
    ],
    icon: Landmark,
  },
  {
    slug: "growth-expansion-funding",
    title: "Growth & Expansion Funding",
    description:
      "Funding solutions for expansion, infrastructure development and large-scale projects.",
    items: [
      "Project Finance",
      "Industrial Expansion Funding",
      "Factory Setup Funding",
      "Real Estate Project Finance",
      "Builder Funding Solutions",
      "Hospitality Project Funding",
      "Healthcare Project Funding",
    ],
    icon: TrendingUp,
  },
  {
    slug: "startup-funding-readiness",
    title: "Startup Funding & Investment Readiness",
    description: "Helping startups become funding-ready through structured planning and preparation.",
    items: [
      "Startup Funding Guidance",
      "Seed Funding Preparation",
      "Investor Readiness Support",
      "Business Plan Assistance",
      "Financial Projection Support",
      "Pitch Deck Guidance",
    ],
    icon: Rocket,
  },
  {
    slug: "banking-financial-advisory",
    title: "Banking & Financial Advisory",
    description: "Strategic guidance to improve funding readiness and banking outcomes.",
    items: [
      "Funding Readiness Assessment",
      "Documentation Review",
      "Financial Profile Evaluation",
      "Banking Consultation",
      "Loan Structuring Guidance",
      "Proposal Preparation Support",
      "Lender Coordination",
    ],
    icon: Compass,
  },
];

const whyItems = [
  {
    icon: Compass,
    title: "Advisory-Led Approach",
    desc: "Requirement-focused guidance instead of product pushing.",
  },
  {
    icon: Landmark,
    title: "Business Banking Understanding",
    desc: "Support across funding, banking facilities and operational finance requirements.",
  },
  {
    icon: FileText,
    title: "Structured Documentation Support",
    desc: "Helping clients improve readiness before approaching lenders.",
  },
  {
    icon: Handshake,
    title: "Relationship-Based Service",
    desc: "Long-term support beyond approvals and disbursals.",
  },
  {
    icon: ListChecks,
    title: "Practical Financial Guidance",
    desc: "Real-world advice based on profile, requirement and funding suitability.",
  },
  {
    icon: Headphones,
    title: "Single Point Coordination",
    desc: "One trusted advisor throughout the funding journey.",
  },
];

const steps = [
  {
    n: "01",
    t: "Requirement Discussion",
    d: "Understanding funding objectives, timelines and business needs.",
  },
  {
    n: "02",
    t: "Profile Assessment",
    d: "Reviewing financial profile, business structure and funding readiness.",
  },
  {
    n: "03",
    t: "Solution Structuring",
    d: "Identifying suitable funding, banking or advisory solutions.",
  },
  {
    n: "04",
    t: "Documentation & Coordination",
    d: "Preparing documentation and coordinating with relevant institutions.",
  },
  {
    n: "05",
    t: "Ongoing Support",
    d: "Assistance through processing, follow-up and post-disbursement guidance.",
  },
];

const trustItems = [
  {
    icon: Award,
    title: "8+ Years of Industry Experience",
    desc: "Practical guidance backed by years of experience across individual funding, business finance, business banking and financial advisory requirements.",
  },
  {
    icon: Users,
    title: "5,000+ Clients Assisted",
    desc: "Supported individuals, professionals, MSMEs, startups and business owners through funding, banking and financial advisory requirements.",
  },
  {
    icon: MapPin,
    title: "Office-Based Consultation",
    desc: "Professional discussions available through our Hyderabad office by appointment.",
  },
  {
    icon: Handshake,
    title: "Advisory-Led Process",
    desc: "Requirement-focused guidance and coordination without pressure-based selling.",
  },
  {
    icon: FileText,
    title: "Documentation Support",
    desc: "Structured assistance to improve funding readiness and file presentation before lender submission.",
  },
  {
    icon: Headphones,
    title: "Continued Support",
    desc: "Guidance through lender coordination, processing stages, and post-disbursal support where applicable.",
  },
];

const segments = [
  "Salaried Individuals",
  "Business Owners",
  "MSMEs",
  "Traders & Distributors",
  "Manufacturers",
  "Contractors",
  "Builders & Developers",
  "Professionals",
  "Educational Institutions",
  "Startups & Emerging Businesses",
];

type LandingPath =
  | "/business-loan-consultant-hyderabad"
  | "/loan-against-property-hyderabad"
  | "/working-capital-funding-hyderabad"
  | "/credit-resolution-funding-readiness";

type FundingSolution = {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  desc: string;
  slug: string;
  /** When set, the card links to a dedicated SEO landing page. */
  landing?: LandingPath;
  /** Optional CTA label override for the landing button. */
  cta?: string;
};

const fundingSolutions: FundingSolution[] = [
  {
    icon: Building2,
    title: "Business Loans",
    desc: "Growth and expansion funding aligned to your business profile.",
    slug: "business-funding-solutions",
    landing: "/business-loan-consultant-hyderabad",
  },
  {
    icon: Wallet,
    title: "Working Capital Funding",
    desc: "OD, CC and cash-flow facilities for day-to-day operations.",
    slug: "business-banking-solutions",
    landing: "/working-capital-funding-hyderabad",
  },
  {
    icon: HomeIcon,
    title: "Loan Against Property",
    desc: "Secured funding against residential or commercial property.",
    slug: "individual-funding-solutions",
    landing: "/loan-against-property-hyderabad",
  },
  {
    icon: Stethoscope,
    title: "Professional Loans",
    desc: "Structured funding for doctors, CAs and practising professionals.",
    slug: "business-funding-solutions",
  },
  {
    icon: Landmark,
    title: "Home Loans",
    desc: "Purchase and construction funding with clear eligibility guidance.",
    slug: "individual-funding-solutions",
  },
  {
    icon: ListChecks,
    title: "MSME Funding",
    desc: "Scheme-aligned funding support for micro, small and medium enterprises.",
    slug: "business-funding-solutions",
  },
  {
    icon: ShieldCheck,
    title: "Credit Resolution & Funding Readiness",
    desc: "Structured guidance for individuals and businesses facing credit-related funding challenges, loan rejections, settled accounts, written-off accounts, and funding readiness concerns.",
    slug: "banking-financial-advisory",
    landing: "/credit-resolution-funding-readiness",
    cta: "Explore Service",
  },
];


function categoryWaLink(title: string) {
  return waLink(`Hello CredUnique, I would like guidance on ${title}.`);
}

function categoryContactLink(slug: string) {
  return { to: "/contact" as const, search: { interest: slug } };
}

function ServicesPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "Services" }]} />
      <main className="flex-1">
        {/* Hero */}
        <PageHero
          eyebrow="Our Services"
          title={<>Funding, Banking &amp; Financial Solutions</>}
          description="CredUnique helps individuals, professionals, MSMEs, startups and growing enterprises access structured funding, business banking facilities and financial guidance through a practical, relationship-driven approach."
          badges={[
            "Individual Funding Solutions",
            "Business Funding Solutions",
            "Business Banking Solutions",
            "Growth & Expansion Funding",
            "Startup Funding & Investment Readiness",
            "Banking & Financial Advisory",
          ]}
        />

        {/* Introduction */}
        <section className="border-b border-border bg-[var(--surface)] py-16 sm:py-20">
          <div className="mx-auto max-w-3xl px-4 sm:px-6">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
              How we work
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
              Strategic Financial Guidance Across Multiple Funding Categories
            </h2>
            <div className="mt-6 space-y-4 text-muted-foreground">
              <p>
                CredUnique supports individuals, professionals, business owners, MSMEs, startups and
                growing enterprises through structured funding guidance, banking solutions and
                financial advisory support.
              </p>
              <p>
                Every engagement begins with understanding the requirement, assessing readiness and
                identifying suitable funding or banking solutions before discussing lenders or
                documentation.
              </p>
              <p>
                Our advisory-led approach focuses on clarity, practical guidance and long-term
                relationships rather than transactional selling.
              </p>
            </div>
          </div>
        </section>

        {/* Categories */}
        <section className="border-b border-border bg-background py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="flex items-end justify-between gap-6">
              <div className="max-w-2xl">
                <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                  Service categories
                </p>
                <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
                  Professional guidance across six categories
                </h2>
              </div>
              <div className="hidden text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground sm:block">
                {categories.length.toString().padStart(2, "0")} / {categories.length.toString().padStart(2, "0")}
              </div>
            </div>

            <div className="mt-10 flex flex-col divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card shadow-[0_8px_30px_-12px_rgba(11,27,52,0.18)]">
              {categories.map((c, idx) => {
                const Icon = c.icon;
                const contactLink = categoryContactLink(c.slug);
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
                        {c.slug === "business-banking-solutions" && (
                          <Link
                            to="/business-banking-solutions"
                            className="mt-2.5 inline-flex items-center gap-1 text-sm font-semibold text-accent transition-colors hover:text-accent/80"
                          >
                            Explore Business Banking Solutions
                            <ArrowRight className="size-3.5" />
                          </Link>
                        )}
                        {c.slug === "business-funding-solutions" && (
                          <Link
                            to="/industries-we-serve"
                            className="mt-2.5 inline-flex items-center gap-1 text-sm font-semibold text-accent transition-colors hover:text-accent/80"
                          >
                            Explore Industries We Serve
                            <ArrowRight className="size-3.5" />
                          </Link>
                        )}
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
                      <Link to={contactLink.to} search={contactLink.search} className="flex-1 lg:flex-none">
                        <Button className="h-10 w-full px-4 lg:w-auto">
                          Discuss <ArrowRight />
                        </Button>
                      </Link>
                      <a
                        href={categoryWaLink(c.title)}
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
                Advisory-led guidance built on trust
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

        {/* Process */}
        <section className="border-b border-border bg-background py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                Our process
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
                A simple, structured engagement
              </h2>
            </div>

            <ol className="mt-12 grid gap-4 md:grid-cols-5">
              {steps.map((s) => (
                <li
                  key={s.n}
                  className="rounded-xl border border-border bg-card p-5"
                >
                  <div className="text-xs font-semibold tracking-[0.2em] text-accent">{s.n}</div>
                  <h3 className="mt-3 text-sm font-semibold text-primary">{s.t}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{s.d}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Trust & Credibility */}
        <section className="border-b border-border bg-[var(--surface)] py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                Trust & credibility
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
                Why Individuals & Businesses Choose CredUnique
              </h2>
            </div>
            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {trustItems.map(({ icon: Icon, title, desc }) => (
                <div key={title} className="rounded-xl border border-border bg-card p-6">
                  <div
                    className="flex size-11 items-center justify-center rounded-lg text-white shadow-sm"
                    style={{ background: "linear-gradient(135deg, #0B1B34, #2563EB)" }}
                  >
                    <Icon className="size-5" />
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-primary">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Hyderabad Consultation */}
        <section className="border-b border-border bg-background py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid gap-10 lg:grid-cols-[1.2fr_1fr] lg:items-start">
              <div className="max-w-2xl">
                <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                  Local consultation
                </p>
                <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
                  Funding, Banking & Financial Advisory in Hyderabad
                </h2>
                <div className="mt-6 space-y-4 text-muted-foreground">
                  <p>
                    CredUnique supports individuals, professionals, business owners, MSMEs and
                    startups through structured funding guidance, business banking solutions and
                    financial advisory support.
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
                      "Hello CredUnique, I would like to book a consultation at your Hyderabad office.",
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

        {/* Explore Our Funding Solutions */}
        <section className="border-b border-border bg-[var(--surface)] py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                Funding solutions
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
                Explore Our Funding Solutions
              </h2>
            </div>
            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {fundingSolutions.map(({ icon: Icon, title, desc, slug, landing, cta }) => (
                <div
                  key={title}
                  className="flex flex-col rounded-xl border border-border bg-card p-6"
                >
                  <div
                    className="flex size-11 items-center justify-center rounded-lg text-white shadow-sm"
                    style={{ background: "linear-gradient(135deg, #0B1B34, #2563EB)" }}
                  >
                    <Icon className="size-5" />
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-primary">{title}</h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">{desc}</p>
                  <div className="mt-5 flex items-center gap-2">
                    {landing ? (
                      <Link to={landing} className="flex-1">
                        <Button className="h-10 w-full px-4">
                          {cta ?? "View Guidance"} <ArrowRight />
                        </Button>
                      </Link>
                    ) : (
                      <Link to="/contact" search={{ interest: slug }} className="flex-1">
                        <Button className="h-10 w-full px-4">
                          Discuss Requirement <ArrowRight />
                        </Button>
                      </Link>
                    )}
                    <a
                      href={categoryWaLink(title)}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`WhatsApp about ${title}`}
                      className="flex size-10 shrink-0 items-center justify-center rounded-md bg-[var(--whatsapp)] text-[var(--whatsapp-foreground)] transition-colors hover:bg-[var(--whatsapp)]/90"
                    >
                      <MessageCircle className="size-4" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-8 rounded-xl border border-border bg-card p-5 sm:flex sm:items-center sm:justify-between sm:gap-6">
              <div>
                <h3 className="text-base font-semibold text-primary">
                  Credit Resolution &amp; Funding Readiness
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                  Facing credit-related funding challenges? Get a confidential profile review and
                  structured guidance to prepare for future funding.
                </p>
              </div>
              <Link
                to="/credit-resolution-funding-readiness"
                className="mt-4 inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-accent sm:mt-0"
              >
                Learn more
                <ArrowRight className="size-4" />
              </Link>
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
                CredUnique supports funding, banking and financial guidance requirements across
                diverse customer segments.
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

        {/* FAQ */}
        <section className="border-b border-border bg-background py-16 sm:py-20">
          <div className="mx-auto max-w-3xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                Frequently asked questions
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
                Questions, answered clearly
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
              Need Funding, Banking or Financial Guidance?
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-primary-foreground/70">
              Whether you are looking for personal funding, business finance, working capital
              solutions, business banking facilities, project funding or financial advisory support,
              CredUnique can help you explore suitable options through structured consultation and
              lender coordination.
            </p>

            <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <a
                href={waLink(
                  "Hello CredUnique, I would like to discuss my funding, banking or financial advisory requirement.",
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
              <Link to="/contact" search={{ interest: undefined }}>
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
