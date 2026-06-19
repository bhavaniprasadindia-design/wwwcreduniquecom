// Server-only: renders + enqueues internal + acknowledgement emails for a
// new CredUnique credit resolution request. Mirrors src/lib/leads/email.server.ts.
import * as React from "react";
import { render } from "@react-email/components";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { TEMPLATES } from "@/lib/email-templates/registry";

export const INTERNAL_NOTIFY_EMAIL = "info@credunique.com";

// Must match the verified sender subdomain configured in Lovable Emails.
const SENDER_DOMAIN = "notify.www.credunique.com";
const FROM_EMAIL = `noreply@${SENDER_DOMAIN}`;

export type CreditResolutionRow = {
  id: string;
  created_at: string;
  case_reference: string | null;
  lead_priority: string | null;
  full_name: string;
  contact_number: string;
  email_address: string;
  city: string | null;
  occupation: string | null;
  employment_type: string | null;
  monthly_income_range: string | null;
  funding_objective: string | null;
  preferred_contact_time: string | null;
  credit_score_range: string | null;
  has_overdues: boolean | null;
  credit_challenges: string[] | null;
  report_path: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  referrer: string | null;
  landing_page: string | null;
};

function generateToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function getOrCreateUnsubscribeToken(email: string): Promise<string> {
  const normalized = email.toLowerCase();
  const { data: existing } = await supabaseAdmin
    .from("email_unsubscribe_tokens")
    .select("token, used_at")
    .eq("email", normalized)
    .maybeSingle();

  if (existing && !existing.used_at) return existing.token;

  const token = generateToken();
  await supabaseAdmin
    .from("email_unsubscribe_tokens")
    .upsert(
      { token, email: normalized },
      { onConflict: "email", ignoreDuplicates: true },
    );

  const { data: stored } = await supabaseAdmin
    .from("email_unsubscribe_tokens")
    .select("token")
    .eq("email", normalized)
    .maybeSingle();

  return stored?.token ?? token;
}

async function renderAndEnqueue(opts: {
  templateName: string;
  recipientEmail: string;
  fromAddress: string;
  templateData: Record<string, unknown>;
  idempotencyKey: string;
}) {
  const tpl = TEMPLATES[opts.templateName];
  if (!tpl) throw new Error(`Template not found: ${opts.templateName}`);

  const { data: suppressed } = await supabaseAdmin
    .from("suppressed_emails")
    .select("id")
    .eq("email", opts.recipientEmail.toLowerCase())
    .maybeSingle();
  if (suppressed) {
    console.warn("[credit-resolution/email] recipient suppressed", opts.recipientEmail);
    return { suppressed: true };
  }

  const messageId = crypto.randomUUID();
  const unsubscribeToken = await getOrCreateUnsubscribeToken(opts.recipientEmail);

  const element = React.createElement(tpl.component, opts.templateData);
  const html = await render(element);
  const text = await render(element, { plainText: true });
  const subject =
    typeof tpl.subject === "function" ? tpl.subject(opts.templateData) : tpl.subject;

  await supabaseAdmin.from("email_send_log").insert({
    message_id: messageId,
    template_name: opts.templateName,
    recipient_email: opts.recipientEmail,
    status: "pending",
  });

  const { error } = await supabaseAdmin.rpc("enqueue_email" as never, {
    queue_name: "transactional_emails",
    payload: {
      message_id: messageId,
      to: opts.recipientEmail,
      from: opts.fromAddress,
      sender_domain: SENDER_DOMAIN,
      subject,
      html,
      text,
      purpose: "transactional",
      label: opts.templateName,
      idempotency_key: opts.idempotencyKey,
      unsubscribe_token: unsubscribeToken,
      queued_at: new Date().toISOString(),
    },
  } as never);

  if (error) {
    await supabaseAdmin.from("email_send_log").insert({
      message_id: messageId,
      template_name: opts.templateName,
      recipient_email: opts.recipientEmail,
      status: "failed",
      error_message: error.message,
    });
    throw new Error(`Enqueue failed: ${error.message}`);
  }

  return { suppressed: false, messageId };
}

export async function sendCreditResolutionEmails(row: CreditResolutionRow) {
  const submittedAt = new Date(row.created_at).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  });

  const reportUploaded = row.report_path ? "Yes" : "No";
  const challenges =
    row.credit_challenges && row.credit_challenges.length > 0
      ? row.credit_challenges.join(", ")
      : "—";
  const overdues =
    row.has_overdues === null || row.has_overdues === undefined
      ? "—"
      : row.has_overdues
        ? "Yes"
        : "No";

  const internal = renderAndEnqueue({
    templateName: "credit-resolution-internal",
    recipientEmail: INTERNAL_NOTIFY_EMAIL,
    fromAddress: `CredUnique <${FROM_EMAIL}>`,
    idempotencyKey: `credit-resolution-internal-${row.id}`,
    templateData: {
      caseReference: row.case_reference ?? "—",
      leadPriority: row.lead_priority ?? "—",
      fullName: row.full_name,
      contactNumber: row.contact_number,
      emailAddress: row.email_address,
      city: row.city ?? "—",
      occupation: row.occupation ?? "—",
      employmentType: row.employment_type ?? "—",
      monthlyIncomeRange: row.monthly_income_range ?? "—",
      fundingObjective: row.funding_objective ?? "—",
      preferredContactTime: row.preferred_contact_time ?? "—",
      creditScoreRange: row.credit_score_range ?? "—",
      hasOverdues: overdues,
      creditChallenges: challenges,
      reportUploaded,
      submittedAt,
      requestId: row.id,
    },
  })
    .then(() =>
      supabaseAdmin
        .from("credit_resolution_requests")
        .update({ email_notified_at: new Date().toISOString() })
        .eq("id", row.id),
    )
    .catch((err) => {
      console.error("[credit-resolution/email] internal notification failed", err);
    });

  const ack = renderAndEnqueue({
    templateName: "credit-resolution-acknowledgement",
    recipientEmail: row.email_address,
    fromAddress: `CredUnique Support <${FROM_EMAIL}>`,
    idempotencyKey: `credit-resolution-ack-${row.id}`,
    templateData: {
      fullName: row.full_name,
      caseReference: row.case_reference ?? "",
    },
  })
    .then(() =>
      supabaseAdmin
        .from("credit_resolution_requests")
        .update({ ack_sent_at: new Date().toISOString() })
        .eq("id", row.id),
    )
    .catch((err) => {
      console.error("[credit-resolution/email] customer ack failed", err);
    });

  await Promise.allSettled([internal, ack]);
}
