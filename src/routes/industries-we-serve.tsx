import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Banknote,
  Briefcase,
  Building2,
  Boxes,
  Calculator,
  Compass,
  Factory,
  FileText,
  GraduationCap,
  Handshake,
  HardHat,
  Headphones,
  Landmark,
  ListChecks,
  MessageCircle,
  Rocket,
  ShieldCheck,
  Stethoscope,
  Store,
  Truck,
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
import { waLink } from "@/lib/contact";

const CANONICAL = "https://www.credunique.com/industries-we-serve";

type Industry = {
  slug: string;
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
};

const industries: Industry[] = [
  {
    slug: "msmes-small-businesses",
    title: "MSMEs & Small Businesses",
    description: "Business loans, working capital solutions, MSME funding and growth support.",
    icon: Store,
  },
  {
    slug: "traders-distributors",
    title: "Traders & Distributors",
    description:
      "Working capital, invoice financing, cash credit facilities and trade-related banking solutions.",
    icon: Boxes,
  },
  {
    slug: "manufacturers",
    title: "Manufacturers",
    description:
      "Machinery finance, equipment funding, working capital support and expansion planning.",
    icon: Factory,
  },
  {
    slug: "contractors-infrastructure",
    title: "Contractors & Infrastructure Businesses",
    description: "Project-based funding discussions, working capital solutions and banking support.",
    icon: HardHat,
  },
  {
    slug: "builders-real-estate",
    title: "Builders & Real Estate Developers",
    description:
      "Project finance discussions, construction funding and expansion-related requirements.",
    icon: Building2,
  },
  {
    slug: "doctors-healthcare",
    title: "Doctors & Healthcare Professionals",
    description:
      "Professional practice funding, clinic expansion and healthcare infrastructure support.",
    icon: Stethoscope,
  },
  {
    slug: "chartered-accountants-professionals",
    title: "Chartered Accountants & Professionals",
    description: "Professional funding solutions and business growth support.",
    icon: Calculator,
  },
  {
    slug: "schools-educational-institutions",
    title: "Schools & Educational Institutions",
    description:
      "Institutional funding guidance, infrastructure development and expansion planning.",
    icon: GraduationCap,
  },
  {
    slug: "startups-emerging-businesses",
    title: "Startups & Emerging Businesses",
    description: "Funding readiness, business planning and financial preparation guidance.",
    icon: Rocket,
  },
  {
    slug: "transport-logistics",
    title: "Transport & Logistics Businesses",
    description:
      "Commercial vehicle finance, fleet expansion and operational funding discussions.",
    icon: Truck,
  },
];

const whyItems = [
  {
    icon: Compass,
    title: "Better Understanding",
    desc: "Industry-specific requirements often need specialized funding approaches.",
  },
  {
    icon: ListChecks,
    title: "Relevant Guidance",
    desc: "Solutions are aligned to operational realities and business objectives.",
  },
  {
    icon: FileText,
    title: "Documentation Readiness",
    desc: "Industry knowledge helps identify documentation expectations early.",
  },
  {
    icon: Landmark,
    title: "Banking Alignment",
    desc: "Different industries may be better suited to different funding structures.",
  },
  {
    icon: Handshake,
    title: "Long-Term Relationships",
    desc: "Support extends beyond a single transaction.",
  },
  {
    icon: Headphones,
    title: "Practical Financial Discussions",
    desc: "Focused on business outcomes rather than product promotion.",
  },
];

const beneficiaries = [
  "New Businesses",
  "Growing Enterprises",
  "Established Businesses",
  "Professionals",
  "Educational Institutions",
  "Healthcare Operators",
  "Builders",
  "Contractors",
  "Manufacturers",
  "Traders",
];

