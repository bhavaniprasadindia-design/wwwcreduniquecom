/**
 * Compact "customer journey" context for Nithya (server-only).
 *
 * Nithya's only context used to be the raw message transcript. This builds a
 * short INTERNAL block from data the system already holds, so she knows roughly
 * where the person stands rather than only what was literally typed:
 *
 *  - documents already sent in this conversation (`whatsapp_file_events`)
 *  - whatever the silent lead note-taker already saved (`leads` row for the
 *    session, written by captureLeadFromConversation)
 *
 * Phase 1 deliberately contains NO external calls — both reads hit the same
 * database the chat history already comes from, so the WhatsApp reply path gains
 * no measurable latency. The Zoho CRM stage line is phase 2 and will be served
 * from a cache, never looked up live on the reply path.
 *
 * This is additive context only: it never changes Nithya's compliance rules,
 * length cap, handoff behaviour or tone, and the block itself tells her not to
 * read any of it out loud.
 *
 * Everything is best-effort — a failure returns null and the conversation
 * proceeds exactly as before.
 *
 * `.server.ts` filename → stripped from the client bundle by import protection.
 */

interface LeadRow {
  full_name: string | null;
  status: string | null;
  notes: string | null;
}

function formatDay(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      timeZone: "Asia/Kolkata",
    });
  } catch {
    return "";
  }
}

/** First name only — we never echo the messy stored full name back at people. */
function firstName(raw: string): string {
  const cleaned = raw.replace(/[^A-Za-z\s.]/g, " ").trim();
  const first = cleaned.split(/\s+/)[0] ?? "";
  return first.length >= 2 ? first : "";
}

/**
 * Returns a short system-level context block, or null when there is nothing
 * worth telling her.
 */
export async function buildJourneyContext(
  sessionId: string,
): Promise<string | null> {
  try {
    const { supabaseAdmin } = await import(
      "@/integrations/supabase/client.server"
    );

    const [filesResult, leadResult] = await Promise.all([
      supabaseAdmin
        .from("whatsapp_file_events")
        .select("created_at")
        .eq("session_id", sessionId)
        .order("created_at", { ascending: false })
        .limit(50),
      supabaseAdmin
        .from("leads")
        .select("full_name, status, notes")
        .eq("session_id", sessionId)
        .order("created_at", { ascending: false })
        .limit(1),
    ]);

    const lines: string[] = [];

    const lead = (leadResult.data?.[0] ?? null) as LeadRow | null;
    if (lead) {
      const name = lead.full_name ? firstName(lead.full_name) : "";
      const bits: string[] = [];
      if (name) bits.push(`name on file: ${name}`);
      if (lead.status) bits.push(`enquiry status: ${lead.status}`);
      if (bits.length > 0) {
        lines.push(`- Already captured for this visitor — ${bits.join(", ")}.`);
      }
      if (lead.notes) {
        const notes = lead.notes.replace(/\s+/g, " ").trim().slice(0, 220);
        if (notes) lines.push(`- Earlier advisor note: ${notes}`);
      }
    }

    // Deliberately NO count and NO "don't ask again" instruction: the rows come
    // from Zoho's generic non-text sentinel, so they cover images, voice notes
    // and re-deliveries of the same event alike. We only know that *something*
    // non-text arrived — never how many, and never what it was.
    const files = filesResult.data ?? [];
    if (files.length > 0) {
      const latest = files[0]?.created_at as string | undefined;
      const day = latest ? formatDay(latest) : "";
      lines.push(
        `- They have sent at least one attachment in this conversation${
          day ? ` (most recent on ${day})` : ""
        }. The type is unknown — it may be a document, a photo or a voice note. Do not assume any specific document has been received: if you still need a particular document, ask for it by name as usual.`,
      );
    }

    if (lines.length === 0) return null;

    return [
      "INTERNAL CONTEXT — background only. Never quote, list or read any of this out loud, and never tell the visitor what is 'on file'. It does not change any of your rules: same compliance limits, same 2-3 line cap, same handoff behaviour.",
      ...lines.slice(0, 3),
    ].join("\n");
  } catch {
    return null;
  }
}
