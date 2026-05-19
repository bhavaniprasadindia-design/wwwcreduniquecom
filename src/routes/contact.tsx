import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import {
  Clock,
  ExternalLink,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  CheckCircle2,
} from "lucide-react";
import { toast } from "sonner";
import { Header } from "@/components/layout/Header";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { Footer } from "@/components/layout/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  BUSINESS_HOURS,
  EMAIL_INFO,
  EMAIL_SUPPORT,
  MAPS_URL,
  OFFICE_ADDRESS_LINES,
  PHONE,
  PHONE_DISPLAY,
  waLink,
} from "@/lib/contact";

const WA_MESSAGE =
  "Hello CredUnique, I would like to discuss my financial and loan requirement.";

const SERVICE_INTEREST_LABELS: Record<string, string> = {
  "business-commercial-funding": "Business & Commercial Funding",
  "professional-loans": "Professional Loans",
  "property-mortgage-solutions": "Property & Mortgage Solutions",
  "personal-financial-solutions": "Personal Financial Solutions",
  "vehicle-asset-finance": "Vehicle & Asset Finance",
};

export const Route = createFileRoute("/contact")({
  validateSearch: (search: Record<string, unknown>) => ({
    interest: typeof search.interest === "string" ? search.interest.slice(0, 80) : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Contact CredUnique — Talk to a Loan Advisor" },
      {
        name: "description",
        content:
          "Get in touch with CredUnique for professional loan guidance. Reach us on WhatsApp, phone, email, or visit our Ameerpet, Hyderabad office.",
      },
      { property: "og:title", content: "Contact CredUnique" },
      {
        property: "og:description",
        content:
          "Professional financial guidance and consultation support for businesses and individuals.",
      },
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
          telephone: "+91-99494-62001",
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

// Phone: allow common input chars but require 10–15 digits after stripping.
// Indian mobiles must start with 6–9 when 10 digits, or include valid country code.
const phoneRegex = /^[0-9+\-\s()]+$/;
const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function validateName(v: string): string | null {
  const t = v.trim();
  if (!t) return "Please enter your full name";
  if (t.length < 2) return "Please enter your full name";
  return null;
}
function validatePhone(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return "Please enter your contact number";
  if (!phoneRegex.test(trimmed)) return "Only digits and +,-,() are allowed";
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length < 10) return "Please enter a complete phone number";
  if (digits.length > 15) return "Phone number is too long";
  if (digits.length === 10 && !/^[6-9]/.test(digits)) {
    return "Please enter a valid mobile number";
  }
  if (digits.length === 12 && digits.startsWith("91") && !/^[6-9]/.test(digits.slice(2))) {
    return "Please enter a valid mobile number";
  }
  return null;
}
function validateEmail(v: string): string | null {
  const t = v.trim();
  if (!t) return "Please enter your email";
  if (t.length > 255) return "Email is too long";
  if (!emailRegex.test(t)) return "Please enter a valid email";
  return null;
}

const contactSchema = z.object({
  name: z.string().trim().min(2, "Please enter your full name").max(100),
  phone: z
    .string()
    .trim()
    .min(7, "Please enter a valid contact number")
    .max(20)
    .regex(phoneRegex, "Only digits and +,-,() are allowed")
    .refine((v) => validatePhone(v) === null, "Please enter a valid mobile number"),
  email: z.string().trim().email("Please enter a valid email").max(255),
});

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
    <section className="border-b border-border bg-background">
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 sm:py-20">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">
          Contact
        </p>
        <h1 className="mt-5 text-balance text-4xl font-semibold leading-[1.1] tracking-tight text-primary sm:text-5xl">
          Get in touch with CredUnique.
        </h1>
        <p className="mt-6 max-w-2xl text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg">
          Professional financial guidance and consultation support for businesses and individuals.
          Share a few details and an advisor will respond during working hours.
        </p>
        {interestLabel ? (
          <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-border bg-[var(--surface)] px-4 py-2 text-xs font-medium text-primary">
            <span className="size-1.5 rounded-full bg-accent" />
            Discussing: {interestLabel}
          </div>
        ) : null}
        <div className="mt-8">
          <a href={waLink(waMessage)} target="_blank" rel="noreferrer">
            <Button
              size="lg"
              className="h-12 px-6 bg-[var(--whatsapp)] text-[var(--whatsapp-foreground)] hover:bg-[var(--whatsapp)]/90"
            >
              <MessageCircle /> Talk on WhatsApp
            </Button>
          </a>
        </div>
      </div>
    </section>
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
    <section className="border-b border-border bg-background">
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <div className="grid gap-12 lg:grid-cols-2 lg:gap-16">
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
                    CredUnique, powered by Gouranga Technologies LLP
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
                  <dd className="mt-1 text-muted-foreground">
                    <a href={`tel:+91${PHONE}`} className="hover:text-primary">
                      {PHONE_DISPLAY}
                    </a>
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
  const [errors, setErrors] = useState<Record<string, string>>({});

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const values = {
      name: String(formData.get("name") ?? ""),
      phone: String(formData.get("phone") ?? ""),
      email: String(formData.get("email") ?? ""),
    };
    const parsed = contactSchema.safeParse(values);

    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "");
        if (key && !fieldErrors[key]) fieldErrors[key] = issue.message;
      }
      setErrors(fieldErrors);
      return;
    }

    setErrors({});
    setSubmitting(true);

    (async () => {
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

  function runValidation(next: typeof values) {
    return {
      name: validateName(next.name) ?? "",
      phone: validatePhone(next.phone) ?? "",
      email: validateEmail(next.email) ?? "",
    };
  }

  function handleChange(field: keyof typeof values, value: string) {
    const next = { ...values, [field]: value };
    setValues(next);
    // Live-clear / live-update: only show error for this field if it was touched
    const v = runValidation(next);
    setErrors((prev) => {
      const out: Record<string, string> = { ...prev };
      // Always clear this field's error if it's now valid
      if (!v[field]) {
        delete out[field];
      } else if (touched[field]) {
        out[field] = v[field];
      }
      return out;
    });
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

    const parsed = contactSchema.safeParse(values);
    if (!parsed.success) {
      const fe: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "");
        if (key && !fe[key]) fe[key] = issue.message;
      }
      setErrors(fe);
      return;
    }

    setErrors({});
    setSubmitting(true);

    (async () => {
      try {
        const res = await fetch("/api/public/leads", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            full_name: parsed.data.name,
            contact_number: parsed.data.phone,
            email_address: parsed.data.email,
            source_page: interestSlug ? `contact:${interestSlug}` : "contact",
          }),
        });
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body?.error ?? "Submission failed");
        }
        setSubmitted(true);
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
          <Input
            id="phone"
            name="phone"
            type="tel"
            required
            maxLength={20}
            autoComplete="tel"
            inputMode="tel"
            placeholder="e.g. 98765 43210"
            value={values.phone}
            onChange={(e) => handleChange("phone", e.target.value)}
            onBlur={() => handleBlur("phone")}
            aria-invalid={!!errors.phone}
            className={fieldClass("phone")}
          />
          {errors.phone ? (
            <p className="text-xs text-destructive transition-opacity">{errors.phone}</p>
          ) : null}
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
          ) : null}
        </div>
      </div>

      <Button
        type="submit"
        disabled={submitting || !isValid}
        className="mt-8 h-12 w-full px-6 text-base font-semibold"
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
