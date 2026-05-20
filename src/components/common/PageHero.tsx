import type { ReactNode } from "react";
import { BadgeCheck } from "lucide-react";

type PageHeroProps = {
  eyebrow: string;
  title: ReactNode;
  description?: ReactNode;
  badges?: string[];
  children?: ReactNode;
};

export function PageHero({ eyebrow, title, description, badges, children }: PageHeroProps) {
  return (
    <section
      className="relative isolate overflow-hidden border-b border-white/5 text-white"
      style={{ background: "var(--gradient-hero)", backgroundColor: "#07142A" }}
    >
      {/* Engineered grid */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.07]"
        style={{
          backgroundImage:
            "linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)",
          backgroundSize: "56px 56px",
          maskImage: "radial-gradient(80% 60% at 50% 35%, black, transparent)",
          WebkitMaskImage: "radial-gradient(80% 60% at 50% 35%, black, transparent)",
        }}
        aria-hidden
      />
      {/* Royal blue glow */}
      <div
        className="pointer-events-none absolute -right-32 -top-40 h-[34rem] w-[34rem] rounded-full blur-3xl"
        style={{ background: "radial-gradient(circle, rgba(37,99,235,0.55), transparent 70%)" }}
        aria-hidden
      />
      <div
        className="pointer-events-none absolute -bottom-40 -left-24 h-[24rem] w-[24rem] rounded-full blur-3xl"
        style={{ background: "radial-gradient(circle, rgba(200,169,107,0.18), transparent 70%)" }}
        aria-hidden
      />

      <div className="relative mx-auto max-w-5xl px-4 py-16 sm:px-6 sm:py-20 lg:py-24">
        <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.22em] text-white/85 backdrop-blur">
          <span className="size-1.5 rounded-full bg-[var(--gold)]" />
          {eyebrow}
        </span>

        <h1 className="mt-5 text-balance text-[2rem] font-bold leading-[1.1] tracking-tight text-white sm:text-5xl md:text-[3.25rem]">
          {title}
        </h1>

        {description ? (
          <p className="mt-5 max-w-2xl text-pretty text-[15px] leading-relaxed text-white/75 sm:text-[17px]">
            {description}
          </p>
        ) : null}

        {children ? <div className="mt-7">{children}</div> : null}

        {badges && badges.length > 0 ? (
          <ul className="mt-8 grid grid-cols-2 gap-x-5 gap-y-2.5 text-[13px] text-white/80 sm:grid-cols-2 md:grid-cols-4">
            {badges.map((t) => (
              <li key={t} className="flex items-center gap-2">
                <BadgeCheck className="size-4 shrink-0 text-[var(--gold)]" />
                <span>{t}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </section>
  );
}
