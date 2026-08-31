/**
 * WhatsApp bridge for Nithya (Zoho SalesIQ Zobot) — server route.
 *
 * POST /api/public/hooks/whatsapp-chat
 * Body or query: { message, sessionId, secret, phone? }
 * Reply: { reply: string }
 *
 * Same chat logic as /api/chat + /api/chat/finalize, collapsed into one
 * non-streaming request/response because the Zobot needs a single JSON reply.
 * Sessions are namespaced with a "whatsapp:" prefix so they never collide with
 * web chat sessions. Shared-secret auth: the caller must send the value of
 * WHATSAPP_BRIDGE_SECRET.
 *
 * On the FIRST message of a conversation we also do a short, hard-timeboxed
 * Zoho CRM lookup (Contacts → Leads) so Nithya can greet a known person by
 * name. Everything about that lookup is per-request and fail-open.
 */

import { createFileRoute } from "@tanstack/react-router";
import { buildSystemPrompt, CHAT_MODEL } from "@/lib/chat/knowledge";
import {
  loadHistory,
  saveMessage,
  captureLeadFromConversation,
  findDuplicateDelivery,
} from "@/lib/chat/persist.server";
import { buildJourneyContext } from "@/lib/chat/journey.server";
import { runInBackground } from "@/lib/runtime/background";

const GATEWAY_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";
const MAX_HISTORY = 24;

const FALLBACK_REPLY =
  "Sorry, I'm having a little trouble right now. Let me connect you with our team directly.";

interface PostBody {
  message?: string;
  sessionId?: string;
  secret?: string;
  type?: string;
  attachment?: unknown;
  attachments?: unknown;
}

/**
 * How long we hold a file message, waiting to see if more files follow.
 * Zoho support confirmed the SalesIQ webhook execution timeout is exactly 5s,
 * so the hold must leave room for the DB writes that happen on top of it.
 */
const FILE_DEBOUNCE_MS = 2500;

/**
 * After an "Ok" goes out for a burst, ignore further non-text messages in the
 * same session for this long. SalesIQ is confirmed to re-deliver the same event
 * (observed duplicates ~10-14s apart), and its payload carries nothing that
 * distinguishes a re-delivery from a genuinely new file — so a cooldown is the
 * only safe guard against two "Ok" replies for one file.
 */
const REPLY_COOLDOWN_MS = 30000;

/**
 * Window in which an identical (trimmed) message text from the same session is
 * treated as a re-delivery / retry-card duplicate rather than a new turn.
 */
const DUPLICATE_WINDOW_MS = 240000; // 4 min: covers Zoho's 3 retries, 1 min apart

/** The one and only reply we send for a burst of files. */
const FILE_REPLY = "Ok";

/** A Zoho/SalesIQ attachment download link — never something a human types. */
const SALESIQ_FILE_URL_RE =
  /^\s*https?:\/\/\S*(salesiq|zoho)\S*(download|attachment|file)/i;

/**
 * Confirmed from production logs: Zoho SalesIQ forwards the literal string
 * "null" as the message text for ANY non-text message (file, image, audio) and
 * sends no attachment / type / filename fields at all. So a bare "null" is a
 * definitive non-text signal.
 */
function isNonTextSentinel(message: string): boolean {
  const m = message.trim().toLowerCase();
  return m === "null" || m === "undefined";
}

/**
 * Zoho SalesIQ signals an uploaded file in a few different shapes depending on
 * how the Zobot is wired (query params vs JSON body). Treat any of them as a
 * file message.
 *
 * Deliberately NO heuristics on ordinary typed text: earlier versions matched a
 * filename-like token anywhere in the message and any message starting with
 * "file/image/document/attachment", which sent real questions ("Documents
 * required for a home loan?", "I sent aadhaar.pdf") into the silent "Ok" branch
 * instead of the model. Only structural signals count now.
 */
function looksLikeFileMessage(
  message: string,
  type: string | null,
  hasAttachment: boolean,
): boolean {
  if (isNonTextSentinel(message)) return true;
  if (hasAttachment) return true;
  if (type && /attachment|file|media|image|document|audio|video/i.test(type)) {
    return true;
  }
  if (!message) return false;
  return SALESIQ_FILE_URL_RE.test(message);
}


/**
 * Debounce a burst of files: record this file, wait, then only reply if no
 * newer file arrived for the same session in the meantime. Each file is its
 * own independent webhook call, so the "did more arrive?" question can only be
 * answered through shared storage.
 *
 * Two distinct protections, because they cover different timings:
 *  - debounce window: collapses files/duplicates arriving within FILE_DEBOUNCE_MS
 *    (a newer row exists → this request stays silent).
 *  - reply cooldown: collapses re-deliveries that land AFTER the window closed
 *    (SalesIQ was observed re-firing the same event ~14s later, which the
 *    debounce alone would answer twice). We stamp `replied_at` on the row that
 *    actually answers, and stay silent if any row in this session answered
 *    within REPLY_COOLDOWN_MS.
 *
 * Returns true if THIS request should send the single "Ok".
 */
