/**
 * Scheduled token-refresh cron endpoint.
 *
 * Runs daily (via pg_cron) and keeps the Meta (Facebook Page + Instagram
 * Business) access token alive automatically — the owner never has to
 * disconnect/reconnect. Refresh only acts when the token is nearing expiry, so
 * daily calls are cheap and idempotent.
 *
 * Secured with the project's anon/publishable (or service role) key in the
 * `apikey` / `Authorization` header — the `/api/public/*` prefix bypasses edge
 * auth, so the handler verifies the caller.
 */
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/hooks/refresh-tokens")({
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

        const { refreshMetaToken } = await import("@/lib/studio/connections/refresh.server");
        let result;
        try {
          result = await refreshMetaToken(false);
        } catch (e) {
          result = { ok: false, refreshed: false, message: (e as Error).message };
        }

        return new Response(
          JSON.stringify({ ...result, ranAt: new Date().toISOString() }),
          { headers: { "Content-Type": "application/json" } },
        );
      },
    },
  },
});
