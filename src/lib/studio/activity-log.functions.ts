import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type AssetActivityEntry = {
  id: string;
  asset_id: string;
  action: string;
  details: Json;
  created_at: string;
};

/**
 * Append an entry to `studio_asset_activity_log`. Admin-only via RLS.
 * Called after every meaningful state change on a creative from the UI so
 * the per-card History section shows a complete audit trail.
 */
export const logAssetActivity = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      asset_id: string;
      action: string;
      details?: Record<string, unknown>;
    }) => input,
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("studio_asset_activity_log").insert({
      asset_id: data.asset_id,
      action: data.action,
      details: (data.details ?? {}) as never,
      created_by: context.userId,
    });
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

/**
 * Batch variant — logs the same action against many assets in one round trip.
 * Bulk toolbar actions use this so History stays in sync without N HTTP calls.
 */
export const logAssetActivityBulk = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      asset_ids: string[];
      action: string;
      details?: Record<string, unknown>;
    }) => input,
  )
  .handler(async ({ data, context }) => {
    if (!data.asset_ids.length) return { ok: true as const };
    const rows = data.asset_ids.map((id) => ({
      asset_id: id,
      action: data.action,
      details: (data.details ?? {}) as never,
      created_by: context.userId,
    }));
    const { error } = await context.supabase.from("studio_asset_activity_log").insert(rows);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

/**
 * Read the full activity log for a single asset (newest first). Admin-only.
 */
export const getAssetActivity = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { asset_id: string }) => input)
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("studio_asset_activity_log")
      .select("id, asset_id, action, details, created_at")
      .eq("asset_id", data.asset_id)
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw new Error(error.message);
    return (rows ?? []) as AssetActivityEntry[];
  });

/**
 * Latest activity entry per asset for a list of asset ids. Used to render the
 * always-visible "Last: …" line on each library card without paying an N+1
 * server call. Returns a map of asset_id → newest entry (or omitted when the
 * asset has no activity yet).
 */
export const getLatestActivityBulk = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { asset_ids: string[] }) => input)
  .handler(async ({ data, context }) => {
    if (!data.asset_ids.length) return {} as Record<string, AssetActivityEntry>;
    // Pull recent rows for the requested assets, newest first, then keep the
    // first row we see per asset id. `limit(500)` bounds the payload; a single
    // library page never renders more than ~200 cards.
    const { data: rows, error } = await context.supabase
      .from("studio_asset_activity_log")
      .select("id, asset_id, action, details, created_at")
      .in("asset_id", data.asset_ids)
      .order("created_at", { ascending: false })
      .limit(500);
    if (error) throw new Error(error.message);
    const out: Record<string, AssetActivityEntry> = {};
    for (const r of (rows ?? []) as AssetActivityEntry[]) {
      if (!(r.asset_id in out)) out[r.asset_id] = r;
    }
    return out;
  });

