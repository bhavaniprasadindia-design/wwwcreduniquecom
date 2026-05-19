import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Building2,
  Car,
  Compass,
  FileText,
  GraduationCap,
  Handshake,
  Headphones,
  Home as HomeIcon,
  ListChecks,
  MessageCircle,
  ShieldCheck,
  Stethoscope,
} from "lucide-react";
import { Header } from "@/components/layout/Header";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { Footer } from "@/components/layout/Footer";
import { Button } from "@/components/ui/button";
import { waLink } from "@/lib/contact";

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
    description:
      "Structured funding guidance for businesses seeking operational support, expansion, working capital and commercial growth.",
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
    description:
      "Specialised financial guidance for professionals seeking funding support for practice growth, operational needs and financial planning.",
    items: ["Doctor Loans", "CA Loans", "Professional Practice Funding"],
    icon: Stethoscope,
  },
  {
    slug: "property-mortgage-solutions",
    title: "Property & Mortgage Solutions",
    description:
      "Professional guidance for property-related financial requirements and secured funding solutions.",
    items: ["Home Loans", "Construction Loans", "Loan Against Property", "Mortgage Loans"],
    icon: HomeIcon,
  },
  {
    slug: "personal-financial-solutions",
    title: "Personal Financial Solutions",
    description:
      "Structured consultation support for personal financial requirements and education-related funding needs.",
    items: ["Personal Loans", "Education Loans"],
    icon: GraduationCap,
  },
  {
    slug: "vehicle-asset-finance",
    title: "Vehicle & Asset Finance",
    description:
      "Guidance for vehicle, commercial asset and equipment-related financing requirements.",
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
        <section className="border-b border-border bg-background">
          <div className="mx-auto max-w-4xl px-4 py-20 sm:px-6 sm:py-24">
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">
              Services
            </p>
            <h1 className="mt-5 text-balance text-4xl font-semibold leading-[1.1] tracking-tight text-primary sm:text-5xl">
              Financial Guidance Services
            </h1>
            <p className="mt-6 max-w-2xl text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg">
              Structured consultation and financial guidance solutions for businesses,
              professionals and individuals.
            </p>
          </div>
        </section>

        {/* Introduction */}
        <section className="border-b border-border bg-[var(--surface)] py-20 sm:py-24">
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
        <section className="border-b border-border bg-background py-20 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                Service categories
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
                Professional guidance across five categories
              </h2>
            </div>

            <div className="mt-12 grid gap-6 md:grid-cols-2">
              {categories.map((c) => {
                const Icon = c.icon;
                const contactLink = categoryContactLink(c.slug);
                return (
                  <article
                    key={c.slug}
                    className="flex flex-col rounded-xl border border-border bg-card p-7 sm:p-8"
                  >
                    <div className="flex size-11 items-center justify-center rounded-md border border-border bg-background">
                      <Icon className="size-5 text-accent" />
                    </div>
                    <h3 className="mt-6 text-xl font-semibold tracking-tight text-primary">
                      {c.title}
                    </h3>
                    <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                      {c.description}
                    </p>

                    <ul className="mt-6 grid gap-2 sm:grid-cols-2">
                      {c.items.map((item) => (
                        <li
                          key={item}
                          className="flex items-start gap-2 text-sm text-foreground"
                        >
                          <span className="mt-2 size-1 shrink-0 rounded-full bg-accent" />
                          {item}
                        </li>
                      ))}
                    </ul>

                    <div className="mt-7 flex flex-wrap gap-3 pt-2">
                      <Link to={contactLink.to} search={contactLink.search}>
                        <Button variant="outline" className="h-10 px-4">
                          Discuss Requirement <ArrowRight />
                        </Button>
                      </Link>
                      <a href={categoryWaLink(c.title)} target="_blank" rel="noreferrer">
                        <Button className="h-10 bg-[var(--whatsapp)] px-4 text-[var(--whatsapp-foreground)] hover:bg-[var(--whatsapp)]/90">
                          <MessageCircle /> Talk on WhatsApp
                        </Button>
                      </a>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Why CredUnique */}
        <section className="border-b border-border bg-[var(--surface)] py-20 sm:py-24">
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
        <section className="border-b border-border bg-background py-20 sm:py-24">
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

        {/* WhatsApp CTA */}
        <section className="bg-primary py-20 text-primary-foreground">
          <div className="mx-auto max-w-3xl px-4 text-center sm:px-6">
            <h2 className="text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
              Ready for a calm, structured conversation?
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-primary-foreground/70">
              Share your requirement in a short WhatsApp message. An advisor will respond during
              working hours — no obligation, no pressure.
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
              <Link to="/contact">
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
