import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Award,
  Building2,
  Car,
  Compass,

  FileText,
  GraduationCap,
  Handshake,
  Headphones,
  Home as HomeIcon,
  Landmark,
  ListChecks,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  Stethoscope,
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
import { MAPS_URL, OFFICE_ADDRESS_LINES, PHONE, PHONE_DISPLAY, waLink } from "@/lib/contact";


const faqs = [
  {
    q: "Is CredUnique a bank or NBFC?",
    a: "No. CredUnique is a financial consultation and loan guidance brand. We assist with eligibility understanding, documentation guidance, and lender coordination. Loan approval is always subject to lender policies.",
  },
  {
    q: "Does CredUnique guarantee loan approval?",
    a: "No. Loan approval, sanction amount, interest rate, and processing timeline depend on lender evaluation, applicant profile, documentation, and applicable policies.",
  },
  {
    q: "Can I visit the CredUnique office?",
    a: "Yes. Physical consultation is available at our Ameerpet, Hyderabad office by appointment. Discussions can also begin through WhatsApp or phone.",
  },
  {
    q: "What types of loans does CredUnique assist with?",
    a: "Business loans, working capital funding, loan against property, home loans, professional loans, personal loans, education loans, vehicle loans, equipment finance, and MSME funding.",
  },
  {
    q: "What documents are usually required?",
    a: "Requirements vary by loan type. Common documents include KYC, income proof, bank statements, business documents, property documents where applicable, and existing loan details.",
  },
  {
    q: "Why should I speak to an advisor before applying?",
    a: "Professional guidance can help identify eligibility factors, documentation gaps, suitable lender options, practical timelines, and funding structures before submission.",
  },
];

