import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Award,
  Banknote,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Compass,
  FileText,
  Handshake,
  Home as HomeIcon,
  Landmark,
  ListChecks,
  MessageCircle,
  ShieldCheck,
  TrendingUp,
  Upload,
  Wallet,

} from "lucide-react";
import { toast } from "sonner";
import { Header } from "@/components/layout/Header";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { Footer } from "@/components/layout/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PageHero } from "@/components/common/PageHero";
import { Turnstile } from "@/components/Turnstile";
import {
  digitsOnly,
  formatNationalAsYouType,
  validateIndianMobile,
} from "@/lib/validation/phone";
import { validateEmailSyntax } from "@/lib/validation/email";
import { validateFullName } from "@/lib/validation/name";
import { waLink } from "@/lib/contact";
import { generateEventId, trackLead } from "@/lib/meta-pixel";
import { trackGenerateLead } from "@/lib/ga4";

const URL = "https://www.credunique.com/credit-resolution-funding-readiness";
const WA_MESSAGE =
  "Hello CredUnique, I would like guidance on credit resolution and funding readiness.";

const faqs = [
  {
    q: "Is CredUnique a credit repair company or credit bureau?",
    a: "No. CredUnique is a financial advisory and guidance brand. We help you understand your credit profile, identify documentation gaps and prepare for future funding. We do not alter credit bureau records or guarantee score changes.",
  },
  {
    q: "Can you guarantee my credit score will improve?",
    a: "No. Credit scores are determined by the bureaus based on your financial behaviour and reporting by lenders. We provide structured guidance to help you understand and work towards improving your profile over time.",
  },
  {
    q: "Do I have to upload my credit report?",
    a: "No, it is optional. However, sharing your latest CIBIL, Experian, CRIF or Equifax report helps our advisors assess your profile faster and provide more accurate guidance.",
  },
  {
    q: "Which credit reports do you accept?",
    a: "We accept CIBIL, Experian, CRIF High Mark and Equifax reports in PDF format.",
  },
  {
    q: "Is my information kept confidential?",
    a: "Yes. Information you share is handled confidentially and used only to assess your profile and provide guidance. Uploaded reports are stored securely and are not publicly accessible.",
  },
  {
    q: "Will resolving credit issues guarantee a loan?",
    a: "No. Funding approval always rests with the lender and depends on multiple factors including your overall profile, documentation and applicable policies. Our role is to help improve your funding readiness.",
  },
  {
    q: "How long does the assessment take?",
    a: "An initial review of your submission is typically completed within a few working days, after which an advisor will contact you regarding the next stages. Actual timelines vary by individual circumstances.",
  },
  {
    q: "Is there a fee for the assessment?",
    a: "The initial assessment request is a structured intake. Any applicable advisory engagement and scope is discussed transparently with you before proceeding.",
  },
  {
    q: "Can I get guidance if my loan was already rejected?",
    a: "Yes. Many clients approach us after facing funding challenges. We help review the situation, identify possible reasons and prepare a structured path towards future funding readiness.",
  },
];

export const Route = createFileRoute("/credit-resolution-funding-readiness")({
  head: () => ({
    meta: [
      { title: "Credit Resolution & Funding Readiness | CredUnique" },
      {
        name: "description",
        content:
          "Professional credit profile review, credit resolution assistance and funding readiness assessment. Advisor-first guidance to help strengthen your profile and prepare for future funding.",
      },
      { property: "og:title", content: "Credit Resolution Assistance & Funding Readiness Assessment | CredUnique" },
      {
        property: "og:description",
        content:
          "Structured credit profile review and funding readiness guidance. Advisor-first, confidential, no guaranteed outcomes.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: URL },
    ],
    links: [{ rel: "canonical", href: URL }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "FinancialService",
          name: "Credit Resolution & Funding Readiness — CredUnique",
          serviceType: "Credit profile review and funding readiness assessment",
          areaServed: "IN",
          provider: {
            "@type": "Organization",
            name: "CredUnique",
            url: "https://www.credunique.com/",
            address: {
              "@type": "PostalAddress",
              streetAddress: "Wellwork, Vasavi MPM Grand, Ameerpet",
              addressLocality: "Hyderabad",
              addressRegion: "Telangana",
              postalCode: "500073",
              addressCountry: "IN",
            },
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
            { "@type": "ListItem", position: 2, name: "Services", item: "https://www.credunique.com/services" },
            { "@type": "ListItem", position: 3, name: "Credit Resolution & Funding Readiness", item: URL },
          ],
        }),
      },
    ],
  }),
  component: CreditResolutionPage,
});

