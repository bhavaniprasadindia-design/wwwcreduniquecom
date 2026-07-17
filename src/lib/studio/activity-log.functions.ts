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