async function isLastFileOfBurst(sessionId: string): Promise<boolean> {
  try {
    const { supabaseAdmin } = await import(
      "@/integrations/supabase/client.server"
    );
    const { data: inserted } = await supabaseAdmin
      .from("whatsapp_file_events")
      .insert({ session_id: sessionId })
      .select("id, created_at")
      .single();

    await new Promise((r) => setTimeout(r, FILE_DEBOUNCE_MS));

    if (!inserted) return true;

    const { data: latest } = await supabaseAdmin
      .from("whatsapp_file_events")
      .select("id, created_at")
      .eq("session_id", sessionId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    // A newer file landed while we were holding → let that request reply.
    if (latest && latest.id !== inserted.id) return false;

    // Someone already answered for this session very recently → stay silent.
    const since = new Date(Date.now() - REPLY_COOLDOWN_MS).toISOString();
    const { data: recentReply } = await supabaseAdmin
      .from("whatsapp_file_events")
      .select("id")
      .eq("session_id", sessionId)
      .neq("id", inserted.id)
      .gte("replied_at", since)
      .limit(1)
      .maybeSingle();
    if (recentReply) return false;

    // Claim the reply for this burst before returning.
    await supabaseAdmin
      .from("whatsapp_file_events")
      .update({ replied_at: new Date().toISOString() })
      .eq("id", inserted.id);

    return true;
  } catch {
    // Fail open: better one extra "Ok" than silence.
    await new Promise((r) => setTimeout(r, FILE_DEBOUNCE_MS));
    return true;
  }
}


/**
 * Zoho support asked us to be able to state, per conversation: when the webhook
 * call was received, when the response was generated, and when it was sent back
 * to SalesIQ. Worker logs only survive ~1h, so we also persist a compact row
 * (fire-and-forget, never on the response path).
 */
function logTiming(args: {
  sessionId: string;
  kind: string;
  receivedAt: number;
  generatedAt: number | null;
  respondedAt: number;
}) {
  const { sessionId, kind, receivedAt, generatedAt, respondedAt } = args;
  const iso = (t: number | null) => (t === null ? null : new Date(t).toISOString());
  console.log(
    "[whatsapp-chat] timing",
    JSON.stringify({
      session_id: sessionId,
      kind,
      received_at: iso(receivedAt),
      generated_at: iso(generatedAt),
      responded_at: iso(respondedAt),
      duration_ms: respondedAt - receivedAt,
    }),
  );
  runInBackground(async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const row = {
      session_id: sessionId,
      kind,
      received_at: iso(receivedAt),
      generated_at: iso(generatedAt),
      responded_at: iso(respondedAt),
      duration_ms: respondedAt - receivedAt,
    };
    await supabaseAdmin.from("whatsapp_timing_log").insert(row as never);
  }, "whatsapp-chat/timing-log");
}

function fallback(status: number): Response {
  return Response.json({ reply: FALLBACK_REPLY }, { status });
}

