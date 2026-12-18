import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  Clock,
  ExternalLink,
  Facebook,
  Instagram,
  Linkedin,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  CheckCircle2,
  CalendarCheck,
} from "lucide-react";
import { toast } from "sonner";
import { Header } from "@/components/layout/Header";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { Footer } from "@/components/layout/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHero } from "@/components/common/PageHero";
import {
  BUSINESS_HOURS,
  EMAIL_INFO,
  EMAIL_SUPPORT,
  FACEBOOK_URL,
  INSTAGRAM_URL,
  LINKEDIN_URL,
  MAPS_URL,
  OFFICE_ADDRESS_LINES,
  PARENT_COMPANY_NAME,
  PARENT_COMPANY_URL,
  PHONE,
  PHONE_DISPLAY,
  PHONE_OWNER,
  PHONE_OWNER_DISPLAY,
  waLink,
  openCalendly,
} from "@/lib/contact";
import {
  digitsOnly,
  formatNationalAsYouType,
  validateIndianMobile,
} from "@/lib/validation/phone";
import { validateEmailSyntax } from "@/lib/validation/email";
import { suggestEmailCorrection, type EmailSuggestion } from "@/lib/validation/email-suggest";
import { validateFullName } from "@/lib/validation/name";
import { Turnstile } from "@/components/Turnstile";
import { generateEventId, trackLead, trackContact } from "@/lib/meta-pixel";
import { trackGenerateLead, trackAdsConversion } from "@/lib/ga4";

const WA_MESSAGE =
  "Hello CredUnique, I would like to discuss my financial and loan requirement.";

const SERVICE_INTEREST_LABELS: Record<string, string> = {
  "business-commercial-funding": "Business & Commercial Funding",
  "professional-loans": "Professional Loans",
  "property-mortgage-solutions": "Property & Mortgage Solutions",
  "personal-financial-solutions": "Personal Financial Solutions",
  "vehicle-asset-finance": "Vehicle & Asset Finance",
  "business-banking-solutions": "Business Banking Solutions",
  "industries-we-serve": "Industry-Specific Financial Guidance",
};

export const Route = createFileRoute("/contact")({
  validateSearch: (search: Record<string, unknown>): { interest?: string } => ({
    interest: typeof search.interest === "string" ? search.interest.slice(0, 80) : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Contact CredUnique — Loan Advisors in Ameerpet, Hyderabad" },
      {
        name: "description",
        content:
          "Speak with a CredUnique loan advisor on WhatsApp, phone or email, or book an in-person consultation at our Ameerpet, Hyderabad office.",
      },
      { property: "og:title", content: "Contact CredUnique — Loan Advisors in Hyderabad" },
      {
        property: "og:description",
        content:
          "Contact CredUnique for advisor-first loan and banking guidance by WhatsApp, phone, email or an appointment at our Ameerpet, Hyderabad office.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://www.credunique.com/contact" },
    ],
    links: [{ rel: "canonical", href: "https://www.credunique.com/contact" }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "FinancialService",
          "@id": "https://www.credunique.com/#localbusiness",
          name: "CredUnique",
          description:
            "Professional loan consultancy offering structured, advisor-first financial guidance for businesses and individuals.",
          url: "https://www.credunique.com/",
          telephone: "+91-63014-62001",
          email: "support@credunique.com",
          image: "https://www.credunique.com/og-image.jpg",
          logo: "https://www.credunique.com/android-chrome-512x512.png",
          priceRange: "$$",
          address: {
            "@type": "PostalAddress",
            streetAddress: "Wellwork, Vasavi MPM Grand, Ameerpet",
            addressLocality: "Hyderabad",
            addressRegion: "Telangana",
            postalCode: "500073",
            addressCountry: "IN",
          },
          geo: {
            "@type": "GeoCoordinates",
            latitude: 17.4374,
            longitude: 78.4482,
          },
          areaServed: [
            { "@type": "City", name: "Hyderabad" },
            { "@type": "AdministrativeArea", name: "Telangana" },
            { "@type": "Country", name: "India" },
          ],
          openingHoursSpecification: [
            {
              "@type": "OpeningHoursSpecification",
              dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
              opens: "10:00",
              closes: "19:00",
            },
          ],
        }),
      },
    ],
  }),
  component: ContactPage,
});

