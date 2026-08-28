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
      .select("id, storage_path, width, height, title, file_deleted_at")
      .in("id", ids)
      // Skip creatives whose file was removed after publication — signing a
      // deleted object would render a broken image on the public home page.
      .is("file_deleted_at", null);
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

/**
 * Post a creative to the website gallery (Darpana), enforcing the 10-slot cap
 * SERVER-SIDE so it holds no matter which client calls it.
 *
 * When the insert pushes the gallery past `GALLERY_SLOTS`, the OLDEST entries
 * (by `added_at`) are bumped out. A bumped image is never lost: its bare source
 * photo — or, for uploads that have none, its own file — is registered on the
 * Repurpose shelf, and no storage object is deleted here.
 */
export const addToWebsiteGallery = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ asset_id: z.string().uuid() }).parse(data))
  .handler(
    async ({
      data,
      context,
    }): Promise<{ liveCount: number; slots: number; evicted: number }> => {
      const { supabase, userId } = context;
      const { data: isAdmin, error: roleErr } = await supabase.rpc("has_role", {
        _user_id: userId,
        _role: "admin",
      });
      if (roleErr) throw new Error("Failed to verify admin role.");
      if (!isAdmin) throw new Error("Admins only.");

      const { error: insErr } = await supabase
        .from("studio_website_gallery")
        .insert({ asset_id: data.asset_id, added_by: userId });
      if (insErr && !insErr.message.toLowerCase().includes("duplicate")) {
        throw new Error(insErr.message);
      }

      const { data: rows, error: listErr } = await supabase
        .from("studio_website_gallery")
        .select("id, asset_id, added_at")
        .order("added_at", { ascending: true });
      if (listErr) throw new Error(listErr.message);

      const all = rows ?? [];
      let evicted = 0;
      if (all.length > GALLERY_SLOTS) {
        const overflow = all.slice(0, all.length - GALLERY_SLOTS);
        const overflowAssetIds = overflow
          .map((r) => r.asset_id)
          .filter((v): v is string => !!v);

        // Shelve the bumped images' reusable photos BEFORE removing the rows.
        if (overflowAssetIds.length) {
          const { data: assets } = await supabase
            .from("studio_assets")
            .select("id, title, storage_path, metadata")
            .in("id", overflowAssetIds);
          const { registerSourcePhoto } = await import("./repurpose.server");
          for (const a of (assets ?? []) as Array<{
            id: string;
            title: string | null;
            storage_path: string;
            metadata: { source_photo_path?: string | null } | null;
          }>) {
            const bare = a.metadata?.source_photo_path;
            await registerSourcePhoto(supabase as never, {
              storage_path: bare || a.storage_path,
              // Uploaded gallery images have no bare photo — record their own
              // file instead so nothing silently vanishes from the shelf.
              origin: bare ? "gallery_evicted" : "gallery_evicted_upload",
              origin_asset_id: a.id,
              title: a.title,
              created_by: userId,
            });
          }
        }

        const { error: delErr } = await supabase
          .from("studio_website_gallery")
          .delete()
          .in(
            "id",
            overflow.map((r) => r.id),
          );
        if (!delErr) evicted = overflow.length;
      }

      return {
        liveCount: Math.min(all.length, GALLERY_SLOTS),
        slots: GALLERY_SLOTS,
        evicted,
      };
    },
  );

export type CampaignAssetOrphan = {
  id: string;
  director_status: string;
  director_score: number | null;
  director_report: { failure_category?: string } | null;
};

/**
 * Orphan recovery for batch auto-retry. When a generation request crashes
 * AFTER the creative was already generated and saved (isolate dies while
 * sending the response), the client sees a failure — but the asset exists.
 * Before spending a regeneration credit, the batch loop calls this to check
 * for a matching saved asset in this run's campaign_group + account_key.
 */
export const findCampaignAssetOrphan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        campaign_group: z.string().min(1).max(64),
        account_key: z.string().min(1).max(120),
        created_after: z.string().min(1).max(40),
      })
      .parse(data),
  )
  .handler(async ({ data, context }): Promise<CampaignAssetOrphan | null> => {
    const { supabase } = context;
    const { data: rows, error } = await supabase
      .from("studio_assets")
      .select("id, director_status, director_score, director_report")
      .eq("metadata->>campaign_group", data.campaign_group)
      .eq("metadata->>account_key", data.account_key)
      .gte("created_at", data.created_after)
      .order("created_at", { ascending: false })
      .limit(1);
    if (error) throw new Error(error.message);
    const row = (rows ?? [])[0] as
      | {
          id: string;
          director_status: string;
          director_score: number | null;
          director_report: { failure_category?: string } | null;
        }
      | undefined;
    if (!row) return null;
    return {
      id: row.id,
      director_status: row.director_status,
      director_score: row.director_score,
      director_report: row.director_report,
    };
  });
