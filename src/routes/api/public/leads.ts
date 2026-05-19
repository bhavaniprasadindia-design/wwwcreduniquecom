import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { sendLeadEmails } from "@/lib/leads/email.server";
import { appendLeadToSheet } from "@/lib/leads/sheets.server";

const leadSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, "Please enter your full name")
    .max(100)
    .regex(/^[\p{L}\p{M}'.\- ]+$/u, "Name contains invalid characters"),
  contact_number: z
    .string()
    .trim()
    .min(7)
    .max(20)
    .regex(/^[0-9+\-\s()]+$/, "Invalid phone number")
    .refine((v) => {
      const d = v.replace(/\D/g, "");
      if (d.length < 10 || d.length > 15) return false;
      if (d.length === 10 && !/^[6-9]/.test(d)) return false;
      if (d.length === 12 && d.startsWith("91") && !/^[6-9]/.test(d.slice(2))) return false;
      return true;
    }, "Invalid mobile number"),
  email_address: z.string().trim().email().max(255).toLowerCase(),
  source_page: z.string().trim().max(120).optional(),
});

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

export const Route = createFileRoute("/api/public/leads")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: corsHeaders }),
      POST: async ({ request }) => {
        let payload: unknown;
        try {
          payload = await request.json();
        } catch {
          return json({ error: "Invalid JSON body" }, 400);
        }

        const parsed = leadSchema.safeParse(payload);
        if (!parsed.success) {
          return json(
            { error: "Validation failed", issues: parsed.error.flatten().fieldErrors },
            422,
          );
        }

        const data = parsed.data;

        // 1) Persist to database (source of truth)
        const { data: lead, error: insertError } = await supabaseAdmin
          .from("leads")
          .insert({
            full_name: data.full_name,
            contact_number: data.contact_number,
            email_address: data.email_address,
            source_page: data.source_page ?? "contact",
          })
          .select("id, created_at, full_name, contact_number, email_address, source_page")
          .single();

        if (insertError || !lead) {
          console.error("[leads] insert failed", insertError);
          return json({ error: "Could not save your enquiry. Please try again." }, 500);
        }

        // 2) Fire-and-forget notifications. Lead is already saved, so failures
        // here MUST NOT bubble back to the user.
        const ackPromise = sendLeadEmails(lead).catch((err) => {
          console.error("[leads] email dispatch failed", err);
        });
        const sheetPromise = appendLeadToSheet(lead).catch((err) => {
          console.error("[leads] sheet sync failed", err);
        });

        // Wait for both notifications to finish. Cloudflare Workers cancel
        // in-flight fetches once the response returns, so racing against a
        // timeout caused the Sheets retry (Leads → Sheet1 fallback) to be
        // dropped intermittently.
        await Promise.allSettled([ackPromise, sheetPromise]);

        return json({ ok: true, id: lead.id });
      },
    },
  },
});
