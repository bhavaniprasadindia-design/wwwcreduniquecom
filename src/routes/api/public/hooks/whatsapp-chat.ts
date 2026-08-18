/**
 * WhatsApp/Zobot bridge for Nithya — server route.
 *
 * POST /api/public/hooks/whatsapp-chat
 * Body or query: { message, sessionId, secret, phone? }
 *
 * ASYNC MODE: Zoho SalesIQ's Zobot "Get Asynchronous response" is enabled for
 * this integration. CRM lookup, AI generation, and persistence all run
 * SYNCHRONOUSLY (awaited) inside this handler — nothing critical is deferred
 * to a background task, since that proved unreliable for work this size.
 * Once the reply is ready we actively POST it to Zoho's callback URL
 * (ZOBOT_CALLBACK_URL) with { sessionId, reply }, then return our own
 * response last. Only the non-critical lead-capture step stays deferred.
 *
 * Sessions are namespaced with a "whatsapp:" prefix so they never collide
 * with web chat sessions. Shared-secret auth: the caller must send the value
 * of WHATSAPP_BRIDGE_SECRET.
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
const ZOBOT_CALLBACK_URL = "https://salesiq.zoho.in/api/v2/credunique603/callbacks";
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

async function sendZobotCallback(sessionId: string, reply: string): Promise<boolean> {
  try {
    const res = await fetch(ZOBOT_CALLBACK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId, reply }),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      console.error("[whatsapp-chat] zobot callback failed", res.status, text);
      return false;
    }
    return true;
  } catch (err) {
    console.error("[whatsapp-chat] zobot callback error", err);
    return false;
  }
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
        if (!apiKey) {
          await sendZobotCallback(rawSession, FALLBACK_REPLY);
          return Response.json({ status: "sent" }, { status: 500 });
        }

        let replyText = FALLBACK_REPLY;

        try {
          const history = await loadHistory(sessionId);
          const isContinuing = history.length > 0;

          let crmNote: string | null = null;
          if (!isContinuing) {
            const match = await lookupCrmByPhone(rawPhone || rawSession, CRM_LOOKUP_TIMEOUT_MS);
            if (match) crmNote = buildCrmContextNote(match);
          }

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

          if (upstream.ok) {
            const json = (await upstream.json()) as {
              choices?: { message?: { content?: string } }[];
            };
            const reply = (json.choices?.[0]?.message?.content ?? "").trim();
            if (reply) replyText = reply;
          } else {
            console.error("[whatsapp-chat] gateway error", upstream.status);
          }

          await saveMessage(sessionId, surface, "user", message, null);
          await saveMessage(sessionId, surface, "assistant", replyText, null);

          runInBackground(async () => {
            await captureLeadFromConversation(sessionId, apiKey);
          }, "whatsapp-chat/capture-lead");
        } catch (err) {
          console.error("[whatsapp-chat] processing failed", err);
        }

        const delivered = await sendZobotCallback(rawSession, replyText);

        return Response.json(
          { status: delivered ? "sent" : "callback_failed" },
          { headers: { "Cache-Control": "no-store" } },
        );
      },
    },
  },
});
