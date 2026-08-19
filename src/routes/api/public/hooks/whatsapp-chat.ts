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
} from "@/lib/chat/persist.server";
import { lookupCrmByPhone, buildCrmContextNote } from "@/lib/chat/crm.server";
import { runInBackground } from "@/lib/runtime/background";

const GATEWAY_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";
const MAX_HISTORY = 24;
const CRM_LOOKUP_TIMEOUT_MS = 1800;

const FALLBACK_REPLY =
  "Sorry, I'm having a little trouble right now. Let me connect you with our team directly.";

interface PostBody {
  message?: string;
  sessionId?: string;
  secret?: string;
  phone?: string;
}

function fallback(status: number): Response {
  return Response.json({ reply: FALLBACK_REPLY }, { status });
}

export const Route = createFileRoute("/api/public/hooks/whatsapp-chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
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
        const rawPhone = (url.searchParams.get("phone") ?? body.phone ?? "").trim();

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
        const surface = "public" as const;

        const apiKey = process.env["LOVABLE_API_KEY"];
        if (!apiKey) return fallback(500);

        try {
          // Load history and look up the visitor in CRM concurrently. They are
          // independent, and first-message latency is the critical path we want
          // to shorten. The CRM match is only used when history is empty, so
          // the conditional logic stays the same — only the sequencing changes.
          const [history, crmMatch] = await Promise.all([
            loadHistory(sessionId),
            lookupCrmByPhone(rawPhone || rawSession, CRM_LOOKUP_TIMEOUT_MS),
          ]);

          const isContinuing = history.length > 0;
          const crmNote = !isContinuing && crmMatch ? buildCrmContextNote(crmMatch) : null;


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
            ...(crmNote ? [{ role: "system", content: crmNote }] : []),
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
          if (!reply) return fallback(502);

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

          return Response.json(
            { reply },
            { headers: { "Cache-Control": "no-store" } },
          );

        } catch (err) {
          console.error("[whatsapp-chat] failed", err);
          return fallback(500);
        }
      },
    },
  },
});
