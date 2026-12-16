/**
 * Publish status reconciliation (server-only).
 *
 * The publish path writes an append-only audit row into `studio_publish_log`
 * with status "accepted" the moment Blotato takes a submission. Nothing ever
 * checked back afterwards, so `studio_assets.publish_status` could sit at
 * "scheduled" forever even when the real outcome was known on Blotato's side.
 *
 * This module closes that loop:
 *   1. Finds every unconfirmed submission id recorded in the audit log
 *      (backlog included — the very first run is a genuine backfill pass).
 *   2. Asks Blotato `GET /v2/posts/{postSubmissionId}` for the true outcome,
 *      throttled to stay well inside the 30 requests/minute limit.
 *   3. APPENDS a new "blotato_reconcile" audit row (never mutates the original
 *      "accepted" row) with the confirmed outcome.
 *   4. Updates `studio_assets` to reflect reality — including the REAL publish
 *      time Blotato reports, not our submission time.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/integrations/supabase/types";

type Db = SupabaseClient<Database>;

const PUBLISH_ACTIONS = ["blotato_schedule", "blotato_publish"] as const;
export const RECONCILE_ACTION = "blotato_reconcile";

/** Blotato allows 30 req/min on the status endpoint. 2.2s spacing → ~27/min,
 *  leaving headroom for the single `GET /v2/posts` list call per run. */
const REQUEST_SPACING_MS = 2200;
/** Default checks per run. With cron every 15 minutes the 200-row backlog
 *  drains in about two hours without ever approaching the rate limit. */
export const DEFAULT_RECONCILE_LIMIT = 24;
/** Don't re-check a still-pending submission more often than this. */
const DEFAULT_MIN_RECHECK_MINUTES = 45;
/** Unconfirmed for longer than this → "Needs attention". */
export const STUCK_AFTER_HOURS = 48;

export interface PendingSubmission {
  logId: string;
  submissionId: string;
  assetId: string | null;
  postId: string | null;
  action: string;
  /** When we submitted it. */
  submittedAt: string;
  /** Scheduled fire time when this was a scheduled submission. */
  scheduledAt: string | null;
  accountId: string | null;
  platform: string | null;
  lastCheckedAt: string | null;
  checkCount: number;
}

