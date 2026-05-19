export function Founder() {
  return (
    <section className="border-b border-border bg-[var(--surface)] py-20 sm:py-24">
      <div className="mx-auto grid max-w-5xl gap-10 px-4 sm:px-6 md:grid-cols-[1fr_2fr] md:items-center">
        <div className="flex aspect-square w-full max-w-[260px] items-center justify-center rounded-2xl border border-border bg-card text-4xl font-semibold text-primary/30">
          CU
        </div>
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-accent">Our approach</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
            Built on guidance, not pressure
          </h2>
          <p className="mt-5 text-muted-foreground">
            CredUnique was created with a simple belief — borrowers deserve clear advice before they
            apply, not a sales pitch after. We focus on understanding your situation, explaining the
            structure honestly, and coordinating with the right lender on your behalf.
          </p>
          <p className="mt-4 text-muted-foreground">
            We work with individuals, professionals and business owners across India and treat every
            enquiry with the discretion it deserves.
          </p>
          <p className="mt-6 text-sm text-muted-foreground/80">
            — Team CredUnique · Powered by Gouranga Technologies LLP
          </p>
        </div>
      </div>
    </section>
  );
}
