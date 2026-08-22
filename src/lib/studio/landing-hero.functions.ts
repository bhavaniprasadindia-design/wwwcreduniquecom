import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const BUCKET = "studio-assets";

export type LandingHeroImage = {
  slug: string;
  url: string;
  width: number | null;
  height: number | null;
} | null;

/**
 * Public server fn: return the current hero image (signed URL) for a
 * landing-page slug, or null when nothing has been set. Uses the admin
 * client because `studio_assets` has no public SELECT policy — but only
 * exposes rows referenced by `studio_landing_hero` and only safe columns.
 */
export const getLandingHeroImage = createServerFn({ method: "GET" })
  .inputValidator((input: { slug: string }) => input)
  .handler(async ({ data }): Promise<LandingHeroImage> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: row, error } = await supabaseAdmin
      .from("studio_landing_hero")
      .select("slug, asset_id")
      .eq("slug", data.slug)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!row?.asset_id) return null;

    const { data: asset, error: aErr } = await supabaseAdmin
      .from("studio_assets")
      .select("storage_path, width, height, file_deleted_at")
      .eq("id", row.asset_id)
      .maybeSingle();
    if (aErr) throw new Error(aErr.message);
    if (!asset?.storage_path || asset.file_deleted_at) return null;


    const { data: signed, error: sErr } = await supabaseAdmin.storage
      .from(BUCKET)
      .createSignedUrl(asset.storage_path, 3600);
    if (sErr || !signed?.signedUrl) return null;

    return {
      slug: row.slug,
      url: signed.signedUrl,
      width: asset.width,
      height: asset.height,
    };
  });

/**
 * Admin server fn: upsert the hero image for a landing-page slug.
 * Verifies the caller has the `admin` role before writing.
 */
export const setLandingHeroImage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { slug: string; assetId: string }) => input)
  .handler(async ({ data, context }) => {
    const { data: isAdmin, error: roleErr } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (roleErr) throw new Error(roleErr.message);
    if (!isAdmin) throw new Error("Forbidden");

    const { error } = await context.supabase
      .from("studio_landing_hero")
      .upsert({ slug: data.slug, asset_id: data.assetId, updated_at: new Date().toISOString() });
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });
