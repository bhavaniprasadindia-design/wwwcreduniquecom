/**
 * Client-callable server functions for publish status reconciliation.
 *
 * The heavy lifting lives in `reconcile.server.ts`; these wrappers just gate
 * on the admin role and shape plain DTOs for the Studio UI.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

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

export interface StuckSubmissionDto {
  logId: string;
  submissionId: string;
  assetId: string | null;
  assetTitle: string | null;
  platform: string | null;
  action: string;
  submittedAt: string;
  scheduledAt: string | null;
  lastCheckedAt: string | null;
  hoursUnconfirmed: number;
}

/** Pending / stuck counts for the reconciliation panel and the "Needs
 *  attention" strip. */
export const getPublishReconcileStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    await assertAdmin(supabase as never, userId);
    const { listUnconfirmedSubmissions, selectStuck, STUCK_AFTER_HOURS } = await import(
      "./reconcile.server"
    );
    const pending = await listUnconfirmedSubmissions(supabase as never);
    const stuck = selectStuck(pending);

    const assetIds = [...new Set(stuck.map((s) => s.assetId).filter((v): v is string => !!v))];
    const titles = new Map<string, string | null>();
    if (assetIds.length) {
      const { data } = await supabase.from("studio_assets").select("id, title").in("id", assetIds);
      for (const row of (data ?? []) as Array<{ id: string; title: string | null }>) {
        titles.set(row.id, row.title);
      }
    }
    const now = Date.now();
    const stuckItems: StuckSubmissionDto[] = stuck
      .map((s) => ({
        logId: s.logId,
        submissionId: s.submissionId,
        assetId: s.assetId,
        assetTitle: s.assetId ? titles.get(s.assetId) ?? null : null,
        platform: s.platform,
        action: s.action,
        submittedAt: s.submittedAt,
        scheduledAt: s.scheduledAt,
        lastCheckedAt: s.lastCheckedAt,
        hoursUnconfirmed: Math.max(
          0,
          Math.round((now - new Date(s.scheduledAt ?? s.submittedAt).getTime()) / 3_600_000),
        ),
      }))
      .sort((a, b) => b.hoursUnconfirmed - a.hoursUnconfirmed);

    return {
      pendingCount: pending.length,
      stuckCount: stuck.length,
      stuckAfterHours: STUCK_AFTER_HOURS,
      /** Asset ids whose latest submission is still unconfirmed — used by the
       *  republish safety warning. */
      unconfirmedAssetIds: [
        ...new Set(pending.map((p) => p.assetId).filter((v): v is string => !!v)),
      ],
      stuckItems: stuckItems.slice(0, 50),
    };
  });

export interface PendingPublishItemDto {
  logId: string;
  submissionId: string;
  assetId: string | null;
  assetTitle: string | null;
  /** Signed thumbnail URL, null once the file was removed after publish. */
  url: string | null;
  fileDeleted: boolean;
  publishStatus: string | null;
  publishError: string | null;
  platform: string | null;
  action: string;
  submittedAt: string;
  scheduledAt: string | null;
  lastCheckedAt: string | null;
  hoursUnconfirmed: number;
  stuck: boolean;
}

/**
 * Koshalaya → "Scheduled / Pending": the FULL unconfirmed set (not just the
 * stuck tail), with the thumbnail and the creative's current publish state so
 * failures stay visible for retry instead of disappearing.
 */
export const getPendingPublishAssets = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<PendingPublishItemDto[]> => {
    const { supabase, userId } = context;
    await assertAdmin(supabase as never, userId);
    const { listUnconfirmedSubmissions, selectStuck } = await import("./reconcile.server");
    const pending = await listUnconfirmedSubmissions(supabase as never);
    const stuckKeys = new Set(selectStuck(pending).map((s) => `${s.logId}::${s.submissionId}`));

    const assetIds = [...new Set(pending.map((p) => p.assetId).filter((v): v is string => !!v))];
    type AssetRow = {
      id: string;
      title: string | null;
      storage_path: string;
      publish_status: string | null;
      publish_error: string | null;
      file_deleted_at: string | null;
    };
    const byId = new Map<string, AssetRow>();
    if (assetIds.length) {
      const { data } = await supabase
        .from("studio_assets")
        .select("id, title, storage_path, publish_status, publish_error, file_deleted_at")
        .in("id", assetIds);
      for (const row of (data ?? []) as AssetRow[]) byId.set(row.id, row);
    }
    const livePaths = [...byId.values()]
      .filter((r) => !r.file_deleted_at && r.storage_path)
      .map((r) => r.storage_path);
    const signed = livePaths.length
      ? (await supabase.storage.from("studio-assets").createSignedUrls(livePaths, 3600)).data ?? []
      : [];
    const urlByPath = new Map(
      signed
        .filter((s) => s.path && s.signedUrl)
        .map((s) => [s.path as string, s.signedUrl as string]),
    );

    const now = Date.now();
    return pending
      .map((p) => {
        const asset = p.assetId ? byId.get(p.assetId) : undefined;
        return {
          logId: p.logId,
          submissionId: p.submissionId,
          assetId: p.assetId,
          assetTitle: asset?.title ?? null,
          url: asset && !asset.file_deleted_at ? urlByPath.get(asset.storage_path) ?? null : null,
          fileDeleted: Boolean(asset?.file_deleted_at),
          publishStatus: asset?.publish_status ?? null,
          publishError: asset?.publish_error ?? null,
          platform: p.platform,
          action: p.action,
          submittedAt: p.submittedAt,
          scheduledAt: p.scheduledAt,
          lastCheckedAt: p.lastCheckedAt,
          hoursUnconfirmed: Math.max(
            0,
            Math.round((now - new Date(p.scheduledAt ?? p.submittedAt).getTime()) / 3_600_000),
          ),
          stuck: stuckKeys.has(`${p.logId}::${p.submissionId}`),
        } satisfies PendingPublishItemDto;
      })
      .sort((a, b) => b.hoursUnconfirmed - a.hoursUnconfirmed)
      .slice(0, 200);
  });

/** Run one throttled reconciliation pass on demand (same code path the cron
 *  job uses). */
export const runPublishReconcile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({ limit: z.number().int().min(1).max(120).optional() }).parse(data ?? {}),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await assertAdmin(supabase as never, userId);
    const { reconcilePublishStatuses } = await import("./reconcile.server");
    return reconcilePublishStatuses(supabase as never, { limit: data.limit, actor: userId });
  });

/**
 * Storage hygiene: delete files for already-confirmed published creatives
 * (backfill) and sweep orphaned branded files with no asset row. Bare source
 * photos are never touched. Runs on demand and after every cron reconcile.
 */
export const runPublishedFileCleanup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    await assertAdmin(supabase as never, userId);
    const { sweepPublishedFiles } = await import("./reconcile.server");
    return sweepPublishedFiles(supabase as never);
  });