function validateName(v: string): string | null {
  const r = validateFullName(v);
  return r.ok ? null : r.error ?? "Please enter your full name";
}
function validatePhoneField(raw: string): string | null {
  const result = validateIndianMobile(raw);
  return result.ok ? null : result.error ?? "Please enter a valid mobile number";
}
function validateEmailField(v: string): string | null {
  const result = validateEmailSyntax(v);
  return result.ok ? null : result.error ?? "Please enter a valid email";
}

function ContactPage() {
  const { interest } = Route.useSearch();
  const interestLabel = interest ? SERVICE_INTEREST_LABELS[interest] : undefined;
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "Contact" }]} />
      <main className="flex-1">
        <ContactHero interestLabel={interestLabel} />
        <QuickContact />
        <MainContact interestLabel={interestLabel} interestSlug={interest} />
        <WhatsAppPriority />
        <MapSection />
      </main>
      <Footer />
    </div>
  );
}

function ContactHero({ interestLabel }: { interestLabel?: string }) {
  const waMessage = interestLabel
    ? `Hello CredUnique, I would like to discuss ${interestLabel}.`
    : WA_MESSAGE;
  return (
    <PageHero
      eyebrow="Contact CredUnique"
      title={
        <>
          Get in touch with CredUnique
          <span className="block text-white/95">Advisor-Led Guidance</span>
        </>
      }
      description="Professional financial guidance and consultation support for businesses and individuals. Share a few details and an advisor will respond during working hours."
      badges={[
        "Confidential Process",
        "Quick WhatsApp Response",
        "Multi-Bank Network",
        "Advisor-Led",
      ]}
    >
      {interestLabel ? (
        <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-4 py-2 text-xs font-medium text-white backdrop-blur">
          <span className="size-1.5 rounded-full bg-[var(--gold)]" />
          Discussing: {interestLabel}
        </div>
      ) : null}
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button
          size="lg"
          onClick={() => {
            trackContact({ content_name: "Contact Hero Consultation" });
            trackAdsConversion("lead", { content_name: "Contact Hero Consultation" });
            openCalendly();
          }}
          className="h-12 px-6 bg-[var(--gold)] text-primary shadow-lg shadow-black/30 hover:bg-[var(--gold)]/90"
        >
          <CalendarCheck /> Book a consultation
        </Button>
        <a href={waLink(waMessage)} target="_blank" rel="noreferrer">
          <Button
            size="lg"
            variant="outline"
            className="h-12 w-full px-6 border-white/30 bg-transparent text-white hover:bg-white/10 hover:text-white"
          >
            <MessageCircle /> Talk on WhatsApp
          </Button>
        </a>
      </div>
    </PageHero>
  );
}

type Card = {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  primary: string;
  secondary?: string;
  href: string;
  external?: boolean;
};

