/**
 * Chat finalize endpoint (server route).
 *
 * POST /api/chat/finalize — called by the browser right AFTER an assistant
 * reply has finished streaming. It persists the assistant reply and runs the
 * silent lead note-taker.
 *
 * Why a separate request instead of doing this at the end of the /api/chat
 * stream: on the edge runtime the worker is torn down as soon as the streamed
 * response body completes, which abandons any trailing async work — that is
 * exactly why chat replies were silently lost and no lead/email was created.
 * A plain request/response has a normal lifecycle, so the save + capture + email
 * dispatch reliably complete here.
 *
 * Best-effort + idempotent: lead capture skips if a lead already exists for the
 * session, so re-calls never duplicate.
 */

import { createFileRoute } from "@tanstack/react-router";
import { saveMessage, captureLeadFromConversation } from "@/lib/chat/persist.server";

interface FinalizeBody {
  sessionId?: string;
  surface?: "public" | "studio";
  content?: string;
  userId?: string | null;
}

export const Route = createFileRoute("/api/chat/finalize")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let body: FinalizeBody;
        try {
          body = (await request.json()) as FinalizeBody;
        } catch {
          return new Response("Invalid request", { status: 400 });
        }

        const sessionId = (body.sessionId || "").trim();
        const content = (body.content || "").trim();
        const surface = body.surface === "studio" ? "studio" : "public";
        const userId = body.userId ?? null;

        if (!sessionId || !content) {
          return new Response("Missing session or content", { status: 400 });
        }
        if (content.length > 20000) {
          return new Response("Content too long", { status: 413 });
        }

        // Persist the assistant reply, then run the silent note-taker.
        await saveMessage(sessionId, surface, "assistant", content, userId);

        const apiKey = process.env.LOVABLE_API_KEY;
        if (apiKey) {
          await captureLeadFromConversation(sessionId, apiKey);
        }

        return new Response(JSON.stringify({ ok: true }), {
          headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
        });
      },
    },
  },
});
