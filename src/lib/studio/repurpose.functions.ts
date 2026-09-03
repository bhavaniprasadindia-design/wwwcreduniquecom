/**
 * Reuse & Repurpose — client-callable server functions (thin wrappers).
 *
 * All heavy lifting lives in `repurpose.server.ts`, imported inside each
 * handler. Every function is admin-gated, matching the rest of Studio.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { PLATFORM_OUTPUT_VALUES } from "./creative/formats";
import type {
  ArchiveCleanupSummary,
  DirectAssetResult,
  RepurposeResult,
  SourcePhotoDto,
} from "./repurpose.server";

async function assertAdmin(
  supabase: {
    rpc: (fn: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }>;
  },
  userId: string,
) {
  const { data, error } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (error) throw new Error("Failed to verify admin role.");
  if (!data) throw new Error("Admins only.");
}

/** The Repurpose shelf: bare photos, newest first, with signed thumbnails. */
export const listSourcePhotos = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<SourcePhotoDto[]> => {
    const { supabase, userId } = context;
    await assertAdmin(supabase as never, userId);
    const { listSourcePhotoRows } = await import("./repurpose.server");
    return listSourcePhotoRows(supabase as never);
  });

/** Manual delete — removes the photo file and its shelf row. No restore. */
export const deleteSourcePhoto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }): Promise<{ ok: true }> => {
    const { supabase, userId } = context;
    await assertAdmin(supabase as never, userId);
    const { deleteSourcePhotoRow } = await import("./repurpose.server");
    await deleteSourcePhotoRow(supabase as never, data.id);
    return { ok: true };
  });

/**
 * Bulk delete — one round-trip for many photos. Each id is deleted
 * independently so one failure never blocks the rest; the caller gets a
 * per-id result. Permanent, no restore (same contract as the single delete).
 */
export const deleteSourcePhotos = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({ ids: z.array(z.string().uuid()).min(1).max(200) }).parse(data),
  )
  .handler(
    async ({
      data,
      context,
    }): Promise<{ deleted: string[]; failed: { id: string; error: string }[] }> => {
      const { supabase, userId } = context;
      await assertAdmin(supabase as never, userId);
      const { deleteSourcePhotoRow } = await import("./repurpose.server");
      const deleted: string[] = [];
      const failed: { id: string; error: string }[] = [];
      for (const id of data.ids) {
        try {
          await deleteSourcePhotoRow(supabase as never, id);
          deleted.push(id);
        } catch (e) {
          failed.push({ id, error: (e as Error).message });
        }
      }
      return { deleted, failed };
    },
  );

const RepurposeInputSchema = z.object({
  source_photo_path: z.string().trim().min(1).max(500),
  platforms: z
    .array(z.enum(PLATFORM_OUTPUT_VALUES as [string, ...string[]]))
    .min(1)
    .max(10),
  brief: z.string().trim().min(3).max(2000),
  creative_type: z.string().trim().min(1).max(60).default("social_image"),
  headline: z.string().trim().max(120).optional(),
  subline: z.string().trim().max(200).optional(),
  cta: z.string().trim().max(60).optional(),
  include_headline: z.boolean().optional(),
  include_cta: z.boolean().optional(),
  include_address: z.boolean().optional(),
  destination_kind: z.enum(["home_page", "landing_page"]).nullish(),
  destination_key: z.string().trim().max(120).nullish(),
  campaign_name: z.string().trim().max(120).nullish(),
  loan_topic: z.string().trim().max(120).nullish(),
});

/**
 * Re-render a shelf photo into fresh branded creatives with NEW copy.
 * No AI image call — the photo already exists and already passed triage.
 */
export const repurposeSourcePhoto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => RepurposeInputSchema.parse(data))
  .handler(async ({ data, context }): Promise<RepurposeResult> => {
    const { supabase, userId } = context;
    await assertAdmin(supabase as never, userId);
    const { runRepurpose } = await import("./repurpose.server");
    return runRepurpose(supabase as never, userId, data);
  });

/**
 * Part D — one-time cleanup of the legacy archive: shelve bare photos, delete
 * the branded leftovers. Safe to run more than once (it becomes a no-op).
 */
export const cleanupLegacyArchive = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<ArchiveCleanupSummary> => {
    const { supabase, userId } = context;
    await assertAdmin(supabase as never, userId);
    const { cleanupArchivedCreatives } = await import("./repurpose.server");
    return cleanupArchivedCreatives(supabase as never, userId);
  });

/**
 * "Use as-is" / direct placement / direct publish — turn a bare shelf photo
 * into an approved `studio_assets` row with NO AI call, no overlay and no
 * Director pass. Everything downstream (Darpana, landing heroes, the Blotato
 * publisher, reconciliation) then works through its existing code path.
 */
export const useSourcePhotoAsIs = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        account_key: z.string().trim().max(60).nullish(),
        platform: z.string().trim().max(60).nullish(),
        caption: z.string().trim().max(3000).nullish(),
        caption_key: z.string().trim().max(60).nullish(),
        width: z.number().int().positive().max(20000).nullish(),
        height: z.number().int().positive().max(20000).nullish(),
        destination_kind: z.enum(["home_page", "landing_page"]).nullish(),
        destination_key: z.string().trim().max(120).nullish(),
      })
      .parse(data),
  )
  .handler(async ({ data, context }): Promise<DirectAssetResult> => {
    const { supabase, userId } = context;
    await assertAdmin(supabase as never, userId);
    const { createDirectAssetFromSourcePhoto } = await import("./repurpose.server");
    return createDirectAssetFromSourcePhoto(supabase as never, userId, data);
  });
