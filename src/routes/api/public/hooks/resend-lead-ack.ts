/**
 * One-off admin hook to re-dispatch the customer acknowledgement email for a
 * given lead id. Guarded by SUPABASE_SERVICE_ROLE_KEY. Uses a fresh
 * idempotency key so the earlier failed / mis-addressed attempt is not
 * deduped against.
 */
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/hooks/resend-lead-ack")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const provided =
          request.headers.get("apikey") ??
          request.headers.get("authorization")?.replace("Bearer ", "") ??
          "";
        const service = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
        if (!service || provided !== service) {
          return new Response(JSON.stringify({ error: "Unauthorized" }), {
            status: 401,
            headers: { "Content-Type": "application/json" },
          });
        }

        let leadId: string | null = null;
        try {
          const body = (await request.json()) as { lead_id?: string };
          leadId = body?.lead_id ?? null;
        } catch {
          return new Response(JSON.stringify({ error: "invalid body" }), {
            status: 400,
            headers: { "Content-Type": "application/json" },
          });
        }
        if (!leadId) {
          return new Response(JSON.stringify({ error: "lead_id required" }), {
            status: 400,
            headers: { "Content-Type": "application/json" },
          });
        }

        const { supabaseAdmin } = await import(
          "@/integrations/supabase/client.server"
        );
        const { data: lead, error } = await supabaseAdmin
          .from("leads")
          .select(
            "id, created_at, full_name, contact_number, email_address, source_page, notes",
          )
          .eq("id", leadId)
          .maybeSingle();
        if (error || !lead) {
          return new Response(
            JSON.stringify({ error: error?.message ?? "lead not found" }),
            {
              status: 404,
              headers: { "Content-Type": "application/json" },
            },
          );
        }

        // Inline mini-dispatch that mirrors sendLeadEmails' ack path but with a
        // fresh idempotency key so the earlier bad send doesn't dedupe this.
        const React = await import("react");
        const { render } = await import("@react-email/components");
        const { TEMPLATES } = await import("@/lib/email-templates/registry");
        const { resolveProductLabel } = await import(
          "@/lib/leads/product-label"
        );

        const tpl = TEMPLATES["lead-customer-acknowledgement"];
        if (!tpl) {
          return new Response(JSON.stringify({ error: "template missing" }), {
            status: 500,
            headers: { "Content-Type": "application/json" },
          });
        }

        const productLabel = resolveProductLabel(lead);
        const templateData = {
          fullName: lead.full_name,
          productLabel,
        };
        const element = React.createElement(tpl.component, templateData);
        const html = await render(element);
        const text = await render(element, { plainText: true });
        const subject =
          typeof tpl.subject === "function"
            ? tpl.subject(templateData)
            : tpl.subject;

        const SENDER_DOMAIN = "notify.www.credunique.com";
        const fromAddress = `CredUnique Support <noreply@${SENDER_DOMAIN}>`;
        const resendStamp = Date.now();

        async function enqueueOne(recipient: string, idempotencyKey: string) {
          const { data: suppressed } = await supabaseAdmin
            .from("suppressed_emails")
            .select("id")
            .eq("email", recipient.toLowerCase())
            .maybeSingle();
          if (suppressed) {
            return { recipient, status: "suppressed" as const };
          }

          const messageId = crypto.randomUUID();
          await supabaseAdmin.from("email_send_log").insert({
            message_id: messageId,
            template_name: "lead-customer-acknowledgement",
            recipient_email: recipient,
            status: "pending",
          });

          const { error: enqErr } = await supabaseAdmin.rpc(
            "enqueue_email" as never,
            {
              queue_name: "transactional_emails",
              payload: {
                message_id: messageId,
                to: recipient,
                from: fromAddress,
                sender_domain: SENDER_DOMAIN,
                subject,
                html,
                text,
                purpose: "transactional",
                label: "lead-customer-acknowledgement",
                idempotency_key: idempotencyKey,
                queued_at: new Date().toISOString(),
              },
            } as never,
          );
          if (enqErr) {
            return {
              recipient,
              status: "error" as const,
              error: enqErr.message,
            };
          }
          return {
            recipient,
            status: "queued" as const,
            message_id: messageId,
            idempotency_key: idempotencyKey,
          };
        }

        const primary = await enqueueOne(
          lead.email_address,
          `lead-ack-${lead.id}-resend-${resendStamp}`,
        );
        if (primary.status === "error") {
          return new Response(
            JSON.stringify({ error: `enqueue failed: ${primary.error}` }),
            {
              status: 500,
              headers: { "Content-Type": "application/json" },
            },
          );
        }

        const bcc = await Promise.all([
          enqueueOne(
            "info@credunique.com",
            `lead-ack-${lead.id}-cc-info-resend-${resendStamp}`,
          ),
          enqueueOne(
            "bhavaniprasadindia@gmail.com",
            `lead-ack-${lead.id}-cc-bhavani-resend-${resendStamp}`,
          ),
        ]);

        if (primary.status === "queued") {
          await supabaseAdmin
            .from("leads")
            .update({ ack_sent_at: new Date().toISOString() })
            .eq("id", lead.id);
        }

        return new Response(
          JSON.stringify({
            ok: true,
            lead_id: lead.id,
            product_label: productLabel,
            primary,
            bcc,
          }),
          { headers: { "Content-Type": "application/json" } },
        );
      },
    },
  },
});
