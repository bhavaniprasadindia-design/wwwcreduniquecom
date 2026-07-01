import { createFileRoute } from "@tanstack/react-router";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { EMAIL_INFO, OFFICE_ADDRESS_LINES, PARENT_COMPANY_NAME, PARENT_COMPANY_URL, PHONE_DISPLAY } from "@/lib/contact";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy Policy — CredUnique" },
      {
        name: "description",
        content:
          "How CredUnique collects, uses and protects personal information shared through our website and communication channels.",
      },
      { property: "og:title", content: "Privacy Policy — CredUnique" },
      {
        property: "og:description",
        content:
          "Read CredUnique's privacy policy on data collection, use, communication consent and third-party services.",
      },
      { property: "og:url", content: "https://www.credunique.com/privacy" },
    ],
    links: [{ rel: "canonical", href: "https://www.credunique.com/privacy" }],
  }),
  component: PrivacyPage,
});

function PrivacyPage() {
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
              Privacy Policy
            </h1>
            <p className="mt-5 text-sm text-muted-foreground">Last Updated: 19 May 2026</p>
          </div>
        </section>

        <section className="bg-background py-16 sm:py-20">
          <div className="mx-auto max-w-3xl px-4 sm:px-6">
            <div className="space-y-12 text-muted-foreground leading-relaxed">
              <p>
                CredUnique, operated by{" "}
                <a
                  href={PARENT_COMPANY_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline underline-offset-2 hover:text-foreground"
                >
                  {PARENT_COMPANY_NAME}
                </a>
                , values your privacy and is committed to protecting the personal information
                shared through our website and communication channels.
              </p>

              <Block title="Information We Collect">
                <p>
                  When you contact us or submit an enquiry through our website, we may collect:
                </p>
                <List items={["Name", "Phone Number", "Email Address", "Communication details shared voluntarily"]} />
              </Block>

              <Block title="How We Use Your Information">
                <p>The information shared with CredUnique may be used for:</p>
                <List
                  items={[
                    "Responding to enquiries",
                    "Providing financial consultation and guidance",
                    "Communication regarding services",
                    "Customer support and follow-up",
                    "Internal business and operational purposes",
                  ]}
                />
                <p>We do not sell or misuse your personal information.</p>
              </Block>

              <Block title="Communication">
                <p>
                  By submitting your details through our website or contacting us through WhatsApp,
                  phone, or email, you consent to receiving communication from CredUnique regarding
                  your enquiry or related services.
                </p>
              </Block>

              <Block title="Data Protection">
                <p>
                  We take reasonable measures to protect the information shared with us and
                  maintain professional handling of customer communication and records.
                </p>
              </Block>

              <Block title="Third-Party Services">
                <p>Our website may use third-party services such as:</p>
                <List items={["Google Maps", "WhatsApp links", "Social media integrations"]} />
                <p>These services may have their own privacy policies and terms.</p>
              </Block>

              <Block title="No Financial Guarantee">
                <p>
                  Submitting information through this website does not guarantee loan approval,
                  sanction, or financial eligibility. All approvals remain subject to lender
                  evaluation, documentation, policies, and applicable terms.
                </p>
              </Block>

              <Block title="Contact Information">
                <p className="text-primary font-medium">CredUnique</p>
                <p>Powered by Gouranga Technologies LLP</p>
                <address className="not-italic mt-3 space-y-0.5">
                  {OFFICE_ADDRESS_LINES.map((l) => (
                    <div key={l}>{l}</div>
                  ))}
                </address>
                <p className="mt-3">Phone: {PHONE_DISPLAY}</p>
                <p>
                  Email:{" "}
                  <a href={`mailto:${EMAIL_INFO}`} className="text-accent hover:underline">
                    {EMAIL_INFO}
                  </a>
                </p>
                <p className="mt-4">
                  If you have questions regarding this Privacy Policy, please contact us directly.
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
