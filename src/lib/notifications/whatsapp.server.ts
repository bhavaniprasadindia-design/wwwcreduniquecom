// Server-only: dormant Twilio WhatsApp notification helper.
//
// This module is intentionally INERT until BOTH of the following are true:
//   1. `WHATSAPP_NOTIFICATIONS_ENABLED` env var is set to a truthy value
//      (e.g. "true", "1", "yes"). Default: OFF.
//   2. `TWILIO_WHATSAPP_FROM` env var is set to the sender number in E.164
//      (e.g. "+916301462001") — the number's WhatsApp sender must be live
//      on the connected Twilio account.
//
// Additionally, the Twilio connector must be linked so `TWILIO_API_KEY` and
// `LOVABLE_API_KEY` are available in the runtime env. If any of these are
// missing the helper no-ops silently — it logs a single warn line and returns
// { ok: false, skipped: true }. It NEVER throws, so it cannot break the lead
// pipeline it is called from.
//
// Templates and lead-notification composition helpers live at the bottom.

import { resolveProductLabel } from "@/lib/leads/product-label";
import { PHONE_OWNER, WHATSAPP_INTL } from "@/lib/contact";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/twilio";

// ---------------------------------------------------------------------------
// Admin WhatsApp recipients (staff/internal alerts).
//
// Mirrors the admin email fan-out in `src/lib/leads/email.server.ts` — the
// primary business inbox plus the founder. Manasa's number can be added by
// the owner in a future edit (kept as an env-configurable slot so no PII is
// hardcoded before it's confirmed).
//
// All numbers must be E.164 with the leading "+".
// ---------------------------------------------------------------------------
const ADMIN_WHATSAPP_RECIPIENTS: ReadonlyArray<{ label: string; e164: string }> = [
  { label: "CRM number", e164: `+${WHATSAPP_INTL}` }, // +916301462001
  { label: "Bhavani (founder)", e164: `+91${PHONE_OWNER}` }, // +919949462001
  // { label: "Manasa", e164: "+91XXXXXXXXXX" }, // TODO owner: fill when confirmed
];

function isEnabled(): boolean {
  const flag = (process.env.WHATSAPP_NOTIFICATIONS_ENABLED ?? "").trim().toLowerCase();
  return flag === "1" || flag === "true" || flag === "yes" || flag === "on";
}

function getFromNumber(): string | null {
  const from = (process.env.TWILIO_WHATSAPP_FROM ?? "").trim();
  return from.length > 0 ? from : null;
}

function toWhatsAppAddress(e164: string): string {
  // Twilio WhatsApp channel prefix.
  return e164.startsWith("whatsapp:") ? e164 : `whatsapp:${e164}`;
}

export interface SendWhatsAppInput {
  to: string; // E.164 like "+916301462001"
  body: string; // <= 1600 chars
}

export interface SendWhatsAppResult {
  ok: boolean;
  skipped?: boolean;
  reason?: string;
  sid?: string;
  status?: number;
}

/**
 * Send a single WhatsApp message via the Twilio connector gateway.
 * Dormant by default — returns { ok: false, skipped: true } unless every
 * activation prerequisite is met. NEVER throws.
 */
