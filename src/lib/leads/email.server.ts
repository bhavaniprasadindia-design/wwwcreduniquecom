// Server-only: renders + enqueues internal + acknowledgement emails for a
// new CredUnique lead. Mirrors the logic in /lovable/email/transactional/send
// but skips the user-JWT check because this is an internal server call from
// the public lead submission route.
import * as React from "react";
import { render } from "@react-email/components";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { TEMPLATES } from "@/lib/email-templates/registry";
import { resolveProductLabel } from "@/lib/leads/product-label";

export const INTERNAL_NOTIFY_EMAIL = "admin@credunique.com";

// Must match the verified sender subdomain configured in Lovable Emails.
const SENDER_DOMAIN = "notify.www.credunique.com";
const LEAD_FROM_EMAIL = `noreply@${SENDER_DOMAIN}`;

type LeadRow = {
  id: string;
  created_at: string;
  full_name: string;
  contact_number: string;
  email_address: string;
  source_page: string | null;
  notes?: string | null;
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

  // Suppression check — fail-closed.
  const { data: suppressed } = await supabaseAdmin
    .from("suppressed_emails")
    .select("id")
    .eq("email", opts.recipientEmail.toLowerCase())
    .maybeSingle();
  if (suppressed) {
    console.warn("[leads/email] recipient suppressed", opts.recipientEmail);
    return { suppressed: true };
  }

  const messageId = crypto.randomUUID();
  const unsubscribeToken = await getOrCreateUnsubscribeToken(opts.recipientEmail);

  const element = React.createElement(tpl.component, opts.templateData);
  const html = await render(element);
  const text = await render(element, { plainText: true });
  const subject =
    typeof tpl.subject === "function"
      ? tpl.subject(opts.templateData)
      : tpl.subject;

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

export async function sendLeadEmails(lead: LeadRow) {
  const submittedAt = new Date(lead.created_at).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  });

  const productLabel = resolveProductLabel(lead);

  const internal = renderAndEnqueue({
    templateName: "lead-internal-notification",
    recipientEmail: INTERNAL_NOTIFY_EMAIL,
    fromAddress: `CredUnique <${LEAD_FROM_EMAIL}>`,
    idempotencyKey: `lead-internal-${lead.id}`,
    templateData: {
      fullName: lead.full_name,
      contactNumber: lead.contact_number,
      emailAddress: lead.email_address,
      sourcePage: lead.source_page ?? "contact",
      notes: lead.notes ?? "",
      submittedAt,
      leadId: lead.id,
      productLabel,
    },
  })
    .then(() =>
      supabaseAdmin
        .from("leads")
        .update({ email_notified_at: new Date().toISOString() })
        .eq("id", lead.id),
    )
    .catch((err) => {
      console.error("[leads/email] internal notification failed", err);
    });

  const ackTemplateData = { fullName: lead.full_name, productLabel };
  const ackFrom = `CredUnique Support <${LEAD_FROM_EMAIL}>`;

  const ack = renderAndEnqueue({
    templateName: "lead-customer-acknowledgement",
    recipientEmail: lead.email_address,
    fromAddress: ackFrom,
    idempotencyKey: `lead-ack-${lead.id}`,
    templateData: ackTemplateData,
  })
    .then(() =>
      supabaseAdmin
        .from("leads")
        .update({ ack_sent_at: new Date().toISOString() })
        .eq("id", lead.id),
    )
    .catch((err) => {
      console.error("[leads/email] customer ack failed", err);
    });

  // Silent fan-out "BCC" copies — same rendered content, distinct recipients
  // and idempotency keys. Suppression is still enforced per-recipient inside
  // renderAndEnqueue, so an unsubscribed internal address is skipped normally.
  const bccTargets: Array<{ email: string; key: string }> = [
    { email: "admin@credunique.com", key: `lead-ack-${lead.id}-bcc-admin` },
    {
      email: "bhavaniprasadindia@gmail.com",
      key: `lead-ack-${lead.id}-bcc-bhavani`,
    },
  ];
  const bccSends = bccTargets.map((t) =>
    renderAndEnqueue({
      templateName: "lead-customer-acknowledgement",
      recipientEmail: t.email,
      fromAddress: ackFrom,
      idempotencyKey: t.key,
      templateData: ackTemplateData,
    }).catch((err) => {
      console.error("[leads/email] ack bcc failed", t.email, err);
    }),
  );

  await Promise.allSettled([internal, ack, ...bccSends]);
}
