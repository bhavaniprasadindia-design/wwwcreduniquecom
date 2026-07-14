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

        const messageId = crypto.randomUUID();
        const idempotencyKey = `lead-ack-${lead.id}-resend-${Date.now()}`;
        const SENDER_DOMAIN = "notify.www.credunique.com";
        const fromAddress = `CredUnique Support <noreply@${SENDER_DOMAIN}>`;

        // Suppression check
        const { data: suppressed } = await supabaseAdmin
          .from("suppressed_emails")
          .select("id")
          .eq("email", lead.email_address.toLowerCase())
          .maybeSingle();
        if (suppressed) {
          return new Response(
            JSON.stringify({ ok: false, reason: "suppressed" }),
            { headers: { "Content-Type": "application/json" } },
          );
        }

        await supabaseAdmin.from("email_send_log").insert({
          message_id: messageId,
          template_name: "lead-customer-acknowledgement",
          recipient_email: lead.email_address,
          status: "pending",
        });

        const { error: enqErr } = await supabaseAdmin.rpc(
          "enqueue_email" as never,
          {
            queue_name: "transactional_emails",
            payload: {
              message_id: messageId,
              to: lead.email_address,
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
          return new Response(
            JSON.stringify({ error: `enqueue failed: ${enqErr.message}` }),
            {
              status: 500,
              headers: { "Content-Type": "application/json" },
            },
          );
        }

        await supabaseAdmin
          .from("leads")
          .update({ ack_sent_at: new Date().toISOString() })
          .eq("id", lead.id);

        return new Response(
          JSON.stringify({
            ok: true,
            lead_id: lead.id,
            recipient: lead.email_address,
            product_label: productLabel,
            idempotency_key: idempotencyKey,
          }),
          { headers: { "Content-Type": "application/json" } },
        );
      },
    },
  },
});
