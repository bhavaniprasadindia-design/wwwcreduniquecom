import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Building2,
  Compass,
  FileText,
  Handshake,
  Headphones,
  ListChecks,
  MapPin,
  MessageCircle,
  ShieldCheck,
} from "lucide-react";
import { Header } from "@/components/layout/Header";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { Footer } from "@/components/layout/Footer";
import { Button } from "@/components/ui/button";
import { PageHero } from "@/components/common/PageHero";
import {
  FOUNDER_NAME,
  FOUNDER_URL,
  OFFICE_ADDRESS_LINES,
  PARENT_COMPANY_NAME,
  PARENT_COMPANY_URL,
  waLink,
} from "@/lib/contact";
import founderPhoto from "@/assets/founder.jpg";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About CredUnique — Independent Loan Advisory in Hyderabad" },
      {
        name: "description",
        content:
          "Learn about CredUnique’s advisor-first loan and banking guidance, structured documentation support and consultations from Ameerpet, Hyderabad for clients across India.",
      },
      { property: "og:title", content: "About CredUnique — Advisor-First Loan & Banking Guidance" },
      {
        property: "og:description",
        content:
          "Learn how CredUnique approaches funding decisions, documentation and lender coordination through advisor-first consultations from Hyderabad across India.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://www.credunique.com/about" },
    ],
    links: [{ rel: "canonical", href: "https://www.credunique.com/about" }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "AboutPage",
          url: "https://www.credunique.com/about",
          mainEntity: {
            "@type": "Organization",
            "@id": "https://www.credunique.com/#organization",
            name: "CredUnique",
            url: "https://www.credunique.com/",
            parentOrganization: {
              "@type": "Organization",
              name: "Gouranga Technologies LLP",
              url: "https://gourangatechnologies.com",
            },
            founder: {
              "@type": "Person",
              name: "Bhavani Prasad",
              jobTitle: "Founder & Strategic Financial Consultant",
              url: "https://bhavaniprasad.in",
              sameAs: ["https://bhavaniprasad.in"],
            },
          },
        }),
      },
    ],
  }),
  component: AboutPage,
});

const whyItems = [
  {
    icon: ListChecks,
    title: "Structured Guidance",
    desc: "A clear, step-by-step path from initial enquiry through to disbursal.",
  },
  {
    icon: MessageCircle,
    title: "Professional Communication",
    desc: "Timely, plain-spoken updates at every stage of your application.",
  },
  {
    icon: Headphones,
    title: "Customer Support",
    desc: "A single advisor stays with you throughout the process.",
  },
  {
    icon: Compass,
    title: "Practical Consultation",
    desc: "Honest advice grounded in your profile, goals and timelines.",
  },
  {
    icon: FileText,
    title: "Documentation Clarity",
    desc: "Help organising the right paperwork so reviews move smoothly.",
  },
  {
    icon: Handshake,
    title: "Relationship-Focused",
    desc: "We work toward long-term trust, not one-time transactions.",
  },
];

function AboutPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "About" }]} />
      <main className="flex-1">
        {/* Hero */}
        <PageHero
          eyebrow="About CredUnique"
          title={
            <>
              About CredUnique
              <span className="block text-white/95">Structured Financial Guidance</span>
            </>
          }
          description="Structured financial guidance focused on clarity, communication, and professional client support."
          badges={[
            "Advisor-Led Process",
            "Transparent Communication",
            "Multi-Bank Network",
            "Relationship-Driven",
          ]}
        />

        {/* Brand Introduction */}
        <section className="border-b border-border bg-[var(--surface)] py-20 sm:py-24">
          <div className="mx-auto max-w-3xl px-4 sm:px-6">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
              Who we are
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
              A professional financial consultancy
            </h2>
            <div className="mt-6 space-y-4 text-muted-foreground">
              <p>
                CredUnique is a financial consultancy and business support brand powered by{" "}
                <a
                  href={PARENT_COMPANY_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-accent underline-offset-2 hover:text-primary hover:underline"
                >
                  {PARENT_COMPANY_NAME}
                </a>
                . We focus on strategic loan guidance, financial consultation and structured
                customer support for individuals, professionals and business owners across India.
              </p>
              <p>
                Our work is practical and operationally grounded. We help clients understand their
                options, prepare the right documents, and coordinate with a lender that genuinely
                fits — without pressure and without overstating outcomes.
              </p>
            </div>
          </div>
        </section>

        {/* Our Approach */}
        <section className="border-b border-border bg-background py-20 sm:py-24">
          <div className="mx-auto max-w-3xl px-4 sm:px-6">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
              Our approach
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
              Guidance first. Always.
            </h2>
            <div className="mt-6 space-y-4 text-muted-foreground">
              <p>
                We begin with a conversation, not a sales pitch. Our advisors take time to
                understand your situation, explain the structure plainly, and outline what to
                expect at each stage — eligibility, documentation, charges and timelines.
              </p>
              <p>
                Every enquiry is handled with discretion and consistent communication. We
                deliberately work as a relationship-oriented consultancy rather than a high-volume
                loan-selling business, because considered advice serves clients better over time.
              </p>
            </div>
          </div>
        </section>

        {/* Founder / Leadership */}
        <section className="border-b border-border bg-[var(--surface)] py-20 sm:py-24">
          <div className="mx-auto max-w-5xl px-4 sm:px-6">
            <div className="grid items-center gap-10 md:grid-cols-[260px_1fr] md:gap-14">
              <div className="mx-auto md:mx-0">
                <div className="size-48 overflow-hidden rounded-full border border-border bg-card sm:size-56">
                  <img
                    src={founderPhoto}
                    alt="Bhavani Prasad, Founder of CredUnique"
                    className="h-full w-full object-cover"
                  />
                </div>
              </div>
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                  Leadership
                </p>
                <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
                  <a
                    href={FOUNDER_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline-offset-4 hover:underline"
                  >
                    {FOUNDER_NAME}
                  </a>
                </h2>
                <p className="mt-2 text-sm font-medium text-accent">
                  Founder &amp; Strategic Financial Consultant, CredUnique
                </p>
                <div className="mt-6 space-y-4 text-muted-foreground">
                  <p>
                    CredUnique is led by {FOUNDER_NAME}, who has spent years working closely with
                    borrowers, lenders and business owners. The focus has always been the same —
                    help clients make informed decisions and avoid avoidable mistakes.
                  </p>
                  <p>
                    The approach is straightforward: listen carefully, advise honestly and stay
                    available through the process. That consistency is what most clients tell us
                    they value most.
                  </p>
                  <p>
                    CredUnique is an initiative of{" "}
                    <a
                      href={PARENT_COMPANY_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-accent underline-offset-2 hover:text-primary hover:underline"
                    >
                      {PARENT_COMPANY_NAME}
                    </a>
                    .{" "}
                    <a
                      href={FOUNDER_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-accent underline-offset-2 hover:text-primary hover:underline"
                    >
                      Learn more about the founder's journey and expertise
                    </a>
                    .
                  </p>
                </div>
                <p className="mt-8 text-sm text-muted-foreground/80">— {FOUNDER_NAME}, Founder</p>
              </div>
            </div>
          </div>
        </section>

        {/* Why CredUnique */}
        <section className="border-b border-border bg-background py-20 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                Why CredUnique
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
                What clients can expect from us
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

        {/* Office Presence */}
        <section className="border-b border-border bg-[var(--surface)] py-20 sm:py-24">
          <div className="mx-auto max-w-4xl px-4 sm:px-6">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
              Office presence
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
              Where to find us
            </h2>
            <div className="mt-8 rounded-xl border border-border bg-card p-6 sm:p-8">
              <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:gap-8">
                <div className="flex size-12 shrink-0 items-center justify-center rounded-md border border-border bg-background">
                  <Building2 className="size-5 text-accent" />
                </div>
                <div className="flex-1">
                  <p className="text-base font-semibold text-primary">CredUnique</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Powered by Gouranga Technologies LLP
                  </p>
                  <div className="mt-5 flex items-start gap-2 text-sm leading-relaxed text-muted-foreground">
                    <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground/70" />
                    <address className="not-italic">
                      {OFFICE_ADDRESS_LINES.map((line) => (
                        <div key={line}>{line}</div>
                      ))}
                    </address>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Closing CTA */}
        <section className="bg-primary py-20 text-primary-foreground">
          <div className="mx-auto max-w-3xl px-4 text-center sm:px-6">
            <h2 className="text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
              Need professional guidance regarding your financial requirement?
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-primary-foreground/70">
              Reach out for a calm, structured conversation. An advisor will review your enquiry
              and respond during working hours.
            </p>
            <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <a href={waLink()} target="_blank" rel="noreferrer">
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
