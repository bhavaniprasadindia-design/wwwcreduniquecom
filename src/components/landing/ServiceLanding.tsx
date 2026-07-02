import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Compass,
  FileText,
  Handshake,
  Headphones,
  ListChecks,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  Users,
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
import {
  CreditResolutionCallout,
  type CreditResolutionCalloutProps,
} from "@/components/common/CreditResolutionCallout";
import { RelatedServices } from "@/components/common/RelatedServices";
import {
  MAPS_URL,
  OFFICE_ADDRESS_LINES,
  PHONE,
  PHONE_DISPLAY,
  waLink,
} from "@/lib/contact";
import { trackContact } from "@/lib/meta-pixel";
import { trackAdsConversion } from "@/lib/ga4";

export type LandingFaq = { q: string; a: string };
export type LandingWhy = {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  desc: string;
};

export type ServiceLandingContent = {
  /** Breadcrumb label + page title */
  breadcrumbLabel: string;
  eyebrow: string;
  heroTitle: ReactNode;
  heroDescription: string;
  heroBadges: string[];
  /** Intro block */
  introHeading: string;
  introParagraphs: string[];
  /** Who We Help */
  whoWeHelp: { title: string; desc: string }[];
  /** Common Use Cases */
  useCases: string[];
  /** Why Choose CredUnique */
  whyChoose: LandingWhy[];
  /** Documentation Guidance bullet points */
  documentation: string[];
  /** FAQ */
  faqs: LandingFaq[];
  /** WhatsApp prefilled message + contact interest slug */
  waMessage: string;
  contactInterest: string;
  /** Optional contextual Credit Resolution advisory callout. */
  creditAdvisory?: CreditResolutionCalloutProps;
  /** Current page route path, used to exclude self from Related Services. */
  path?: string;
};

const stats = [
  { icon: Award, label: "8+ Years of Experience" },
  { icon: Users, label: "5,000+ Clients Assisted" },
  { icon: MapPin, label: "Ameerpet, Hyderabad" },
  { icon: Compass, label: "PAN India Guidance" },
];

