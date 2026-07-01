/**
 * Publishing engine — the permanent, platform-agnostic core that powers both
 * "Publish now" (from the UI) and scheduled auto-publishing (from cron).
 *
 * For each selected platform it:
 *   1. resolves the automatic adapter (if the platform is auto-capable),
 *   2. checks whether credentials are connected (`isConfigured()`),
 *   3. routes the target to AUTO (call the API) or MANUAL (prepare handoff),
 *   4. records the per-platform outcome in `studio_publish_targets` and an
 *      audit row in `studio_publish_log`.
 *
 * The operator never chooses auto vs manual — the engine detects it. Connecting
 * credentials later flips a platform from manual to automatic with zero code
 * changes.
 *
 * Server-only: imports the adapter registry. Import inside server handlers only.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  buildTrackedUrl,
  effectiveMode,
  platformMeta,
  type PlatformConnection,
  type TargetMode,
} from "./publishing";
import { resolveAdapter } from "./publishers/registry.server";
import type { PublishAsset, PublishContext } from "./publishers/types";
import { runWithCreds, runWithCredsSync } from "./publishers/creds.server";
import { loadConnectionContexts, type ConnectionContext } from "./connections/store.server";

const BUCKET = "studio-assets";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type DB = SupabaseClient<any, any, any>;

type ConnCtxMap = Map<string, ConnectionContext>;

/**
 * Resolve whether a platform is configured + auto-enabled, using the encrypted
 * stored connection when present and falling back to env secrets otherwise.
 * The adapter's `isConfigured()` reads credentials through the request-scoped
 * resolver, so we evaluate it inside `runWithCreds`.
 */
function resolveConfig(
  key: string,
  contexts: ConnCtxMap,
): { configured: boolean; autoEnabled: boolean; creds: Record<string, string> } {
  const adapter = resolveAdapter(key);
  const ctx = contexts.get(key);
  const creds = ctx?.creds ?? {};
  const configured = adapter ? runWithCredsSync(creds, () => adapter.isConfigured()) : false;
  // A stored connection must be connected AND have auto-publish enabled.
  // Env-only setups (no stored row) keep the legacy "auto when configured" behavior.
  const autoEnabled = ctx ? ctx.connected && ctx.autoPublish : true;
  return { configured, autoEnabled, creds };
}

interface Variant {
  channel: string;
  language: string;
  body: string;
  hashtags?: string[];
}

export interface TargetOutcome {
  platform: string;
  mode: TargetMode;
  status: string;
  platformPostId?: string | null;
  permalink?: string | null;
  error?: string | null;
}

export interface PublishSummary {
  postId: string;
  postStatus: string;
  targets: TargetOutcome[];
}

function derivePostStatus(targets: Array<Pick<TargetOutcome, "status" | "mode">>): "published" | "partial" | "failed" {
  const hasFailed = targets.some((t) => t.status === "failed");
  const hasManualReady = targets.some((t) => t.status === "manual_ready");
  const hasAnyNonFailed = targets.some((t) => t.status !== "failed");

  if (hasFailed) return hasAnyNonFailed ? "partial" : "failed";
  if (hasManualReady) return "partial";
  return "published";
}

/** All known platforms with their live connection status (server-resolved). */
export async function getConnections(platformKeys: string[]): Promise<PlatformConnection[]> {
  const contexts = await loadConnectionContexts();
  return platformKeys.map((key) => {
    const meta = platformMeta(key);
    const adapter = resolveAdapter(key);
    const autoCapable = meta.autoCapable && !!adapter;
    const { configured, autoEnabled } = resolveConfig(key, contexts);
    // Treat a connected-but-paused platform (auto disabled) as not configured for
    // mode purposes so the engine routes it to manual until re-enabled.
    const conn = {
      key,
      label: meta.label,
      autoCapable,
      configured: configured && autoEnabled,
      requiredSecrets: adapter?.requiredSecrets ?? [],
    };
    return { ...conn, mode: effectiveMode(conn) };
  });
}

