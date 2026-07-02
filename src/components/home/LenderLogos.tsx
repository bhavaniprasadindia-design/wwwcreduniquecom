import { useState } from "react";

// Recognizable banks & NBFCs across the Indian lending landscape. CredUnique
// coordinates with these institutions on behalf of clients — showing them here
// signals the breadth of the network, not a direct employment relationship.
const LENDERS: { name: string; domain: string }[] = [
  { name: "HDFC Bank", domain: "hdfcbank.com" },
  { name: "ICICI Bank", domain: "icicibank.com" },
  { name: "Axis Bank", domain: "axisbank.com" },
  { name: "State Bank of India", domain: "sbi.co.in" },
  { name: "Kotak Mahindra Bank", domain: "kotak.com" },
  { name: "Bajaj Finserv", domain: "bajajfinserv.in" },
  { name: "Tata Capital", domain: "tatacapital.com" },
  { name: "IDFC First Bank", domain: "idfcfirstbank.com" },
  { name: "Yes Bank", domain: "yesbank.in" },
  { name: "IndusInd Bank", domain: "indusind.com" },
  { name: "Aditya Birla Capital", domain: "adityabirlacapital.com" },
  { name: "L&T Finance", domain: "ltfinance.com" },
];

const LOGO_TOKEN = import.meta.env.VITE_LOVABLE_CONNECTOR_LOGO_DEV_API_KEY as
  | string
  | undefined;

function LenderLogo({ name, domain }: { name: string; domain: string }) {
  const [failed, setFailed] = useState(false);
  const src = LOGO_TOKEN
    ? `https://img.logo.dev/${domain}?token=${LOGO_TOKEN}&format=png&size=120&retina=true`
    : "";

  return (
    <div
      className="flex h-16 items-center justify-center rounded-xl border border-border bg-card px-4 transition-all duration-300 hover:-translate-y-0.5 hover:border-accent/40"
      style={{ boxShadow: "var(--shadow-card)" }}
      title={name}
    >
      {src && !failed ? (
        <img
          src={src}
          alt={`${name} logo`}
          loading="lazy"
          className="max-h-9 w-auto max-w-[130px] object-contain opacity-80 grayscale transition-all duration-300 hover:opacity-100 hover:grayscale-0"
          onError={() => setFailed(true)}
        />
      ) : (
        <span className="text-center text-sm font-semibold text-muted-foreground">
          {name}
        </span>
      )}
    </div>
  );
}

export function LenderLogos() {
  return (
    <section className="border-b border-border bg-background py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-accent">
            Our Lending Network
          </p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-primary sm:text-[2.4rem]">
            We work with leading banks &amp; NBFCs
          </h2>
          <p className="mt-4 text-muted-foreground">
            As an independent advisory, we coordinate with a wide network of banks and
            non-banking financial companies to match you with the right lender for your profile.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {LENDERS.map((lender) => (
            <LenderLogo key={lender.domain} {...lender} />
          ))}
        </div>

        <p className="mt-8 text-center text-xs text-muted-foreground">
          Logos are shown for identification purposes only. CredUnique is an independent
          financial advisory and is not affiliated with, or an agent of, any single institution.
        </p>
      </div>
    </section>
  );
}
