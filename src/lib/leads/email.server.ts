// Server-only: renders + enqueues internal + acknowledgement emails for a
// new CredUnique lead. Mirrors the logic in /lovable/email/transactional/send
// but skips the user-JWT check because this is an internal server call from
// the public lead submission route.
import * as React from "react";
import { render } from "@react-email/components";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Json } from "@/integrations/supabase/types";
import { TEMPLATES } from "@/lib/email-templates/registry";
import { resolveProductLabel } from "@/lib/leads/product-label";

export const LEAD_ADMIN_NOTIFICATION_EMAIL = "admin@credunique.com";
export const LEAD_PRIVATE_COPY_EMAILS = [
  "admin@credunique.com",
  "bhavaniprasadindia@gmail.com",
] as const;
export const INTERNAL_NOTIFY_EMAIL = LEAD_ADMIN_NOTIFICATION_EMAIL;

// Must match the verified sender subdomain configured in Lovable Emails.
export const LEAD_SENDER_DOMAIN = "notify.www.credunique.com";
export const LEAD_REPLY_TO_EMAIL = "support@credunique.com";
const SENDER_DOMAIN = LEAD_SENDER_DOMAIN;
const LEAD_FROM_EMAIL = `noreply@${SENDER_DOMAIN}`;
const LEAD_FROM_ADDRESS = `CredUnique <${LEAD_FROM_EMAIL}>`;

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
  replyToAddress?: string;
  templateData: Record<string, unknown>;
  idempotencyKey: string;
  metadata?: Record<string, string | boolean | null>;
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
    metadata: (opts.metadata ?? null) as Json | null,
  });

  const { error } = await supabaseAdmin.rpc("enqueue_email" as never, {
    queue_name: "transactional_emails",
    payload: {
      message_id: messageId,
      to: opts.recipientEmail,
      from: opts.fromAddress,
      reply_to: opts.replyToAddress,
      sender_domain: SENDER_DOMAIN,
      subject,
      html,
      text,
      purpose: "transactional",
      label: opts.templateName,
      idempotency_key: opts.idempotencyKey,
      unsubscribe_token: unsubscribeToken,
      queued_at: new Date().toISOString(),
      metadata: opts.metadata ?? null,
    },
  } as never);

  if (error) {
    await supabaseAdmin.from("email_send_log").insert({
      message_id: messageId,
      template_name: opts.templateName,
      recipient_email: opts.recipientEmail,
      status: "failed",
      error_message: error.message,
      metadata: (opts.metadata ?? null) as Json | null,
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
    recipientEmail: LEAD_ADMIN_NOTIFICATION_EMAIL,
    fromAddress: LEAD_FROM_ADDRESS,
    idempotencyKey: `lead-internal-${lead.id}`,
    metadata: {
      lead_id: lead.id,
      delivery_role: "admin_notification",
      source_page: lead.source_page ?? "contact",
    },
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

  const ack = renderAndEnqueue({
    templateName: "lead-customer-acknowledgement",
    recipientEmail: lead.email_address,
    fromAddress: LEAD_FROM_ADDRESS,
    replyToAddress: LEAD_REPLY_TO_EMAIL,
    idempotencyKey: `lead-ack-${lead.id}`,
    metadata: {
      lead_id: lead.id,
      delivery_role: "customer_acknowledgement",
      source_page: lead.source_page ?? "contact",
    },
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

  // Private/BCC-style copies — the email API has no BCC header, so each copy is
  // a separate one-recipient send. Customers never see these recipients.
  const bccTargets: Array<{ email: string; key: string; role: string }> =
    LEAD_PRIVATE_COPY_EMAILS.map((email) => ({
      email,
      key: `lead-ack-${lead.id}-bcc-${email === LEAD_ADMIN_NOTIFICATION_EMAIL ? "admin" : "bhavani"}`,
      role: email === LEAD_ADMIN_NOTIFICATION_EMAIL ? "private_copy_admin" : "private_copy_bhavani",
    }));
  const bccSends = bccTargets.map((t) =>
    renderAndEnqueue({
      templateName: "lead-customer-acknowledgement",
      recipientEmail: t.email,
      fromAddress: LEAD_FROM_ADDRESS,
      replyToAddress: LEAD_REPLY_TO_EMAIL,
      idempotencyKey: t.key,
      metadata: {
        lead_id: lead.id,
        delivery_role: t.role,
        source_page: lead.source_page ?? "contact",
      },
      templateData: ackTemplateData,
    }).catch((err) => {
      console.error("[leads/email] ack bcc failed", t.email, err);
    }),
  );

  await Promise.allSettled([internal, ack, ...bccSends]);
}

export async function resendLeadAcknowledgementCopies(lead: LeadRow) {
  const productLabel = resolveProductLabel(lead);
  const templateData = { fullName: lead.full_name, productLabel };
  const resendStamp = Date.now();
  const targets: Array<{ email: string; key: string; role: string }> = [
    {
      email: lead.email_address,
      key: `lead-ack-${lead.id}-resend-${resendStamp}`,
      role: "customer_acknowledgement_resend",
    },
    ...LEAD_PRIVATE_COPY_EMAILS.map((email) => ({
      email,
      key: `lead-ack-${lead.id}-bcc-${email === LEAD_ADMIN_NOTIFICATION_EMAIL ? "admin" : "bhavani"}-resend-${resendStamp}`,
      role:
        email === LEAD_ADMIN_NOTIFICATION_EMAIL
          ? "private_copy_admin_resend"
          : "private_copy_bhavani_resend",
    })),
  ];

  const results = await Promise.all(
    targets.map(async (target) => {
      try {
        const result = await renderAndEnqueue({
          templateName: "lead-customer-acknowledgement",
          recipientEmail: target.email,
          fromAddress: LEAD_FROM_ADDRESS,
          replyToAddress: LEAD_REPLY_TO_EMAIL,
          idempotencyKey: target.key,
          templateData,
          metadata: {
            lead_id: lead.id,
            delivery_role: target.role,
            source_page: lead.source_page ?? "contact",
            resend: true,
          },
        });
        return {
          recipient: target.email,
          role: target.role,
          status: result.suppressed ? "suppressed" : "queued",
          message_id: result.messageId,
          idempotency_key: target.key,
        } as const;
      } catch (err) {
        return {
          recipient: target.email,
          role: target.role,
          status: "error",
          error: err instanceof Error ? err.message : String(err),
        } as const;
      }
    }),
  );

  if (results.some((r) => r.role === "customer_acknowledgement_resend" && r.status === "queued")) {
    await supabaseAdmin
      .from("leads")
      .update({ ack_sent_at: new Date().toISOString() })
      .eq("id", lead.id);
  }

  return { productLabel, results };
}
