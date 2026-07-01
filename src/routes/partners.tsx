import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Award,
  Briefcase,
  Building2,
  CheckCircle2,
  Clock,
  HandCoins,
  Handshake,
  Headphones,
  Landmark,
  MessageCircle,
  Send,
  ShieldCheck,
  UserCheck,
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
import { PartnerForms } from "@/components/partners/PartnerForms";
import { waLink } from "@/lib/contact";

const META_TITLE = "Referral Partner Network — Partner with CredUnique";
const META_DESCRIPTION =
  "Join the CredUnique Referral Partner Network. CAs, tax practitioners, real estate agents, builders, insurance advisors and clients can refer loan clients and earn rewards on successful disbursals.";
const CANONICAL = "https://www.credunique.com/partners";

const partnerTypes = [
  {
    icon: Landmark,
    title: "Chartered Accountants",
    desc: "Your business clients often need funding. Refer them for structured loan guidance while you focus on advisory.",
  },
  {
    icon: Briefcase,
    title: "GST & Tax Practitioners",
    desc: "You already understand your clients' financials. Point them to the right funding pathway with confidence.",
  },
  {
    icon: Building2,
    title: "Real Estate Agents & Builders",
    desc: "Help buyers move faster with home loan and loan-against-property guidance that supports your deals.",
  },
  {
    icon: ShieldCheck,
    title: "Insurance Advisors",
    desc: "Extend your relationship with clients by connecting them to trusted loan and financial advisory.",
  },
  {
    icon: UserCheck,
    title: "Existing CredUnique Clients",
    desc: "Refer friends, family or business contacts who could benefit from the guidance you experienced.",
  },
  {
    icon: Users,
    title: "Other Professionals",
    desc: "Consultants, financial planners and business networks are welcome to partner with us.",
  },
];

const steps = [
  {
    icon: Send,
    title: "Refer a contact",
    desc: "Share the person's name and number through this page or on WhatsApp. It takes under a minute.",
  },
  {
    icon: Headphones,
    title: "We handle everything",
    desc: "Our advisors guide the client through eligibility, documentation and lender coordination.",
  },
  {
    icon: HandCoins,
    title: "You earn on disbursal",
    desc: "Attractive rewards on successful disbursals, as per our partner policy — transparent and timely.",
  },
];

const whyPartner = [
  {
    icon: ShieldCheck,
    title: "Transparent process",
    desc: "Advisor-first, compliant guidance. Your clients are handled with care and clarity at every step.",
  },
  {
    icon: Headphones,
    title: "Dedicated partner support",
    desc: "A single point of contact to keep you updated on every referral you send our way.",
  },
  {
    icon: Clock,
    title: "Fast turnaround",
    desc: "Quick response to every referral so your clients never feel left waiting.",
  },
  {
    icon: Landmark,
    title: "Wide lender network",
    desc: "Access to a broad set of lenders means better-matched funding options for your referrals.",
  },
  {
    icon: HandCoins,
    title: "Rewarding partnership",
    desc: "Attractive rewards on successful disbursals, as per our partner policy.",
  },
  {
    icon: Award,
    title: "Trusted brand",
    desc: "8+ years of experience and thousands of clients assisted across Hyderabad and PAN India.",
  },
];

