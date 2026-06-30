/**
 * Scheduled auto-publishing cron endpoint.
 *
 * Called by pg_cron on a schedule. Finds every post whose schedule time has
 * passed and runs the publishing engine for it (automatic where credentials
 * are connected, manual handoff prepared elsewhere). Runs with the service
 * role so it works without a user session.
 *
 * Secured with the project's anon/publishable key in the `apikey` header — the
 * `/api/public/*` prefix bypasses edge auth, so the handler verifies the caller.
 */
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/hooks/publish-due")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const provided =
          request.headers.get("apikey") ??
          request.headers.get("authorization")?.replace("Bearer ", "") ??
          "";
        const accepted = [
          process.env.SUPABASE_PUBLISHABLE_KEY,
          process.env.SUPABASE_SERVICE_ROLE_KEY,
        ].filter((v): v is string => !!v);
        if (!accepted.length || !accepted.includes(provided)) {
          return new Response(JSON.stringify({ error: "Unauthorized" }), {
            status: 401,
            headers: { "Content-Type": "application/json" },
          });
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { runPublishForPost } = await import("@/lib/studio/engine.server");

        // Self-heal Meta credentials: refresh the shared Facebook/Instagram
        // token automatically when it nears expiry, so publishing never lapses.
        let tokenRefresh: { ok: boolean; refreshed: boolean; message: string } | null = null;
        try {
          const { refreshMetaToken } = await import("@/lib/studio/connections/refresh.server");
          tokenRefresh = await refreshMetaToken(false);
        } catch (e) {
          tokenRefresh = { ok: false, refreshed: false, message: (e as Error).message };
        }

        const nowIso = new Date().toISOString();
        const { data: due, error } = await supabaseAdmin
          .from("studio_posts")
          .select("id")
          .eq("status", "scheduled")
          .lte("schedule_at", nowIso)
          .limit(25);
        if (error) {
          return new Response(JSON.stringify({ error: error.message }), {
            status: 500,
            headers: { "Content-Type": "application/json" },
          });
        }

        const results: Array<{ postId: string; status: string; error?: string }> = [];
        for (const post of due ?? []) {
          try {
            const summary = await runPublishForPost(supabaseAdmin, post.id, null);
            results.push({ postId: post.id, status: summary.postStatus });
          } catch (e) {
            results.push({ postId: post.id, status: "error", error: (e as Error).message });
          }
        }

        return new Response(
          JSON.stringify({ ok: true, processed: results.length, results, tokenRefresh, ranAt: nowIso }),
          { headers: { "Content-Type": "application/json" } },
        );
      },
    },
  },
});
