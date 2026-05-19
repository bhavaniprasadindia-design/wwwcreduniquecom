const steps = [
  { n: "01", t: "Understand Requirement", d: "We listen first — purpose, amount, timelines." },
  { n: "02", t: "Profile Evaluation", d: "Eligibility, income and credit profile assessment." },
  { n: "03", t: "Documentation Guidance", d: "Clear checklist and review before submission." },
  { n: "04", t: "Lender Coordination", d: "Right lender match and end-to-end follow-up." },
  { n: "05", t: "Support & Follow-up", d: "Ongoing support until disbursal and beyond." },
];

export function Process() {
  return (
    <section className="border-b border-border bg-[var(--surface)] py-20 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="max-w-2xl">
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-accent">How it works</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
            A simple, structured process
          </h2>
        </div>

        <ol className="mt-12 grid gap-4 md:grid-cols-5">
          {steps.map((s, i) => (
            <li
              key={s.n}
              className="relative rounded-2xl border border-border bg-card p-5"
              style={{ boxShadow: "var(--shadow-card)" }}
            >
              <div className="flex items-center gap-3">
                <span className="flex size-9 items-center justify-center rounded-lg bg-primary text-xs font-semibold tracking-[0.12em] text-primary-foreground">
                  {s.n}
                </span>
                {i < steps.length - 1 && (
                  <span
                    className="hidden h-px flex-1 md:block"
                    style={{ background: "linear-gradient(to right, var(--color-accent), transparent)" }}
                    aria-hidden
                  />
                )}
              </div>
              <h3 className="mt-4 text-sm font-semibold text-primary">{s.t}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{s.d}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