const faqs = [
  {
    q: "How do I become a partner?",
    a: "Open the 'Become a Partner' tab on this page and submit the short application with your name, contact details and role. Our partner team will reach out to onboard you, explain how the program works and share the rewards structure before you start referring clients.",
  },
  {
    q: "Who can join the CredUnique Referral Partner Network?",
    a: "Chartered accountants, GST and tax practitioners, real estate agents, builders, insurance advisors, financial consultants and existing CredUnique clients are all welcome. If your network includes people who may need loan guidance, you can partner with us.",
  },
  {
    q: "Is there any cost to join the partner program?",
    a: "No. Joining the Referral Partner Network is completely free. You only need to refer contacts who could benefit from our loan guidance and advisory.",
  },
  {
    q: "How do rewards work?",
    a: "We offer attractive rewards on successful disbursals, as per our partner policy. The exact structure is shared with you directly once you begin partnering with us.",
  },
  {
    q: "When do I receive my reward?",
    a: "Rewards are linked to successful loan disbursals. Once a referred client's loan is disbursed, your reward is processed as per the agreed partner policy.",
  },
  {
    q: "How do I submit a referral?",
    a: "Use the referral form on this page or send us the details on WhatsApp. Just share your details, the referred person's name and mobile number, and any context about their requirement.",
  },
  {
    q: "Will my client's information be kept confidential?",
    a: "Yes. We treat every referral's information with strict confidentiality and use it only to provide loan guidance to that client. Please ensure the person you refer is aware and agrees to be contacted.",
  },
  {
    q: "What kind of loans can I refer clients for?",
    a: "You can refer clients for business loans, home loans, loan against property, working capital, personal loans and other funding needs, as well as credit resolution and funding-readiness guidance.",
  },
  {
    q: "Do you only work with partners in Hyderabad?",
    a: "Our office is in Ameerpet, Hyderabad, but we provide guidance PAN India. Partners from other cities are welcome, and referrals can be handled remotely where applicable.",
  },
];

const jsonLd = [
  {
    "@context": "https://schema.org",
    "@type": "Service",
    name: "CredUnique Referral Partner Network",
    serviceType: "Loan referral partner program",
    provider: {
      "@type": "Organization",
      name: "CredUnique",
      url: "https://www.credunique.com",
    },
    areaServed: { "@type": "Country", name: "India" },
    description: META_DESCRIPTION,
    url: CANONICAL,
    audience: {
      "@type": "Audience",
      audienceType:
        "Chartered accountants, tax practitioners, real estate agents, builders, insurance advisors and clients",
    },
  },
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  },
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: "https://www.credunique.com/" },
      { "@type": "ListItem", position: 2, name: "Partner Program", item: CANONICAL },
    ],
  },
];

