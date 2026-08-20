/**
 * One shared server function powering the Creative Studio "status glance bar".
 *
 * Returns every count the bar needs (Director-held, publish failures,
 * upcoming-24h schedules) in a SINGLE round-trip. The stuck-submission count is
 * NOT re-queried here — the bar reuses `reconcileInfo.stuckCount` that the
 * reconciliation panel already loads, so nothing is duplicated.
 */
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export interface GlanceItem {
  id: string;
  title: string;
  detail: string | null;
}

export interface StudioGlanceCounts {
  held: { count: number; items: GlanceItem[] };
  failed: { count: number; items: GlanceItem[] };
  upcoming: { count: number; items: GlanceItem[] };
}

const TOP = 4;

export const getStudioGlanceCounts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<StudioGlanceCounts> => {
    const { supabase } = context;
    const nowIso = new Date().toISOString();
    const in24hIso = new Date(Date.now() + 24 * 3_600_000).toISOString();

    const [heldRes, failedRes, upcomingRes] = await Promise.all([
      supabase
        .from("studio_assets")
        .select("id, title, director_status, director_score", { count: "exact" })
        .eq("director_status", "held")
        .order("created_at", { ascending: false })
        .limit(TOP),
      supabase
        .from("studio_assets")
        .select("id, title, publish_error", { count: "exact" })
        .eq("publish_status", "failed")
        .order("created_at", { ascending: false })
        .limit(TOP),
      supabase
        .from("studio_assets")
        .select("id, title, scheduled_at", { count: "exact" })
        .eq("publish_status", "scheduled")
        .gte("scheduled_at", nowIso)
        .lte("scheduled_at", in24hIso)
        .order("scheduled_at", { ascending: true })
        .limit(TOP),
    ]);

    const title = (t: string | null, id: string) => t?.trim() || `Untitled (${id.slice(0, 8)})`;

    return {
      held: {
        count: heldRes.count ?? 0,
        items: (heldRes.data ?? []).map((r) => ({
          id: r.id,
          title: title(r.title, r.id),
          detail: r.director_score != null ? `Score ${r.director_score}` : "Held by Director",
        })),
      },
      failed: {
        count: failedRes.count ?? 0,
        items: (failedRes.data ?? []).map((r) => ({
          id: r.id,
          title: title(r.title, r.id),
          detail: r.publish_error ? r.publish_error.slice(0, 90) : "Publish failed",
        })),
      },
      upcoming: {
        count: upcomingRes.count ?? 0,
        items: (upcomingRes.data ?? []).map((r) => ({
          id: r.id,
          title: title(r.title, r.id),
          detail: r.scheduled_at ? new Date(r.scheduled_at).toLocaleString() : null,
        })),
      },
    };
  });