function QuickContact() {
  const cards: Card[] = [
    {
      icon: MessageCircle,
      title: "WhatsApp",
      primary: PHONE_DISPLAY,
      secondary: "Quickest response",
      href: waLink(WA_MESSAGE),
      external: true,
    },
    {
      icon: Phone,
      title: "Phone Call",
      primary: PHONE_DISPLAY,
      secondary: "Mon–Sat, 10 AM – 7 PM",
      href: `tel:+91${PHONE}`,
    },
    {
      icon: Mail,
      title: "Email",
      primary: EMAIL_INFO,
      secondary: "We reply within working hours",
      href: `mailto:${EMAIL_INFO}`,
    },
    {
      icon: MapPin,
      title: "Office",
      primary: "Ameerpet, Hyderabad",
      secondary: "Near Metro Pillar No. 1062",
      href: MAPS_URL,
      external: true,
    },
  ];

  return (
    <section className="border-b border-border bg-muted/30">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {cards.map((c) => (
            <a
              key={c.title}
              href={c.href}
              target={c.external ? "_blank" : undefined}
              rel={c.external ? "noreferrer" : undefined}
              className="group rounded-lg border border-border bg-card p-6 transition-colors hover:border-primary/40"
            >
              <c.icon className="size-5 text-primary" />
              <h3 className="mt-4 text-sm font-semibold text-foreground">{c.title}</h3>
              <p className="mt-1 text-sm text-foreground break-words">{c.primary}</p>
              {c.secondary ? (
                <p className="mt-1 text-xs text-muted-foreground">{c.secondary}</p>
              ) : null}
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}

function MainContact({
  interestLabel,
  interestSlug,
}: {
  interestLabel?: string;
  interestSlug?: string;
}) {
  return (
    <section className="relative border-b border-border bg-gradient-to-b from-[var(--surface)] via-background to-background">
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-24">
        <div className="grid gap-12 lg:grid-cols-[1fr_1.05fr] lg:gap-16">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">
              Reach us directly
            </p>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
              Contact information
            </h2>
            <p className="mt-4 text-muted-foreground">
              Prefer to reach out directly? Use any of the channels below. We aim to respond the same
              working day.
            </p>

            <dl className="mt-10 space-y-7 text-sm">
              <div className="flex gap-4">
                <MapPin className="mt-0.5 size-5 shrink-0 text-primary" />
                <div>
                  <dt className="font-semibold text-foreground">Office</dt>
                  <dd className="mt-1 text-muted-foreground leading-relaxed">
                    CredUnique, operated by{" "}
                    <a
                      href={PARENT_COMPANY_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline-offset-2 hover:text-foreground hover:underline"
                    >
                      {PARENT_COMPANY_NAME}
                    </a>
                    <br />
                    {OFFICE_ADDRESS_LINES.map((line, i) => (
                      <span key={i}>
                        {line}
                        <br />
                      </span>
                    ))}
                  </dd>
                </div>
              </div>

              <div className="flex gap-4">
                <Phone className="mt-0.5 size-5 shrink-0 text-primary" />
                <div>
                  <dt className="font-semibold text-foreground">Phone & WhatsApp</dt>
                  <dd className="mt-1 space-y-1 text-muted-foreground">
                    <div>
                      <a href={`tel:+91${PHONE}`} className="hover:text-primary">
                        {PHONE_DISPLAY}
                      </a>
                      <span className="ml-2 text-xs uppercase tracking-wider text-muted-foreground/70">
                        Primary
                      </span>
                    </div>
                    <div>
                      <a href={`tel:+91${PHONE_OWNER}`} className="hover:text-primary">
                        {PHONE_OWNER_DISPLAY}
                      </a>
                      <span className="ml-2 text-xs uppercase tracking-wider text-muted-foreground/70">
                        Direct Line
                      </span>
                    </div>
                  </dd>
                </div>
              </div>

              <div className="flex gap-4">
                <Mail className="mt-0.5 size-5 shrink-0 text-primary" />
                <div>
                  <dt className="font-semibold text-foreground">Email</dt>
                  <dd className="mt-1 space-y-1 text-muted-foreground">
                    <div>
                      <a href={`mailto:${EMAIL_INFO}`} className="hover:text-primary">
                        {EMAIL_INFO}
                      </a>
                      <span className="ml-2 text-xs uppercase tracking-wider text-muted-foreground/70">
                        Enquiries
                      </span>
                    </div>
                    <div>
                      <a href={`mailto:${EMAIL_SUPPORT}`} className="hover:text-primary">
                        {EMAIL_SUPPORT}
                      </a>
                      <span className="ml-2 text-xs uppercase tracking-wider text-muted-foreground/70">
                        Support
                      </span>
                    </div>
                  </dd>
                </div>
              </div>

              <div className="flex gap-4">
                <Clock className="mt-0.5 size-5 shrink-0 text-primary" />
                <div>
                  <dt className="font-semibold text-foreground">Business hours</dt>
                  <dd className="mt-1 text-muted-foreground">{BUSINESS_HOURS}</dd>
                </div>
              </div>
            </dl>

            <div className="mt-10">
              <p className="text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">
                Follow us
              </p>
              <div className="mt-4 flex gap-3">
                <a
                  href={FACEBOOK_URL}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Facebook"
                  className="flex size-9 items-center justify-center rounded-md border border-border text-muted-foreground transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-primary"
                >
                  <Facebook className="size-4" />
                </a>
                <a
                  href={INSTAGRAM_URL}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Instagram"
                  className="flex size-9 items-center justify-center rounded-md border border-border text-muted-foreground transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-primary"
                >
                  <Instagram className="size-4" />
                </a>
                <a
                  href={LINKEDIN_URL}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="LinkedIn"
                  className="flex size-9 items-center justify-center rounded-md border border-border text-muted-foreground transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-primary"
                >
                  <Linkedin className="size-4" />
                </a>
              </div>
            </div>
          </div>

          <div className="lg:pl-4">
            <EnquiryForm interestLabel={interestLabel} interestSlug={interestSlug} />
          </div>
        </div>
      </div>
    </section>
  );
}

function EnquiryForm({
  interestLabel,
  interestSlug,
}: {
  interestLabel?: string;
  interestSlug?: string;
}) {
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [values, setValues] = useState({ name: "", phone: "", email: "" });
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [turnstileToken, setTurnstileToken] = useState<string>("");
  const [honeypot, setHoneypot] = useState("");
  const [emailSuggestion, setEmailSuggestion] = useState<EmailSuggestion | null>(null);

  function runValidation(next: typeof values) {
    return {
      name: validateName(next.name) ?? "",
      phone: validatePhoneField(next.phone) ?? "",
      email: validateEmailField(next.email) ?? "",
    };
  }

  function handleChange(field: keyof typeof values, value: string) {
    // Phone: strip non-digits, cap at 10, auto-format as user types.
    const cleaned =
      field === "phone" ? formatNationalAsYouType(value) : value;
    const next = { ...values, [field]: cleaned };
    setValues(next);
    const v = runValidation(next);
    setErrors((prev) => {
      const out: Record<string, string> = { ...prev };
      if (!v[field]) {
        delete out[field];
      } else if (touched[field]) {
        out[field] = v[field];
      }
      return out;
    });
    // Clear stale suggestion while user is typing the email.
    if (field === "email") setEmailSuggestion(null);
  }

  function handleBlur(field: keyof typeof values) {
    setTouched((t) => ({ ...t, [field]: true }));
    const v = runValidation(values);
    setErrors((prev) => {
      const out = { ...prev };
      if (v[field]) out[field] = v[field];
      else delete out[field];
      return out;
    });
    if (field === "email" && !v.email) {
      // Only suggest when the email is otherwise syntactically valid.
      setEmailSuggestion(suggestEmailCorrection(values.email));
    }
  }

  function applyEmailSuggestion() {
    if (!emailSuggestion) return;
    const next = { ...values, email: emailSuggestion.full };
    setValues(next);
    setEmailSuggestion(null);
    const v = runValidation(next);
    setErrors((prev) => {
      const out = { ...prev };
      if (v.email) out.email = v.email;
      else delete out.email;
      return out;
    });
  }

  const liveErrors = runValidation(values);
  const isValid = !liveErrors.name && !liveErrors.phone && !liveErrors.email;

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const v = runValidation(values);
    const fieldErrors: Record<string, string> = {};
    (Object.keys(v) as (keyof typeof v)[]).forEach((k) => {
      if (v[k]) fieldErrors[k] = v[k];
    });
    setTouched({ name: true, phone: true, email: true });
    if (Object.keys(fieldErrors).length > 0) {
      setErrors(fieldErrors);
      return;
    }

    setErrors({});
    setSubmitting(true);

    (async () => {
      // Unique event_id shared by the browser Lead event and the stored record
      // (preparation for a future Conversions API implementation).
      const metaEventId = generateEventId();
      try {
        // Send E.164 to server (e.g. +919949462001) for clean CRM data.
        const phoneE164 = `+91${digitsOnly(values.phone)}`;
        const res = await fetch("/api/public/leads", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            full_name: values.name.trim(),
            contact_number: phoneE164,
            email_address: values.email.trim().toLowerCase(),
            source_page: interestSlug ? `contact:${interestSlug}` : "contact",
            turnstile_token: turnstileToken,
            meta_event_id: metaEventId,
            website: honeypot, // honeypot — must stay empty
          }),
        });
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as {
            error?: string;
            issues?: Record<string, string[]>;
          };
          // Surface server-side field errors (e.g. fake email domain) on the right input.
          if (body.issues) {
            const fe: Record<string, string> = {};
            if (body.issues.contact_number?.[0]) fe.phone = body.issues.contact_number[0];
            if (body.issues.email_address?.[0]) fe.email = body.issues.email_address[0];
            if (body.issues.full_name?.[0]) fe.name = body.issues.full_name[0];
            if (Object.keys(fe).length > 0) {
              setErrors(fe);
              setTouched({ name: true, phone: true, email: true });
              toast.error("Please fix the highlighted fields and try again.");
              return;
            }
          }
          throw new Error(body?.error ?? "Submission failed");
        }
        setSubmitted(true);
        trackLead(metaEventId, { content_name: "Contact Enquiry" });
        trackGenerateLead({ content_name: "Contact Enquiry" });
        toast.success("Enquiry received");
      } catch (err) {
        console.error(err);
        toast.error(
          "We couldn't submit your enquiry. Please try again or message us on WhatsApp.",
        );
      } finally {
        setSubmitting(false);
      }
    })();
  }

  if (submitted) {
    return (
      <div className="rounded-xl border border-border bg-card p-8 sm:p-10 shadow-xl">
        <CheckCircle2 className="size-8 text-primary" />
        <h3 className="mt-5 text-xl font-semibold text-primary">Thank you.</h3>
        <p className="mt-3 text-muted-foreground">
          Our team will contact you shortly during working hours. For an immediate response, feel
          free to message us on WhatsApp.
        </p>
        <a
          href={waLink(
            interestLabel
              ? `Hello CredUnique, I would like to discuss ${interestLabel}.`
              : WA_MESSAGE,
          )}
          target="_blank"
          rel="noreferrer"
          className="mt-6 inline-block"
        >
          <Button className="bg-[var(--whatsapp)] text-[var(--whatsapp-foreground)] hover:bg-[var(--whatsapp)]/90">
            <MessageCircle /> Message on WhatsApp
          </Button>
        </a>
      </div>
    );
  }

  const fieldClass = (field: keyof typeof values) =>
    errors[field]
      ? "border-destructive focus-visible:ring-destructive/40"
      : "";

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-2xl ring-1 ring-primary/5"
    >
      <div className="inline-flex items-center gap-2 rounded-full border border-border bg-[var(--surface)] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-primary">
        <span className="size-1.5 rounded-full bg-accent" />
        Enquiry form
      </div>
      <h3 className="mt-4 text-2xl font-semibold tracking-tight text-primary">
        Discuss your requirement
      </h3>
      <p className="mt-2 text-sm text-muted-foreground">
        {interestLabel
          ? `Share a few details and an advisor will get back to you about ${interestLabel}.`
          : "Share a few details and an advisor will get back to you."}
      </p>
      {interestLabel ? (
        <div className="mt-4 rounded-md border border-border bg-[var(--surface)] px-3 py-2 text-xs text-primary">
          Interested in: <span className="font-semibold">{interestLabel}</span>
        </div>
      ) : null}

      <div className="mt-8 space-y-5">
        <div className="space-y-2">
          <Label htmlFor="name">Full name</Label>
          <Input
            id="name"
            name="name"
            required
            maxLength={100}
            autoComplete="name"
            value={values.name}
            onChange={(e) => handleChange("name", e.target.value)}
            onBlur={() => handleBlur("name")}
            aria-invalid={!!errors.name}
            className={fieldClass("name")}
          />
          {errors.name ? (
            <p className="text-xs text-destructive transition-opacity">{errors.name}</p>
          ) : null}
        </div>
        <div className="space-y-2">
          <Label htmlFor="phone">Contact number</Label>
          <div
            className={`flex items-stretch overflow-hidden rounded-md border bg-background transition-colors focus-within:ring-1 ${
              errors.phone
                ? "border-destructive focus-within:border-destructive focus-within:ring-destructive/40"
                : "border-input focus-within:border-ring focus-within:ring-ring/40"
            }`}
          >
            <span
              aria-hidden="true"
              className="flex select-none items-center gap-1.5 border-r border-input bg-[var(--surface)] px-3 text-sm font-semibold text-primary"
            >
              <span className="text-base leading-none">🇮🇳</span>
              <span>+91</span>
            </span>
            <Input
              id="phone"
              name="phone"
              type="tel"
              required
              maxLength={11}
              autoComplete="tel-national"
              inputMode="numeric"
              placeholder="Enter 10-digit mobile number"
              value={values.phone}
              onChange={(e) => handleChange("phone", e.target.value)}
              onBlur={() => handleBlur("phone")}
              aria-invalid={!!errors.phone}
              aria-describedby={errors.phone ? "phone-error" : undefined}
              className="h-10 flex-1 rounded-none border-0 bg-transparent px-3 text-base shadow-none placeholder:text-muted-foreground focus-visible:ring-0 focus-visible:ring-offset-0"
            />
          </div>
          {errors.phone ? (
            <p id="phone-error" className="text-xs text-destructive transition-opacity">
              {errors.phone}
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">Indian mobile only · 10 digits</p>
          )}
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">Email address</Label>
          <Input
            id="email"
            name="email"
            type="email"
            required
            maxLength={255}
            autoComplete="email"
            value={values.email}
            onChange={(e) => handleChange("email", e.target.value)}
            onBlur={() => handleBlur("email")}
            aria-invalid={!!errors.email}
            className={fieldClass("email")}
          />
          {errors.email ? (
            <p className="text-xs text-destructive transition-opacity">{errors.email}</p>
          ) : emailSuggestion ? (
            <p className="text-xs text-muted-foreground">
              Did you mean{" "}
              <button
                type="button"
                onClick={applyEmailSuggestion}
                className="font-semibold text-primary underline-offset-2 hover:underline"
              >
                {emailSuggestion.full}
              </button>
              ?
            </p>
          ) : null}
        </div>
      </div>

      {/* Honeypot — hidden from real users, bots fill it */}
      <div aria-hidden="true" className="absolute left-[-9999px] h-0 w-0 overflow-hidden" style={{ position: "absolute" }}>
        <label htmlFor="website">Website</label>
        <input
          type="text"
          id="website"
          name="website"
          tabIndex={-1}
          autoComplete="off"
          value={honeypot}
          onChange={(e) => setHoneypot(e.target.value)}
        />
      </div>

      <div className="mt-6">
        <Turnstile
          onToken={(t) => setTurnstileToken(t)}
          onExpire={() => setTurnstileToken("")}
          onError={() => setTurnstileToken("")}
        />
      </div>

      <Button
        type="submit"
        disabled={submitting || !isValid || !turnstileToken}
        className="mt-6 h-12 w-full px-6 text-base font-semibold"
      >
        {submitting ? "Sending…" : "Submit enquiry"}
      </Button>
      <p className="mt-4 text-xs text-muted-foreground">
        By submitting, you agree to be contacted by a CredUnique advisor regarding your enquiry.
      </p>
    </form>
  );
}