interface LogRow {
  id: string;
  created_at: string;
  action: string;
  status: string | null;
  post_id: string | null;
  detail: Json;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function str(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

/** Every Blotato submission id recorded on one "accepted" audit row. A single
 *  submission can fan out across several accounts, each with its OWN
 *  postSubmissionId, so we reconcile each one independently. */
function submissionsOnRow(row: LogRow): Array<{
  submissionId: string;
  accountId: string | null;
  platform: string | null;
}> {
  const detail = asRecord(row.detail);
  const out: Array<{ submissionId: string; accountId: string | null; platform: string | null }> = [];
  const seen = new Set<string>();
  const outcomes = Array.isArray(detail.outcomes) ? detail.outcomes : [];
  for (const raw of outcomes) {
    const o = asRecord(raw);
    const id = str(o.postSubmissionId);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push({ submissionId: id, accountId: str(o.accountId), platform: str(o.platform) });
  }
  const legacy = str(detail.blotatoPostId);
  if (legacy && !seen.has(legacy)) {
    seen.add(legacy);
    out.push({ submissionId: legacy, accountId: null, platform: str(detail.intended_platform) });
  }
  return out;
}

function reconcileKey(logId: string, submissionId: string) {
  return `${logId}::${submissionId}`;
}

/**
 * The full unconfirmed queue: every submission id from an "accepted"
 * blotato_publish / blotato_schedule row that has no terminal
 * ("published" / "failed") blotato_reconcile row yet.
 */
export async function listUnconfirmedSubmissions(supabase: Db): Promise<PendingSubmission[]> {
  const { data: accepted, error: acceptedErr } = await supabase
    .from("studio_publish_log")
    .select("id, created_at, action, status, post_id, detail")
    .in("action", PUBLISH_ACTIONS as unknown as string[])
    .eq("status", "accepted")
    .order("created_at", { ascending: true })
    .limit(2000);
  if (acceptedErr) throw new Error(acceptedErr.message);

  // The reconcile history grows by ~24 rows every 15 minutes, so a single
  // capped page silently loses the NEWEST terminal rows once the table passes
  // the cap — which made already-confirmed submissions look unconfirmed
  // forever (re-checked, re-logged, and stuck in "awaiting confirmation").
  // Page through the whole history instead.
  const PAGE = 1000;
  const MAX_PAGES = 60;
  const reconciled: LogRow[] = [];
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const { data, error } = await supabase
      .from("studio_publish_log")
      .select("id, created_at, action, status, post_id, detail")
      .eq("action", RECONCILE_ACTION)
      .order("created_at", { ascending: true })
      .range(page * PAGE, page * PAGE + PAGE - 1);
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as LogRow[];
    reconciled.push(...rows);
    if (rows.length < PAGE) break;
  }

  const terminal = new Set<string>();
  const lastChecked = new Map<string, string>();
  const checkCount = new Map<string, number>();
  for (const row of reconciled) {
    const detail = asRecord(row.detail);
    const logId = str(detail.source_log_id);
    const submissionId = str(detail.blotatoPostId);
    if (!logId || !submissionId) continue;
    const key = reconcileKey(logId, submissionId);
    if (row.status === "published" || row.status === "failed") terminal.add(key);
    lastChecked.set(key, row.created_at);
    checkCount.set(key, (checkCount.get(key) ?? 0) + 1);
  }


  const pending: PendingSubmission[] = [];
  for (const row of (accepted ?? []) as LogRow[]) {
    const detail = asRecord(row.detail);
    for (const sub of submissionsOnRow(row)) {
      const key = reconcileKey(row.id, sub.submissionId);
      if (terminal.has(key)) continue;
      pending.push({
        logId: row.id,
        submissionId: sub.submissionId,
        assetId: str(detail.asset_id),
        postId: row.post_id,
        action: row.action,
        submittedAt: row.created_at,
        scheduledAt: str(detail.scheduled_at),
        accountId: sub.accountId,
        platform: sub.platform ?? str(detail.intended_platform),
        lastCheckedAt: lastChecked.get(key) ?? null,
        checkCount: checkCount.get(key) ?? 0,
      });
    }
  }
  return pending;
}

/** Submissions that have been unconfirmed for more than 48h after their
 *  scheduled (or submission) time — surfaced in the "Needs attention" view. */
export function selectStuck(
  pending: PendingSubmission[],
  hours = STUCK_AFTER_HOURS,
): PendingSubmission[] {
  const cutoff = Date.now() - hours * 60 * 60 * 1000;
  return pending.filter((p) => {
    const ref = new Date(p.scheduledAt ?? p.submittedAt).getTime();
    return Number.isFinite(ref) && ref < cutoff;
  });
}

export interface ReconcileSummary {
  checked: number;
  published: number;
  failed: number;
  stillPending: number;
  errors: number;
  pendingRemaining: number;
  stuckCount: number;
  durationMs: number;
  details: Array<{
    submissionId: string;
    assetId: string | null;
    outcome: string;
    providerStatus?: string;
    publicUrl?: string | null;
    publishedAt?: string | null;
    error?: string | null;
  }>;
}

/**
 * One reconciliation pass. Oldest unconfirmed submissions first, so the July
 * backlog drains before recent traffic.
 */
export async function reconcilePublishStatuses(
  supabase: Db,
  options?: { limit?: number; minRecheckMinutes?: number; actor?: string | null },
): Promise<ReconcileSummary> {
  const started = Date.now();
  const limit = Math.max(1, Math.min(options?.limit ?? DEFAULT_RECONCILE_LIMIT, 120));
  const minRecheck = options?.minRecheckMinutes ?? DEFAULT_MIN_RECHECK_MINUTES;

  const { isBlotatoConfigured, getBlotatoPostStatus, fetchBlotatoPostTimes } = await import(
    "./blotato.server"
  );
  if (!isBlotatoConfigured()) {
    throw new Error("Blotato is not connected. Add BLOTATO_API_KEY in Project Settings → Secrets.");
  }

  const allPending = await listUnconfirmedSubmissions(supabase);
  const recheckCutoff = Date.now() - minRecheck * 60 * 1000;
  const queue = allPending
    .filter((p) => {
      if (!p.lastCheckedAt) return true;
      const t = new Date(p.lastCheckedAt).getTime();
      return !Number.isFinite(t) || t < recheckCutoff;
    })
    .slice(0, limit);

  const postTimes = await fetchBlotatoPostTimes();

  const summary: ReconcileSummary = {
    checked: 0,
    published: 0,
    failed: 0,
    stillPending: 0,
    errors: 0,
    pendingRemaining: 0,
    stuckCount: 0,
    durationMs: 0,
    details: [],
  };

  for (let i = 0; i < queue.length; i += 1) {
    const item = queue[i]!;
    if (i > 0) await new Promise((r) => setTimeout(r, REQUEST_SPACING_MS));
    const checkedAt = new Date().toISOString();

    let status: Awaited<ReturnType<typeof getBlotatoPostStatus>> | null = null;
    let lookupError: string | null = null;
    try {
      status = await getBlotatoPostStatus(item.submissionId);
    } catch (e) {
      lookupError = (e as Error).message;
    }

    if (!status) {
      // A transport/auth failure is NOT a post failure — record it as an
      // unresolved check so we retry later, and never touch the asset.
      summary.errors += 1;
      await appendReconcileRow(supabase, item, "check_error", {
        checked_at: checkedAt,
        check_error: lookupError,
      }, options?.actor ?? null);
      summary.details.push({
        submissionId: item.submissionId,
        assetId: item.assetId,
        outcome: "check_error",
        error: lookupError,
      });
      continue;
    }

    summary.checked += 1;
    const realPublishedAt = status.publicUrl ? postTimes.get(status.publicUrl) ?? null : null;

    if (status.outcome === "published") {
      summary.published += 1;
      const publishedAt = realPublishedAt ?? item.scheduledAt ?? checkedAt;
      await appendReconcileRow(supabase, item, "published", {
        checked_at: checkedAt,
        provider_status: status.providerStatus,
        public_url: status.publicUrl,
        published_at: publishedAt,
        published_at_source: realPublishedAt ? "blotato_post_time" : "fallback",
      }, options?.actor ?? null);
      if (item.assetId) {
        await supabase
          .from("studio_assets")
          .update({
            publish_status: "published",
            published_at: publishedAt,
            publish_error: null,
            publish_public_url: status.publicUrl,
            publish_checked_at: checkedAt,
          })
          .eq("id", item.assetId);
        // CONFIRMED published → the branded image file has done its job and is
        // live on the platform. Free the storage object and mark it removed.
        // Only this branch ever deletes: "failed", "still_pending" and
        // "check_error" leave the file untouched so the operator can retry.
        await removePublishedFile(supabase, item.assetId);
      }
      summary.details.push({
        submissionId: item.submissionId,
        assetId: item.assetId,
        outcome: "published",
        providerStatus: status.providerStatus,
        publicUrl: status.publicUrl,
        publishedAt,
      });
      continue;
    }

    if (status.outcome === "failed") {
      summary.failed += 1;
      const message = status.error ?? `Blotato reported status "${status.providerStatus}".`;
      await appendReconcileRow(supabase, item, "failed", {
        checked_at: checkedAt,
        provider_status: status.providerStatus,
        error: message,
      }, options?.actor ?? null);
      if (item.assetId) {
        // Never downgrade a creative that a LATER submission already put live.
        const { data: current } = await supabase
          .from("studio_assets")
          .select("publish_status")
          .eq("id", item.assetId)
          .maybeSingle();
        if ((current as { publish_status?: string } | null)?.publish_status !== "published") {
          await supabase
            .from("studio_assets")
            .update({
              publish_status: "failed",
              publish_error: message,
              publish_checked_at: checkedAt,
            })
            .eq("id", item.assetId);
        }
      }
      summary.details.push({
        submissionId: item.submissionId,
        assetId: item.assetId,
        outcome: "failed",
        providerStatus: status.providerStatus,
        error: message,
      });
      continue;
    }

    // Genuinely still queued on Blotato's side: keep "scheduled", just note
    // that we checked.
    summary.stillPending += 1;
    await appendReconcileRow(supabase, item, "still_pending", {
      checked_at: checkedAt,
      provider_status: status.providerStatus,
    }, options?.actor ?? null);
    if (item.assetId) {
      await supabase
        .from("studio_assets")
        .update({ publish_checked_at: checkedAt })
        .eq("id", item.assetId);
    }
    summary.details.push({
      submissionId: item.submissionId,
      assetId: item.assetId,
      outcome: "still_pending",
      providerStatus: status.providerStatus,
    });
  }

  const after = await listUnconfirmedSubmissions(supabase);
  summary.pendingRemaining = after.length;
  summary.stuckCount = selectStuck(after).length;
  summary.durationMs = Date.now() - started;
  console.log(
    `[reconcile] checked=${summary.checked} published=${summary.published} failed=${summary.failed} pending=${summary.stillPending} errors=${summary.errors} remaining=${summary.pendingRemaining} stuck=${summary.stuckCount} in ${summary.durationMs}ms`,
  );
  return summary;
}

/**
 * Delete the branded image file of a creative whose publication is CONFIRMED.
 *
 * The append-only `studio_publish_log` keeps the full history and the asset row
 * keeps `publish_status`, `published_at` and `publish_public_url`, so nothing is
 * lost — only the (large) PNG goes. `file_deleted_at` is stamped so the UI can
 * say "file removed after publish" instead of showing a broken image. The BARE
 * source photo under `sources/…` is never touched: that is what the Repurpose
 * shelf reuses. Non-fatal on failure — reconciliation must never break.
 */
async function removePublishedFile(supabase: Db, assetId: string): Promise<void> {
  try {
    const { data: asset } = await supabase
      .from("studio_assets")
      .select("storage_path, file_deleted_at")
      .eq("id", assetId)
      .maybeSingle();
    const path = (asset as { storage_path?: string | null } | null)?.storage_path;
    if (!path || (asset as { file_deleted_at?: string | null } | null)?.file_deleted_at) return;
    if (path.startsWith("sources/")) return;

    // Never delete a file the PUBLIC site still serves: the same creative can be
    // in the rotating home hero (Darpana / studio_website_gallery) or set as a
    // landing-page hero. Those consumers sign the very same storage_path, so
    // removing the object would break the live website.
    const [gallery, landing] = await Promise.all([
      supabase.from("studio_website_gallery").select("id").eq("asset_id", assetId).limit(1),
      supabase.from("studio_landing_hero").select("slug").eq("asset_id", assetId).limit(1),
    ]);
    if ((gallery.data?.length ?? 0) > 0 || (landing.data?.length ?? 0) > 0) {
      console.log(`[reconcile] keeping file for ${assetId}: still used on the public site`);
      return;
    }

    const { error } = await supabase.storage.from("studio-assets").remove([path]);
    if (error) {
      console.error("[reconcile] could not remove published file", error.message);
      return;
    }
    await supabase
      .from("studio_assets")
      .update({ file_deleted_at: new Date().toISOString() })
      .eq("id", assetId);
  } catch (e) {
    console.error("[reconcile] removePublishedFile failed", (e as Error).message);
  }
}

/** APPEND-ONLY: a reconciliation result is always a NEW audit row so the full
 *  history (submitted → later confirmed) stays visible. */
async function appendReconcileRow(
  supabase: Db,
  item: PendingSubmission,
  status: "published" | "failed" | "still_pending" | "check_error",
  extra: Record<string, unknown>,
  actor: string | null,
) {
  const { error } = await supabase.from("studio_publish_log").insert({
    post_id: item.postId,
    action: RECONCILE_ACTION,
    platform: item.platform,
    status,
    actor,
    detail: JSON.parse(
      JSON.stringify({
        source_log_id: item.logId,
        source_action: item.action,
        blotatoPostId: item.submissionId,
        asset_id: item.assetId,
        account_id: item.accountId,
        submitted_at: item.submittedAt,
        scheduled_at: item.scheduledAt,
        check_count: item.checkCount + 1,
        ...extra,
      }),
    ) as NonNullable<Json>,
  });
  if (error) console.error("[reconcile] failed to append audit row", error.message);
}

/**
 * Republish safety (Step 6): does this creative still have a submission we
 * have never confirmed with Blotato? Publishing again in that window risks
 * double-posting something that is already live but not yet reconciled.
 */
export async function hasUnconfirmedSubmission(supabase: Db, assetId: string): Promise<boolean> {
  const pending = await listUnconfirmedSubmissions(supabase);
  return pending.some((p) => p.assetId === assetId);
}

/**
 * Storage hygiene sweep (fixes the "published files are never deleted" gap).
 *
 * Reconciliation only ever deletes the file of the asset it is currently
 * confirming, so two classes of file could linger forever:
 *
 *   1. BACKFILL — assets already confirmed `published` (by an older
 *      reconciliation pass, or whose delete was skipped because the image was
 *      still used on the public site at the time) that still hold a file.
 *   2. ORPHANS — branded `creatives/…` objects with no `studio_assets` row at
 *      all (process died between upload and insert, or the row was removed by
 *      the legacy archive cleanup). Nothing references them, and no code path
 *      could ever see them again.
 *
 * Bare `sources/…` photos are NEVER touched — that is the Repurpose shelf.
 */
export interface FileSweepSummary {
  publishedScanned: number;
  publishedFilesDeleted: number;
  orphansScanned: number;
  orphansDeleted: number;
  skippedPublicSite: number;
}

/** Orphans younger than this are left alone (an in-flight run may still insert). */
const ORPHAN_MIN_AGE_MS = 6 * 60 * 60 * 1000;

export async function sweepPublishedFiles(supabase: Db): Promise<FileSweepSummary> {
  const summary: FileSweepSummary = {
    publishedScanned: 0,
    publishedFilesDeleted: 0,
    orphansScanned: 0,
    orphansDeleted: 0,
    skippedPublicSite: 0,
  };

  // 1) Backfill: confirmed-published assets that still have their file.
  const { data: published } = await supabase
    .from("studio_assets")
    .select("id, storage_path")
    .eq("publish_status", "published")
    .is("file_deleted_at", null)
    .not("storage_path", "is", null)
    .limit(500);
  for (const row of (published ?? []) as Array<{ id: string; storage_path: string }>) {
    if (!row.storage_path || row.storage_path.startsWith("sources/")) continue;
    summary.publishedScanned += 1;
    await removePublishedFile(supabase, row.id);
    const { data: after } = await supabase
      .from("studio_assets")
      .select("file_deleted_at")
      .eq("id", row.id)
      .maybeSingle();
    if ((after as { file_deleted_at?: string | null } | null)?.file_deleted_at) {
      summary.publishedFilesDeleted += 1;
    } else {
      summary.skippedPublicSite += 1;
    }
  }

  // 2) Orphan sweep of branded creatives with no asset row.
  try {
    const { data: folders } = await supabase.storage
      .from("studio-assets")
      .list("creatives", { limit: 200 });
    for (const folder of folders ?? []) {
      if (!folder.name) continue;
      const { data: objects } = await supabase.storage
        .from("studio-assets")
        .list(`creatives/${folder.name}`, { limit: 1000 });
      const paths = (objects ?? [])
        .filter((o) => o.name && !o.name.endsWith("/"))
        .filter((o) => {
          const created = o.created_at ? new Date(o.created_at).getTime() : 0;
          return !created || Date.now() - created > ORPHAN_MIN_AGE_MS;
        })
        .map((o) => `creatives/${folder.name}/${o.name}`);
      if (!paths.length) continue;
      summary.orphansScanned += paths.length;
      const { data: rows } = await supabase
        .from("studio_assets")
        .select("storage_path")
        .in("storage_path", paths);
      const known = new Set(
        ((rows ?? []) as Array<{ storage_path: string }>).map((r) => r.storage_path),
      );
      const orphans = paths.filter((p) => !known.has(p));
      for (let i = 0; i < orphans.length; i += 100) {
        const chunk = orphans.slice(i, i + 100);
        const { error } = await supabase.storage.from("studio-assets").remove(chunk);
        if (!error) summary.orphansDeleted += chunk.length;
      }
    }
  } catch (e) {
    console.error("[reconcile] orphan sweep failed", (e as Error).message);
  }

  console.log(
    `[reconcile] sweep published=${summary.publishedFilesDeleted}/${summary.publishedScanned} kept_public=${summary.skippedPublicSite} orphans=${summary.orphansDeleted}/${summary.orphansScanned}`,
  );
  return summary;
}