export const Route = createFileRoute("/services")({

  head: () => ({
    meta: [
      { title: "Services — CredUnique Financial Guidance" },
      {
        name: "description",
        content:
          "Structured consultation and financial guidance across business, professional, property, personal and vehicle loan categories. Advisor-first, no pressure.",
      },
      { property: "og:title", content: "Services — CredUnique" },
      {
        property: "og:description",
        content:
          "Consultation-oriented financial guidance for businesses, professionals and individuals across India.",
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
          itemListElement: [
            "Business & Commercial Funding",
            "Professional Loans",
            "Property & Mortgage Solutions",
            "Personal Financial Solutions",
            "Vehicle & Asset Finance",
          ].map((name, i) => ({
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
    slug: "business-commercial-funding",
    title: "Business & Commercial Funding",
    description: "Working capital, expansion and MSME funding for growing businesses.",
    items: [
      "Business Loans",
      "Working Capital",
      "OD / Cash Credit",
      "Project Funding",
      "MSME Funding",
      "School Funding",
      "Equipment Finance",
    ],
    icon: Building2,
  },
  {
    slug: "professional-loans",
    title: "Professional Loans",
    description: "Structured funding for doctors, CAs and practising professionals.",
    items: ["Doctor Loans", "CA Loans", "Professional Practice Funding"],
    icon: Stethoscope,
  },
  {
    slug: "property-mortgage-solutions",
    title: "Property & Mortgage Solutions",
    description: "Secured funding against residential and commercial property.",
    items: ["Home Loans", "Construction Loans", "Loan Against Property", "Mortgage Loans"],
    icon: HomeIcon,
  },
  {
    slug: "personal-financial-solutions",
    title: "Personal Financial Solutions",
    description: "Personal and education funding with clear eligibility guidance.",
    items: ["Personal Loans", "Education Loans"],
    icon: GraduationCap,
  },
  {
    slug: "vehicle-asset-finance",
    title: "Vehicle & Asset Finance",
    description: "Vehicle, commercial asset and machinery financing solutions.",
    items: ["Vehicle Loans", "Commercial Vehicle Loans", "Machinery Finance"],
    icon: Car,
  },
];

const whyItems = [
  { icon: ListChecks, title: "Structured Guidance", desc: "A clear, step-by-step path from enquiry to disbursal." },
  { icon: MessageCircle, title: "Professional Communication", desc: "Timely, plain-spoken updates at every stage." },
  { icon: Handshake, title: "Relationship-Oriented", desc: "Consultation built around long-term trust, not one-time sales." },
  { icon: FileText, title: "Documentation Clarity", desc: "Help organising the right paperwork so reviews move smoothly." },
  { icon: Headphones, title: "Long-Term Support", desc: "A single advisor stays available beyond disbursal." },
  { icon: Compass, title: "Practical Guidance", desc: "Honest advice grounded in your profile, goals and timelines." },
];

const steps = [
  { n: "01", t: "Requirement Discussion", d: "We listen first — purpose, amount and timelines." },
  { n: "02", t: "Profile Understanding", d: "Eligibility, income and credit profile assessment." },
  { n: "03", t: "Documentation Guidance", d: "Clear checklist and review before submission." },
  { n: "04", t: "Lender Coordination", d: "Right lender match and end-to-end follow-up." },
  { n: "05", t: "Follow-up Support", d: "Ongoing support until disbursal and beyond." },
];

const trustItems = [
  {
    icon: Award,
    title: "8+ Years of Industry Experience",
    desc: "Practical guidance backed by years of experience across business, property, professional, and personal funding requirements.",
  },
  {
    icon: Users,
    title: "5,000+ Clients Assisted",
    desc: "Supported individuals, professionals, business owners, and property owners through various funding and financial consultation requirements.",
  },
  {
    icon: MapPin,
    title: "Office-Based Consultation",
    desc: "Professional discussions available through our Hyderabad office by appointment.",
  },
  {
    icon: Handshake,
    title: "Advisor-Led Process",
    desc: "Requirement-focused consultation without pressure-based selling.",
  },
  {
    icon: FileText,
    title: "Documentation Guidance",
    desc: "Structured assistance before lender submission to help improve file presentation and readiness.",
  },
  {
    icon: Headphones,
    title: "Continued Support",
    desc: "Guidance through lender coordination, processing stages, and post-disbursal support where applicable.",
  },
];

type LandingPath =
  | "/business-loan-consultant-hyderabad"
  | "/loan-against-property-hyderabad"
  | "/working-capital-funding-hyderabad";

type FundingSolution = {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  desc: string;
  slug: string;
  /** When set, the card links to a dedicated SEO landing page. */
  landing?: LandingPath;
};

const fundingSolutions: FundingSolution[] = [
  {
    icon: Building2,
    title: "Business Loans",
    desc: "Growth and expansion funding aligned to your business profile.",
    slug: "business-commercial-funding",
    landing: "/business-loan-consultant-hyderabad",
  },
  {
    icon: Wallet,
    title: "Working Capital Funding",
    desc: "OD, CC and cash-flow facilities for day-to-day operations.",
    slug: "business-commercial-funding",
    landing: "/working-capital-funding-hyderabad",
  },
  {
    icon: HomeIcon,
    title: "Loan Against Property",
    desc: "Secured funding against residential or commercial property.",
    slug: "property-mortgage-solutions",
    landing: "/loan-against-property-hyderabad",
  },
  {
    icon: Stethoscope,
    title: "Professional Loans",
    desc: "Structured funding for doctors, CAs and practising professionals.",
    slug: "professional-loans",
  },
  {
    icon: Landmark,
    title: "Home Loans",
    desc: "Purchase and construction funding with clear eligibility guidance.",
    slug: "property-mortgage-solutions",
  },
  {
    icon: ListChecks,
    title: "MSME Funding",
    desc: "Scheme-aligned funding support for micro, small and medium enterprises.",
    slug: "business-commercial-funding",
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
          title={
            <>
              Financial Guidance Services
              <span className="block text-white/95">for Individuals & Businesses</span>
            </>
          }
          description="Structured consultation and financial guidance solutions for businesses, professionals and individuals."
          badges={[
            "Home & Property Loans",
            "Business Funding",
            "Auto & Personal Loans",
            "Education Finance",
          ]}
        />

        {/* Introduction */}
        <section className="border-b border-border bg-[var(--surface)] py-16 sm:py-20">
          <div className="mx-auto max-w-3xl px-4 sm:px-6">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
              How we work
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
              Consultation across the categories that matter
            </h2>
            <div className="mt-6 space-y-4 text-muted-foreground">
              <p>
                CredUnique offers consultation-oriented support across multiple financial and loan
                categories. Every engagement begins with a conversation — we take time to
                understand your requirement before discussing structure, documentation or lender
                fit.
              </p>
              <p>
                Our approach is relationship-driven and grounded in clear communication. You get a
                single advisor, a structured process and practical guidance tailored to your
                profile.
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
                  Professional guidance across five categories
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
                Consultation built on trust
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
                Why Businesses & Professionals Choose CredUnique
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
                  Loan Guidance & Financial Consultation in Hyderabad
                </h2>
                <div className="mt-6 space-y-4 text-muted-foreground">
                  <p>
                    CredUnique supports business owners, professionals, salaried individuals, and
                    property owners through structured financial consultation and loan guidance.
                  </p>
                  <p>
                    Consultations are available through WhatsApp, phone, and office appointments at
                    our Ameerpet, Hyderabad office. Office consultation is available by prior
                    appointment, with PAN India guidance where applicable.
                  </p>
                </div>
                <ul className="mt-6 grid gap-3 sm:grid-cols-2">
                  {[
                    "Transparent, advisor-first guidance",
                    "Eligibility assessment",
                    "Documentation guidance",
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
              {fundingSolutions.map(({ icon: Icon, title, desc, slug, landing }) => (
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
                          View Guidance <ArrowRight />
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
              Ready for a calm, structured conversation?
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-primary-foreground/70">
              Prefer a structured discussion? Schedule a consultation at our Hyderabad office or
              start with a short WhatsApp message to discuss your requirement.
            </p>

            <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <a
                href={waLink(
                  "Hello CredUnique, I would like to discuss my financial and loan requirement.",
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
              <Link to="/contact" search={{}}>
                <Button
                  size="lg"
                  variant="outline"
                  className="h-12 border-primary-foreground/25 bg-transparent px-6 text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
                >
                  <ShieldCheck /> Contact CredUnique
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