async function signAssets(supabase: DB, assetIds: string[]): Promise<PublishAsset[]> {
  if (!assetIds.length) return [];
  const { data, error } = await supabase
    .from("studio_assets")
    .select("id, asset_type, storage_path, mime_type, size_bytes, metadata")
    .in("id", assetIds);
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as Array<{
    id: string;
    asset_type: string;
    storage_path: string;
    mime_type: string | null;
    size_bytes: number | null;
    metadata: Record<string, unknown> | null;
  }>;
  const paths = rows.map((r) => r.storage_path);
  const signed = paths.length
    ? (await supabase.storage.from(BUCKET).createSignedUrls(paths, 3600)).data ?? []
    : [];
  const urlByPath = new Map(
    signed.filter((s) => s.path && s.signedUrl).map((s) => [s.path as string, s.signedUrl as string]),
  );
  return rows.map((r) => ({
    id: r.id,
    type: r.asset_type === "video" ? "video" : r.asset_type,
    mimeType: r.mime_type,
    storagePath: r.storage_path,
    url: urlByPath.get(r.storage_path) ?? "",
    sizeBytes: r.size_bytes,
    metadata: r.metadata ?? null,
  }));
}

/** studio publishing platform key → package hashtag policy key. */
const HASHTAG_KEY_BY_PLATFORM: Record<string, string> = {
  facebook: "facebook_post",
  instagram: "instagram_post",
  linkedin: "linkedin_post",
  x: "twitter",
  twitter: "twitter",
  youtube_shorts: "youtube_thumbnail",
  youtube: "youtube_thumbnail",
  pinterest: "pinterest_pin",
  whatsapp: "whatsapp_status",
};

/**
 * Resolve the platform-appropriate hashtags for a target. Content-variant
 * hashtags win (author's explicit choice); otherwise fall back to the creative's
 * auto-generated publishing package, picking the set for this platform.
 */
function resolveHashtags(
  platform: string,
  variant: Variant | undefined,
  assets: PublishAsset[],
): string[] {
  if (variant?.hashtags?.length) return variant.hashtags;
  const key = HASHTAG_KEY_BY_PLATFORM[platform] ?? platform;
  for (const a of assets) {
    const pkg = (a.metadata as { publishing_package?: { hashtags?: Record<string, string[]> } } | null)
      ?.publishing_package;
    const tags = pkg?.hashtags?.[key];
    if (Array.isArray(tags) && tags.length) return tags;
  }
  return [];
}

/**
 * studio publishing platform key → acceptable creative output variant keys, in
 * preference order. The engine posts the size that fits each platform; videos
 * and untagged/legacy images always pass through unchanged.
 */
const OUTPUT_KEYS_BY_PLATFORM: Record<string, string[]> = {
  facebook: ["facebook_post"],
  instagram: ["instagram_post", "instagram_story"],
  linkedin: ["linkedin_post"],
  x: ["facebook_post", "instagram_post"],
  pinterest: ["pinterest_pin"],
  whatsapp: ["whatsapp_status"],
  youtube_shorts: [],
};

/**
 * Pick the platform-appropriate image variant from a multi-format creative group
 * so we never post all six sizes at once. Falls back to the master (or first
 * image) when no exact match exists; videos always pass through.
 */
function selectAssetsForPlatform(platform: string, assets: PublishAsset[]): PublishAsset[] {
  const videos = assets.filter((a) => a.type === "video");
  const images = assets.filter((a) => a.type !== "video");
  const platformOf = (a: PublishAsset) =>
    (a.metadata as { platform?: string } | null)?.platform;
  const tagged = images.filter((a) => platformOf(a));
  // Backward compatible: no variant-tagged images → publish exactly as before.
  if (!tagged.length) return assets;

  const wanted = OUTPUT_KEYS_BY_PLATFORM[platform] ?? [];
  let picked: PublishAsset[] = [];
  for (const key of wanted) {
    const match = images.filter((a) => platformOf(a) === key);
    if (match.length) {
      picked = match;
      break;
    }
  }
  if (!picked.length) {
    const master = images.find((a) => (a.metadata as { is_master?: boolean } | null)?.is_master);
    picked = master ? [master] : images.slice(0, 1);
  }
  return [...picked, ...videos];
}

function buildContext(
  postId: string,
  platform: string,
  variants: Variant[],
  trackedUrl: string | null,
  assets: PublishAsset[],
  title: string,
): PublishContext {
  const variant =
    variants.find((v) => v.channel === platform) ??
    variants.find((v) => v.channel === "all") ??
    variants[0];
  const platformAssets = selectAssetsForPlatform(platform, assets);
  return {
    postId,
    platform,
    title,
    text: variant?.body ?? "",
    hashtags: resolveHashtags(platform, variant, platformAssets),
    trackedUrl,
    assets: platformAssets,
  };
}

