import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { sendLeadEmails } from "@/lib/leads/email.server";
import { appendLeadToSheet } from "@/lib/leads/sheets.server";
import { validateIndianMobileServer } from "@/lib/validation/phone";
import { validateEmailSyntax, verifyEmailDomainMx } from "@/lib/validation/email";
import { validateFullName } from "@/lib/validation/name";
import { verifyTurnstileToken } from "@/lib/validation/turnstile";
import { sendCapiEvent, extractClientSignals, splitFullName } from "@/lib/meta-capi.server";
import { sendLeadWhatsAppNotifications } from "@/lib/notifications/whatsapp.server";

const leadSchema = z.object({
  full_name: z.string().trim().min(1).max(100),
  contact_number: z.string().trim().min(1).max(25),
  email_address: z.string().trim().min(3).max(255),
  source_page: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(2000).optional(),
  turnstile_token: z.string().trim().max(2048).optional(),
  meta_event_id: z.string().trim().max(64).optional(),
  website: z.string().max(200).optional(), // honeypot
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

        // Honeypot — silently reject bots (they fill hidden fields).
        if (data.website && data.website.trim().length > 0) {
          // Pretend success so the bot doesn't retry.
          return json({ ok: true, id: "skipped" });
        }

        // Cloudflare Turnstile — verify bot-check token.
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


        // Name: junk-pattern check (rejects "Hhhhhhh", "aaaa", etc.)
        const nameResult = validateFullName(data.full_name);
        if (!nameResult.ok || !nameResult.normalized) {
          return json(
            {
              error: "Validation failed",
              issues: { full_name: [nameResult.error ?? "Invalid name"] },
            },
            422,
          );
        }

        // Phone: enterprise validation via libphonenumber + fake-pattern check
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

        // Email: strict syntax + disposable blocklist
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

        // Email: domain MX/A check — catches fake domains like @qqq.com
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

        // Persist to database (source of truth) — only after ALL validation passes.
        const { data: lead, error: insertError } = await supabaseAdmin
          .from("leads")
          .insert({
            full_name: nameResult.normalized,
            contact_number: phoneResult.e164, // store normalized E.164
            email_address: emailSyntax.normalized,
            source_page: data.source_page ?? "contact",
            notes: data.notes?.trim() ? data.notes.trim() : null,
            meta_event_id: data.meta_event_id ?? null,
          })
          .select(
            "id, created_at, full_name, contact_number, email_address, source_page, notes",
          )
          .single();

        if (insertError || !lead) {
          console.error("[leads] insert failed", insertError);
          return json({ error: "Could not save your enquiry. Please try again." }, 500);
        }

        // Fire-and-forget notifications. Lead is already saved, so failures
        // here MUST NOT bubble back to the user.
        const ackPromise = sendLeadEmails(lead).catch((err) => {
          console.error("[leads] email dispatch failed", err);
        });
        const sheetPromise = appendLeadToSheet(lead).catch((err) => {
          console.error("[leads] sheet sync failed", err);
        });

        // Meta Conversions API — server-side Lead event, deduped with the
        // browser Pixel event via meta_event_id.
        const signals = extractClientSignals(request);
        const { firstName, lastName } = splitFullName(nameResult.normalized);
        const capiPromise = sendCapiEvent({
          eventName: "Lead",
          eventId: data.meta_event_id ?? undefined,
          eventSourceUrl: request.headers.get("referer") ?? undefined,
          userData: {
            email: emailSyntax.normalized,
            phone: phoneResult.e164,
            firstName,
            lastName,
            externalId: lead.id,
            clientIpAddress: signals.clientIpAddress,
            clientUserAgent: signals.clientUserAgent,
            fbp: signals.fbp,
            fbc: signals.fbc,
          },
          customData: {
            content_name: data.source_page ?? "contact",
          },
        }).catch((err) => {
          console.error("[leads] CAPI dispatch failed", err);
        });

        // WhatsApp notifications (dormant until TWILIO_WHATSAPP_FROM +
        // WHATSAPP_NOTIFICATIONS_ENABLED are set and Twilio connector linked).
        const waPromise = sendLeadWhatsAppNotifications(lead).catch((err) => {
          console.error("[leads] whatsapp dispatch failed", err);
        });

        await Promise.allSettled([ackPromise, sheetPromise, capiPromise, waPromise]);

        return json({ ok: true, id: lead.id });
      },
    },
  },
});
