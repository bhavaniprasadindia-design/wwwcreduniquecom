import { useState } from "react";
import { CheckCircle2, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Turnstile } from "@/components/Turnstile";
import {
  digitsOnly,
  formatNationalAsYouType,
  validateIndianMobile,
} from "@/lib/validation/phone";
import { validateEmailSyntax } from "@/lib/validation/email";
import { suggestEmailCorrection, type EmailSuggestion } from "@/lib/validation/email-suggest";
import { validateFullName } from "@/lib/validation/name";
import { generateEventId, trackLead } from "@/lib/meta-pixel";
import { trackGenerateLead, trackAdsConversion } from "@/lib/ga4";
import { waLink } from "@/lib/contact";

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

interface LpLeadFormProps {
  /** Lead source tag, e.g. "business-loan-hyderabad" -> source_page "ads:..." */
  source: string;
  heading: string;
  subtext: string;
  ctaLabel: string;
  waMessage: string;
  /** Friendly name stored on the tracking events. */
  offerName: string;
  /**
   * Optional override for the WhatsApp number used on the success screen.
   * International format without "+", e.g. "919949462001". Defaults to the
   * shared CredUnique number via waLink().
   */
  waNumber?: string;
}

/**
 * Focused, single-purpose lead form for Google Ads landing pages.
 * Posts to the same /api/public/leads pipeline (DB → Google Sheet mirror) and
 * fires Meta Lead + GA4 generate_lead + Google Ads conversion on success.
 */
export function LpLeadForm({
  source,
  heading,
  subtext,
  ctaLabel,
  waMessage,
  offerName,
  waNumber,
}: LpLeadFormProps) {
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [values, setValues] = useState({ name: "", phone: "", email: "" });
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [turnstileToken, setTurnstileToken] = useState("");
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
    const cleaned = field === "phone" ? formatNationalAsYouType(value) : value;
    const next = { ...values, [field]: cleaned };
    setValues(next);
    const v = runValidation(next);
    setErrors((prev) => {
      const out: Record<string, string> = { ...prev };
      if (!v[field]) delete out[field];
      else if (touched[field]) out[field] = v[field];
      return out;
    });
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
      const metaEventId = generateEventId();
      try {
        const phoneE164 = `+91${digitsOnly(values.phone)}`;
        const res = await fetch("/api/public/leads", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            full_name: values.name.trim(),
            contact_number: phoneE164,
            email_address: values.email.trim().toLowerCase(),
            source_page: `ads:${source}`,
            turnstile_token: turnstileToken,
            meta_event_id: metaEventId,
            website: honeypot,
          }),
        });
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as {
            error?: string;
            issues?: Record<string, string[]>;
          };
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
        trackLead(metaEventId, { content_name: offerName });
        trackGenerateLead({ content_name: offerName });
        trackAdsConversion("lead", { content_name: offerName });
        toast.success("Request received");
      } catch (err) {
        console.error(err);
        toast.error(
          "We couldn't submit your request. Please try again or message us on WhatsApp.",
        );
      } finally {
        setSubmitting(false);
      }
    })();
  }

  const waHref = waNumber
    ? `https://wa.me/${waNumber}?text=${encodeURIComponent(waMessage)}`
    : waLink(waMessage);

  if (submitted) {
    return (
      <div className="rounded-2xl border border-border bg-card p-8 shadow-xl">
        <CheckCircle2 className="size-8 text-primary" />
        <h3 className="mt-5 text-xl font-semibold text-primary">Thank you.</h3>
        <p className="mt-3 text-sm text-muted-foreground">
          An advisor will contact you shortly during working hours. For an immediate response,
          message us on WhatsApp.
        </p>
        <a href={waHref} target="_blank" rel="noreferrer" className="mt-6 inline-block">
          <Button className="bg-[var(--whatsapp)] text-[var(--whatsapp-foreground)] hover:bg-[var(--whatsapp)]/90">
            <MessageCircle /> Message on WhatsApp
          </Button>
        </a>
      </div>
    );
  }

  const fieldClass = (field: keyof typeof values) =>
    errors[field] ? "border-destructive focus-visible:ring-destructive/40" : "";

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="rounded-2xl border border-border bg-card p-6 shadow-2xl ring-1 ring-primary/5 sm:p-8"
    >
      <div className="inline-flex items-center gap-2 rounded-full border border-border bg-[var(--surface)] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-primary">
        <span className="size-1.5 rounded-full bg-accent" />
        Free, no-obligation
      </div>
      <h3 className="mt-4 text-2xl font-semibold tracking-tight text-primary">{heading}</h3>
      <p className="mt-2 text-sm text-muted-foreground">{subtext}</p>

      <div className="mt-7 space-y-5">
        <div className="space-y-2">
          <Label htmlFor="lp-name">Full name</Label>
          <Input
            id="lp-name"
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
          {errors.name ? <p className="text-xs text-destructive">{errors.name}</p> : null}
        </div>

        <div className="space-y-2">
          <Label htmlFor="lp-phone">Contact number</Label>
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
              id="lp-phone"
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
              className="h-10 flex-1 rounded-none border-0 bg-transparent px-3 text-base shadow-none placeholder:text-muted-foreground focus-visible:ring-0 focus-visible:ring-offset-0"
            />
          </div>
          {errors.phone ? (
            <p className="text-xs text-destructive">{errors.phone}</p>
          ) : (
            <p className="text-xs text-muted-foreground">Indian mobile only · 10 digits</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="lp-email">Email address</Label>
          <Input
            id="lp-email"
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
            <p className="text-xs text-destructive">{errors.email}</p>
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
      <div
        aria-hidden="true"
        className="absolute left-[-9999px] h-0 w-0 overflow-hidden"
        style={{ position: "absolute" }}
      >
        <label htmlFor="lp-website">Website</label>
        <input
          type="text"
          id="lp-website"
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
        {submitting ? "Sending…" : ctaLabel}
      </Button>
      <p className="mt-4 text-xs text-muted-foreground">
        By submitting, you agree to be contacted by a CredUnique advisor regarding your enquiry.
        Guidance only — approvals, amounts and terms are decided by lenders.
      </p>
    </form>
  );
}
