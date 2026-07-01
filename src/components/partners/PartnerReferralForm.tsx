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

export const PARTNER_TYPES = [
  { value: "ca", label: "Chartered Accountant (CA)" },
  { value: "gst-practitioner", label: "GST / Tax Practitioner" },
  { value: "real-estate", label: "Real Estate Agent" },
  { value: "builder", label: "Builder / Developer" },
  { value: "insurance-advisor", label: "Insurance Advisor" },
  { value: "existing-client", label: "Existing CredUnique Client" },
  { value: "other", label: "Other" },
] as const;

const WA_MESSAGE =
  "Hi CredUnique, I'd like to refer a client to your Partner Program. Here are the details:";

function validateName(v: string): string | null {
  const r = validateFullName(v);
  return r.ok ? null : r.error ?? "Please enter the full name";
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
  partnerName: string;
  partnerEmail: string;
  partnerPhone: string;
  partnerType: string;
  referredName: string;
  referredPhone: string;
  loanType: string;
};

const EMPTY: FormValues = {
  partnerName: "",
  partnerEmail: "",
  partnerPhone: "",
  partnerType: "",
  referredName: "",
  referredPhone: "",
  loanType: "",
};

/**
 * Referral capture for the Partner Program. Submits through the same hardened
 * /api/public/leads pipeline (DB → Google Sheet mirror → email) used by every
 * other CredUnique lead form. The submitting partner is stored as the primary
 * lead contact; the referred person + partner type are packed into `notes`.
 */