function WhatsAppPriority() {
  return (
    <section className="border-b border-border bg-primary py-20 text-primary-foreground">
      <div className="mx-auto max-w-3xl px-4 text-center sm:px-6">
        <h2 className="text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
          Prefer a quicker conversation?
        </h2>
        <p className="mx-auto mt-5 max-w-xl text-primary-foreground/70">
          Send us a short WhatsApp message describing your requirement. An advisor will respond
          during working hours.
        </p>
        <div className="mt-9 flex justify-center">
          <a href={waLink(WA_MESSAGE)} target="_blank" rel="noreferrer">
            <Button
              size="lg"
              className="h-12 px-6 bg-[var(--whatsapp)] text-[var(--whatsapp-foreground)] hover:bg-[var(--whatsapp)]/90"
            >
              <MessageCircle /> Chat on WhatsApp
            </Button>
          </a>
        </div>
      </div>
    </section>
  );
}

function MapSection() {
  return (
    <section className="bg-background">
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <div className="max-w-2xl">
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">
            Visit us
          </p>
          <h2 className="mt-4 text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
            Our office
          </h2>
          <p className="mt-4 text-muted-foreground">
            Walk-in meetings are by appointment. Please call or message ahead so an advisor is
            available.
          </p>
        </div>

        <div className="mt-10 overflow-hidden rounded-xl border border-border bg-card">
          <div className="grid gap-6 md:grid-cols-[1.4fr_1fr]">
            <div className="aspect-[16/10] w-full bg-muted md:aspect-auto">
              <iframe
                title="CredUnique office location"
                src="https://www.google.com/maps?q=Vasavi+MPM+Grand+Ameerpet+Hyderabad&output=embed"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                className="h-full w-full border-0"
              />
            </div>
            <div className="p-6 sm:p-8">
              <h3 className="text-base font-semibold text-foreground">CredUnique</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Powered by Gouranga Technologies LLP
              </p>
              <address className="mt-5 not-italic text-sm leading-relaxed text-muted-foreground">
                {OFFICE_ADDRESS_LINES.map((line, i) => (
                  <span key={i}>
                    {line}
                    <br />
                  </span>
                ))}
              </address>
              <a
                href={MAPS_URL}
                target="_blank"
                rel="noreferrer"
                className="mt-6 inline-block"
              >
                <Button variant="outline" className="h-11 px-5">
                  <ExternalLink /> Open in Google Maps
                </Button>
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