export async function sendWhatsAppMessage(
  input: SendWhatsAppInput,
): Promise<SendWhatsAppResult> {
  try {
    if (!isEnabled()) {
      return { ok: false, skipped: true, reason: "flag_disabled" };
    }

    const from = getFromNumber();
    if (!from) {
      console.warn("[whatsapp] TWILIO_WHATSAPP_FROM not set — skipping");
      return { ok: false, skipped: true, reason: "from_missing" };
    }

    const lovableKey = process.env.LOVABLE_API_KEY;
    const twilioKey = process.env.TWILIO_API_KEY;
    if (!lovableKey || !twilioKey) {
      console.warn("[whatsapp] Twilio connector not linked — skipping");
      return { ok: false, skipped: true, reason: "connector_missing" };
    }

    if (!input.to || !input.body) {
      return { ok: false, skipped: true, reason: "invalid_input" };
    }

    const body = new URLSearchParams({
      From: toWhatsAppAddress(from),
      To: toWhatsAppAddress(input.to),
      Body: input.body.slice(0, 1600),
    });

    const res = await fetch(`${GATEWAY_URL}/Messages.json`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${lovableKey}`,
        "X-Connection-Api-Key": twilioKey,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body,
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      console.error(`[whatsapp] send failed ${res.status}: ${text.slice(0, 500)}`);
      return { ok: false, status: res.status, reason: "twilio_error" };
    }

    const json = (await res.json().catch(() => ({}))) as { sid?: string };
    return { ok: true, status: res.status, sid: json.sid };
  } catch (err) {
    console.error("[whatsapp] threw (swallowed)", err);
    return { ok: false, skipped: true, reason: "exception" };
  }
}

// ---------------------------------------------------------------------------
// Message templates
// ---------------------------------------------------------------------------

type LeadForWhatsApp = {
  id: string;
  full_name: string;
  contact_number: string;
  email_address: string;
  source_page: string | null;
  notes?: string | null;
};

/** Short staff/internal alert. */
export function renderStaffAlert(lead: LeadForWhatsApp): string {
  const productLabel = resolveProductLabel(lead);
  const notesLine = lead.notes?.trim()
    ? `\nNote: ${lead.notes.trim().slice(0, 240)}`
    : "";
  return [
    `New CredUnique lead — ${lead.full_name}`,
    `Product: ${productLabel}`,
    `Phone: ${lead.contact_number}`,
    `Email: ${lead.email_address}`,
    `Source: ${lead.source_page ?? "contact"}${notesLine}`,
    ``,
    `Reply here to respond, or call directly.`,
  ].join("\n");
}

/** Warm, on-brand customer auto-reply — no guaranteed-outcome language. */
export function renderCustomerAutoReply(lead: LeadForWhatsApp): string {
  const firstName = lead.full_name.trim().split(/\s+/)[0] || "there";
  return [
    `Hi ${firstName}, thanks for reaching out to CredUnique.`,
    ``,
    `We've received your enquiry and an advisor will get back to you during our working hours (Mon–Sat, 10 AM–7 PM IST) to understand your requirement and share the right next steps.`,
    ``,
    `If it's urgent, feel free to reply here — we'll pick it up as soon as we're back at the desk.`,
    ``,
    `— Team CredUnique`,
  ].join("\n");
}

/**
 * Fire staff alerts + customer auto-reply for a new lead. Fully dormant
 * unless activation prerequisites are met. Always resolves; never throws.
 */
export async function sendLeadWhatsAppNotifications(
  lead: LeadForWhatsApp,
): Promise<void> {
  // Cheap up-front check so we don't do any work when disabled.
  if (!isEnabled() || !getFromNumber()) return;

  const staffBody = renderStaffAlert(lead);
  const customerBody = renderCustomerAutoReply(lead);

  const jobs: Array<Promise<SendWhatsAppResult>> = [];
  for (const admin of ADMIN_WHATSAPP_RECIPIENTS) {
    jobs.push(sendWhatsAppMessage({ to: admin.e164, e: "" as never as string, body: staffBody } as unknown as SendWhatsAppInput).catch(
      (err) => {
        console.error(`[whatsapp] admin send failed (${admin.label})`, err);
        return { ok: false, skipped: true } as SendWhatsAppResult;
      },
    ));
  }

  // Customer reply — only if we have a valid-looking E.164 number.
  const customerNumber = lead.contact_number?.trim();
  if (customerNumber && customerNumber.startsWith("+")) {
    jobs.push(
      sendWhatsAppMessage({ to: customerNumber, body: customerBody }).catch(
        (err) => {
          console.error("[whatsapp] customer send failed", err);
          return { ok: false, skipped: true } as SendWhatsAppResult;
        },
      ),
    );
  }

  await Promise.allSettled(jobs);
}
