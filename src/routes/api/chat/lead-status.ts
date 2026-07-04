/**
 * Chat lead-capture status (server route).
 *
 * GET /api/chat/lead-status?session=... — returns whether a chat lead was JUST
 * captured for this session and, if so, its stored meta_event_id. Returns
 * `justCaptured: true` exactly ONCE (right after the silent note-taker in
 * /api/chat saves a lead), then `false` afterwards. This is the reliable,
 * server-side replacement for the old client localStorage guard: the client
 * polls this after each reply and fires ad-tracking only on the one true.
 *
 * "Consume once" is enforced by stamping `chat_tracked_at` when we report it.
 */

import { createFileRoute } from "@tanstack/react-router";

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

export const Route = createFileRoute("/api/chat/lead-status")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const sessionId = (url.searchParams.get("session") || "").trim();
        if (!sessionId) return json({ justCaptured: false });

        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

          // A chat lead that hasn't been reported for tracking yet.
          const { data: lead } = await supabaseAdmin
            .from("leads")
            .select("id, meta_event_id, chat_tracked_at")
            .eq("session_id", sessionId)
            .is("chat_tracked_at", null)
            .limit(1)
            .maybeSingle();

          if (!lead) return json({ justCaptured: false });

          // Stamp it so subsequent polls return false (fire tracking once).
          await supabaseAdmin
            .from("leads")
            .update({ chat_tracked_at: new Date().toISOString() })
            .eq("id", lead.id);

          return json({ justCaptured: true, eventId: lead.meta_event_id ?? undefined });
        } catch (err) {
          console.error("[chat/lead-status] failed", err);
          return json({ justCaptured: false });
        }
      },
    },
  },
});