async function upsertTarget(
  supabase: DB,
  postId: string,
  platform: string,
  patch: Record<string, unknown>,
): Promise<void> {
  const { error } = await supabase
    .from("studio_publish_targets")
    .upsert({ post_id: postId, platform, ...patch }, { onConflict: "post_id,platform" });
  if (error) throw new Error(error.message);
}

async function logRow(
  supabase: DB,
  postId: string,
  platform: string,
  status: string,
  detail: Record<string, unknown>,
  actor: string | null,
): Promise<void> {
  await supabase.from("studio_publish_log").insert({
    post_id: postId,
    action: "publish",
    platform,
    status,
    actor,
    detail,
  });
}

/**
 * Publish (or prepare) a single platform target. Used by the full-post run and
 * by single-target retry. Returns the outcome and updates the ledger + log.
 */
async function publishTarget(
  supabase: DB,
  ctx: PublishContext,
  trackedUrl: string | null,
  actor: string | null,
  contexts: ConnCtxMap,
): Promise<TargetOutcome> {
  const adapter = resolveAdapter(ctx.platform);
  const meta = platformMeta(ctx.platform);
  const autoCapable = meta.autoCapable && !!adapter;
  const { configured, autoEnabled, creds } = resolveConfig(ctx.platform, contexts);
  const mode: TargetMode = autoCapable && configured && autoEnabled ? "auto" : "manual";

  const base = {
    mode,
    tracked_url: trackedUrl,
    payload: { text: ctx.text, hashtags: ctx.hashtags, assets: ctx.assets.map((a) => a.id) },
    scheduled_at: null,
  };

  if (mode === "manual") {
    await upsertTarget(supabase, ctx.postId, ctx.platform, {
      ...base,
      status: "manual_ready",
      error: null,
    });
    await logRow(supabase, ctx.postId, ctx.platform, "manual_ready", { mode }, actor);
    return { platform: ctx.platform, mode, status: "manual_ready" };
  }

  // AUTO — attempt the official API publish.
  await upsertTarget(supabase, ctx.postId, ctx.platform, {
    ...base,
    status: "publishing",
    last_attempt_at: new Date().toISOString(),
  });
  try {
    const result = await runWithCreds(creds, () => adapter!.publish(ctx));
    await upsertTarget(supabase, ctx.postId, ctx.platform, {
      status: "published",
      platform_post_id: result.platformPostId,
      permalink: result.permalink ?? null,
      error: null,
    });
    await logRow(
      supabase,
      ctx.postId,
      ctx.platform,
      "published",
      { mode, platform_post_id: result.platformPostId, permalink: result.permalink ?? null },
      actor,
    );
    return {
      platform: ctx.platform,
      mode,
      status: "published",
      platformPostId: result.platformPostId,
      permalink: result.permalink ?? null,
    };
  } catch (e) {
    const message = (e as Error).message?.slice(0, 1000) ?? "Unknown error";
    // Increment attempts.
    const { data: cur } = await supabase
      .from("studio_publish_targets")
      .select("attempts")
      .eq("post_id", ctx.postId)
      .eq("platform", ctx.platform)
      .maybeSingle();
    const attempts = ((cur?.attempts as number) ?? 0) + 1;
    await upsertTarget(supabase, ctx.postId, ctx.platform, {
      status: "failed",
      error: message,
      attempts,
      last_attempt_at: new Date().toISOString(),
    });
    await logRow(supabase, ctx.postId, ctx.platform, "failed", { mode, error: message }, actor);
    return { platform: ctx.platform, mode, status: "failed", error: message };
  }
}