const faqs = [
  {
    q: "Does CredUnique work only with MSMEs?",
    a: "No. CredUnique supports a wide range of customer segments including MSMEs, traders, manufacturers, professionals, contractors, builders, educational institutions, startups and growing enterprises.",
  },
  {
    q: "Can builders and real estate developers approach CredUnique?",
    a: "Yes. Builders and developers can seek guidance regarding project-related funding discussions, construction finance requirements, working capital needs and expansion planning.",
  },
  {
    q: "Do you assist manufacturing businesses?",
    a: "Yes. Manufacturing businesses can approach CredUnique for guidance related to machinery finance, equipment funding, working capital requirements, expansion planning and business banking solutions.",
  },
  {
    q: "Can startups seek financial guidance from CredUnique?",
    a: "Yes. Startups can approach CredUnique for funding readiness support, financial planning discussions, documentation preparation and business growth guidance.",
  },
  {
    q: "Do you support schools and educational institutions?",
    a: "Yes. Educational institutions can seek guidance regarding infrastructure development, institutional funding discussions and expansion-related financial planning.",
  },
  {
    q: "Can doctors and healthcare professionals approach CredUnique?",
    a: "Yes. Healthcare professionals, clinics and medical establishments can seek guidance regarding professional practice funding, infrastructure expansion and business banking discussions.",
  },
  {
    q: "Do you assist traders and distributors?",
    a: "Yes. Traders and distributors often require working capital solutions, business banking facilities, invoice financing discussions and trade-related financial guidance.",
  },
  {
    q: "Can contractors approach CredUnique?",
    a: "Yes. Contractors and infrastructure-related businesses can seek support regarding working capital requirements, project-related discussions and financial planning.",
  },
  {
    q: "Do you assist transport and logistics businesses?",
    a: "Yes. Transport operators and logistics businesses can explore guidance related to commercial vehicle finance, fleet expansion planning and operational funding requirements.",
  },
  {
    q: "How does industry type affect funding options?",
    a: "Different industries have different operating models, cash-flow cycles and documentation requirements. Industry type often influences the suitability of funding structures and banking facilities.",
  },
  {
    q: "Why is industry-specific financial guidance important?",
    a: "Industry-specific guidance helps businesses understand relevant funding options, banking facilities, documentation expectations and operational considerations before approaching lenders.",
  },
  {
    q: "Can new businesses approach CredUnique?",
    a: "Yes. New businesses can seek guidance regarding funding readiness, documentation planning, financial structuring and growth preparation.",
  },
  {
    q: "Does CredUnique assist established businesses as well?",
    a: "Yes. Established businesses often seek support regarding expansion plans, working capital optimization, banking facilities and strategic funding discussions.",
  },
  {
    q: "What industries commonly require working capital support?",
    a: "Working capital requirements are common among traders, manufacturers, distributors, contractors, service businesses and many growing enterprises.",
  },
  {
    q: "Can professional firms seek guidance from CredUnique?",
    a: "Yes. Chartered Accountants, consultants, architects, engineers and other professionals can seek guidance regarding professional practice funding and business growth requirements.",
  },
  {
    q: "What is the benefit of discussing requirements before approaching a lender?",
    a: "A structured discussion helps identify suitable options, documentation requirements and potential preparation gaps before lender evaluation begins.",
  },
  {
    q: "Does CredUnique provide industry-specific advice?",
    a: "CredUnique provides guidance based on business profile, funding requirements, industry characteristics and available funding or banking solutions.",
  },
  {
    q: "Does CredUnique guarantee approvals?",
    a: "No. Funding and banking approvals are solely at the discretion of the respective bank, NBFC or financial institution. CredUnique focuses on guidance, readiness and lender coordination.",
  },
  {
    q: "Can businesses from outside Hyderabad approach CredUnique?",
    a: "Yes. While CredUnique operates from Hyderabad, eligible businesses and professionals across India may seek guidance depending on their requirements and lender availability.",
  },
  {
    q: "How does CredUnique support businesses across different industries?",
    a: "CredUnique helps businesses understand funding options, evaluate banking solutions, prepare documentation, improve readiness and coordinate with relevant financial institutions.",
  },
];

function industryWaLink(title: string) {
  return waLink(`Hello CredUnique, I would like financial guidance for ${title}.`);
}

export const Route = createFileRoute("/industries-we-serve")({
  head: () => ({
    meta: [
      {
        title: "Industries We Serve | Funding & Business Banking Solutions | CredUnique",
      },
      {
        name: "description",
        content:
          "Funding, business banking and financial guidance for MSMEs, manufacturers, traders, builders, professionals, educational institutions and startups.",
      },
      {
        property: "og:title",
        content: "Industries We Serve — CredUnique",
      },
      {
        property: "og:description",
        content:
          "Industry-specific funding, business banking and financial guidance for MSMEs, manufacturers, traders, builders, professionals, educational institutions and startups.",
      },
      { property: "og:url", content: CANONICAL },
    ],
    links: [{ rel: "canonical", href: CANONICAL }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "ItemList",
          name: "Industries We Serve",
          url: CANONICAL,
          itemListElement: industries.map((ind, i) => ({
            "@type": "ListItem",
            position: i + 1,
            name: ind.title,
            description: ind.description,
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
              name: "Industries We Serve",
              item: CANONICAL,
            },
          ],
        }),
      },
    ],
  }),
  component: IndustriesPage,
});

function IndustriesPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <Breadcrumbs
        items={[
          { label: "Home", to: "/" },
          { label: "Services", to: "/services" },
          { label: "Industries We Serve" },
        ]}
      />
      <main className="flex-1">
        {/* Hero */}
        <PageHero
          eyebrow="Industries We Serve"
          title={<>Funding, Banking &amp; Financial Guidance Across Industries</>}
          description="Every industry has unique funding requirements, banking challenges and growth objectives. CredUnique supports individuals, professionals, MSMEs, business owners and growing enterprises by helping them navigate suitable funding, business banking and financial solutions based on their specific requirements."
          badges={[
            "MSMEs",
            "Manufacturers",
            "Traders",
            "Builders",
            "Professionals",
            "Startups",
          ]}
        >
          <div className="flex flex-col gap-3 sm:flex-row">
            <a
              href={waLink(
                "Hello CredUnique, I would like industry-specific financial guidance.",
              )}
              target="_blank"
              rel="noreferrer"
            >
              <Button
                size="lg"
                className="h-12 w-full px-6 bg-[var(--whatsapp)] text-[var(--whatsapp-foreground)] hover:bg-[var(--whatsapp)]/90 sm:w-auto"
              >
                <MessageCircle /> Talk on WhatsApp
              </Button>
            </a>
            <Link to="/contact" search={{ interest: "industries-we-serve" }}>
              <Button
                size="lg"
                variant="outline"
                className="h-12 w-full border-white/25 bg-transparent px-6 text-white hover:bg-white/10 hover:text-white sm:w-auto"
              >
                <ShieldCheck /> Contact Us
              </Button>
            </Link>
          </div>
        </PageHero>

        {/* Introduction */}
        <section className="border-b border-border bg-[var(--surface)] py-16 sm:py-20">
          <div className="mx-auto max-w-3xl px-4 sm:px-6">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
              How we work
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
              Industry-Specific Financial Guidance
            </h2>
            <div className="mt-6 space-y-4 text-muted-foreground">
              <p>
                Different industries require different approaches to funding, working capital
                management, project finance and banking facilities.
              </p>
              <p>
                A trader may require working capital support, while a manufacturer may need machinery
                finance, and a builder may seek project-based funding.
              </p>
              <p>
                CredUnique helps businesses understand available options, prepare documentation and
                explore suitable funding and banking solutions aligned with their operational
                requirements.
              </p>
            </div>
          </div>
        </section>

        {/* Industry cards */}
        <section className="border-b border-border bg-background py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                Industries
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
                Guidance Tailored to Your Industry
              </h2>
              <p className="mt-4 text-muted-foreground">
                CredUnique supports a broad range of industries with funding, business banking and
                financial guidance aligned to each sector&apos;s operating requirements.
              </p>
            </div>
            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {industries.map((ind) => {
                const Icon = ind.icon;
                return (
                  <article
                    key={ind.slug}
                    className="group flex flex-col rounded-xl border border-border bg-card p-6 transition-colors hover:bg-[var(--surface)]"
                  >
                    <div
                      className="flex size-11 items-center justify-center rounded-lg text-white shadow-sm"
                      style={{ background: "linear-gradient(135deg, #0B1B34, #2563EB)" }}
                    >
                      <Icon className="size-5" />
                    </div>
                    <h3 className="mt-4 text-base font-semibold text-primary">{ind.title}</h3>
                    <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">
                      {ind.description}
                    </p>
                    <a
                      href={industryWaLink(ind.title)}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-accent"
                    >
                      Discuss Requirement <ArrowRight className="size-4" />
                    </a>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Why industry experience matters */}
        <section className="border-b border-border bg-[var(--surface)] py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                Why it matters
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
                Why Industry Experience Matters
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

        {/* Who can benefit */}
        <section className="border-b border-border bg-background py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                Who can benefit
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
                Who Can Benefit
              </h2>
              <p className="mt-4 text-muted-foreground">
                CredUnique supports funding, banking and financial guidance requirements across
                diverse business profiles.
              </p>
            </div>
            <ul className="mt-10 flex flex-wrap gap-2.5 sm:gap-3">
              {beneficiaries.map((seg) => (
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

        {/* Related guidance */}
        <section className="border-b border-border bg-[var(--surface)] py-16 sm:py-20">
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
                  icon: Landmark,
                  title: "Business Banking Solutions",
                  desc: "Working capital, invoice financing, trade finance and structured funding.",
                  to: "/business-banking-solutions" as const,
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
                  className="flex flex-col rounded-xl border border-border bg-card p-6 transition-colors hover:bg-background"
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
        <section className="border-b border-border bg-background py-16 sm:py-20">
          <div className="mx-auto max-w-3xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                Frequently asked questions
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
                Industry questions, answered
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

        {/* Final CTA */}
        <section className="bg-primary py-20 text-primary-foreground">
          <div className="mx-auto max-w-3xl px-4 text-center sm:px-6">
            <h2 className="text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
              Looking for Industry-Specific Financial Guidance?
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-primary-foreground/70">
              Whether you are a trader, manufacturer, contractor, builder, professional, startup or
              educational institution, CredUnique can help you explore suitable funding, banking and
              financial solutions aligned with your requirements.
            </p>

            <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <a
                href={waLink(
                  "Hello CredUnique, I would like to discuss industry-specific financial guidance.",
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
              <Link to="/contact" search={{ interest: "industries-we-serve" }}>
                <Button
                  size="lg"
                  variant="outline"
                  className="h-12 border-primary-foreground/25 bg-transparent px-6 text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
                >
                  <ShieldCheck /> Contact Us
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