export const Route = createFileRoute("/api/public/hooks/whatsapp-chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const receivedAt = Date.now();
        let generatedAt: number | null = null;
        let timedSession = "unknown";
        const timed = (res: Response, kind: string): Response => {
          logTiming({
            sessionId: timedSession,
            kind,
            receivedAt,
            generatedAt,
            respondedAt: Date.now(),
          });
          return res;
        };
        const url = new URL(request.url);
        const qMessage = url.searchParams.get("message");
        const qSessionId = url.searchParams.get("sessionId");
        const qSecret = url.searchParams.get("secret");

        let body: PostBody = {};
        if (qMessage === null && qSessionId === null && qSecret === null) {
          try {
            body = (await request.json()) as PostBody;
          } catch {
            return Response.json({ reply: FALLBACK_REPLY }, { status: 400 });
          }
        }

        const message = (qMessage ?? body.message ?? "").trim();
        const rawSession = (qSessionId ?? body.sessionId ?? "").trim();
        const secret = qSecret ?? body.secret ?? "";

        const expectedSecret = process.env["WHATSAPP_BRIDGE_SECRET"];
        if (!expectedSecret || secret !== expectedSecret) {
          return new Response("Unauthorized", { status: 401 });
        }

        if (!rawSession || !message) {
          return Response.json({ reply: FALLBACK_REPLY }, { status: 400 });
        }
        if (message.length > 4000) {
          return Response.json({ reply: FALLBACK_REPLY }, { status: 413 });
        }

        const sessionId = `whatsapp:${rawSession}`;
        timedSession = sessionId;
        const surface = "public" as const;

        // ---- File / attachment messages -------------------------------------
        // Files never go to the model: the reply is always a bare "Ok", and a
        // burst of files gets exactly one "Ok" once the burst settles.
        const qType = url.searchParams.get("type");
        const hasAttachment =
          url.searchParams.has("attachment") ||
          url.searchParams.has("attachments") ||
          Boolean(body.attachment) ||
          (Array.isArray(body.attachments) && body.attachments.length > 0);

        if (looksLikeFileMessage(message, qType ?? body.type ?? null, hasAttachment)) {
          // Store a readable placeholder instead of Zoho's literal "null", so
          // future turns see a meaningful transcript.
          const stored = isNonTextSentinel(message)
            ? "[file received]"
            : message;
          await saveMessage(sessionId, surface, "user", stored, null);

          const shouldReply = await isLastFileOfBurst(sessionId);
          generatedAt = Date.now();
          if (!shouldReply) {
            return timed(
              Response.json(
                { reply: "", skip: true },
                { headers: { "Cache-Control": "no-store" } },
              ),
              "file-skip",
            );
          }
          await saveMessage(sessionId, surface, "assistant", FILE_REPLY, null);
          return timed(
            Response.json(
              { reply: FILE_REPLY },
              { headers: { "Cache-Control": "no-store" } },
            ),
            "file-ok",
          );
        }

        const apiKey = process.env["LOVABLE_API_KEY"];
        if (!apiKey) return fallback(500);

        try {
          // Duplicate-delivery guard: SalesIQ re-delivers the same event, and
          // the retry "Question Answering" card can fire while the first call
          // is still running. Either way: exactly one AI reply per message.
          const dup = await findDuplicateDelivery(
            sessionId,
            message,
            DUPLICATE_WINDOW_MS,
          );
          if (dup.duplicate) {
            generatedAt = Date.now();
            return timed(
              dup.reply
                ? Response.json(
                    { reply: dup.reply, duplicate: true },
                    { headers: { "Cache-Control": "no-store" } },
                  )
                : Response.json(
                    { reply: "", skip: true, duplicate: true },
                    { headers: { "Cache-Control": "no-store" } },
                  ),
              "duplicate",
            );
          }

          // Both reads hit the same database, so the journey context costs no
          // extra round-trip time on the reply path.
          const [history, journey] = await Promise.all([
            loadHistory(sessionId),
            buildJourneyContext(sessionId),
          ]);
          const isContinuing = history.length > 0;

          const messages = [
            { role: "system", content: buildSystemPrompt(surface) },
            ...(isContinuing
              ? [
                  {
                    role: "system",
                    content:
                      "This is a CONTINUING conversation — you have already greeted this visitor earlier. Do NOT introduce yourself, do NOT say 'Hi, I'm Nithya' or similar, and do NOT restate who you are. Just continue naturally from the prior messages.",
                  },
                ]
              : []),
            ...(journey ? [{ role: "system", content: journey }] : []),
            ...history.slice(-MAX_HISTORY),
            { role: "user", content: message },
          ];

          const upstream = await fetch(GATEWAY_URL, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${apiKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ model: CHAT_MODEL, messages, stream: false }),
          });

          if (!upstream.ok) {
            console.error("[whatsapp-chat] gateway error", upstream.status);
            return fallback(upstream.status === 429 ? 429 : 502);
          }

          const json = (await upstream.json()) as {
            choices?: { message?: { content?: string } }[];
          };
          const reply = (json.choices?.[0]?.message?.content ?? "").trim();
          if (!reply) return timed(fallback(502), "empty-reply");
          generatedAt = Date.now();

          // Persist the turn before responding so the next request always sees
          // the latest context. These are fast DB writes and must not race with
          // a rapid follow-up message from the visitor. Run them concurrently
          // since they touch independent rows.
          await Promise.all([
            saveMessage(sessionId, surface, "user", message, null),
            saveMessage(sessionId, surface, "assistant", reply, null),
          ]);


          // The silent lead note-taker is an extra AI call (~1-2s). Run it AFTER
          // the response via ctx.waitUntil so Zoho never waits on it — its
          // webhook timeout was firing "autopilot_failure" (1006) otherwise.
          runInBackground(async () => {
            await captureLeadFromConversation(sessionId, apiKey);
          }, "whatsapp-chat/capture-lead");

          return timed(
            Response.json(
              { reply },
              { headers: { "Cache-Control": "no-store" } },
            ),
            "reply",
          );

        } catch (err) {
          console.error("[whatsapp-chat] failed", err);
          return timed(fallback(500), "error");
        }
      },
    },
  },
});
