/**
 * Chat persistence + silent lead capture (server-only).
 *
 * These helpers are shared by the streaming chat route (/api/chat) and the
 * finalize route (/api/chat/finalize). They are intentionally best-effort:
 * a persistence failure must never break the live chat.
 *
 * `.server.ts` filename → stripped from the client bundle by import protection.
 */

import { extractLeadFromHistory } from "@/lib/chat/lead-extractor.server";
import { validateIndianMobileServer } from "@/lib/validation/phone";
import { validateEmailSyntax, verifyEmailDomainMx } from "@/lib/validation/email";
import { validateFullName } from "@/lib/validation/name";
import { sendLeadEmails } from "@/lib/leads/email.server";
import { appendLeadToSheet } from "@/lib/leads/sheets.server";

export interface ChatRow {
  role: "user" | "assistant";
  content: string;
}

export async function loadHistory(sessionId: string): Promise<ChatRow[]> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("chat_messages")
      .select("role, content")
      .eq("session_id", sessionId)
      .order("created_at", { ascending: true })
      .limit(200);
    if (error || !data) return [];
    return data as ChatRow[];
  } catch {
    return [];
  }
}

export async function saveMessage(
  sessionId: string,
  surface: string,
  role: "user" | "assistant",
  content: string,
  userId: string | null,
): Promise<void> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("chat_messages").insert({
      session_id: sessionId,
      surface,
      role,
      content,
      user_id: userId ?? null,
    });
  } catch {
    /* best-effort: never break the chat on a persistence failure */
  }
}

/**
 * Silent, best-effort lead capture (the "note-taker"). Reads the full
 * transcript, extracts contact details via a separate low-temperature AI call,
 * validates them with the SAME validators as the public contact form,
 * de-duplicates per session_id server-side, and — on success — persists to the
 * same `leads` table + Google Sheet + email flow.
 *
 * Every failure is logged and swallowed so the live chat is never affected.
 * Because nothing is saved on a partial/invalid extraction, it is naturally
 * re-attempted on the next turn.
 */
export async function captureLeadFromConversation(
  sessionId: string,
  apiKey: string,
): Promise<void> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Cost guard: if a lead already exists for this session, skip the whole
    // extraction (an AI call) entirely — nothing more to capture per session.
    const { data: existing } = await supabaseAdmin
      .from("leads")
      .select("id")
      .eq("session_id", sessionId)
      .limit(1)
      .maybeSingle();
    if (existing) return;

    const history = await loadHistory(sessionId);
    const extracted = await extractLeadFromHistory(history, apiKey);
    if (!extracted.name || !extracted.phone || !extracted.email) return;

    // Same validation stack as /api/public/leads.ts — any failure = do nothing.
    const nameResult = validateFullName(extracted.name);
    if (!nameResult.ok || !nameResult.normalized) return;

    const phoneResult = validateIndianMobileServer(extracted.phone);
    if (!phoneResult.ok || !phoneResult.e164) return;

    const emailSyntax = validateEmailSyntax(extracted.email);
    if (!emailSyntax.ok || !emailSyntax.normalized || !emailSyntax.domain) return;

    const mxResult = await verifyEmailDomainMx(emailSyntax.domain);
    if (!mxResult.ok) return;

    const metaEventId =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `evt_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;

    const { data: lead, error: insertError } = await supabaseAdmin
      .from("leads")
      .insert({
        full_name: nameResult.normalized,
        contact_number: phoneResult.e164,
        email_address: emailSyntax.normalized,
        source_page: "chat_advisor",
        notes: extracted.requirement?.trim() ? extracted.requirement.trim() : null,
        session_id: sessionId,
        meta_event_id: metaEventId,
      })
      .select(
        "id, created_at, full_name, contact_number, email_address, source_page, notes",
      )
      .single();

    if (insertError || !lead) {
      console.error("[chat/lead] insert failed", insertError);
      return;
    }

    // Same notification + sheet flow as every other lead. Fire-and-forget.
    const ackPromise = sendLeadEmails(lead).catch((err) => {
      console.error("[chat/lead] email dispatch failed", err);
    });
    const sheetPromise = appendLeadToSheet(lead).catch((err) => {
      console.error("[chat/lead] sheet sync failed", err);
    });
    await Promise.allSettled([ackPromise, sheetPromise]);
  } catch (err) {
    console.error("[chat/lead] capture failed", err);
  }
}
