/**
 * Advisor chat lead-capture endpoint (server route).
 *
 * POST /api/chat/lead — validates a lead extracted from a natural Meera
 * conversation and, on success, persists it into the SAME `leads` table,
 * Google Sheet and notification flow used by the public contact form
 * (src/routes/api/public/leads.ts). This is intentionally a thin sibling of
 * that route: it reuses validateFullName, validateIndianMobileServer,
 * validateEmailSyntax + verifyEmailDomainMx, appendLeadToSheet and
 * sendLeadEmails so a chat lead is indistinguishable downstream from a form
 * lead (only source_page differs).
 *
 * On any validation failure it fails SILENTLY (logs only) — the live chat must
 * never be interrupted by a rejected extraction. The client guards so this is
 * only ever called once per session.
 */

import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { sendLeadEmails } from "@/lib/leads/email.server";
import { appendLeadToSheet } from "@/lib/leads/sheets.server";
import { validateIndianMobileServer } from "@/lib/validation/phone";
import { validateEmailSyntax, verifyEmailDomainMx } from "@/lib/validation/email";
import { validateFullName } from "@/lib/validation/name";

const leadSchema = z.object({
  name: z.string().trim().min(1).max(100),
  phone: z.string().trim().min(1).max(25),
  email: z.string().trim().min(3).max(255),
  requirement: z.string().trim().max(2000).optional(),
  meta_event_id: z.string().trim().max(64).optional(),
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export const Route = createFileRoute("/api/chat/lead")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let payload: unknown;
        try {
          payload = await request.json();
        } catch {
          // Fail silently — never surface to the chat.
          return json({ ok: false });
        }

        const parsed = leadSchema.safeParse(payload);
        if (!parsed.success) {
          console.warn("[chat/lead] shape validation failed", parsed.error.flatten().fieldErrors);
          return json({ ok: false });
        }

        const data = parsed.data;

        // Same validation stack as the public contact form. Any failure here is
        // logged and swallowed so the conversation is never interrupted.
        const nameResult = validateFullName(data.name);
        if (!nameResult.ok || !nameResult.normalized) {
          console.warn("[chat/lead] name rejected:", nameResult.error);
          return json({ ok: false });
        }

        const phoneResult = validateIndianMobileServer(data.phone);
        if (!phoneResult.ok || !phoneResult.e164) {
          console.warn("[chat/lead] phone rejected:", phoneResult.error);
          return json({ ok: false });
        }

        const emailSyntax = validateEmailSyntax(data.email);
        if (!emailSyntax.ok || !emailSyntax.normalized || !emailSyntax.domain) {
          console.warn("[chat/lead] email syntax rejected:", emailSyntax.error);
          return json({ ok: false });
        }

        const mxResult = await verifyEmailDomainMx(emailSyntax.domain);
        if (!mxResult.ok) {
          console.warn("[chat/lead] email domain rejected:", mxResult.error);
          return json({ ok: false });
        }

        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { data: lead, error: insertError } = await supabaseAdmin
            .from("leads")
            .insert({
              full_name: nameResult.normalized,
              contact_number: phoneResult.e164,
              email_address: emailSyntax.normalized,
              source_page: "chat_advisor",
              notes: data.requirement?.trim() ? data.requirement.trim() : null,
              meta_event_id: data.meta_event_id ?? null,
            })
            .select(
              "id, created_at, full_name, contact_number, email_address, source_page, notes",
            )
            .single();

          if (insertError || !lead) {
            console.error("[chat/lead] insert failed", insertError);
            return json({ ok: false });
          }

          // Same notification + sheet flow as every other lead. Fire-and-forget.
          const ackPromise = sendLeadEmails(lead).catch((err) => {
            console.error("[chat/lead] email dispatch failed", err);
          });
          const sheetPromise = appendLeadToSheet(lead).catch((err) => {
            console.error("[chat/lead] sheet sync failed", err);
          });
          await Promise.allSettled([ackPromise, sheetPromise]);

          return json({ ok: true, id: lead.id });
        } catch (err) {
          console.error("[chat/lead] unexpected failure", err);
          return json({ ok: false });
        }
      },
    },
  },
});
