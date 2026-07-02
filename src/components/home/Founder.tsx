import { Link } from "@tanstack/react-router";
import { ArrowRight, Handshake, ShieldCheck, Sparkles } from "lucide-react";

export function Founder() {
  return (
    <section className="border-b border-border bg-background py-20 sm:py-24">
      <div className="mx-auto grid max-w-6xl gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-5">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-accent">Our approach</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-primary sm:text-[2.4rem]">
            Built on guidance, not pressure.
          </h2>
          <div className="mt-6 space-y-4 text-muted-foreground">
            <p>
              CredUnique began with a simple belief — borrowers deserve clear, honest advice before
              they apply, not a sales pitch after. We take time to understand your situation,
              explain the structure plainly, and coordinate with a lender that genuinely fits.
            </p>
            <p>
              We work with individuals, professionals, MSMEs, traders, manufacturers, contractors,
              builders, startups and educational institutions across India, and we treat every
              enquiry with the discretion it deserves.
            </p>
            <p>
              <Link
                to="/industries-we-serve"
                className="inline-flex items-center gap-1 text-sm font-medium text-accent transition-colors hover:text-primary"
              >
                Explore Industries We Serve <ArrowRight className="size-4" />
              </Link>
            </p>
          </div>
          <p className="mt-8 text-sm font-medium text-primary">
            Speak with Bhavani Prasad, your dedicated advisor
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Founder &amp; Strategic Financial Consultant, CredUnique
          </p>
        </div>


        <div className="lg:col-span-7">
          <div className="grid gap-4 sm:grid-cols-2">
            {[
              { icon: ShieldCheck, t: "Advisor-first", d: "We start with your situation — never with a product pitch." },
              { icon: Handshake, t: "Relationship-driven", d: "A single advisor stays with you through every step." },
              { icon: Sparkles, t: "Operationally mature", d: "Backed by structured processes and lender experience." },
              { icon: ShieldCheck, t: "Customer-first", d: "Practical consultation with full transparency on terms." },
            ].map((it) => (
              <div
                key={it.t}
                className="rounded-2xl border border-border bg-card p-5"
                style={{ boxShadow: "var(--shadow-card)" }}
              >
                <div
                  className="flex size-10 items-center justify-center rounded-lg text-white"
                  style={{ background: "linear-gradient(135deg, #0B1B34, #2563EB)" }}
                >
                  <it.icon className="size-5" />
                </div>
                <p className="mt-4 text-sm font-semibold text-primary">{it.t}</p>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{it.d}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
