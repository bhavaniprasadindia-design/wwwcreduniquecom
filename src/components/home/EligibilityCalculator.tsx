import { useMemo, useState } from "react";
import { Calculator, MessageCircle, TrendingUp, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { waLink } from "@/lib/contact";
import { trackContact } from "@/lib/meta-pixel";
import { trackAdsConversion } from "@/lib/ga4";

// Indicative parameters per loan type. Rates are typical starting points used
// only for a rough on-page estimate — actual terms depend on the lender and the
// applicant's profile.
type LoanType = {
  value: string;
  label: string;
  rate: number; // annual %, indicative
  maxTenure: number; // years
  defaultTenure: number;
};

const LOAN_TYPES: LoanType[] = [
  { value: "home", label: "Home Loan", rate: 8.6, maxTenure: 30, defaultTenure: 20 },
  { value: "lap", label: "Loan Against Property", rate: 10.5, maxTenure: 15, defaultTenure: 12 },
  { value: "business", label: "Business Loan", rate: 15, maxTenure: 5, defaultTenure: 4 },
  { value: "personal", label: "Personal Loan", rate: 12.5, maxTenure: 5, defaultTenure: 4 },
  { value: "car", label: "Car / Vehicle Loan", rate: 9.5, maxTenure: 7, defaultTenure: 5 },
];

// FOIR — the share of monthly income that can go toward all EMIs.
const FOIR = 0.5;

function formatINR(n: number): string {
  if (!isFinite(n) || n <= 0) return "₹0";
  return "₹" + Math.round(n).toLocaleString("en-IN");
}

// EMI for a principal P at monthly rate r over n months.
function emiFor(P: number, annualRate: number, months: number): number {
  const r = annualRate / 12 / 100;
  if (r === 0) return P / months;
  const pow = Math.pow(1 + r, months);
  return (P * r * pow) / (pow - 1);
}

// Maximum principal affordable given a monthly EMI budget.
function maxPrincipal(budget: number, annualRate: number, months: number): number {
  const r = annualRate / 12 / 100;
  if (budget <= 0) return 0;
  if (r === 0) return budget * months;
  const pow = Math.pow(1 + r, months);
  return (budget * (pow - 1)) / (r * pow);
}

function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-primary">{label}</span>
      <div className="mt-1.5">{children}</div>
      {hint ? <span className="mt-1 block text-xs text-muted-foreground">{hint}</span> : null}
    </label>
  );
}

const inputCls =
  "w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-primary outline-none transition-colors focus:border-accent focus:ring-2 focus:ring-accent/20";

