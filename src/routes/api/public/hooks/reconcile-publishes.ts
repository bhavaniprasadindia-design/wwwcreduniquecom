/**
 * Publish status reconciliation cron endpoint.
 *
 * Asks Blotato for the TRUE outcome of every submission we recorded as
 * "accepted" but never confirmed, appends a `blotato_reconcile` audit row per
 * result, and updates `studio_assets` to reflect reality. Throttled inside
 * `reconcilePublishStatuses` to stay under Blotato's 30 req/min limit.
 *
 * Secured with the project's anon/publishable key (or the service role key) in
 * the `apikey` header — the `/api/public/*` prefix bypasses edge auth, so the
 * handler verifies the caller itself.
 */
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/hooks/reconcile-publishes")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const provided =
          request.headers.get("apikey") ??
          request.headers.get("authorization")?.replace("Bearer ", "") ??
          "";
        const accepted = [
          process.env.SUPABASE_PUBLISHABLE_KEY,
          process.env.SUPABASE_ANON_KEY,
          process.env.SUPABASE_SERVICE_ROLE_KEY,
        ].filter((v): v is string => !!v);
        if (!accepted.length || !accepted.includes(provided)) {
          return new Response(JSON.stringify({ error: "Unauthorized" }), {
            status: 401,
            headers: { "Content-Type": "application/json" },
          });
        }

        const url = new URL(request.url);
        const rawLimit = url.searchParams.get("limit");
        const limit = rawLimit && Number.isFinite(Number(rawLimit)) ? Number(rawLimit) : undefined;

        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { reconcilePublishStatuses, sweepPublishedFiles } = await import(
            "@/lib/studio/publishers/reconcile.server"
          );
          const summary = await reconcilePublishStatuses(supabaseAdmin, { limit, actor: null });
          // Storage hygiene: also clear files for already-confirmed published
          // creatives and orphaned branded files with no asset row. Never fatal.
          let sweep: unknown = null;
          try {
            sweep = await sweepPublishedFiles(supabaseAdmin);
          } catch (e) {
            console.error("[reconcile] sweep failed", (e as Error).message);
          }
          return new Response(JSON.stringify({ ok: true, ...summary, sweep }), {
            headers: { "Content-Type": "application/json" },
          });
        } catch (e) {
          return new Response(JSON.stringify({ ok: false, error: (e as Error).message }), {
            status: 500,
            headers: { "Content-Type": "application/json" },
          });
        }
      },
    },
  },
});
