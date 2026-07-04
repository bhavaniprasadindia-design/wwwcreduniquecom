import { createFileRoute } from "@tanstack/react-router";
import { Link } from "@tanstack/react-router";
import {
  Award,
  Building2,
  CheckCircle2,
  MessageCircle,
  ShieldCheck,
  TrendingDown,
  Users,
  Home,
  BadgeCheck,
  Wallet,
} from "lucide-react";
import logoHorizontal from "@/assets/logo-horizontal.svg";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Process, type ProcessStep } from "@/components/home/Process";
import { LenderLogos } from "@/components/home/LenderLogos";
import { LpLeadForm } from "@/components/lp/LpLeadForm";
import { BtTopUpCalculator } from "@/components/lp/BtTopUpCalculator";
import { trackContact } from "@/lib/meta-pixel";
import { trackAdsConversion } from "@/lib/ga4";

const WA_NUMBER = "919949462001";
const HERO_WA_MSG =
  "Hi CredUnique, I'd like to explore lowering my EMI with a Balance Transfer + Top-Up.";
const FINAL_WA_MSG =
  "Hi CredUnique, I read your Balance Transfer + Top-Up page and want to check my savings.";

function waLinkLocal(message: string): string {
  return `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(message)}`;
}

const META_TITLE =
  "Balance Transfer + Top-Up for Hyderabad Professionals | CredUnique";
const META_DESC =
  "Salaried IT professionals in Hyderabad are cutting their home loan EMI by ₹8,000–15,000/month with a balance transfer + top-up. Check your savings in 60 seconds.";

export const Route = createFileRoute("/balance-transfer-topup")({
  head: () => ({
    meta: [
      { title: META_TITLE },
      { name: "description", content: META_DESC },
      { name: "robots", content: "noindex, follow" },
      { property: "og:title", content: META_TITLE },
      { property: "og:description", content: META_DESC },
      { property: "og:type", content: "website" },
      {
        property: "og:url",
        content: "https://www.credunique.com/balance-transfer-topup",
      },
    ],
    links: [
      {
        rel: "canonical",
        href: "https://www.credunique.com/balance-transfer-topup",
      },
    ],
  }),
  component: BalanceTransferTopUpPage,
});

const trustStrip = [
  { icon: Award, label: "8+ years advising Hyderabad professionals" },
  { icon: Building2, label: "Multi-bank network" },
  { icon: ShieldCheck, label: "No spam calls, advisor-led only" },
];

const audience = [
  {
    icon: Users,
    title: "Salaried IT / software professionals",
    desc: "Working in Gachibowli, HITEC City, Kondapur, Madhapur or the Financial District.",
  },
  {
    icon: Home,
    title: "Existing home loan or LAP",
    desc: "A loan that has been running for 2+ years — the sweet spot for a beneficial switch.",
  },
  {
    icon: BadgeCheck,
    title: "CIBIL score 750+",
    desc: "A strong credit profile that qualifies you for the sharpest transfer rates.",
  },
  {
    icon: Wallet,
    title: "Want lower EMI or extra funds",
    desc: "Reduce your monthly outgo, or unlock a top-up for renovation, investment or education.",
  },
];

const processSteps: ProcessStep[] = [
  {
    n: "01",
    t: "Consultation",
    d: "We review your current loan and map your Balance Transfer + Top-Up options.",
  },
  { n: "02", t: "Profile Evaluation", d: "Eligibility, income and credit profile assessment." },
  { n: "03", t: "Documentation", d: "Clear checklist and review before submission." },
  { n: "04", t: "Banking Coordination", d: "Right lender match and end-to-end follow-up." },
  { n: "05", t: "Processing Support", d: "Ongoing support until disbursal and beyond." },
];

const faqs = [
  {
    q: "Will a balance transfer affect my CIBIL score?",
    a: "A balance transfer involves a fresh loan application, which typically causes a small, temporary dip due to the lender's enquiry. For a healthy profile this recovers quickly, and closing the old loan on time is reported positively. It does not damage a good score in any lasting way.",
  },
  {
    q: "What documents are needed?",
    a: "Usually your KYC (ID and address proof), recent salary slips and bank statements, and your existing loan documents — the sanction letter, statement of account and a foreclosure/outstanding letter from your current lender. We share an exact checklist upfront so nothing is missed.",
  },
  {
    q: "How long does the process take?",
    a: "For a clean salaried profile it is commonly 1–3 weeks from document submission to disbursal, depending on the new lender and how quickly your current lender issues the foreclosure statement. We coordinate both sides to keep it moving.",
  },
  {
    q: "Is there a processing fee?",
    a: "Lenders may charge a processing fee (often a small percentage of the loan) and there can be legal/valuation charges. These vary by lender and are frequently negotiable — we help you weigh them against your monthly savings so the switch actually makes sense.",
  },
  {
    q: "Can I get a top-up even if I don't need to transfer my loan?",
    a: "Often yes — many lenders offer a top-up on your existing loan without a full transfer. We assess both routes and recommend whichever gives you the better rate and terms for your situation.",
  },
];

function BalanceTransferTopUpPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      {/* Minimal top bar: logo + WhatsApp only (no nav). */}
      <header className="sticky top-0 z-40 border-b border-border bg-card/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <Link to="/" aria-label="CredUnique — Home" className="flex items-center">
            <img src={logoHorizontal} alt="CredUnique" className="h-8 w-auto" />
          </Link>
          <a
            href={waLinkLocal(HERO_WA_MSG)}
            target="_blank"
            rel="noreferrer"
            onClick={() => {
              trackContact({ content_name: "BT Header WhatsApp" });
              trackAdsConversion("lead", { content_name: "BT Header WhatsApp" });
            }}
            className="inline-flex items-center gap-2 rounded-full bg-[var(--whatsapp)] px-3.5 py-2 text-sm font-semibold text-[var(--whatsapp-foreground)] transition-colors hover:bg-[var(--whatsapp)]/90"
          >
            <MessageCircle className="size-4" />
            <span className="hidden sm:inline">WhatsApp</span>
            <span className="sm:hidden">Chat</span>
          </a>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden bg-primary text-primary-foreground">
          <div
            className="absolute inset-0 opacity-40"
            style={{ background: "var(--gradient-hero)" }}
            aria-hidden
          />
          <div className="relative mx-auto max-w-4xl px-4 py-16 text-center sm:px-6 sm:py-24">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.22em] text-white/85">
              <span className="size-1.5 rounded-full bg-[var(--gold)]" />
              Balance Transfer + Top-Up · Hyderabad
            </span>
            <h1 className="mx-auto mt-5 max-w-3xl text-balance text-3xl font-bold tracking-tight sm:text-[2.75rem] sm:leading-[1.1]">
              Still Paying Your Old Home Loan Rate? Hyderabad Techies Are Saving
              ₹8,000–15,000/Month by Switching.
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-lg text-primary-foreground/85">
              Balance Transfer + Top-Up — lower your EMI and unlock extra funds from your existing
              loan, without starting from scratch.
            </p>

            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <a href="#calculator" className="w-full sm:w-auto">
                <Button
                  size="lg"
                  className="h-12 w-full px-7 text-base font-semibold sm:w-auto"
                >
                  <TrendingDown /> Check My Savings in 60 Seconds
                </Button>
              </a>
              <a
                href={waLinkLocal(HERO_WA_MSG)}
                target="_blank"
                rel="noreferrer"
                className="w-full sm:w-auto"
                onClick={() => {
                  trackContact({ content_name: "BT Hero WhatsApp" });
                  trackAdsConversion("lead", { content_name: "BT Hero WhatsApp" });
                }}
              >
                <Button
                  size="lg"
                  className="h-12 w-full bg-[var(--whatsapp)] px-7 text-base font-semibold text-[var(--whatsapp-foreground)] hover:bg-[var(--whatsapp)]/90 sm:w-auto"
                >
                  <MessageCircle /> Talk on WhatsApp
                </Button>
              </a>
            </div>

            <ul className="mx-auto mt-10 flex max-w-3xl flex-col items-stretch justify-center gap-3 sm:flex-row sm:flex-wrap">
              {trustStrip.map(({ icon: Icon, label }) => (
                <li
                  key={label}
                  className="flex items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/[0.06] px-3.5 py-2 text-xs font-medium text-primary-foreground/90"
                >
                  <Icon className="size-4 shrink-0 text-[var(--gold)]" />
                  {label}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Are you overpaying? */}
        <section className="border-b border-border bg-background py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-accent">
                Are you overpaying?
              </p>
              <h2 className="mt-3 text-3xl font-bold tracking-tight text-primary sm:text-[2.4rem]">
                The difference a switch can make
              </h2>
              <p className="mt-4 text-muted-foreground">
                A quick, illustrative look at how a Balance Transfer + Top-Up typically reshapes your
                monthly outgo.
              </p>
            </div>

            <div className="mx-auto mt-10 grid max-w-4xl gap-5 sm:grid-cols-2">
              <div className="rounded-2xl border border-border bg-card p-6 sm:p-8">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                  What you're likely paying now
                </p>
                <ul className="mt-5 space-y-3 text-sm text-foreground/80">
                  <li className="flex items-start gap-2.5">
                    <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-muted-foreground" />
                    Higher legacy interest rate (often 9.5%+)
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-muted-foreground" />
                    A larger EMI eating into monthly savings
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-muted-foreground" />
                    No easy way to draw extra funds
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-muted-foreground" />
                    More interest paid over the full tenure
                  </li>
                </ul>
              </div>

              <div
                className="rounded-2xl border border-accent/30 p-6 text-primary-foreground sm:p-8"
                style={{
                  background:
                    "linear-gradient(160deg, #0B1B34 0%, #10284D 60%, #2563EB 140%)",
                }}
              >
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--gold)]">
                  What a BT + Top-Up could look like
                </p>
                <ul className="mt-5 space-y-3 text-sm text-white/90">
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[var(--gold)]" />
                    A sharper rate for strong CIBIL 750+ profiles
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[var(--gold)]" />
                    A lower EMI — freeing up ₹8,000–15,000/month
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[var(--gold)]" />
                    An optional top-up for renovation or investment
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[var(--gold)]" />
                    Potentially large interest savings over time
                  </li>
                </ul>
              </div>
            </div>

            <p className="mx-auto mt-6 max-w-2xl text-center text-xs text-muted-foreground">
              Indicative only, not an offer. Actual figures depend on your profile and the lender.
            </p>
          </div>
        </section>

        {/* Calculator */}
        <BtTopUpCalculator />

        {/* Who this is for */}
        <section className="border-b border-border bg-background py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-accent">
                Who this is for
              </p>
              <h2 className="mt-3 text-3xl font-bold tracking-tight text-primary sm:text-[2.4rem]">
                Built for Hyderabad's salaried professionals
              </h2>
            </div>
            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {audience.map(({ icon: Icon, title, desc }) => (
                <div key={title} className="rounded-2xl border border-border bg-card p-6">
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

        {/* How it works (reused Process component, reframed step 1) */}
        <Process
          steps={processSteps}
          subtitle="From reviewing your current loan to disbursal — transparent at every step."
        />

        {/* Lender network (reused) */}
        <LenderLogos />

        {/* FAQ */}
        <section className="border-b border-border bg-background py-16 sm:py-20">
          <div className="mx-auto max-w-3xl px-4 sm:px-6">
            <div className="text-center">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-accent">
                Good to know
              </p>
              <h2 className="mt-3 text-3xl font-bold tracking-tight text-primary sm:text-[2.4rem]">
                Frequently asked questions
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

        {/* Final CTA + lead form */}
        <section className="relative overflow-hidden bg-primary py-16 text-primary-foreground sm:py-20">
          <div
            className="absolute inset-0 opacity-40"
            style={{ background: "var(--gradient-hero)" }}
            aria-hidden
          />
          <div className="relative mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:items-center lg:gap-14">
            <div>
              <h2 className="text-3xl font-bold tracking-tight sm:text-[2.4rem] sm:leading-[1.15]">
                See your exact savings — talk to an advisor today
              </h2>
              <p className="mt-4 max-w-xl text-primary-foreground/85">
                Share your details and a CredUnique advisor will walk you through your Balance
                Transfer + Top-Up options — no pressure, no spam calls. Prefer to chat now? Message
                us on WhatsApp.
              </p>
              <a
                href={waLinkLocal(FINAL_WA_MSG)}
                target="_blank"
                rel="noreferrer"
                className="mt-7 inline-block"
                onClick={() => {
                  trackContact({ content_name: "BT Final CTA WhatsApp" });
                  trackAdsConversion("lead", { content_name: "BT Final CTA WhatsApp" });
                }}
              >
                <Button
                  size="lg"
                  className="h-12 bg-[var(--whatsapp)] px-7 text-base font-semibold text-[var(--whatsapp-foreground)] hover:bg-[var(--whatsapp)]/90"
                >
                  <MessageCircle /> Talk on WhatsApp
                </Button>
              </a>
            </div>

            <div>
              <LpLeadForm
                source="meta_bt_topup_hyderabad"
                heading="Get your savings estimate"
                subtext="An advisor will call you back during working hours."
                ctaLabel="Request a callback"
                waMessage={FINAL_WA_MSG}
                offerName="Balance Transfer + Top-Up (Hyderabad)"
                waNumber={WA_NUMBER}
              />
            </div>
          </div>
        </section>
      </main>

      {/* Minimal footer with compliance note + legal links. */}
      <footer className="border-t border-border bg-card py-8">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <p className="text-xs leading-relaxed text-muted-foreground">
            This is an indicative estimate only, not a loan offer or approval. Final eligibility,
            rate and top-up amount are determined by the lender. CredUnique is an independent
            advisory and does not extend credit directly.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
            <span>© {new Date().getFullYear()} CredUnique</span>
            <Link to="/privacy" className="hover:text-primary">
              Privacy
            </Link>
            <Link to="/terms" className="hover:text-primary">
              Terms
            </Link>
            <Link to="/disclaimer" className="hover:text-primary">
              Disclaimer
            </Link>
            <Link to="/contact" className="hover:text-primary">
              Contact
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