export function EligibilityCalculator() {
  const [loanType, setLoanType] = useState<LoanType>(LOAN_TYPES[0]);
  const [income, setIncome] = useState<string>("");
  const [existingEmi, setExistingEmi] = useState<string>("");
  const [amount, setAmount] = useState<string>("");
  const [tenure, setTenure] = useState<number>(LOAN_TYPES[0].defaultTenure);

  const onTypeChange = (value: string) => {
    const next = LOAN_TYPES.find((t) => t.value === value) ?? LOAN_TYPES[0];
    setLoanType(next);
    setTenure(next.defaultTenure);
  };

  const result = useMemo(() => {
    const monthlyIncome = Number(income) || 0;
    const otherEmi = Number(existingEmi) || 0;
    const requested = Number(amount) || 0;
    const months = tenure * 12;

    const budget = Math.max(monthlyIncome * FOIR - otherEmi, 0);
    const eligibleAmount = maxPrincipal(budget, loanType.rate, months);
    const requestedEmi = requested > 0 ? emiFor(requested, loanType.rate, months) : 0;

    const hasInput = monthlyIncome > 0;
    const eligible = requested > 0 && requestedEmi > 0 && requestedEmi <= budget;

    return {
      hasInput,
      budget,
      eligibleAmount,
      requestedEmi,
      requested,
      eligible,
      months,
    };
  }, [income, existingEmi, amount, tenure, loanType]);

  const waMessage = `Hi CredUnique, I used the eligibility calculator.\n\nLoan type: ${loanType.label}\nMonthly income: ${formatINR(Number(income) || 0)}\nLoan amount needed: ${formatINR(Number(amount) || 0)}\nTenure: ${tenure} years\nEstimated eligible amount: ${formatINR(result.eligibleAmount)}\n\nI'd like personalised guidance.`;

  return (
    <section
      id="eligibility"
      className="scroll-mt-24 border-b border-border py-20 sm:py-24"
      style={{ background: "linear-gradient(180deg, #ffffff 0%, var(--tint-blue) 100%)" }}
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-accent">
            Instant Estimate
          </p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-primary sm:text-[2.4rem]">
            Loan eligibility &amp; EMI calculator
          </h2>
          <p className="mt-4 text-muted-foreground">
            Get a quick, indicative estimate of how much you may be eligible for and your monthly
            EMI — no sign-up, no message required. For a precise assessment, talk to an advisor.
          </p>
        </div>

        <div className="mt-12 grid gap-6 lg:grid-cols-5">
          {/* Inputs */}
          <div
            className="rounded-2xl border border-border bg-card p-6 sm:p-8 lg:col-span-3"
            style={{ boxShadow: "var(--shadow-card)" }}
          >
            <div className="flex items-center gap-2 text-primary">
              <Calculator className="size-5 text-accent" />
              <h3 className="text-base font-semibold">Your details</h3>
            </div>

            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              <Field label="Loan type">
                <select
                  className={inputCls}
                  value={loanType.value}
                  onChange={(e) => onTypeChange(e.target.value)}
                >
                  {LOAN_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Monthly income (₹)" hint="Your net take-home per month">
                <input
                  className={inputCls}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  placeholder="e.g. 80000"
                  value={income}
                  onChange={(e) => setIncome(e.target.value)}
                />
              </Field>

              <Field label="Loan amount needed (₹)">
                <input
                  className={inputCls}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  placeholder="e.g. 2500000"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </Field>

              <Field label="Existing EMIs (₹)" hint="Total of any current monthly EMIs">
                <input
                  className={inputCls}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  placeholder="e.g. 12000"
                  value={existingEmi}
                  onChange={(e) => setExistingEmi(e.target.value)}
                />
              </Field>

              <div className="sm:col-span-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-primary">Tenure</span>
                  <span className="text-sm font-semibold text-accent">{tenure} years</span>
                </div>
                <input
                  className="mt-3 w-full accent-[var(--accent)]"
                  type="range"
                  min={1}
                  max={loanType.maxTenure}
                  step={1}
                  value={tenure}
                  onChange={(e) => setTenure(Number(e.target.value))}
                />
                <div className="mt-1 flex justify-between text-xs text-muted-foreground">
                  <span>1 yr</span>
                  <span>{loanType.maxTenure} yrs</span>
                </div>
              </div>
            </div>

            <p className="mt-6 text-xs text-muted-foreground">
              Indicative rate used: ~{loanType.rate}% p.a. Rates vary by lender and profile.
            </p>
          </div>

          {/* Results */}
          <div
            className="flex flex-col rounded-2xl border border-accent/20 p-6 text-primary-foreground sm:p-8 lg:col-span-2"
            style={{ background: "linear-gradient(160deg, #0B1B34 0%, #10284D 60%, #2563EB 140%)" }}
          >
            <h3 className="text-base font-semibold text-white/90">Your estimate</h3>

            {result.hasInput ? (
              <div className="mt-6 space-y-5">
                <div>
                  <div className="flex items-center gap-2 text-white/70">
                    <TrendingUp className="size-4" />
                    <span className="text-sm">Estimated eligible amount</span>
                  </div>
                  <p className="mt-1 text-3xl font-bold text-white">
                    {formatINR(result.eligibleAmount)}
                  </p>
                </div>

                <div className="h-px bg-white/10" />

                <div>
                  <div className="flex items-center gap-2 text-white/70">
                    <Wallet className="size-4" />
                    <span className="text-sm">
                      EMI on {formatINR(result.requested)}
                    </span>
                  </div>
                  <p className="mt-1 text-2xl font-bold text-white">
                    {result.requested > 0 ? `${formatINR(result.requestedEmi)}/mo` : "—"}
                  </p>
                </div>

                {result.requested > 0 && (
                  <div
                    className={`rounded-lg px-3 py-2.5 text-sm font-medium ${
                      result.eligible
                        ? "bg-emerald-400/15 text-emerald-100"
                        : "bg-amber-400/15 text-amber-100"
                    }`}
                  >
                    {result.eligible
                      ? "Looks within reach based on your income."
                      : "This EMI may exceed a comfortable limit — a longer tenure or higher income could help."}
                  </div>
                )}
              </div>
            ) : (
              <p className="mt-6 flex-1 text-sm text-white/70">
                Enter your monthly income to see an instant estimate of your eligibility and EMI.
              </p>
            )}

            <div className="mt-8">
              <a
                href={waLink(waMessage)}
                target="_blank"
                rel="noreferrer"
                onClick={() => {
                  trackContact({ content_name: "Eligibility Calculator WhatsApp" });
                  trackAdsConversion("lead", { content_name: "Eligibility Calculator WhatsApp" });
                }}
              >
                <Button
                  size="lg"
                  className="w-full bg-[var(--whatsapp)] text-[var(--whatsapp-foreground)] hover:bg-[var(--whatsapp)]/90"
                >
                  <MessageCircle /> Discuss my eligibility
                </Button>
              </a>
              <p className="mt-3 text-center text-[11px] leading-relaxed text-white/55">
                This is an indicative estimate only, not a loan offer or approval. Final eligibility
                is determined by the lender.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
