/**
 * Meta Lead Ads sync hook.
 *
 * Reads the two Meta Lead Ads Google Sheets, inserts new rows into the
 * `leads` table, and fires the standard email pipeline. De-duplicated via
 * `meta_lead_sync_state`.
 *
 * Auth: `apikey` / `Authorization: Bearer <key>` must match the project's
 * publishable or service-role key (the `/api/public/*` prefix bypasses edge
 * auth, so the handler verifies the caller).
 */
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/hooks/meta-lead-sync")({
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

        const { syncMetaLeadSheets } = await import(
          "@/lib/leads/meta-sync.server"
        );
        let result;
        try {
          result = await syncMetaLeadSheets();
        } catch (e) {
          console.error("[meta-lead-sync] run failed", e);
          return new Response(
            JSON.stringify({ error: (e as Error).message ?? "sync failed" }),
            { status: 500, headers: { "Content-Type": "application/json" } },
          );
        }
        return new Response(JSON.stringify(result), {
          headers: { "Content-Type": "application/json" },
        });
      },
    },
  },
});