/** Run publishing for an entire post across all its selected platforms. */
export async function runPublishForPost(
  supabase: DB,
  postId: string,
  actor: string | null,
): Promise<PublishSummary> {
  const { data: post, error } = await supabase
    .from("studio_posts")
    .select(
      "id, title, status, platforms, variants, asset_ids, destination_url, utm_source, utm_medium, utm_campaign, utm_content",
    )
    .eq("id", postId)
    .single();
  if (error) throw new Error(error.message);

  const platforms: string[] = post.platforms ?? [];
  if (!platforms.length) throw new Error("No platforms selected for this post.");

  const variants: Variant[] = Array.isArray(post.variants) ? (post.variants as Variant[]) : [];
  const trackedUrl = buildTrackedUrl(post);
  const assets = await signAssets(supabase, post.asset_ids ?? []);
  const contexts = await loadConnectionContexts();

  const outcomes: TargetOutcome[] = [];
  for (const platform of platforms) {
    const ctx = buildContext(postId, platform, variants, trackedUrl, assets, post.title);
    // Instagram needs media; route to manual when none is linked.
    if (platform === "instagram" && assets.length === 0) {
      await upsertTarget(supabase, postId, platform, {
        mode: "manual",
        status: "manual_ready",
        tracked_url: trackedUrl,
        error: "Instagram requires an image or video — manual posting needed.",
        payload: { text: ctx.text, hashtags: ctx.hashtags, assets: [] },
      });
      await logRow(supabase, postId, platform, "manual_ready", { reason: "no_media" }, actor);
      outcomes.push({ platform, mode: "manual", status: "manual_ready" });
      continue;
    }
    if (platform === "youtube_shorts" && !assets.some((a) => a.type === "video")) {
      await upsertTarget(supabase, postId, platform, {
        mode: "manual",
        status: "manual_ready",
        tracked_url: trackedUrl,
        error: "YouTube requires a video — manual posting needed.",
        payload: { text: ctx.text, hashtags: ctx.hashtags, assets: assets.map((a) => a.id) },
      });
      await logRow(supabase, postId, platform, "manual_ready", { reason: "no_video" }, actor);
      outcomes.push({ platform, mode: "manual", status: "manual_ready" });
      continue;
    }
    outcomes.push(await publishTarget(supabase, ctx, trackedUrl, actor, contexts));
  }

  // Decide overall post status from the platform ledger. A post is only fully
  // published when every platform is either auto-published or manually marked
  // done. Failed or manual-ready targets must stay visible as action needed.
  const postStatus = derivePostStatus(outcomes);

  await supabase
    .from("studio_posts")
    .update({ status: postStatus, updated_at: new Date().toISOString() })
    .eq("id", postId);

  await supabase.from("studio_publish_log").insert({
    post_id: postId,
    action: postStatus === "failed" ? "publish_failed" : postStatus === "partial" ? "publish_partial" : "published",
    status: postStatus === "failed" ? "error" : postStatus === "partial" ? "warning" : "ok",
    actor,
    detail: { targets: outcomes },
  });

  return { postId, postStatus, targets: outcomes };
}

/** Retry a single failed automatic target. */
export async function retryTarget(
  supabase: DB,
  targetId: string,
  actor: string | null,
): Promise<TargetOutcome> {
  const { data: target, error } = await supabase
    .from("studio_publish_targets")
    .select("id, post_id, platform, tracked_url")
    .eq("id", targetId)
    .single();
  if (error) throw new Error(error.message);

  const { data: post, error: pErr } = await supabase
    .from("studio_posts")
    .select("id, title, variants, asset_ids, destination_url, utm_source, utm_medium, utm_campaign, utm_content")
    .eq("id", target.post_id)
    .single();
  if (pErr) throw new Error(pErr.message);

  const variants: Variant[] = Array.isArray(post.variants) ? (post.variants as Variant[]) : [];
  const trackedUrl = buildTrackedUrl(post);
  const assets = await signAssets(supabase, post.asset_ids ?? []);
  const ctx = buildContext(target.post_id, target.platform, variants, trackedUrl, assets, post.title);
  const contexts = await loadConnectionContexts();

  const outcome = await publishTarget(supabase, ctx, trackedUrl, actor, contexts);

  const { data: remaining } = await supabase
    .from("studio_publish_targets")
    .select("status, mode")
    .eq("post_id", target.post_id);
  const postStatus = derivePostStatus((remaining ?? []) as Array<Pick<TargetOutcome, "status" | "mode">>);
  await supabase
    .from("studio_posts")
    .update({ status: postStatus, updated_at: new Date().toISOString() })
    .eq("id", target.post_id);

  return outcome;
}
