/**
 * Zoho SalesIQ → Nithya memory bridge for HUMAN agent replies.
 *
 * POST /api/public/hooks/salesiq-agent-message?secret=<WHATSAPP_BRIDGE_SECRET>
 *
 * Wired to the SalesIQ Workflow event `conversation.operator.replied`, which
 * fires whenever an operator (Bhavani / Manasa) sends a message from the agent
 * panel. Its payload carries the message text plus both the conversation id and
 * the visitor id:
 *
 *   { id, message: { text, msgid, sender: { id, name } }, visitor: { id, ... } }
 *
 * We store the human's message into the SAME chat history table Nithya reads
 * (role "assistant"), so her next reply is aware of what a human already said.
 *
 * Two things this deliberately guards against:
 *  - Bot messages: the bot variant of the payload has no `message.text`, so
 *    anything without text is ignored.
 *  - Echoes of Nithya's own replies: SalesIQ can report a bot/zobot reply as an
 *    operator reply. We drop a message that matches one of the last few stored
 *    assistant messages for that session.
 *
 * Session id matching: the Zobot sends us one Zoho id as its `sessionId`, and
 * this payload contains two. We pick whichever already has history on file
 * (`resolveWhatsappSession`) and, when neither does, skip the write rather than
 * creating a phantom session.
 */

import { createFileRoute } from "@tanstack/react-router";
import {
  saveMessage,
  resolveWhatsappSession,
  recentAssistantMessages,
} from "@/lib/chat/persist.server";

interface OperatorRepliedPayload {
  id?: string | number;
  message?: {
    text?: string;
    msgid?: string;
    sender?: { id?: string; name?: string };
  };
  visitor?: { id?: string; phone?: string; name?: string };
}

function normalize(text: string): string {
  return text.replace(/\s+/g, " ").trim().toLowerCase();
}

export const Route = createFileRoute("/api/public/hooks/salesiq-agent-message")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const url = new URL(request.url);
        const expected = process.env["WHATSAPP_BRIDGE_SECRET"];
        const secret =
          url.searchParams.get("secret") ??
          request.headers.get("x-bridge-secret") ??
          "";

        let payload: OperatorRepliedPayload = {};
        try {
          payload = (await request.json()) as OperatorRepliedPayload;
        } catch {
          return Response.json({ ok: false, reason: "bad-json" }, { status: 400 });
        }

        if (!expected || secret !== expected) {
          return new Response("Unauthorized", { status: 401 });
        }

        const text = (payload.message?.text ?? "").trim();
        // No text → bot/system payload variant. Nothing to remember.
        if (!text) {
          return Response.json({ ok: true, skipped: "no-text" });
        }

        const candidates = [
          payload.visitor?.id ? String(payload.visitor.id) : "",
          payload.id ? String(payload.id) : "",
        ];

        const sessionId = await resolveWhatsappSession(candidates);
        if (!sessionId) {
          // Unknown session: log the ids (not the message) so the id mapping can
          // be confirmed against a real conversation without guessing.
          console.warn(
            "[salesiq-agent-message] no matching session for ids",
            candidates.filter(Boolean).join(","),
          );
          return Response.json({ ok: true, skipped: "unknown-session" });
        }

        // Drop echoes of Nithya's own replies.
        const recent = await recentAssistantMessages(sessionId, 5);
        const incoming = normalize(text);
        if (recent.some((r) => normalize(r) === incoming)) {
          return Response.json({ ok: true, skipped: "echo" });
        }

        await saveMessage(sessionId, "public", "assistant", text, null);

        return Response.json(
          { ok: true, saved: true },
          { headers: { "Cache-Control": "no-store" } },
        );
      },
    },
  },
});
