import { useMemo, useState } from "react";
import { Calculator, MessageCircle, TrendingDown, Wallet, PiggyBank } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trackContact } from "@/lib/meta-pixel";
import { trackAdsConversion } from "@/lib/ga4";

// WhatsApp number for THIS campaign page only (advisor's direct line).
const WA_NUMBER = "919949462001";

function waLinkLocal(message: string): string {
  return `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(message)}`;
}

// Indicative rate a strong salaried profile (CIBIL 750+) may access after a
// balance transfer. Used only for a rough on-page estimate — the actual rate is
// set by the lender.
const INDICATIVE_NEW_RATE = 8.5; // annual %, indicative

// FOIR-style headroom used to size an indicative top-up: the new EMI plus the
// top-up EMI should stay within roughly the current EMI (so the switch stays
// EMI-neutral or better). This keeps the top-up figure conservative.
function formatINR(n: number): string {
  if (!isFinite(n) || n <= 0) return "₹0";
  return "₹" + Math.round(n).toLocaleString("en-IN");
}

// EMI for a principal P at an annual rate over n months.
function emiFor(P: number, annualRate: number, months: number): number {
  const r = annualRate / 12 / 100;
  if (P <= 0 || months <= 0) return 0;
  if (r === 0) return P / months;
  const pow = Math.pow(1 + r, months);
  return (P * r * pow) / (pow - 1);
}

const inputCls =
  "w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-primary outline-none transition-colors focus:border-accent focus:ring-2 focus:ring-accent/20";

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

