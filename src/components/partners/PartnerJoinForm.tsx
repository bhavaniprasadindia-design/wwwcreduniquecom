import { useState } from "react";
import { CheckCircle2, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Turnstile } from "@/components/Turnstile";
import { PARTNER_TYPES } from "@/components/partners/PartnerReferralForm";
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

const WA_MESSAGE =
  "Hi CredUnique, I'd like to become a partner in your Referral Partner Network. Here are my details:";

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

type FormValues = {
  name: string;
  email: string;
  phone: string;
  partnerType: string;
  company: string;
  city: string;
  message: string;
};

const EMPTY: FormValues = {
  name: "",
  email: "",
  phone: "",
  partnerType: "",
  company: "",
  city: "",
  message: "",
};

/**
 * "Become a Partner" application for the Partner Program. Submits through the
 * same hardened /api/public/leads pipeline (DB → Google Sheet mirror → email)
 * used by every other CredUnique lead form. Tagged source_page =
 * "partner-signup:<type>"; company/city/message packed into `notes`.
 */
export function PartnerJoinForm() {
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [values, setValues] = useState<FormValues>(EMPTY);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [turnstileToken, setTurnstileToken] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [emailSuggestion, setEmailSuggestion] = useState<EmailSuggestion | null>(null);

  function runValidation(next: FormValues) {
    return {
      name: validateName(next.name) ?? "",
      email: validateEmailField(next.email) ?? "",
      phone: validatePhoneField(next.phone) ?? "",
      partnerType: next.partnerType ? "" : "Please select your role",
    };
  }

  function handleChange(field: keyof FormValues, value: string) {
    const cleaned = field === "phone" ? formatNationalAsYouType(value) : value;
    const next = { ...values, [field]: cleaned };
    setValues(next);
    const v = runValidation(next);
    setErrors((prev) => {
      const out: Record<string, string> = { ...prev };
      const err = (v as Record<string, string>)[field];
      if (!err) delete out[field];
      else if (touched[field]) out[field] = err;
      return out;
    });
    if (field === "email") setEmailSuggestion(null);
  }

  function handleBlur(field: keyof FormValues) {
    setTouched((t) => ({ ...t, [field]: true }));
    const v = runValidation(values);
    setErrors((prev) => {
      const out = { ...prev };
      const err = (v as Record<string, string>)[field];
      if (err) out[field] = err;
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
  const isValid = Object.values(liveErrors).every((e) => !e);

  function buildNotes(): string {
    const typeLabel =
      PARTNER_TYPES.find((t) => t.value === values.partnerType)?.label ?? values.partnerType;
    const parts = [`Partner application | Type: ${typeLabel}`];
    if (values.company.trim()) parts.push(`Company: ${values.company.trim()}`);
    if (values.city.trim()) parts.push(`City: ${values.city.trim()}`);
    if (values.message.trim()) parts.push(`Message: ${values.message.trim()}`);
    return parts.join(" | ");
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const v = runValidation(values);
    const fieldErrors: Record<string, string> = {};
    (Object.keys(v) as (keyof typeof v)[]).forEach((k) => {
      if (v[k]) fieldErrors[k] = v[k];
    });
    setTouched(
      Object.keys(v).reduce((acc, k) => ({ ...acc, [k]: true }), {} as Record<string, boolean>),
    );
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
            source_page: `partner-signup:${values.partnerType}`,
            notes: buildNotes(),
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
              toast.error("Please fix the highlighted fields and try again.");
              return;
            }
          }
          throw new Error(body?.error ?? "Submission failed");
        }
        setSubmitted(true);
        trackLead(metaEventId, { content_name: "Partner Signup" });
        trackGenerateLead({ content_name: "Partner Signup" });
        trackAdsConversion("lead", { content_name: "Partner Signup" });
        toast.success("Application received");
      } catch (err) {
        console.error(err);
        toast.error(
          "We couldn't submit your application. Please try again or reach us on WhatsApp.",
        );
      } finally {
        setSubmitting(false);
      }
    })();
  }

  if (submitted) {
    return (
      <div className="rounded-2xl border border-border bg-card p-8 shadow-xl">
        <CheckCircle2 className="size-8 text-primary" />
        <h3 className="mt-5 text-xl font-semibold text-primary">Application received. Thank you.</h3>
        <p className="mt-3 text-sm text-muted-foreground">
          Our partner team will reach out shortly during working hours to get you onboarded and share
          how the program works, including rewards on successful disbursals as per our partner policy.
        </p>
        <a href={waLink(WA_MESSAGE)} target="_blank" rel="noreferrer" className="mt-6 inline-block">
          <Button className="bg-[var(--whatsapp)] text-[var(--whatsapp-foreground)] hover:bg-[var(--whatsapp)]/90">
            <MessageCircle /> Message us on WhatsApp
          </Button>
        </a>
      </div>
    );
  }

  const fieldClass = (field: keyof FormValues) =>
    errors[field] ? "border-destructive focus-visible:ring-destructive/40" : "";

  const phoneWrap = () =>
    `flex items-stretch overflow-hidden rounded-md border bg-background transition-colors focus-within:ring-1 ${
      errors.phone
        ? "border-destructive focus-within:border-destructive focus-within:ring-destructive/40"
        : "border-input focus-within:border-ring focus-within:ring-ring/40"
    }`;

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="rounded-2xl border border-border bg-card p-6 shadow-2xl ring-1 ring-primary/5 sm:p-8"
    >
      <div className="inline-flex items-center gap-2 rounded-full border border-border bg-[var(--surface)] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-primary">
        <span className="size-1.5 rounded-full bg-accent" />
        Free to join
      </div>
      <h3 className="mt-4 text-2xl font-semibold tracking-tight text-primary">
        Apply to become a partner
      </h3>
      <p className="mt-2 text-sm text-muted-foreground">
        Join the network, get onboarded by our team, and start referring clients with confidence.
      </p>

      <div className="mt-7 space-y-5">
        <div className="space-y-2">
          <Label htmlFor="pj-name">Your full name</Label>
          <Input
            id="pj-name"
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
          <Label htmlFor="pj-email">Your email address</Label>
          <Input
            id="pj-email"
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

        <div className="space-y-2">
          <Label htmlFor="pj-phone">Your mobile number</Label>
          <div className={phoneWrap()}>
            <span
              aria-hidden="true"
              className="flex select-none items-center gap-1.5 border-r border-input bg-[var(--surface)] px-3 text-sm font-semibold text-primary"
            >
              <span className="text-base leading-none">🇮🇳</span>
              <span>+91</span>
            </span>
            <Input
              id="pj-phone"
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
          {errors.phone ? <p className="text-xs text-destructive">{errors.phone}</p> : null}
        </div>

        <div className="space-y-2">
          <Label htmlFor="pj-type">Your role / partner type</Label>
          <Select
            value={values.partnerType}
            onValueChange={(val) => {
              handleChange("partnerType", val);
              setTouched((t) => ({ ...t, partnerType: true }));
            }}
          >
            <SelectTrigger
              id="pj-type"
              aria-invalid={!!errors.partnerType}
              className={fieldClass("partnerType")}
            >
              <SelectValue placeholder="Select your role" />
            </SelectTrigger>
            <SelectContent>
              {PARTNER_TYPES.map((t) => (
                <SelectItem key={t.value} value={t.value}>
                  {t.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {errors.partnerType ? (
            <p className="text-xs text-destructive">{errors.partnerType}</p>
          ) : null}
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="pj-company">
              Company / firm{" "}
              <span className="font-normal text-muted-foreground">(optional)</span>
            </Label>
            <Input
              id="pj-company"
              maxLength={120}
              autoComplete="organization"
              value={values.company}
              onChange={(e) => handleChange("company", e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="pj-city">
              City / location{" "}
              <span className="font-normal text-muted-foreground">(optional)</span>
            </Label>
            <Input
              id="pj-city"
              maxLength={80}
              autoComplete="address-level2"
              value={values.city}
              onChange={(e) => handleChange("city", e.target.value)}
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="pj-message">
            Why you'd like to partner{" "}
            <span className="font-normal text-muted-foreground">(optional)</span>
          </Label>
          <Textarea
            id="pj-message"
            rows={3}
            maxLength={500}
            placeholder="Tell us a little about your network or why you'd like to partner with CredUnique."
            value={values.message}
            onChange={(e) => handleChange("message", e.target.value)}
          />
        </div>
      </div>

      {/* Honeypot — hidden from real users, bots fill it */}
      <div
        aria-hidden="true"
        className="absolute left-[-9999px] h-0 w-0 overflow-hidden"
        style={{ position: "absolute" }}
      >
        <label htmlFor="pj-website">Website</label>
        <input
          type="text"
          id="pj-website"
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
        {submitting ? "Sending…" : "Apply to become a partner"}
      </Button>

      <a href={waLink(WA_MESSAGE)} target="_blank" rel="noreferrer" className="mt-3 block">
        <Button
          type="button"
          variant="outline"
          className="h-11 w-full border-[var(--whatsapp)]/40 text-[var(--whatsapp)] hover:bg-[var(--whatsapp)]/10"
        >
          <MessageCircle /> Prefer WhatsApp? Apply here
        </Button>
      </a>

      <p className="mt-4 text-xs text-muted-foreground">
        By applying, you agree to be contacted by the CredUnique partner team. Rewards apply on
        successful disbursals as per our partner policy. Guidance only — approvals, amounts and terms
        are decided by lenders.
      </p>
    </form>
  );
}
