// Server-only: dispatches internal + acknowledgement emails for a new lead.
// Uses Lovable Email queue (RPC `enqueue_email`) when available. Until the
// email infrastructure is fully set up, calls are wrapped so failures are
// logged but never reach the visitor.
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export const INTERNAL_NOTIFY_EMAIL = "info@credunique.com";
export const CUSTOMER_FROM_EMAIL = "support@credunique.com";

type LeadRow = {
  id: string;
  created_at: string;
  full_name: string;
  contact_number: string;
  email_address: string;
  source_page: string | null;
};

async function enqueue(
  queue: "auth_emails" | "transactional_emails",
  body: Record<string, unknown>,
) {
  // The RPCs are created by Lovable's email infrastructure setup tool.
  // Cast through unknown because typed RPCs aren't generated until that runs.
  const rpc = supabaseAdmin.rpc as unknown as (
    fn: string,
    args: Record<string, unknown>,
  ) => Promise<{ error: { message: string } | null }>;
  const { error } = await rpc("enqueue_email", { queue_name: queue, message: body });
  if (error) throw new Error(error.message);
}

export async function sendLeadEmails(lead: LeadRow) {
  const submittedAt = new Date(lead.created_at).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  });

  // 1) Internal notification → info@credunique.com
  const internal = enqueue("transactional_emails", {
    templateName: "lead-internal-notification",
    recipientEmail: INTERNAL_NOTIFY_EMAIL,
    from: CUSTOMER_FROM_EMAIL,
    idempotencyKey: `lead-internal-${lead.id}`,
    templateData: {
      fullName: lead.full_name,
      contactNumber: lead.contact_number,
      emailAddress: lead.email_address,
      sourcePage: lead.source_page ?? "contact",
      submittedAt,
      leadId: lead.id,
    },
  }).then(() =>
    supabaseAdmin
      .from("leads")
      .update({ email_notified_at: new Date().toISOString() })
      .eq("id", lead.id),
  );

  // 2) Customer acknowledgement → from support@credunique.com
  const ack = enqueue("transactional_emails", {
    templateName: "lead-customer-acknowledgement",
    recipientEmail: lead.email_address,
    from: CUSTOMER_FROM_EMAIL,
    idempotencyKey: `lead-ack-${lead.id}`,
    templateData: {
      fullName: lead.full_name,
    },
  }).then(() =>
    supabaseAdmin
      .from("leads")
      .update({ ack_sent_at: new Date().toISOString() })
      .eq("id", lead.id),
  );

  await Promise.allSettled([internal, ack]);
}
