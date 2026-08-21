import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type GalleryImage = {
  id: string;
  url: string;
  width: number | null;
  height: number | null;
  title: string | null;
};

const BUCKET = "studio-assets";

/** Darpana shows exactly this many live images; the 11th bumps the oldest. */
export const GALLERY_SLOTS = 10;

/**
 * Public server function: returns the current Website Gallery images
 * as signed URLs. Uses the admin client because `studio_assets` has no
 * public SELECT policy — but only exposes rows referenced by
 * `studio_website_gallery` and only safe columns.
 */
export const getWebsiteGallery = createServerFn({ method: "GET" }).handler(
  async (): Promise<GalleryImage[]> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Read from the public view which excludes internal identifiers (added_by).
    const { data: gallery, error: gErr } = await supabaseAdmin
      .from("studio_website_gallery_public" as never)
      .select("asset_id, added_at")
      .order("added_at", { ascending: false })
      .limit(10);
    if (gErr) throw new Error(gErr.message);
    const rowsGallery = (gallery ?? []) as Array<{ asset_id: string | null; added_at: string }>;
    const ids = rowsGallery.map((g) => g.asset_id).filter(Boolean) as string[];
    if (!ids.length) return [];

    const { data: assets, error: aErr } = await supabaseAdmin
      .from("studio_assets")
      .select("id, storage_path, width, height, title")
      .in("id", ids);
    if (aErr) throw new Error(aErr.message);

    const rows = (assets ?? []) as Array<{
      id: string;
      storage_path: string;
      width: number | null;
      height: number | null;
      title: string | null;
    }>;
    const paths = rows.map((r) => r.storage_path);
    const signed = paths.length
      ? (await supabaseAdmin.storage.from(BUCKET).createSignedUrls(paths, 3600)).data ?? []
      : [];
    const urlByPath = new Map(
      signed
        .filter((s) => s.path && s.signedUrl)
        .map((s) => [s.path as string, s.signedUrl as string]),
    );
    const byId = new Map(rows.map((r) => [r.id, r]));

    return ids
      .map((id) => {
        const r = byId.get(id);
        if (!r) return null;
        const url = urlByPath.get(r.storage_path);
        if (!url) return null;
        return {
          id: r.id,
          url,
          width: r.width,
          height: r.height,
          title: r.title,
        } satisfies GalleryImage;
      })
      .filter((x): x is GalleryImage => x !== null);
  },
);