export function PartnerReferralForm() {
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
      partnerName: validateName(next.partnerName) ?? "",
      partnerEmail: validateEmailField(next.partnerEmail) ?? "",
      partnerPhone: validatePhoneField(next.partnerPhone) ?? "",
      partnerType: next.partnerType ? "" : "Please select your role",
      referredName: validateName(next.referredName) ?? "",
      referredPhone: validatePhoneField(next.referredPhone) ?? "",
    };
  }

  function handleChange(field: keyof FormValues, value: string) {
    const cleaned =
      field === "partnerPhone" || field === "referredPhone"
        ? formatNationalAsYouType(value)
        : value;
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
    if (field === "partnerEmail") setEmailSuggestion(null);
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
    if (field === "partnerEmail" && !v.partnerEmail) {
      setEmailSuggestion(suggestEmailCorrection(values.partnerEmail));
    }
  }

  function applyEmailSuggestion() {
    if (!emailSuggestion) return;
    const next = { ...values, partnerEmail: emailSuggestion.full };
    setValues(next);
    setEmailSuggestion(null);
    const v = runValidation(next);
    setErrors((prev) => {
      const out = { ...prev };
      if (v.partnerEmail) out.partnerEmail = v.partnerEmail;
      else delete out.partnerEmail;
      return out;
    });
  }

  const liveErrors = runValidation(values);
  const isValid = Object.values(liveErrors).every((e) => !e);

  function buildNotes(): string {
    const typeLabel =
      PARTNER_TYPES.find((t) => t.value === values.partnerType)?.label ?? values.partnerType;
    const parts = [
      `Partner type: ${typeLabel}`,
      `Referred client: ${values.referredName.trim()} (+91${digitsOnly(values.referredPhone)})`,
    ];
    if (values.loanType.trim()) parts.push(`Loan type / notes: ${values.loanType.trim()}`);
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
        const partnerPhoneE164 = `+91${digitsOnly(values.partnerPhone)}`;
        const res = await fetch("/api/public/leads", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            full_name: values.partnerName.trim(),
            contact_number: partnerPhoneE164,
            email_address: values.partnerEmail.trim().toLowerCase(),
            source_page: `referral:${values.partnerType}`,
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
            if (body.issues.contact_number?.[0]) fe.partnerPhone = body.issues.contact_number[0];
            if (body.issues.email_address?.[0]) fe.partnerEmail = body.issues.email_address[0];
            if (body.issues.full_name?.[0]) fe.partnerName = body.issues.full_name[0];
            if (Object.keys(fe).length > 0) {
              setErrors(fe);
              toast.error("Please fix the highlighted fields and try again.");
              return;
            }
          }
          throw new Error(body?.error ?? "Submission failed");
        }
        setSubmitted(true);
        trackLead(metaEventId, { content_name: "Partner Referral" });
        trackGenerateLead({ content_name: "Partner Referral" });
        trackAdsConversion("lead", { content_name: "Partner Referral" });
        toast.success("Referral received");
      } catch (err) {
        console.error(err);
        toast.error(
          "We couldn't submit your referral. Please try again or send it to us on WhatsApp.",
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
        <h3 className="mt-5 text-xl font-semibold text-primary">Referral received. Thank you.</h3>
        <p className="mt-3 text-sm text-muted-foreground">
          Our team will reach out shortly during working hours to take the referral forward. Rewards
          on successful disbursals apply as per our partner policy.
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

  const phoneWrap = (field: "partnerPhone" | "referredPhone") =>
    `flex items-stretch overflow-hidden rounded-md border bg-background transition-colors focus-within:ring-1 ${
      errors[field]
        ? "border-destructive focus-within:border-destructive focus-within:ring-destructive/40"
        : "border-input focus-within:border-ring focus-within:ring-ring/40"
    }`;

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      id="refer"
      className="rounded-2xl border border-border bg-card p-6 shadow-2xl ring-1 ring-primary/5 sm:p-8"
    >
      <div className="inline-flex items-center gap-2 rounded-full border border-border bg-[var(--surface)] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-primary">
        <span className="size-1.5 rounded-full bg-accent" />
        Refer in under a minute
      </div>
      <h3 className="mt-4 text-2xl font-semibold tracking-tight text-primary">Submit a referral</h3>
      <p className="mt-2 text-sm text-muted-foreground">
        Share your details and the person you'd like to refer. Our advisors handle the rest.
      </p>

      <div className="mt-7 space-y-5">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
          Your details
        </p>

        <div className="space-y-2">
          <Label htmlFor="pr-name">Your full name</Label>
          <Input
            id="pr-name"
            required
            maxLength={100}
            autoComplete="name"
            value={values.partnerName}
            onChange={(e) => handleChange("partnerName", e.target.value)}
            onBlur={() => handleBlur("partnerName")}
            aria-invalid={!!errors.partnerName}
            className={fieldClass("partnerName")}
          />
          {errors.partnerName ? (
            <p className="text-xs text-destructive">{errors.partnerName}</p>
          ) : null}
        </div>

        <div className="space-y-2">
          <Label htmlFor="pr-email">Your email address</Label>
          <Input
            id="pr-email"
            type="email"
            required
            maxLength={255}
            autoComplete="email"
            value={values.partnerEmail}
            onChange={(e) => handleChange("partnerEmail", e.target.value)}
            onBlur={() => handleBlur("partnerEmail")}
            aria-invalid={!!errors.partnerEmail}
            className={fieldClass("partnerEmail")}
          />
          {errors.partnerEmail ? (
            <p className="text-xs text-destructive">{errors.partnerEmail}</p>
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
          <Label htmlFor="pr-phone">Your mobile number</Label>
          <div className={phoneWrap("partnerPhone")}>
            <span
              aria-hidden="true"
              className="flex select-none items-center gap-1.5 border-r border-input bg-[var(--surface)] px-3 text-sm font-semibold text-primary"
            >
              <span className="text-base leading-none">🇮🇳</span>
              <span>+91</span>
            </span>
            <Input
              id="pr-phone"
              type="tel"
              required
              maxLength={11}
              autoComplete="tel-national"
              inputMode="numeric"
              placeholder="Enter 10-digit mobile number"
              value={values.partnerPhone}
              onChange={(e) => handleChange("partnerPhone", e.target.value)}
              onBlur={() => handleBlur("partnerPhone")}
              aria-invalid={!!errors.partnerPhone}
              className="h-10 flex-1 rounded-none border-0 bg-transparent px-3 text-base shadow-none placeholder:text-muted-foreground focus-visible:ring-0 focus-visible:ring-offset-0"
            />
          </div>
          {errors.partnerPhone ? (
            <p className="text-xs text-destructive">{errors.partnerPhone}</p>
          ) : null}
        </div>

        <div className="space-y-2">
          <Label htmlFor="pr-type">Your role / partner type</Label>
          <Select
            value={values.partnerType}
            onValueChange={(val) => {
              handleChange("partnerType", val);
              setTouched((t) => ({ ...t, partnerType: true }));
            }}
          >
            <SelectTrigger
              id="pr-type"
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

        <hr className="border-border" />
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
          Who you're referring
        </p>

        <div className="space-y-2">
          <Label htmlFor="pr-ref-name">Referred person's name</Label>
          <Input
            id="pr-ref-name"
            required
            maxLength={100}
            value={values.referredName}
            onChange={(e) => handleChange("referredName", e.target.value)}
            onBlur={() => handleBlur("referredName")}
            aria-invalid={!!errors.referredName}
            className={fieldClass("referredName")}
          />
          {errors.referredName ? (
            <p className="text-xs text-destructive">{errors.referredName}</p>
          ) : null}
        </div>

        <div className="space-y-2">
          <Label htmlFor="pr-ref-phone">Referred person's mobile</Label>
          <div className={phoneWrap("referredPhone")}>
            <span
              aria-hidden="true"
              className="flex select-none items-center gap-1.5 border-r border-input bg-[var(--surface)] px-3 text-sm font-semibold text-primary"
            >
              <span className="text-base leading-none">🇮🇳</span>
              <span>+91</span>
            </span>
            <Input
              id="pr-ref-phone"
              type="tel"
              required
              maxLength={11}
              inputMode="numeric"
              placeholder="Enter 10-digit mobile number"
              value={values.referredPhone}
              onChange={(e) => handleChange("referredPhone", e.target.value)}
              onBlur={() => handleBlur("referredPhone")}
              aria-invalid={!!errors.referredPhone}
              className="h-10 flex-1 rounded-none border-0 bg-transparent px-3 text-base shadow-none placeholder:text-muted-foreground focus-visible:ring-0 focus-visible:ring-offset-0"
            />
          </div>
          {errors.referredPhone ? (
            <p className="text-xs text-destructive">{errors.referredPhone}</p>
          ) : null}
        </div>

        <div className="space-y-2">
          <Label htmlFor="pr-loan">
            Loan type / notes <span className="font-normal text-muted-foreground">(optional)</span>
          </Label>
          <Textarea
            id="pr-loan"
            rows={3}
            maxLength={500}
            placeholder="e.g. Business loan, home loan, working capital, or any context"
            value={values.loanType}
            onChange={(e) => handleChange("loanType", e.target.value)}
          />
        </div>
      </div>

      {/* Honeypot — hidden from real users, bots fill it */}
      <div
        aria-hidden="true"
        className="absolute left-[-9999px] h-0 w-0 overflow-hidden"
        style={{ position: "absolute" }}
      >
        <label htmlFor="pr-website">Website</label>
        <input
          type="text"
          id="pr-website"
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
        {submitting ? "Sending…" : "Submit referral"}
      </Button>

      <a href={waLink(WA_MESSAGE)} target="_blank" rel="noreferrer" className="mt-3 block">
        <Button
          type="button"
          variant="outline"
          className="h-11 w-full border-[var(--whatsapp)]/40 text-[var(--whatsapp)] hover:bg-[var(--whatsapp)]/10"
        >
          <MessageCircle /> Prefer WhatsApp? Refer here
        </Button>
      </a>

      <p className="mt-4 text-xs text-muted-foreground">
        By submitting, you confirm the referred person is aware and agrees to be contacted by a
        CredUnique advisor. Rewards apply on successful disbursals as per our partner policy.
        Guidance only — approvals, amounts and terms are decided by lenders.
      </p>
    </form>
  );
}
