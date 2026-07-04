/**
 * Advisor chatbot endpoint (server route).
 *
 * POST /api/chat     — streams an AI advisor reply as plain text and persists
 *                      both the user message and the assistant reply.
 * GET  /api/chat?session=... — returns the saved conversation for a session.
 *
 * A server ROUTE (not a server function) is used because the client needs a
 * raw streaming Response. All model calls and the LOVABLE_API_KEY stay on the
 * server. History is stored via the service-role client, scoped by an
 * unguessable session id, and every persistence step is best-effort so a DB
 * hiccup never breaks the live chat.
 */

import { createFileRoute } from "@tanstack/react-router";
import { buildSystemPrompt, CHAT_MODEL } from "@/lib/chat/knowledge";
import { extractLeadFromHistory } from "@/lib/chat/lead-extractor.server";
import { validateIndianMobileServer } from "@/lib/validation/phone";
import { validateEmailSyntax, verifyEmailDomainMx } from "@/lib/validation/email";
import { validateFullName } from "@/lib/validation/name";
import { sendLeadEmails } from "@/lib/leads/email.server";
import { appendLeadToSheet } from "@/lib/leads/sheets.server";

const GATEWAY_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";
const MAX_HISTORY = 24;

interface ChatRow {
  role: "user" | "assistant";
  content: string;
}

interface PostBody {
  sessionId?: string;
  surface?: "public" | "studio";
  message?: string;
  userId?: string | null;
}

async function loadHistory(sessionId: string): Promise<ChatRow[]> {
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

async function saveMessage(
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

export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const sessionId = url.searchParams.get("session");
        if (!sessionId) return Response.json({ messages: [] });
        const messages = await loadHistory(sessionId);
        return Response.json({ messages });
      },

      POST: async ({ request }) => {
        let body: PostBody;
        try {
          body = (await request.json()) as PostBody;
        } catch {
          return new Response("Invalid request", { status: 400 });
        }

        const sessionId = (body.sessionId || "").trim();
        const message = (body.message || "").trim();
        const surface = body.surface === "studio" ? "studio" : "public";
        const userId = body.userId ?? null;

        if (!sessionId || !message) {
          return new Response("Missing session or message", { status: 400 });
        }
        if (message.length > 4000) {
          return new Response("Message too long", { status: 413 });
        }

        const apiKey = process.env.LOVABLE_API_KEY;
        if (!apiKey) {
          return new Response("The assistant is not configured yet.", { status: 500 });
        }

        // Load prior turns, then persist the new user message.
        const history = await loadHistory(sessionId);
        await saveMessage(sessionId, surface, "user", message, userId);

        const isContinuing = history.length > 0;
        const messages = [
          { role: "system", content: buildSystemPrompt(surface) },
          ...(isContinuing
            ? [
                {
                  role: "system",
                  content:
                    "This is a CONTINUING conversation — you have already greeted this visitor earlier. Do NOT introduce yourself, do NOT say 'Hi, I'm Meera' or similar, and do NOT restate who you are. Just continue naturally from the prior messages.",
                },
              ]
            : []),
          ...history.slice(-MAX_HISTORY),
          { role: "user", content: message },
        ];


        let upstream: Response;
        try {
          upstream = await fetch(GATEWAY_URL, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${apiKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ model: CHAT_MODEL, messages, stream: true }),
          });
        } catch {
          return new Response("The assistant is unavailable right now. Please try again.", {
            status: 502,
          });
        }

        if (!upstream.ok || !upstream.body) {
          if (upstream.status === 429)
            return new Response("We're getting a lot of questions right now — please try again in a moment.", { status: 429 });
          if (upstream.status === 402)
            return new Response("The assistant is temporarily unavailable. Please contact us on WhatsApp.", { status: 402 });
          return new Response("The assistant hit a snag. Please try again.", { status: 502 });
        }

        // Re-stream the gateway's SSE deltas to the client as plain text,
        // accumulating the full reply so it can be persisted at the end.
        const decoder = new TextDecoder();
        const encoder = new TextEncoder();
        let full = "";
        let buffer = "";

        const stream = new ReadableStream<Uint8Array>({
          async start(controller) {
            const reader = upstream.body!.getReader();
            try {
              for (;;) {
                const { done, value } = await reader.read();
                if (done) break;
                buffer += decoder.decode(value, { stream: true });
                const lines = buffer.split("\n");
                buffer = lines.pop() ?? "";
                for (const line of lines) {
                  const trimmed = line.trim();
                  if (!trimmed.startsWith("data:")) continue;
                  const payload = trimmed.slice(5).trim();
                  if (payload === "[DONE]") continue;
                  try {
                    const json = JSON.parse(payload);
                    const delta: string = json.choices?.[0]?.delta?.content ?? "";
                    if (delta) {
                      full += delta;
                      controller.enqueue(encoder.encode(delta));
                    }
                  } catch {
                    /* ignore keep-alive / non-JSON lines */
                  }
                }
              }
            } catch {
              /* stream interrupted — persist what we have */
            } finally {
              controller.close();
              if (full.trim()) {
                await saveMessage(sessionId, surface, "assistant", full, userId);
              }
            }
          },
        });

        return new Response(stream, {
          headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "Cache-Control": "no-cache, no-transform",
          },
        });
      },
    },
  },
});
