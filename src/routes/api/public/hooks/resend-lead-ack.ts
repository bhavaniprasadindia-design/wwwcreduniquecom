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

        const { resendLeadAcknowledgementCopies } = await import(
          "@/lib/leads/email.server"
        );
        const { productLabel, results } = await resendLeadAcknowledgementCopies(
          lead,
        );

        return new Response(
          JSON.stringify({
            ok: true,
            lead_id: lead.id,
            product_label: productLabel,
            results,
          }),
          { headers: { "Content-Type": "application/json" } },
        );
      },
    },
  },
});