export function BtTopUpCalculator() {
  const [outstanding, setOutstanding] = useState<string>("");
  const [currentRate, setCurrentRate] = useState<string>("");
  const [currentEmi, setCurrentEmi] = useState<string>("");
  const [tenure, setTenure] = useState<number>(15);
  const [topUp, setTopUp] = useState<string>("");

  const result = useMemo(() => {
    const principal = Number(outstanding) || 0;
    const oldRate = Number(currentRate) || 0;
    const oldEmi = Number(currentEmi) || 0;
    const topUpNeeded = Number(topUp) || 0;
    const months = tenure * 12;

    const hasInput = principal > 0 && months > 0;

    // New EMI on the transferred balance at the indicative post-transfer rate.
    const newEmiBt = emiFor(principal, INDICATIVE_NEW_RATE, months);

    // Monthly saving vs the current EMI (only when a current EMI was entered).
    const monthlySaving = oldEmi > 0 ? Math.max(oldEmi - newEmiBt, 0) : 0;

    // Indicative top-up: the extra principal whose EMI fits within the freed-up
    // headroom (old EMI - new BT EMI) over the same tenure, capped by what the
    // user asked for. Falls back to a modest headroom when no current EMI given.
    const headroom = oldEmi > 0 ? Math.max(oldEmi - newEmiBt, 0) : newEmiBt * 0.25;
    const eligibleTopUp = ((): number => {
      const r = INDICATIVE_NEW_RATE / 12 / 100;
      if (headroom <= 0) return 0;
      if (r === 0) return headroom * months;
      const pow = Math.pow(1 + r, months);
      return (headroom * (pow - 1)) / (r * pow);
    })();

    const topUpToShow = topUpNeeded > 0 ? Math.min(topUpNeeded, eligibleTopUp) : eligibleTopUp;
    const newEmiWithTopUp = emiFor(principal + topUpToShow, INDICATIVE_NEW_RATE, months);

    return {
      hasInput,
      newEmiBt,
      monthlySaving,
      eligibleTopUp,
      topUpToShow,
      newEmiWithTopUp,
      annualSaving: monthlySaving * 12,
    };
  }, [outstanding, currentRate, currentEmi, tenure, topUp]);

  const waMessage = `Hi CredUnique, I used the Balance Transfer + Top-Up calculator.\n\nCurrent outstanding: ${formatINR(Number(outstanding) || 0)}\nCurrent interest rate: ${currentRate || "—"}%\nCurrent EMI: ${formatINR(Number(currentEmi) || 0)}\nRemaining tenure: ${tenure} years\nTop-up needed: ${formatINR(Number(topUp) || 0)}\n\nEstimated new EMI: ${formatINR(result.newEmiBt)}\nEstimated monthly saving: ${formatINR(result.monthlySaving)}\nEstimated top-up eligible: ${formatINR(result.eligibleTopUp)}\n\nI'd like to discuss my exact savings.`;

  return (
    <section
      id="calculator"
      className="scroll-mt-20 border-b border-border py-16 sm:py-20"
      style={{ background: "linear-gradient(180deg, #ffffff 0%, var(--tint-blue) 100%)" }}
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-accent">
            60-second estimate
          </p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-primary sm:text-[2.4rem]">
            Balance Transfer + Top-Up calculator
          </h2>
          <p className="mt-4 text-muted-foreground">
            See how much you could save each month by switching your existing loan — and how much
            extra you could unlock as a top-up.
          </p>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-5">
          {/* Inputs */}
          <div
            className="rounded-2xl border border-border bg-card p-6 sm:p-8 lg:col-span-3"
            style={{ boxShadow: "var(--shadow-card)" }}
          >
            <div className="flex items-center gap-2 text-primary">
              <Calculator className="size-5 text-accent" />
              <h3 className="text-base font-semibold">Your current loan</h3>
            </div>

            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              <Field label="Current outstanding (₹)" hint="Balance still to be repaid">
                <input
                  className={inputCls}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  placeholder="e.g. 4500000"
                  value={outstanding}
                  onChange={(e) => setOutstanding(e.target.value)}
                />
              </Field>

              <Field label="Current interest rate (% p.a.)">
                <input
                  className={inputCls}
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="0.05"
                  placeholder="e.g. 9.5"
                  value={currentRate}
                  onChange={(e) => setCurrentRate(e.target.value)}
                />
              </Field>

              <Field label="Current EMI (₹)" hint="Your monthly instalment today">
                <input
                  className={inputCls}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  placeholder="e.g. 42000"
                  value={currentEmi}
                  onChange={(e) => setCurrentEmi(e.target.value)}
                />
              </Field>

              <Field label="Top-up amount needed (₹)" hint="Optional — extra funds you want">
                <input
                  className={inputCls}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  placeholder="e.g. 1000000"
                  value={topUp}
                  onChange={(e) => setTopUp(e.target.value)}
                />
              </Field>

              <div className="sm:col-span-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-primary">Remaining tenure</span>
                  <span className="text-sm font-semibold text-accent">{tenure} years</span>
                </div>
                <input
                  className="mt-3 w-full accent-[var(--accent)]"
                  type="range"
                  min={1}
                  max={30}
                  step={1}
                  value={tenure}
                  onChange={(e) => setTenure(Number(e.target.value))}
                />
                <div className="mt-1 flex justify-between text-xs text-muted-foreground">
                  <span>1 yr</span>
                  <span>30 yrs</span>
                </div>
              </div>
            </div>

            <p className="mt-6 text-xs text-muted-foreground">
              Indicative post-transfer rate used: ~{INDICATIVE_NEW_RATE}% p.a. for strong salaried
              profiles. Actual rate varies by lender and profile.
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
                    <TrendingDown className="size-4" />
                    <span className="text-sm">Estimated monthly saving</span>
                  </div>
                  <p className="mt-1 text-3xl font-bold text-white">
                    {result.monthlySaving > 0 ? `${formatINR(result.monthlySaving)}/mo` : "—"}
                  </p>
                  {result.annualSaving > 0 && (
                    <p className="mt-1 text-xs text-white/60">
                      ≈ {formatINR(result.annualSaving)} a year
                    </p>
                  )}
                </div>

                <div className="h-px bg-white/10" />

                <div>
                  <div className="flex items-center gap-2 text-white/70">
                    <Wallet className="size-4" />
                    <span className="text-sm">Estimated new EMI</span>
                  </div>
                  <p className="mt-1 text-2xl font-bold text-white">
                    {formatINR(result.newEmiBt)}/mo
                  </p>
                </div>

                <div className="h-px bg-white/10" />

                <div>
                  <div className="flex items-center gap-2 text-white/70">
                    <PiggyBank className="size-4" />
                    <span className="text-sm">Estimated top-up eligible</span>
                  </div>
                  <p className="mt-1 text-2xl font-bold text-white">
                    {formatINR(result.eligibleTopUp)}
                  </p>
                </div>
              </div>
            ) : (
              <p className="mt-6 flex-1 text-sm text-white/70">
                Enter your current outstanding and EMI to see your estimated savings and top-up.
              </p>
            )}

            <div className="mt-8">
              <a
                href={waLinkLocal(waMessage)}
                target="_blank"
                rel="noreferrer"
                onClick={() => {
                  trackContact({ content_name: "BT Top-Up Calculator WhatsApp" });
                  trackAdsConversion("lead", { content_name: "BT Top-Up Calculator WhatsApp" });
                }}
              >
                <Button
                  size="lg"
                  className="w-full bg-[var(--whatsapp)] text-[var(--whatsapp-foreground)] hover:bg-[var(--whatsapp)]/90"
                >
                  <MessageCircle /> Discuss My Exact Savings
                </Button>
              </a>
            </div>
          </div>
        </div>

        {/* Required compliance disclaimer */}
        <p className="mx-auto mt-6 max-w-3xl text-center text-xs leading-relaxed text-muted-foreground">
          This is an indicative estimate only, not a loan offer or approval. Final eligibility, rate
          and top-up amount are determined by the lender. CredUnique is an independent advisory and
          does not extend credit directly.
        </p>
      </div>
    </section>
  );
}
