/**
 * WhatsApp/Zobot bridge for Nithya — server route.
 *
 * POST /api/public/hooks/whatsapp-chat
 * Body or query: { message, sessionId, secret, phone? }
 *
 * ASYNC MODE: Zoho SalesIQ's Zobot "Get Asynchronous response" is enabled for
 * this integration. That means:
 *   1. This endpoint replies almost immediately with a lightweight
 *      acknowledgement — NOT the final AI answer — so Zobot never times out
 *      waiting on us. Zobot then shows its "Waiting messages" text to the
 *      visitor.
 *   2. The real work (CRM lookup, AI generation, persistence) happens in the
 *      background after that ack is sent.
 *   3. Once the AI reply is ready, THIS SERVER actively calls Zoho's
 *      callback URL (ZOBOT_CALLBACK_URL) with { sessionId, reply } so Zobot
 *      can deliver the final answer to the visitor.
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

async function sendZobotCallback(sessionId: string, reply: string): Promise<void> {
  try {
    const res = await fetch(ZOBOT_CALLBACK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId, reply }),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      console.error("[whatsapp-chat] zobot callback failed", res.status, text);
    }
  } catch (err) {
    console.error("[whatsapp-chat] zobot callback error", err);
  }
}

async function processAndReply(params: {
  sessionId: string;
  rawSession: string;
  message: string;
  rawPhone: string;
  apiKey: string;
}): Promise<void> {
  const { sessionId, rawSession, message, rawPhone, apiKey } = params;
  const surface = "public" as const;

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

  await sendZobotCallback(rawSession, replyText);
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

        const apiKey = process.env["LOVABLE_API_KEY"];
        if (!apiKey) {
          return Response.json({ reply: FALLBACK_REPLY }, { status: 500 });
        }

        // ASYNC MODE: acknowledge immediately, do the real work in the
        // background, then actively call Zoho's callback URL with the
        // finished answer. Zobot shows its own "Waiting messages" text to
        // the visitor while it waits for that callback.
        runInBackground(async () => {
          await processAndReply({ sessionId, rawSession, message, rawPhone, apiKey });
        }, "whatsapp-chat/process-and-callback");

        return Response.json(
          { status: "processing" },
          { headers: { "Cache-Control": "no-store" } },
        );
      },
    },
  },
});
