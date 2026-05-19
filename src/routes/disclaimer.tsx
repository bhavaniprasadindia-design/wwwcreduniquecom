import { createFileRoute } from "@tanstack/react-router";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";

export const Route = createFileRoute("/disclaimer")({
  head: () => ({
    meta: [
      { title: "Disclaimer — CredUnique" },
      {
        name: "description",
        content:
          "CredUnique provides financial consultation and loan guidance. We do not directly issue loans or guarantee approvals.",
      },
      { property: "og:title", content: "Disclaimer — CredUnique" },
      {
        property: "og:description",
        content:
          "Important disclaimer about CredUnique's advisory role, lender decisions and financial outcomes.",
      },
      { property: "og:url", content: "https://www.credunique.com/disclaimer" },
    ],
    links: [{ rel: "canonical", href: "https://www.credunique.com/disclaimer" }],
  }),
  component: DisclaimerPage,
});

function DisclaimerPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <main className="flex-1">
        <section className="border-b border-border bg-background">
          <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 sm:py-20">
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">
              Legal
            </p>
            <h1 className="mt-5 text-balance text-4xl font-semibold leading-[1.1] tracking-tight text-primary sm:text-5xl">
              Disclaimer
            </h1>
            <p className="mt-5 text-sm text-muted-foreground">Last Updated: 19 May 2026</p>
          </div>
        </section>

        <section className="bg-background py-16 sm:py-20">
          <div className="mx-auto max-w-3xl px-4 sm:px-6">
            <div className="space-y-6 text-muted-foreground leading-relaxed">
              <p>
                CredUnique provides financial consultation, loan guidance, documentation support,
                and related advisory services.
              </p>
              <p>We do not directly provide loans or guarantee loan approvals.</p>
              <p>
                All approvals, sanctions, eligibility decisions, processing timelines, and
                financial terms are solely determined by banks, NBFCs, financial institutions, or
                lending partners based on their internal policies and applicable regulations.
              </p>
              <p>
                Information shared on this website is intended for general informational purposes
                only and should not be treated as financial, legal, or investment advice.
              </p>
              <p>
                Users are encouraged to independently review lender terms, obligations, and
                financial commitments before proceeding with any financial product or service.
              </p>
              <p>
                CredUnique aims to maintain transparent communication and professional guidance;
                however, outcomes may vary depending on individual profiles, documentation, lender
                evaluation, and market conditions.
              </p>
              <p>
                For official consultation or assistance, please contact us directly through our
                verified communication channels.
              </p>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
