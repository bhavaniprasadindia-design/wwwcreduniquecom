import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import {
  sendCreditResolutionEmails,
  type CreditResolutionRow,
} from "@/lib/credit-resolution/email.server";
import { appendCreditResolutionToSheet } from "@/lib/credit-resolution/sheets.server";
import { validateIndianMobileServer } from "@/lib/validation/phone";
import { validateEmailSyntax, verifyEmailDomainMx } from "@/lib/validation/email";
import { validateFullName } from "@/lib/validation/name";
import { verifyTurnstileToken } from "@/lib/validation/turnstile";
import { sendCapiEvent, extractClientSignals, splitFullName } from "@/lib/meta-capi.server";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders },
  });
}

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

const HIGH_PRIORITY_OBJECTIVES = [
  "Business Loan",
  "Loan Against Property",
  "Working Capital",
];
const SCORE_650_PLUS = ["650-700", "700-750", "750+"];
const LOW_PRIORITY_OBJECTIVES = ["Credit Improvement Only", "Not Sure", ""];

function computeLeadPriority(opts: {
  reportUploaded: boolean;
  fundingObjective: string;
  creditScoreRange: string;
}): "HIGH" | "MEDIUM" | "LOW" {
  const { reportUploaded, fundingObjective, creditScoreRange } = opts;
  const score650plus = SCORE_650_PLUS.includes(creditScoreRange);
  if (
    reportUploaded &&
    HIGH_PRIORITY_OBJECTIVES.includes(fundingObjective) &&
    score650plus
  ) {
    return "HIGH";
  }
  const objectiveSelected =
    fundingObjective.length > 0 && !LOW_PRIORITY_OBJECTIVES.includes(fundingObjective);
  if (reportUploaded || objectiveSelected) {
    return "MEDIUM";
  }
  return "LOW";
}

const formSchema = z.object({
  full_name: z.string().trim().min(1).max(100),
  contact_number: z.string().trim().min(1).max(25),
  email_address: z.string().trim().min(3).max(255),
  city: z.string().trim().max(120).optional().default(""),
  occupation: z.string().trim().max(120).optional().default(""),
  employment_type: z.string().trim().max(80).optional().default(""),
  monthly_income_range: z.string().trim().max(80).optional().default(""),
  funding_objective: z.string().trim().max(120).optional().default(""),
  preferred_contact_time: z.string().trim().max(40).optional().default(""),
  credit_score_range: z.string().trim().max(40).optional().default(""),
  has_overdues: z.string().trim().max(10).optional().default(""),
  credit_challenges: z.array(z.string().trim().max(120)).max(20).optional().default([]),
  consent: z.boolean(),
  turnstile_token: z.string().trim().max(2048).optional(),
  meta_event_id: z.string().trim().max(64).optional(),
  website: z.string().max(200).optional(), // honeypot
  utm_source: z.string().trim().max(200).optional().default(""),
  utm_medium: z.string().trim().max(200).optional().default(""),
  utm_campaign: z.string().trim().max(200).optional().default(""),
  referrer: z.string().trim().max(500).optional().default(""),
  landing_page: z.string().trim().max(500).optional().default(""),
});

