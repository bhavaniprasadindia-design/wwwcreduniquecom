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