export const Route = createFileRoute("/partners")({
  head: () => ({
    meta: [
      { title: META_TITLE },
      { name: "description", content: META_DESCRIPTION },
      { property: "og:title", content: META_TITLE },
      { property: "og:description", content: META_DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:url", content: CANONICAL },
    ],
    links: [{ rel: "canonical", href: CANONICAL }],
    scripts: jsonLd.map((schema) => ({
      type: "application/ld+json",
      children: JSON.stringify(schema),
    })),
  }),
  component: PartnersPage,
});

function PartnersPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <Breadcrumbs
        items={[{ label: "Home", to: "/" }, { label: "Partner Program" }]}
      />
      <main className="flex-1">
        <PageHero
          eyebrow="Referral Partner Network"
          title="Partner with CredUnique. Refer, and grow together."
          description="Turn your professional network and client relationships into rewarded referrals. You send the introduction, we handle the loan guidance — and you earn on every successful disbursal, as per our partner policy."
          badges={[
            "Free to join",
            "Dedicated partner support",
            "Rewards on disbursals",
            "8+ years of trust",
          ]}
        >
          <div className="flex flex-col gap-3 sm:flex-row">
            <a href="#become-a-partner">
              <Button
                size="lg"
                className="h-12 bg-[var(--gold)] px-6 text-[#07142A] hover:bg-[var(--gold)]/90"
              >
                <Handshake /> Become a partner
              </Button>
            </a>
            <a href={waLink("Hi CredUnique, I'd like to join your Referral Partner Network.")} target="_blank" rel="noreferrer">
              <Button
                size="lg"
                variant="outline"
                className="h-12 border-white/25 bg-transparent px-6 text-white hover:bg-white/10 hover:text-white"
              >
                <MessageCircle /> Ask on WhatsApp
              </Button>
            </a>
          </div>
          <p className="mt-4 text-sm text-white/70">
            Already a partner?{" "}
            <a
              href="#refer-a-client"
              className="font-semibold text-[var(--gold)] underline-offset-2 hover:underline"
            >
              Refer a client →
            </a>
          </p>
        </PageHero>

        {/* Intro */}
        <section className="border-b border-border bg-[var(--surface)] py-16 sm:py-20">
          <div className="mx-auto max-w-3xl px-4 text-center sm:px-6">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
              A partnership built on trust
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
              Your network already needs funding guidance
            </h2>
            <p className="mt-6 text-muted-foreground">
              As a professional, you're the trusted advisor your clients turn to. When they need a
              business loan, home loan or working capital, the CredUnique Referral Partner Network
              lets you point them to structured, compliant guidance — without taking on any of the
              process yourself. You stay the trusted name; we do the heavy lifting.
            </p>
          </div>
        </section>

        {/* Who should partner */}
        <section className="border-b border-border bg-background py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                Who should partner
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
                Built for professionals with a network
              </h2>
            </div>
            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {partnerTypes.map(({ icon: Icon, title, desc }) => (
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

        {/* How it works */}
        <section className="border-b border-border bg-[var(--surface)] py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                How it works
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
                Three simple steps
              </h2>
            </div>
            <div className="mt-12 grid gap-5 sm:grid-cols-3">
              {steps.map(({ icon: Icon, title, desc }, i) => (
                <div key={title} className="relative rounded-xl border border-border bg-card p-6">
                  <span className="absolute right-5 top-5 text-4xl font-bold text-accent/15">
                    {i + 1}
                  </span>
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

        {/* Why partner */}
        <section className="border-b border-border bg-background py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                Why partner with us
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
                A partnership that respects your relationships
              </h2>
            </div>
            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {whyPartner.map(({ icon: Icon, title, desc }) => (
                <div key={title} className="rounded-xl border border-border bg-card p-6">
                  <Icon className="size-6 text-accent" />
                  <h3 className="mt-4 text-base font-semibold text-primary">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Rewards + Form */}
        <section className="border-b border-border bg-[var(--surface)] py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid gap-10 lg:grid-cols-[1fr_1.05fr] lg:items-start">
              <div className="max-w-xl">
                <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                  Rewards
                </p>
                <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
                  Attractive rewards on successful disbursals
                </h2>
                <p className="mt-6 text-muted-foreground">
                  We believe in rewarding the trust you place in us. Partners earn{" "}
                  <span className="font-medium text-foreground">
                    attractive rewards on successful disbursals, as per our partner policy
                  </span>
                  . The structure is transparent and shared with you directly when you begin
                  partnering with us.
                </p>
                <ul className="mt-8 space-y-3">
                  {[
                    "No cost to join — start referring right away",
                    "Rewards tied to real, disbursed outcomes",
                    "A dedicated point of contact for every referral",
                    "Your clients handled with advisor-first care",
                  ].map((point) => (
                    <li key={point} className="flex items-start gap-2.5 text-sm text-foreground/80">
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-accent" />
                      {point}
                    </li>
                  ))}
                </ul>
              </div>

              <PartnerForms />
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
                Partner program, explained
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
              Ready to turn your network into rewarded referrals?
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-primary-foreground/70">
              Submit your first referral in under a minute, or start a quick WhatsApp conversation
              with our partner team.
            </p>
            <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <a href="#become-a-partner">
                <Button size="lg" className="h-12 px-6">
                  <Handshake /> Join the partner program
                </Button>
              </a>
              <a
                href={waLink("Hi CredUnique, I'd like to join your Referral Partner Network.")}
                target="_blank"
                rel="noreferrer"
              >
                <Button
                  size="lg"
                  variant="outline"
                  className="h-12 border-primary-foreground/25 bg-transparent px-6 text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
                >
                  <MessageCircle /> Talk on WhatsApp
                </Button>
              </a>
            </div>
            <p className="mt-8 text-sm text-primary-foreground/60">
              Explore our{" "}
              <Link to="/services" className="underline underline-offset-2 hover:text-primary-foreground">
                loan guidance services
              </Link>{" "}
              or{" "}
              <Link to="/about" className="underline underline-offset-2 hover:text-primary-foreground">
                learn more about CredUnique
              </Link>
              .
            </p>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