const whoFor = [
  { icon: TrendingUp, title: "Loan-Rejected Applicants", desc: "Individuals whose funding requests were declined due to credit-related concerns." },
  { icon: FileText, title: "Low or Unclear Credit Score", desc: "Those wanting to understand and strengthen their credit profile." },
  { icon: Building2, title: "Business Owners", desc: "Entrepreneurs preparing their profile before approaching lenders." },
  { icon: ClipboardCheck, title: "Documentation Gaps", desc: "Applicants needing help organising and improving readiness." },
  { icon: Banknote, title: "Existing Overdues", desc: "People managing overdues who want a structured way forward." },
  { icon: Compass, title: "Future Funding Planners", desc: "Anyone planning future funding who wants to prepare in advance." },
];

const challenges = [
  "Low credit score affecting eligibility",
  "Past overdues or settled accounts",
  "Multiple recent loan enquiries",
  "Limited or thin credit history",
  "Errors or mismatches in credit reports",
  "Incomplete or unorganised documentation",
];

const process = [
  { n: "01", t: "Share Your Details", d: "Complete the assessment form with your basic, professional and credit information." },
  { n: "02", t: "Optional Report Upload", d: "Attach your latest credit report for a faster, more accurate review." },
  { n: "03", t: "Profile Review", d: "Our advisors review your credit profile and funding objectives." },
  { n: "04", t: "Resolution Guidance", d: "We identify concerns and outline a structured path to address them." },
  { n: "05", t: "Documentation Readiness", d: "Guidance on organising and strengthening your documentation." },
  { n: "06", t: "Funding Readiness", d: "Preparation and lender coordination support for future funding." },
];

const whyChoose = [
  { icon: ShieldCheck, title: "Confidential & Secure", desc: "Your information and uploaded reports are handled securely and confidentially." },
  { icon: Handshake, title: "Advisor-Led Approach", desc: "Requirement-focused guidance without pressure-based selling or false promises." },
  { icon: FileText, title: "Documentation Clarity", desc: "Practical help organising and strengthening your file before submission." },
  { icon: Award, title: "8+ Years of Experience", desc: "Practical guidance across credit, funding and financial advisory requirements." },
];

const timelines = [
  { stage: "Initial Submission Review", time: "Within a few working days" },
  { stage: "Advisor Profile Discussion", time: "After initial review" },
  { stage: "Resolution & Documentation Guidance", time: "Varies by circumstance" },
  { stage: "Funding Readiness Preparation", time: "Ongoing, as required" },
];

const relatedServices: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  desc: string;
  to: string;
}[] = [
  { icon: Building2, title: "Business Loans", desc: "Growth and expansion funding aligned to your business profile.", to: "/business-loan-consultant-hyderabad" },
  { icon: HomeIcon, title: "Loan Against Property", desc: "Secured funding against residential or commercial property.", to: "/loan-against-property-hyderabad" },
  { icon: Wallet, title: "Working Capital Finance", desc: "OD, CC and cash-flow facilities for day-to-day operations.", to: "/working-capital-funding-hyderabad" },
  { icon: Landmark, title: "Business Banking Solutions", desc: "Structured banking facilities for trade, cash flow and continuity.", to: "/business-banking-solutions" },
];

function CreditResolutionPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <Breadcrumbs
        items={[
          { label: "Home", to: "/" },
          { label: "Services", to: "/services" },
          { label: "Credit Resolution & Funding Readiness" },
        ]}
      />
      <main className="flex-1">
        <PageHero
          eyebrow="Credit Resolution & Funding Readiness"
          title={
            <>
              Credit Resolution &amp; Funding Readiness
              <span className="block text-white/95">Assessment</span>
            </>
          }
          description="Advisor-first credit profile review, credit resolution assistance and funding readiness guidance — helping you understand current challenges and prepare for future funding opportunities."
          badges={["Confidential Process", "Advisor-Led Guidance", "Documentation Support", "Funding Readiness"]}
        >
          <div className="flex flex-col gap-3 sm:flex-row">
            <a href="#assessment">
              <Button
                size="lg"
                className="h-12 px-6 bg-[var(--gold)] text-[#1a1206] hover:bg-[var(--gold)]/90"
              >
                <ClipboardCheck /> Get Free Credit Resolution Assessment
              </Button>
            </a>
            <a href={waLink(WA_MESSAGE)} target="_blank" rel="noreferrer">
              <Button
                size="lg"
                className="h-12 px-6 bg-[var(--whatsapp)] text-[var(--whatsapp-foreground)] hover:bg-[var(--whatsapp)]/90"
              >
                <MessageCircle /> Talk to an Advisor
              </Button>
            </a>
          </div>
        </PageHero>

        {/* Who this is for */}
        <section className="border-b border-border bg-[var(--surface)] py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                Who this service is for
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
                Support tailored to your situation
              </h2>
            </div>
            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {whoFor.map(({ icon: Icon, title, desc }) => (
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

        {/* Common challenges */}
        <section className="border-b border-border bg-background py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                Common credit challenges
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
                Concerns we help you understand
              </h2>
            </div>
            <ul className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {challenges.map((c) => (
                <li
                  key={c}
                  className="flex items-start gap-2.5 rounded-xl border border-border bg-card p-5 text-sm text-foreground/80"
                >
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-accent" />
                  {c}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* How the process works */}
        <section className="border-b border-border bg-[var(--surface)] py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                How our process works
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
                A structured, step-by-step path
              </h2>
            </div>
            <ol className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {process.map((s) => (
                <li key={s.n} className="rounded-xl border border-border bg-card p-6">
                  <span className="text-sm font-bold tracking-widest text-accent">{s.n}</span>
                  <h3 className="mt-3 text-base font-semibold text-primary">{s.t}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.d}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Expected timelines */}
        <section className="border-b border-border bg-background py-16 sm:py-20">
          <div className="mx-auto max-w-4xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                Expected process timelines
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
                What to expect, and when
              </h2>
            </div>
            <div className="mt-10 overflow-hidden rounded-xl border border-border bg-card">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Stage</TableHead>
                    <TableHead>Indicative Timeline</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {timelines.map((t) => (
                    <TableRow key={t.stage}>
                      <TableCell className="font-medium text-foreground">{t.stage}</TableCell>
                      <TableCell className="text-muted-foreground">{t.time}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
              Timelines are indicative only and vary based on individual circumstances, documentation
              readiness and lender processes. They are not commitments or guarantees of any outcome.
            </p>
          </div>
        </section>

        {/* Assessment form */}
        <section id="assessment" className="scroll-mt-24 border-b border-border bg-[var(--surface)] py-16 sm:py-20">
          <div className="mx-auto max-w-3xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                Free assessment
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
                Credit Resolution Assessment
              </h2>
              <p className="mt-4 text-muted-foreground">
                Share a few details and an advisor will review your profile and contact you regarding
                the next stages of assessment.
              </p>
            </div>
            <div className="mt-10">
              <AssessmentForm />
            </div>
          </div>
        </section>

        {/* Why choose */}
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
            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {whyChoose.map(({ icon: Icon, title, desc }) => (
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

        {/* Funding After Credit Resolution — SEO content */}
        <section className="border-b border-border bg-[var(--surface)] py-16 sm:py-20">
          <div className="mx-auto max-w-3xl px-4 sm:px-6">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
              Looking ahead
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
              Funding After Credit Resolution
            </h2>
            <div className="mt-6 space-y-4 text-muted-foreground">
              <p>
                Many clients approach CredUnique after facing funding challenges due to credit-related
                issues.
              </p>
              <p>
                Depending on individual circumstances, resolving outstanding concerns, improving
                documentation readiness, and strengthening overall credit profile may help improve
                future funding readiness.
              </p>
              <p>
                Our advisory approach focuses not only on understanding current credit challenges but
                also on preparing clients for future funding opportunities through structured
                financial guidance.
              </p>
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

        {/* Disclaimer */}
        <section className="border-b border-border bg-[var(--surface)] py-12">
          <div className="mx-auto max-w-3xl px-4 sm:px-6">
            <div className="rounded-xl border border-border bg-card p-6">
              <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-primary">
                Important Disclaimer
              </h2>
              <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                CredUnique is a financial advisory and guidance brand, not a bank, NBFC, lender or
                credit bureau. We do not alter credit bureau records, guarantee credit score
                improvement, or guarantee loan approval. Credit scores are determined by the bureaus,
                and funding decisions rest solely with lenders based on their evaluation and
                applicable policies. All guidance is advisory in nature and outcomes depend on
                individual circumstances. Information shared is handled confidentially.
              </p>
            </div>
          </div>
        </section>

        {/* Related funding solutions */}
        <section className="border-b border-border bg-background py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                Explore more
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
                Related Funding Solutions
              </h2>
            </div>
            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {relatedServices.map(({ icon: Icon, title, desc, to }) => (
                <Link
                  key={title}
                  to={to}
                  className="group flex flex-col rounded-xl border border-border bg-card p-6 transition-all hover:-translate-y-1 hover:border-primary/40 hover:shadow-[0_12px_30px_-12px_rgba(11,27,52,0.25)]"
                >
                  <div
                    className="flex size-11 items-center justify-center rounded-lg text-white shadow-sm"
                    style={{ background: "linear-gradient(135deg, #0B1B34, #2563EB)" }}
                  >
                    <Icon className="size-5" />
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-primary">{title}</h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">{desc}</p>
                  <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-accent">
                    Learn more
                    <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="bg-primary py-20 text-primary-foreground">
          <div className="mx-auto max-w-3xl px-4 text-center sm:px-6">
            <h2 className="text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
              Ready to strengthen your funding readiness?
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-primary-foreground/70">
              Start with a free, confidential assessment or speak with an advisor about your credit
              and funding objectives.
            </p>
            <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <a href="#assessment">
                <Button size="lg" className="h-12 px-6 bg-[var(--gold)] text-[#1a1206] hover:bg-[var(--gold)]/90">
                  <ClipboardCheck /> Start Free Assessment
                </Button>
              </a>
              <Link to="/contact" search={{ interest: "banking-financial-advisory" }}>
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

/* ---------------- Assessment form ---------------- */

const EMPLOYMENT_TYPES = ["Salaried", "Self-Employed", "Business Owner", "Professional", "Other"];
const INCOME_RANGES = [
  "Below ₹50,000",
  "₹50,000 - ₹1,00,000",
  "₹1,00,000 - ₹3,00,000",
  "₹3,00,000 - ₹5,00,000",
  "Above ₹5,00,000",
];
const FUNDING_OBJECTIVES = [
  "Business Loan",
  "Loan Against Property",
  "Working Capital",
  "Home Loan",
  "Personal Loan",
  "Credit Improvement Only",
  "Other",
  "Not Sure",
];
const CONTACT_TIMES = ["Morning", "Afternoon", "Evening", "Any Time"];
const SCORE_RANGES = ["Below 600", "600-650", "650-700", "700-750", "750+"];
const CHALLENGE_OPTIONS = [
  "Low credit score",
  "Existing overdues or defaults",
  "Loan rejection(s)",
  "Documentation gaps",
  "Multiple ongoing loans",
  "Limited credit history",
];

const selectClass =
  "h-10 w-full rounded-md border border-input bg-background px-3 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring";

function validateName(v: string): string | null {
  const r = validateFullName(v);
  return r.ok ? null : r.error ?? "Please enter your full name";
}
function validatePhoneField(raw: string): string | null {
  const result = validateIndianMobile(raw);
  return result.ok ? null : result.error ?? "Please enter a valid mobile number";
}
function validateEmailField(v: string): string | null {
  const result = validateEmailSyntax(v);
  return result.ok ? null : result.error ?? "Please enter a valid email";
}

type Attribution = {
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  referrer: string;
  landing_page: string;
};

function AssessmentForm() {
  const [submitting, setSubmitting] = useState(false);
  const [caseReference, setCaseReference] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const [values, setValues] = useState({ name: "", phone: "", email: "" });
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [city, setCity] = useState("");
  const [occupation, setOccupation] = useState("");
  const [employmentType, setEmploymentType] = useState("");
  const [incomeRange, setIncomeRange] = useState("");
  const [fundingObjective, setFundingObjective] = useState("");
  const [contactTime, setContactTime] = useState("");
  const [scoreRange, setScoreRange] = useState("");
  const [hasOverdues, setHasOverdues] = useState("");
  const [selectedChallenges, setSelectedChallenges] = useState<string[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState("");
  const [consent, setConsent] = useState(false);

  const [turnstileToken, setTurnstileToken] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const attribution = useRef<Attribution>({
    utm_source: "",
    utm_medium: "",
    utm_campaign: "",
    referrer: "",
    landing_page: "",
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    attribution.current = {
      utm_source: params.get("utm_source") ?? "",
      utm_medium: params.get("utm_medium") ?? "",
      utm_campaign: params.get("utm_campaign") ?? "",
      referrer: document.referrer ?? "",
      landing_page: window.location.pathname + window.location.search,
    };
  }, []);

  function runValidation(next: typeof values) {
    return {
      name: validateName(next.name) ?? "",
      phone: validatePhoneField(next.phone) ?? "",
      email: validateEmailField(next.email) ?? "",
    };
  }

  function handleChange(field: keyof typeof values, value: string) {
    const cleaned = field === "phone" ? formatNationalAsYouType(value) : value;
    const next = { ...values, [field]: cleaned };
    setValues(next);
    const v = runValidation(next);
    setErrors((prev) => {
      const out = { ...prev };
      if (!v[field]) delete out[field];
      else if (touched[field]) out[field] = v[field];
      return out;
    });
  }

  function handleBlur(field: keyof typeof values) {
    setTouched((t) => ({ ...t, [field]: true }));
    const v = runValidation(values);
    setErrors((prev) => {
      const out = { ...prev };
      if (v[field]) out[field] = v[field];
      else delete out[field];
      return out;
    });
  }

  function handleFile(f: File | null) {
    setFileError("");
    if (!f) {
      setFile(null);
      return;
    }
    const isPdf = f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf");
    if (!isPdf) {
      setFile(null);
      setFileError("Only PDF files are accepted.");
      return;
    }
    if (f.size > 10 * 1024 * 1024) {
      setFile(null);
      setFileError("File must be 10 MB or smaller.");
      return;
    }
    setFile(f);
  }

  function toggleChallenge(c: string, checked: boolean) {
    setSelectedChallenges((prev) =>
      checked ? [...prev, c] : prev.filter((x) => x !== c),
    );
  }

  const liveErrors = runValidation(values);
  const isValid =
    !liveErrors.name && !liveErrors.phone && !liveErrors.email && consent && !!turnstileToken;

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const v = runValidation(values);
    const fieldErrors: Record<string, string> = {};
    (Object.keys(v) as (keyof typeof v)[]).forEach((k) => {
      if (v[k]) fieldErrors[k] = v[k];
    });
    setTouched({ name: true, phone: true, email: true });
    if (Object.keys(fieldErrors).length > 0) {
      setErrors(fieldErrors);
      return;
    }
    if (!consent) {
      toast.error("Please provide your consent to continue.");
      return;
    }

    setErrors({});
    setSubmitting(true);

    (async () => {
      // Unique event_id shared by the browser Lead event and the stored record
      // (preparation for a future Conversions API implementation).
      const metaEventId = generateEventId();
      try {
        const fd = new FormData();
        fd.append("full_name", values.name.trim());
        fd.append("contact_number", `+91${digitsOnly(values.phone)}`);
        fd.append("email_address", values.email.trim().toLowerCase());
        fd.append("city", city.trim());
        fd.append("occupation", occupation.trim());
        fd.append("employment_type", employmentType);
        fd.append("monthly_income_range", incomeRange);
        fd.append("funding_objective", fundingObjective);
        fd.append("preferred_contact_time", contactTime);
        fd.append("credit_score_range", scoreRange);
        fd.append("has_overdues", hasOverdues);
        selectedChallenges.forEach((c) => fd.append("credit_challenges", c));
        fd.append("consent", consent ? "true" : "false");
        fd.append("turnstile_token", turnstileToken);
        fd.append("meta_event_id", metaEventId);
        fd.append("website", honeypot);
        fd.append("utm_source", attribution.current.utm_source);
        fd.append("utm_medium", attribution.current.utm_medium);
        fd.append("utm_campaign", attribution.current.utm_campaign);
        fd.append("referrer", attribution.current.referrer);
        fd.append("landing_page", attribution.current.landing_page);
        if (file) fd.append("report", file);

        const res = await fetch("/api/public/credit-resolution", {
          method: "POST",
          body: fd,
        });
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as {
            error?: string;
            issues?: Record<string, string[]>;
          };
          if (body.issues) {
            const fe: Record<string, string> = {};
            if (body.issues.contact_number?.[0]) fe.phone = body.issues.contact_number[0];
            if (body.issues.email_address?.[0]) fe.email = body.issues.email_address[0];
            if (body.issues.full_name?.[0]) fe.name = body.issues.full_name[0];
            if (Object.keys(fe).length > 0) {
              setErrors(fe);
              setTouched({ name: true, phone: true, email: true });
              toast.error("Please fix the highlighted fields and try again.");
              return;
            }
          }
          throw new Error(body?.error ?? "Submission failed");
        }
        const body = (await res.json()) as { case_reference?: string | null };
        setCaseReference(body.case_reference ?? null);
        setSubmitted(true);
        trackLead(metaEventId, {
          lead_type: "credit_resolution",
          content_name: "Credit Resolution Assessment",
        });
        trackGenerateLead({
          lead_type: "credit_resolution",
          content_name: "Credit Resolution Assessment",
        });
        toast.success("Assessment request received");
        if (typeof window !== "undefined") {
          window.scrollTo({ top: window.scrollY, behavior: "auto" });
        }
      } catch (err) {
        console.error(err);
        toast.error(
          "We couldn't submit your request. Please try again or message us on WhatsApp.",
        );
      } finally {
        setSubmitting(false);
      }
    })();
  }

  if (submitted) {
    return (
      <div className="rounded-2xl border border-border bg-card p-8 text-center sm:p-10 shadow-xl">
        <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-accent/10">
          <CheckCircle2 className="size-8 text-accent" />
        </div>
        <h3 className="mt-5 text-2xl font-semibold text-primary">Assessment Request Received</h3>
        {caseReference ? (
          <div className="mx-auto mt-5 inline-block rounded-lg border-l-4 border-[var(--gold)] border-y border-r border-border bg-[var(--surface)] px-5 py-3 text-left">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              Case Reference
            </p>
            <p className="mt-1 text-lg font-bold tracking-wide text-primary">{caseReference}</p>
          </div>
        ) : null}
        <p className="mx-auto mt-5 max-w-md text-muted-foreground">
          Thank you for contacting CredUnique. Our team will review your submission and contact you
          regarding the next steps.
        </p>
        <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <a href={waLink(WA_MESSAGE)} target="_blank" rel="noreferrer">
            <Button className="h-11 px-6 bg-[var(--whatsapp)] text-[var(--whatsapp-foreground)] hover:bg-[var(--whatsapp)]/90">
              <MessageCircle /> Message on WhatsApp
            </Button>
          </a>
          <Link to="/services">
            <Button variant="outline" className="h-11 px-6">
              <ListChecks /> Back to Services
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const fieldClass = (field: keyof typeof values) =>
    errors[field] ? "border-destructive focus-visible:ring-destructive/40" : "";

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-2xl ring-1 ring-primary/5"
    >
      {/* Basic */}
      <h3 className="text-sm font-semibold uppercase tracking-[0.14em] text-primary">
        Basic information
      </h3>
      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="name">Full name *</Label>
          <Input
            id="name"
            required
            maxLength={100}
            autoComplete="name"
            value={values.name}
            onChange={(e) => handleChange("name", e.target.value)}
            onBlur={() => handleBlur("name")}
            aria-invalid={!!errors.name}
            className={fieldClass("name")}
          />
          {errors.name ? <p className="text-xs text-destructive">{errors.name}</p> : null}
        </div>
        <div className="space-y-2">
          <Label htmlFor="phone">Mobile number *</Label>
          <div
            className={`flex items-stretch overflow-hidden rounded-md border bg-background transition-colors focus-within:ring-1 ${
              errors.phone
                ? "border-destructive focus-within:border-destructive focus-within:ring-destructive/40"
                : "border-input focus-within:border-ring focus-within:ring-ring/40"
            }`}
          >
            <span
              aria-hidden="true"
              className="flex select-none items-center gap-1.5 border-r border-input bg-[var(--surface)] px-3 text-sm font-semibold text-primary"
            >
              <span className="text-base leading-none">🇮🇳</span>
              <span>+91</span>
            </span>
            <Input
              id="phone"
              type="tel"
              required
              maxLength={11}
              autoComplete="tel-national"
              inputMode="numeric"
              placeholder="10-digit mobile number"
              value={values.phone}
              onChange={(e) => handleChange("phone", e.target.value)}
              onBlur={() => handleBlur("phone")}
              aria-invalid={!!errors.phone}
              className="h-10 flex-1 rounded-none border-0 bg-transparent px-3 text-base shadow-none placeholder:text-muted-foreground focus-visible:ring-0 focus-visible:ring-offset-0"
            />
          </div>
          {errors.phone ? <p className="text-xs text-destructive">{errors.phone}</p> : null}
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">Email address *</Label>
          <Input
            id="email"
            type="email"
            required
            maxLength={255}
            autoComplete="email"
            value={values.email}
            onChange={(e) => handleChange("email", e.target.value)}
            onBlur={() => handleBlur("email")}
            aria-invalid={!!errors.email}
            className={fieldClass("email")}
          />
          {errors.email ? <p className="text-xs text-destructive">{errors.email}</p> : null}
        </div>
        <div className="space-y-2">
          <Label htmlFor="city">City</Label>
          <Input
            id="city"
            maxLength={120}
            autoComplete="address-level2"
            value={city}
            onChange={(e) => setCity(e.target.value)}
          />
        </div>
      </div>

      {/* Professional */}
      <h3 className="mt-8 text-sm font-semibold uppercase tracking-[0.14em] text-primary">
        Professional details
      </h3>
      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="occupation">Occupation</Label>
          <Input
            id="occupation"
            maxLength={120}
            value={occupation}
            onChange={(e) => setOccupation(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="employment_type">Employment type</Label>
          <select
            id="employment_type"
            className={selectClass}
            value={employmentType}
            onChange={(e) => setEmploymentType(e.target.value)}
          >
            <option value="">Select…</option>
            {EMPLOYMENT_TYPES.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="income_range">Monthly income range</Label>
          <select
            id="income_range"
            className={selectClass}
            value={incomeRange}
            onChange={(e) => setIncomeRange(e.target.value)}
          >
            <option value="">Select…</option>
            {INCOME_RANGES.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Funding objective + contact time */}
      <h3 className="mt-8 text-sm font-semibold uppercase tracking-[0.14em] text-primary">
        Funding objective
      </h3>
      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="funding_objective">Funding objective</Label>
          <select
            id="funding_objective"
            className={selectClass}
            value={fundingObjective}
            onChange={(e) => setFundingObjective(e.target.value)}
          >
            <option value="">Select…</option>
            {FUNDING_OBJECTIVES.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="contact_time">Preferred contact time</Label>
          <select
            id="contact_time"
            className={selectClass}
            value={contactTime}
            onChange={(e) => setContactTime(e.target.value)}
          >
            <option value="">Select…</option>
            {CONTACT_TIMES.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Credit */}
      <h3 className="mt-8 text-sm font-semibold uppercase tracking-[0.14em] text-primary">
        Credit details
      </h3>
      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="score_range">Approximate credit score</Label>
          <select
            id="score_range"
            className={selectClass}
            value={scoreRange}
            onChange={(e) => setScoreRange(e.target.value)}
          >
            <option value="">Select…</option>
            {SCORE_RANGES.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="overdues">Existing overdues</Label>
          <select
            id="overdues"
            className={selectClass}
            value={hasOverdues}
            onChange={(e) => setHasOverdues(e.target.value)}
          >
            <option value="">Select…</option>
            <option value="yes">Yes</option>
            <option value="no">No</option>
          </select>
        </div>
      </div>

      <div className="mt-5 space-y-3">
        <Label>Current challenges</Label>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {CHALLENGE_OPTIONS.map((c) => (
            <label
              key={c}
              className="flex items-start gap-2.5 rounded-md border border-border bg-background px-3 py-2.5 text-sm text-foreground/80"
            >
              <Checkbox
                checked={selectedChallenges.includes(c)}
                onCheckedChange={(checked) => toggleChallenge(c, checked === true)}
                className="mt-0.5"
              />
              <span>{c}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Upload */}
      <h3 className="mt-8 text-sm font-semibold uppercase tracking-[0.14em] text-primary">
        Credit report (optional)
      </h3>
      <div className="mt-5 space-y-2">
        <label
          htmlFor="report"
          className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-input bg-background px-4 py-8 text-center transition-colors hover:border-primary/40"
        >
          <Upload className="size-6 text-accent" />
          <span className="text-sm font-medium text-foreground">
            {file ? file.name : "Upload your credit report (PDF)"}
          </span>
          <span className="text-xs text-muted-foreground">
            CIBIL, Experian, CRIF or Equifax · PDF only · up to 10 MB
          </span>
          <input
            id="report"
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={(e) => handleFile(e.target.files?.[0] ?? null)}
          />
        </label>
        {fileError ? <p className="text-xs text-destructive">{fileError}</p> : null}
        <p className="text-xs leading-relaxed text-muted-foreground">
          Uploading your latest credit report helps us assess your profile faster and provide more
          accurate guidance.
        </p>
      </div>

      {/* Honeypot */}
      <div
        aria-hidden="true"
        className="absolute left-[-9999px] h-0 w-0 overflow-hidden"
        style={{ position: "absolute" }}
      >
        <label htmlFor="cr-website">Website</label>
        <input
          type="text"
          id="cr-website"
          name="website"
          tabIndex={-1}
          autoComplete="off"
          value={honeypot}
          onChange={(e) => setHoneypot(e.target.value)}
        />
      </div>

      {/* Consent */}
      <label className="mt-8 flex items-start gap-3 rounded-md border border-border bg-[var(--surface)] p-4 text-sm text-foreground/80">
        <Checkbox
          checked={consent}
          onCheckedChange={(checked) => setConsent(checked === true)}
          className="mt-0.5"
        />
        <span>
          I consent to be contacted by a CredUnique advisor regarding my enquiry and understand that
          CredUnique provides advisory guidance only and does not guarantee credit score improvement
          or loan approval. *
        </span>
      </label>

      <div className="mt-6">
        <Turnstile
          onToken={(t) => setTurnstileToken(t)}
          onExpire={() => setTurnstileToken("")}
          onError={() => setTurnstileToken("")}
        />
      </div>

      <Button
        type="submit"
        disabled={submitting || !isValid}
        className="mt-6 h-12 w-full px-6 text-base font-semibold"
      >
        {submitting ? "Submitting…" : "Submit Assessment Request"}
      </Button>
      <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
        <Clock className="size-3.5" /> An advisor will review and respond during working hours.
      </p>
    </form>
  );
}
