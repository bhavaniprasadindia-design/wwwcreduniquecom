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
 * Resolve which of several candidate Zoho identifiers is the session id we are
 * already storing history under.
 *
 * SalesIQ's `conversation.operator.replied` webhook carries both a conversation
 * id and a visitor id, while the Zobot sends us only one of them as its
 * `sessionId`. Rather than guessing, we look for the candidate that already has
 * messages on file and use that one.
 */
export async function resolveWhatsappSession(
  candidates: string[],
): Promise<string | null> {
  const ids = candidates
    .map((c) => c.trim())
    .filter(Boolean)
    .map((c) => `whatsapp:${c}`);
  if (ids.length === 0) return null;
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("chat_messages")
      .select("session_id, created_at")
      .in("session_id", ids)
      .order("created_at", { ascending: false })
      .limit(1);
    return data && data.length > 0 ? (data[0]!.session_id as string) : null;
  } catch {
    return null;
  }
}

/**
 * Most recent assistant replies for a session — used to drop echoes of Nithya's
 * own messages that SalesIQ also reports as "operator replied".
 */
export async function recentAssistantMessages(
  sessionId: string,
  limit = 5,
): Promise<string[]> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("chat_messages")
      .select("content")
      .eq("session_id", sessionId)
      .eq("role", "assistant")
      .order("created_at", { ascending: false })
      .limit(limit);
    return (data ?? []).map((r) => (r.content as string) ?? "");
  } catch {
    return [];
  }
}

/**
 * Duplicate-delivery guard for the text path.
 *
 * SalesIQ re-delivers the same visitor event, and its retry "Question Answering"
 * card can fire a second call while the first is still in flight. We want to
 * echo a prior answer when the first call already finished, but we must NOT
 * return an empty/skip response when the first call is still running — that
 * causes Zoho's retry card to fail and end the chat.
 *
 * Looks for a user row in this session with the exact same (trimmed) text
 * inside `windowMs`. If found:
 *  - returns { duplicate: true, reply } when the first request already saved an
 *    assistant reply after it → we echo that same reply,
 *  - returns { duplicate: false, reply: null } when the first request is still
 *    in flight → let this retry proceed as a normal new turn.
 */
export async function findDuplicateDelivery(
  sessionId: string,
  message: string,
  windowMs: number,
  /**
   * Only an echo this recent counts as a Zoho re-delivery. Zoho retries a
   * timed-out webhook 3 times, ~1 min apart, so 150s covers the retry chain
   * while letting a human who genuinely repeats themselves later get a fresh
   * answer.
   */
  maxEchoAgeMs = 150000,
): Promise<{ duplicate: boolean; reply: string | null }> {
  const text = message.trim();
  if (!text) return { duplicate: false, reply: null };
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const since = new Date(Date.now() - windowMs).toISOString();
    const { data } = await supabaseAdmin
      .from("chat_messages")
      .select("role, content, created_at")
      .eq("session_id", sessionId)
      .gte("created_at", since)
      .order("created_at", { ascending: true })
      .limit(50);
    if (!data || data.length === 0) return { duplicate: false, reply: null };

    // A re-delivery is only ever a retry of the CURRENT turn, so the matching
    // user row must be the LAST user message in the window. If the customer has
    // said anything else since, this is a genuine repeat of a short phrase
    // ("ok", "yes", "hi") and must get a fresh answer, never a replayed one.
    let lastUserIndex = -1;
    for (let i = data.length - 1; i >= 0; i--) {
      if (data[i]!.role === "user") {
        lastUserIndex = i;
        break;
      }
    }
    if (lastUserIndex === -1) return { duplicate: false, reply: null };
    const lastUser = data[lastUserIndex]!;
    if (((lastUser.content as string) ?? "").trim() !== text) {
      return { duplicate: false, reply: null };
    }
    // Age guard: an old identical turn is a human repeating themselves.
    const at = Date.parse((lastUser.created_at as string) ?? "");
    if (!Number.isFinite(at) || Date.now() - at > maxEchoAgeMs) {
      return { duplicate: false, reply: null };
    }

    for (let i = lastUserIndex + 1; i < data.length; i++) {
      const row = data[i]!;
      if (row.role === "assistant") {
        return { duplicate: true, reply: (row.content as string) ?? null };
      }
    }
    // First attempt is still in flight. Treat the retry as a normal new turn so
    // Zoho's retry card gets a real answer instead of an empty skip response.
    return { duplicate: false, reply: null };
  } catch {
    // Fail open: better a rare duplicate than a dropped reply.
    return { duplicate: false, reply: null };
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
