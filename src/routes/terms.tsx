import { createFileRoute } from "@tanstack/react-router";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { EMAIL_INFO, PARENT_COMPANY_NAME, PARENT_COMPANY_URL, PHONE_DISPLAY } from "@/lib/contact";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Terms & Conditions — CredUnique" },
      {
        name: "description",
        content:
          "Terms and conditions governing the use of the CredUnique website, financial consultation services and guidance.",
      },
      { property: "og:title", content: "Terms & Conditions — CredUnique" },
      {
        property: "og:description",
        content:
          "Read the terms governing CredUnique's advisory services, communication consent and user responsibilities.",
      },
      { property: "og:url", content: "https://www.credunique.com/terms" },
    ],
    links: [{ rel: "canonical", href: "https://www.credunique.com/terms" }],
  }),
  component: TermsPage,
});

function TermsPage() {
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
              Terms &amp; Conditions
            </h1>
            <p className="mt-5 text-sm text-muted-foreground">Last Updated: 19 May 2026</p>
          </div>
        </section>

        <section className="bg-background py-16 sm:py-20">
          <div className="mx-auto max-w-3xl px-4 sm:px-6">
            <div className="space-y-12 text-muted-foreground leading-relaxed">
              <p>
                Welcome to CredUnique. By accessing or using this website, you agree to the
                following terms and conditions.
              </p>

              <Block title="Advisory & Guidance Nature">
                <p>
                  CredUnique provides financial consultation, loan guidance, documentation
                  coordination, and related support services. Information provided on this website
                  is intended for general informational and consultation purposes only.
                </p>
              </Block>

              <Block title="No Loan Approval Guarantee">
                <p>CredUnique does not guarantee:</p>
                <List
                  items={[
                    "loan approval",
                    "sanction amount",
                    "lender acceptance",
                    "interest rates",
                    "processing timelines",
                  ]}
                />
                <p>
                  All financial approvals are solely subject to lender evaluation, policies,
                  documentation, eligibility, and applicable regulations.
                </p>
              </Block>

              <Block title="User Responsibility">
                <p>Users are responsible for:</p>
                <List
                  items={[
                    "providing accurate information",
                    "reviewing lender terms independently",
                    "understanding financial obligations before proceeding",
                  ]}
                />
              </Block>

              <Block title="Communication Consent">
                <p>
                  By submitting your information through our website, forms, WhatsApp, phone, or
                  email, you consent to communication from CredUnique regarding your enquiry and
                  related services.
                </p>
              </Block>

              <Block title="Intellectual Property">
                <p>
                  All branding, content, logos, design elements, and materials on this website
                  belong to CredUnique or{" "}
                  <a
                    href={PARENT_COMPANY_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline underline-offset-2 hover:text-foreground"
                  >
                    {PARENT_COMPANY_NAME}
                  </a>{" "}
                  unless otherwise stated. Unauthorized copying or misuse is prohibited.
                </p>
              </Block>

              <Block title="Third-Party Services">
                <p>This website may contain:</p>
                <List
                  items={[
                    "external links",
                    "Google Maps integration",
                    "WhatsApp integration",
                    "social media links",
                  ]}
                />
                <p>CredUnique is not responsible for third-party platform policies or content.</p>
              </Block>

              <Block title="Limitation of Liability">
                <p>CredUnique shall not be held liable for:</p>
                <List
                  items={[
                    "lender decisions",
                    "financial losses",
                    "delays",
                    "policy changes",
                    "third-party actions",
                  ]}
                />
                <p>Users are advised to make financial decisions responsibly and independently.</p>
              </Block>

              <Block title="Changes to Terms">
                <p>
                  CredUnique may update these terms periodically without prior notice. Continued
                  use of the website indicates acceptance of updated terms.
                </p>
              </Block>

              <Block title="Contact Information">
                <p className="text-primary font-medium">CredUnique</p>
                <p>Powered by Gouranga Technologies LLP</p>
                <p className="mt-3">Phone: {PHONE_DISPLAY}</p>
                <p>
                  Email:{" "}
                  <a href={`mailto:${EMAIL_INFO}`} className="text-accent hover:underline">
                    {EMAIL_INFO}
                  </a>
                </p>
              </Block>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="text-xl font-semibold tracking-tight text-primary sm:text-2xl">{title}</h2>
      <div className="mt-4 space-y-4">{children}</div>
    </div>
  );
}

function List({ items }: { items: string[] }) {
  return (
    <ul className="list-disc space-y-1.5 pl-5">
      {items.map((i) => (
        <li key={i}>{i}</li>
      ))}
    </ul>
  );
}
