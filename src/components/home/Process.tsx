export type ProcessStep = { n: string; t: string; d: string };

const defaultSteps: ProcessStep[] = [
  { n: "01", t: "Consultation", d: "We listen first — purpose, amount and timelines." },
  { n: "02", t: "Profile Evaluation", d: "Eligibility, income and credit profile assessment." },
  { n: "03", t: "Documentation", d: "Clear checklist and review before submission." },
  { n: "04", t: "Banking Coordination", d: "Right lender match and end-to-end follow-up." },
  { n: "05", t: "Processing Support", d: "Ongoing support until disbursal and beyond." },
];

export function Process({
  steps = defaultSteps,
  eyebrow = "How it works",
  title = "A structured, five-step process",
  subtitle = "Operationally mature. Transparent at every step.",
}: {
  steps?: ProcessStep[];
  eyebrow?: string;
  title?: string;
  subtitle?: string;
}) {
  return (
    <section className="border-b border-border bg-[var(--surface)] py-20 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-accent">{eyebrow}</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-primary sm:text-[2.4rem]">
            {title}
          </h2>
          <p className="mt-4 text-muted-foreground">
            {subtitle}
          </p>
        </div>

        <ol className="mt-12 grid gap-4 md:grid-cols-5">
          {steps.map((s, i) => (
            <li
              key={s.n}
              className="relative rounded-2xl border border-border bg-card p-6"
              style={{ boxShadow: "var(--shadow-card)" }}
            >
              <div className="flex items-center gap-3">
                <span
                  className="flex size-10 items-center justify-center rounded-lg text-xs font-bold tracking-[0.14em] text-white"
                  style={{ background: "linear-gradient(135deg, #0B1B34, #2563EB)" }}
                >
                  {s.n}
                </span>
                {i < steps.length - 1 && (
                  <span
                    className="hidden h-px flex-1 md:block"
                    style={{ background: "linear-gradient(to right, #2563EB, transparent)" }}
                    aria-hidden
                  />
                )}
              </div>
              <h3 className="mt-4 text-base font-semibold text-primary">{s.t}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{s.d}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
