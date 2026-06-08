import { Compass, Headphones, ListChecks, ShieldCheck } from "lucide-react";

const items = [
  { icon: Compass, title: "Practical Guidance", desc: "Real-world funding, banking and advisory guidance grounded in your profile and goals." },
  { icon: ListChecks, title: "Structured Approach", desc: "A clear, step-by-step path from enquiry to disbursal." },
  { icon: Headphones, title: "Dedicated Support", desc: "A single point of contact throughout the journey." },
  { icon: ShieldCheck, title: "Transparent Consultation", desc: "Honest conversations on eligibility, banking solutions, charges and timelines." },
];

export function WhyUs() {
  return (
    <section
      className="relative border-b border-border py-20 sm:py-24"
      style={{ background: "linear-gradient(180deg, var(--tint-blue) 0%, #ffffff 100%)" }}
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-accent">Why CredUnique</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-primary sm:text-[2.4rem]">
            Trusted by professionals who value structure
          </h2>
        </div>
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {items.map(({ icon: Icon, title, desc }) => (
            <div
              key={title}
              className="rounded-2xl border border-border bg-card p-6 transition-all duration-300 hover:-translate-y-1 hover:border-accent/50"
              style={{ boxShadow: "var(--shadow-card)" }}
            >
              <div
                className="flex size-11 items-center justify-center rounded-xl text-white"
                style={{ background: "linear-gradient(135deg, #10284D, #2563EB)" }}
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
  );
}