export function ServiceLanding({ content }: { content: ServiceLandingContent }) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <Breadcrumbs
        items={[
          { label: "Home", to: "/" },
          { label: "Services", to: "/services" },
          { label: content.breadcrumbLabel },
        ]}
      />
      <main className="flex-1">
        {/* Hero */}
        <PageHero
          eyebrow={content.eyebrow}
          title={content.heroTitle}
          description={content.heroDescription}
          badges={content.heroBadges}
        />

        {/* Intro */}
        <section className="border-b border-border bg-[var(--surface)] py-16 sm:py-20">
          <div className="mx-auto max-w-3xl px-4 sm:px-6">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
              Advisor-first guidance
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
              {content.introHeading}
            </h2>
            <div className="mt-6 space-y-4 text-muted-foreground">
              {content.introParagraphs.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
            <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {stats.map(({ icon: Icon, label }) => (
                <div
                  key={label}
                  className="flex items-center gap-2.5 rounded-lg border border-border bg-card px-3 py-2.5 text-xs font-medium text-foreground/80"
                >
                  <Icon className="size-4 shrink-0 text-accent" />
                  {label}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Who We Help */}
        <section className="border-b border-border bg-background py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                Who we help
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
                Guidance tailored to your profile
              </h2>
            </div>
            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {content.whoWeHelp.map((w) => (
                <div key={w.title} className="rounded-xl border border-border bg-card p-6">
                  <h3 className="text-base font-semibold text-primary">{w.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{w.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Common Use Cases */}
        <section className="border-b border-border bg-[var(--surface)] py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                Common use cases
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
                Where this guidance applies
              </h2>
            </div>
            <ul className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {content.useCases.map((u) => (
                <li
                  key={u}
                  className="flex items-start gap-2.5 rounded-xl border border-border bg-card p-5 text-sm text-foreground/80"
                >
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-accent" />
                  {u}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Why Choose CredUnique */}
        <section className="border-b border-border bg-background py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                Why CredUnique
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
                Why Choose CredUnique
              </h2>
            </div>
            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {content.whyChoose.map(({ icon: Icon, title, desc }) => (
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

        {/* Documentation Guidance */}
        <section className="border-b border-border bg-[var(--surface)] py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid gap-10 lg:grid-cols-[1fr_1.1fr] lg:items-start">
              <div className="max-w-xl">
                <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                  Documentation guidance
                </p>
                <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
                  Organise your file before submission
                </h2>
                <div className="mt-6 space-y-4 text-muted-foreground">
                  <p>
                    Requirements vary by profile and lender. Our advisors help you understand
                    eligibility factors and prepare a well-organised file, so reviews can move
                    smoothly. Final approval, sanction amount and terms remain subject to lender
                    evaluation and applicable policies.
                  </p>
                </div>
              </div>
              <ul className="grid gap-3 sm:grid-cols-2">
                {content.documentation.map((d) => (
                  <li
                    key={d}
                    className="flex items-start gap-2.5 rounded-xl border border-border bg-card p-4 text-sm text-foreground/80"
                  >
                    <FileText className="mt-0.5 size-4 shrink-0 text-accent" />
                    {d}
                  </li>
                ))}
              </ul>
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
                  Consultation in Ameerpet, Hyderabad
                </h2>
                <div className="mt-6 space-y-4 text-muted-foreground">
                  <p>
                    Speak with an advisor through WhatsApp, phone, or an in-person discussion at our
                    Ameerpet, Hyderabad office. Office consultation is available by prior
                    appointment, with PAN India guidance where applicable.
                  </p>
                </div>
                <ul className="mt-6 grid gap-3 sm:grid-cols-2">
                  {[
                    "Transparent, advisor-first guidance",
                    "Eligibility understanding",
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
                    href={waLink(content.waMessage)}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => {
                      trackContact({ content_name: "Service Sidebar WhatsApp" });
                      trackAdsConversion("lead", { content_name: "Service Sidebar WhatsApp" });
                    }}
                  >
                    <Button className="h-11 w-full bg-[var(--whatsapp)] text-[var(--whatsapp-foreground)] hover:bg-[var(--whatsapp)]/90">
                      <MessageCircle /> Message on WhatsApp
                    </Button>
                  </a>
                  <a
                    href={`tel:+91${PHONE}`}
                    onClick={() => {
                      trackContact({ content_name: "Service Sidebar Call" });
                      trackAdsConversion("lead", { content_name: "Service Sidebar Call" });
                    }}
                  >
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

        {/* Related guidance / internal links */}
        <section className="border-b border-border bg-[var(--surface)] py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                Explore more
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
                Continue your enquiry
              </h2>
            </div>
            <div className="mt-10 grid gap-5 sm:grid-cols-2">
              <Link
                to="/services"
                className="group flex items-center justify-between rounded-xl border border-border bg-card p-6 transition-colors hover:bg-background"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <ListChecks className="size-5 text-accent" />
                    <h3 className="text-base font-semibold text-primary">All Services</h3>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    Browse the full range of funding and consultation categories.
                  </p>
                </div>
                <ArrowRight className="size-5 shrink-0 text-accent transition-transform group-hover:translate-x-1" />
              </Link>
              <Link
                to="/contact"
                search={{ interest: content.contactInterest }}
                className="group flex items-center justify-between rounded-xl border border-border bg-card p-6 transition-colors hover:bg-background"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <Headphones className="size-5 text-accent" />
                    <h3 className="text-base font-semibold text-primary">Talk to an Advisor</h3>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    Share your requirement and start a structured consultation.
                  </p>
                </div>
                <ArrowRight className="size-5 shrink-0 text-accent transition-transform group-hover:translate-x-1" />
              </Link>
            </div>
          </div>
        </section>

        {/* Credit Resolution advisory callout */}
        {content.creditAdvisory && <CreditResolutionCallout {...content.creditAdvisory} />}

        {/* Related services */}
        <RelatedServices excludePath={content.path} />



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
              {content.faqs.map((f) => (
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

        {/* WhatsApp + Contact CTA */}
        <section className="bg-primary py-20 text-primary-foreground">
          <div className="mx-auto max-w-3xl px-4 text-center sm:px-6">
            <h2 className="text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
              Ready for a calm, structured conversation?
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-primary-foreground/70">
              Schedule a consultation at our Ameerpet, Hyderabad office by appointment or start with
              a short WhatsApp message to discuss your requirement.
            </p>

            <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <a
                href={waLink(content.waMessage)}
                target="_blank"
                rel="noreferrer"
                onClick={() => {
                  trackContact({ content_name: "Service CTA WhatsApp" });
                  trackAdsConversion("lead", { content_name: "Service CTA WhatsApp" });
                }}
              >
                <Button
                  size="lg"
                  className="h-12 px-6 bg-[var(--whatsapp)] text-[var(--whatsapp-foreground)] hover:bg-[var(--whatsapp)]/90"
                >
                  <MessageCircle /> Talk on WhatsApp
                </Button>
              </a>
              <Link to="/contact" search={{ interest: content.contactInterest }}>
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