export const Route = createFileRoute("/api/public/credit-resolution")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: corsHeaders }),
      POST: async ({ request }) => {
        let form: FormData;
        try {
          form = await request.formData();
        } catch {
          return json({ error: "Invalid form submission" }, 400);
        }

        const challengesRaw = form.getAll("credit_challenges").map((c) => String(c));

        const parsed = formSchema.safeParse({
          full_name: form.get("full_name") ?? "",
          contact_number: form.get("contact_number") ?? "",
          email_address: form.get("email_address") ?? "",
          city: form.get("city") ?? "",
          occupation: form.get("occupation") ?? "",
          employment_type: form.get("employment_type") ?? "",
          monthly_income_range: form.get("monthly_income_range") ?? "",
          funding_objective: form.get("funding_objective") ?? "",
          preferred_contact_time: form.get("preferred_contact_time") ?? "",
          credit_score_range: form.get("credit_score_range") ?? "",
          has_overdues: form.get("has_overdues") ?? "",
          credit_challenges: challengesRaw,
          consent: form.get("consent") === "true" || form.get("consent") === "on",
          turnstile_token: form.get("turnstile_token") ?? undefined,
          meta_event_id: form.get("meta_event_id") ?? undefined,
          website: form.get("website") ?? undefined,
          utm_source: form.get("utm_source") ?? "",
          utm_medium: form.get("utm_medium") ?? "",
          utm_campaign: form.get("utm_campaign") ?? "",
          referrer: form.get("referrer") ?? "",
          landing_page: form.get("landing_page") ?? "",
        });

        if (!parsed.success) {
          return json(
            { error: "Validation failed", issues: parsed.error.flatten().fieldErrors },
            422,
          );
        }

        const data = parsed.data;

        // Honeypot — silently accept to avoid bot retries.
        if (data.website && data.website.trim().length > 0) {
          return json({ ok: true, case_reference: null });
        }

        if (!data.consent) {
          return json(
            { error: "Validation failed", issues: { consent: ["Consent is required"] } },
            422,
          );
        }

        // Turnstile
        const remoteIp =
          request.headers.get("cf-connecting-ip") ??
          request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
          null;
        const turnstile = await verifyTurnstileToken(data.turnstile_token, remoteIp);
        if (!turnstile.ok) {
          return json(
            {
              error: "Validation failed",
              issues: { turnstile_token: [turnstile.error ?? "Security check failed"] },
            },
            422,
          );
        }

        // Name
        const nameResult = validateFullName(data.full_name);
        if (!nameResult.ok || !nameResult.normalized) {
          return json(
            { error: "Validation failed", issues: { full_name: [nameResult.error ?? "Invalid name"] } },
            422,
          );
        }

        // Phone
        const phoneResult = validateIndianMobileServer(data.contact_number);
        if (!phoneResult.ok || !phoneResult.e164) {
          return json(
            {
              error: "Validation failed",
              issues: { contact_number: [phoneResult.error ?? "Invalid mobile number"] },
            },
            422,
          );
        }

        // Email syntax + MX
        const emailSyntax = validateEmailSyntax(data.email_address);
        if (!emailSyntax.ok || !emailSyntax.normalized || !emailSyntax.domain) {
          return json(
            {
              error: "Validation failed",
              issues: { email_address: [emailSyntax.error ?? "Invalid email"] },
            },
            422,
          );
        }
        const mxResult = await verifyEmailDomainMx(emailSyntax.domain);
        if (!mxResult.ok) {
          return json(
            {
              error: "Validation failed",
              issues: { email_address: [mxResult.error ?? "Email domain could not be verified"] },
            },
            422,
          );
        }

        // Optional PDF upload (private bucket, server-side via admin client).
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        let reportPath: string | null = null;
        const file = form.get("report");
        if (file && file instanceof File && file.size > 0) {
          const isPdf =
            file.type === "application/pdf" ||
            file.name.toLowerCase().endsWith(".pdf");
          if (!isPdf) {
            return json(
              { error: "Validation failed", issues: { report: ["Only PDF files are accepted"] } },
              422,
            );
          }
          if (file.size > MAX_FILE_BYTES) {
            return json(
              { error: "Validation failed", issues: { report: ["File must be 10 MB or smaller"] } },
              422,
            );
          }
          const objectName = `requests/${crypto.randomUUID()}.pdf`;
          const buffer = new Uint8Array(await file.arrayBuffer());
          const { error: uploadError } = await supabaseAdmin.storage
            .from("credit-reports")
            .upload(objectName, buffer, {
              contentType: "application/pdf",
              upsert: false,
            });
          if (uploadError) {
            console.error("[credit-resolution] upload failed", uploadError);
            return json({ error: "Could not upload your report. Please try again." }, 500);
          }
          reportPath = objectName;
        }

        const leadPriority = computeLeadPriority({
          reportUploaded: !!reportPath,
          fundingObjective: data.funding_objective,
          creditScoreRange: data.credit_score_range,
        });

        const hasOverdues =
          data.has_overdues === "yes"
            ? true
            : data.has_overdues === "no"
              ? false
              : null;

        const { data: row, error: insertError } = await supabaseAdmin
          .from("credit_resolution_requests")
          .insert({
            full_name: nameResult.normalized,
            contact_number: phoneResult.e164,
            email_address: emailSyntax.normalized,
            city: data.city || null,
            occupation: data.occupation || null,
            employment_type: data.employment_type || null,
            monthly_income_range: data.monthly_income_range || null,
            funding_objective: data.funding_objective || null,
            preferred_contact_time: data.preferred_contact_time || null,
            credit_score_range: data.credit_score_range || null,
            has_overdues: hasOverdues,
            credit_challenges: data.credit_challenges.length > 0 ? data.credit_challenges : null,
            report_path: reportPath,
            consent: data.consent,
            lead_priority: leadPriority,
            utm_source: data.utm_source || null,
            utm_medium: data.utm_medium || null,
            utm_campaign: data.utm_campaign || null,
            referrer: data.referrer || null,
            landing_page: data.landing_page || null,
            meta_event_id: data.meta_event_id || null,
          })
          .select(
            "id, created_at, case_reference, lead_priority, full_name, contact_number, email_address, city, occupation, employment_type, monthly_income_range, funding_objective, preferred_contact_time, credit_score_range, has_overdues, credit_challenges, report_path, utm_source, utm_medium, utm_campaign, referrer, landing_page",
          )
          .single();

        if (insertError || !row) {
          console.error("[credit-resolution] insert failed", insertError);
          return json({ error: "Could not save your request. Please try again." }, 500);
        }

        // Mirror a row in the leads table to preserve existing CRM/automation.
        await supabaseAdmin
          .from("leads")
          .insert({
            full_name: row.full_name,
            contact_number: row.contact_number,
            email_address: row.email_address,
            source_page: `credit-resolution:${row.case_reference ?? row.id}`,
          })
          .then(undefined, (err) => {
            console.error("[credit-resolution] mirror lead insert failed", err);
          });

        const typedRow = row as CreditResolutionRow;

        const emailPromise = sendCreditResolutionEmails(typedRow).catch((err) => {
          console.error("[credit-resolution] email dispatch failed", err);
        });
        const sheetPromise = appendCreditResolutionToSheet(typedRow).catch((err) => {
          console.error("[credit-resolution] sheet sync failed", err);
        });

        // Meta Conversions API — server-side Lead event, deduped with the
        // browser Pixel event via meta_event_id.
        const signals = extractClientSignals(request);
        const { firstName, lastName } = splitFullName(typedRow.full_name);
        const capiPromise = sendCapiEvent({
          eventName: "Lead",
          eventId: data.meta_event_id || undefined,
          eventSourceUrl: request.headers.get("referer") ?? undefined,
          userData: {
            email: typedRow.email_address,
            phone: typedRow.contact_number,
            firstName,
            lastName,
            externalId: typedRow.id,
            clientIpAddress: signals.clientIpAddress,
            clientUserAgent: signals.clientUserAgent,
            fbp: signals.fbp,
            fbc: signals.fbc,
          },
          customData: {
            content_name: "credit-resolution",
            content_category: typedRow.funding_objective ?? undefined,
            lead_priority: typedRow.lead_priority ?? undefined,
          },
        }).catch((err) => {
          console.error("[credit-resolution] CAPI dispatch failed", err);
        });

        await Promise.allSettled([emailPromise, sheetPromise, capiPromise]);

        return json({ ok: true, case_reference: row.case_reference });
      },
    },
  },
});
