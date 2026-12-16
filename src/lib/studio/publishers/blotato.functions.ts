/**
 * Client-callable server functions for the Blotato publishing integration.
 *
 * The actual publish call lives in `blotato.server.ts` and is currently a
 * clearly-marked stub — see that file for the TODO block. These wrappers
 * exist so the UI can (a) know whether Blotato is connected, and (b) mark
 * assets as scheduled / published / failed as the real integration lands.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";

export const getBlotatoStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const { isBlotatoConfigured } = await import("./blotato.server");
    return { configured: isBlotatoConfigured() };
  });

/**
 * List the social accounts the owner has connected inside Blotato's own
 * dashboard. The UI uses this to show real account labels (fullname /
 * @username / platform) so a creative can be mapped to a specific
 * connected account instead of having someone paste raw IDs.
 */
export const listBlotatoAccountsFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    await assertAdmin(supabase as never, userId);
    const { isBlotatoConfigured, listBlotatoAccounts, listBlotatoSubaccounts } = await import(
      "./blotato.server"
    );
    if (!isBlotatoConfigured()) return { configured: false as const, accounts: [] };
    const accounts = await listBlotatoAccounts();
    // Facebook Pages / LinkedIn Company Pages are *subaccounts* in Blotato and
    // never appear in the top-level account list — which is why "Facebook
    // Business" and "LinkedIn Business" were missing from the Prasara target
    // list. Attach them so the UI can list every real destination.
    const withPages = await Promise.all(
      accounts.map(async (a) => {
        if (a.platform !== "facebook" && a.platform !== "linkedin") return { ...a, pages: [] };
        try {
          const subs = await listBlotatoSubaccounts(a.id);
          return { ...a, pages: subs.map((s) => ({ id: s.id, name: s.name })) };
        } catch {
          return { ...a, pages: [] };
        }
      }),
    );
    return { configured: true as const, accounts: withPages };
  });


async function assertAdmin(supabase: {
  rpc: (fn: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }>;
}, userId: string) {
  const { data, error } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (error) throw new Error("Failed to verify admin role.");
  if (!data) throw new Error("Admins only.");
}

function asJson(value: Record<string, unknown>): { [key: string]: Json | undefined } {
  return JSON.parse(JSON.stringify(value)) as { [key: string]: Json | undefined };
}

/**
 * Publish a single asset now, or schedule it for a future time. When Blotato
 * is not yet connected this returns a clear error and marks the asset as
 * `failed` with the reason so the UI stays honest.
 */
export const publishAssetToBlotato = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        asset_id: z.string().uuid(),
        scheduled_at: z.string().datetime().nullable().optional(),
        target_account_ids: z.array(z.string().min(1)).default([]),
        // Per-publish-action language choice. Defaults to English so every
        // existing call site (including old clients) keeps its current
        // behavior. When 'te', the caption text is sourced from
        // pkg.captions_te instead of pkg.captions — everything else
        // (image, hashtags, target account, scheduling) is unchanged.
        language: z.enum(["en", "te"]).default("en"),
        // Republish safety: when this creative still has a submission we have
        // never confirmed with Blotato, publishing again risks double-posting
        // something that is already live. The caller must explicitly
        // acknowledge that risk.
        acknowledge_unconfirmed: z.boolean().default(false),

      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await assertAdmin(supabase as never, userId);

    const { publishToBlotato, isBlotatoConfigured, BlotatoPublishFailure, listBlotatoAccounts } = await import("./blotato.server");

    if (!isBlotatoConfigured()) {
      const msg = "Blotato is not connected yet. Add BLOTATO_API_KEY in Settings.";
      await supabase
        .from("studio_assets")
        .update({ publish_status: "failed", publish_error: msg })
        .eq("id", data.asset_id);
      throw new Error(msg);
    }

    // Fetch asset for URL + title + caption (kept minimal — real caption
    // resolution happens once the endpoint shape is confirmed).
    const { data: asset, error: readErr } = await supabase
      .from("studio_assets")
      .select("id, post_id, storage_path, mime_type, title, review_status, metadata")
      .eq("id", data.asset_id)
      .maybeSingle();
    if (readErr) throw new Error(readErr.message);
    if (!asset) throw new Error("Asset not found.");
    if ((asset as { review_status?: string }).review_status !== "approved") {
      throw new Error("Only approved creatives can be published.");
    }

    // Republish safety (Step 6). An earlier submission for this creative that
    // Blotato has never confirmed may already be live — block the repeat
    // unless the operator explicitly acknowledged the risk. Already-confirmed
    // creatives (published / failed) are unaffected.
    if (!data.acknowledge_unconfirmed) {
      const { hasUnconfirmedSubmission } = await import("./reconcile.server");
      let unconfirmed = false;
      try {
        unconfirmed = await hasUnconfirmedSubmission(supabase as never, data.asset_id);
      } catch {
        unconfirmed = false; // never block publishing because a check failed
      }
      if (unconfirmed) {
        throw new Error(
          "UNCONFIRMED_PUBLISH: This creative has an earlier submission that Blotato hasn't confirmed yet — it may already be live. Run a status check first, or confirm the republish explicitly.",
        );
      }
    }


    const nowMs = Date.now();
    const scheduledMs = data.scheduled_at ? new Date(data.scheduled_at).getTime() : NaN;
    if (data.scheduled_at && (!Number.isFinite(scheduledMs) || scheduledMs <= nowMs)) {
      throw new Error("Schedule time must be in the future.");
    }
    // Blotato itself supports scheduling many months out. Supabase signed URLs
    // accept arbitrary TTLs, so we mint a signed URL that stays valid until
    // ~24h after the scheduled fire time, capped at 270 days (~9 months) to
    // match our current Blotato plan tier.
    const MAX_SCHEDULE_MS = 270 * 24 * 60 * 60 * 1000;
    const signedUrlTtlSeconds = data.scheduled_at
      ? Math.min(
          Math.max(Math.ceil((scheduledMs - nowMs) / 1000) + 24 * 60 * 60, 60 * 60),
          Math.ceil(MAX_SCHEDULE_MS / 1000) + 24 * 60 * 60,
        )
      : 60 * 60;
    if (data.scheduled_at && scheduledMs - nowMs > MAX_SCHEDULE_MS) {
      throw new Error(
        "Schedule at most 9 months (270 days) in advance.",
      );
    }
    const { data: signed, error: signErr } = await supabase.storage
      .from("studio-assets")
      .createSignedUrl((asset as { storage_path: string }).storage_path, signedUrlTtlSeconds);
    if (signErr || !signed?.signedUrl) throw new Error(signErr?.message ?? "Failed to sign asset URL.");

    // Resolve the real, platform-native caption + hashtags from the asset's
    // publishing_package. Falling back to `title` (a raw brief snippet) has
    // caused live posts to go out with internal text — never do that.
    const { captionFor } = await import("@/lib/studio/creative/formats");
    const { PLATFORM_ACCOUNTS } = await import("@/lib/studio/creative/handles");
    const metadata = (asset as { metadata: unknown }).metadata as
      | {
          publishing_package?: Parameters<typeof captionFor>[0];
          account_key?: string | null;
          platform?: string | null;
        }
      | null;
    const pkg = metadata?.publishing_package ?? null;
    // Strip `_v1`/`_v2` variation suffixes so PLATFORM_ACCOUNTS lookup and
    // the Facebook Personal guard below match cloned per-variation keys.
    const rawAccountKey = metadata?.account_key ?? null;
    const accountKey = rawAccountKey ? rawAccountKey.replace(/_v\d+$/, "") : null;
    const acct = accountKey ? PLATFORM_ACCOUNTS.find((a) => a.key === accountKey) : undefined;
    const captionKey = acct?.hashtagKey ?? metadata?.platform ?? "";
    const formatToBlotatoPlatform: Record<string, string | null> = {
      instagram_post: "instagram",
      instagram_story: "instagram",
      facebook_post: "facebook",
      linkedin_post: "linkedin",
      x_post: "twitter",
      youtube_thumbnail: "youtube",
      pinterest_pin: "pinterest",
      whatsapp_square: null,
      whatsapp_vertical: null,
      whatsapp_status: null,
      website_hero: null,
    };
    const intendedFormat = acct?.format ?? metadata?.platform ?? null;
    const intendedPlatform = typeof intendedFormat === "string" && intendedFormat.trim()
      ? formatToBlotatoPlatform[intendedFormat.trim()] ?? null
      : null;
    if (!intendedPlatform) {
      throw new Error("This creative does not have an automatic publishing platform. Publish it manually or regenerate it for Facebook, Instagram, LinkedIn, or X.");
    }
    // Facebook Personal profiles cannot be posted to by any third-party API
    // (Meta removed `publish_actions` in 2018). Without this guard, the
    // platform-locked scorer picks the only connected `facebook` account —
    // which is the Page — and the Page ends up receiving both the Page
    // creative AND the Personal creative back-to-back. Refuse the publish
    // and tell the operator to handle FB Personal via the Excel export.
    if (accountKey === "facebook_personal") {
      throw new Error(
        "Facebook Personal profiles cannot be auto-published (Meta platform restriction). Use the Excel batch export to post this creative manually to your personal profile.",
      );
    }
    const liveAccounts = await listBlotatoAccounts();
    const allowedTargetIds = data.target_account_ids.filter((id) => {
      const account = liveAccounts.find((a) => a.id === id);
      return account?.platform === intendedPlatform;
    });
    if (allowedTargetIds.length !== 1) {
      throw new Error(
        allowedTargetIds.length === 0
          ? `No ${intendedPlatform} account was selected for this ${captionKey || "platform"} creative.`
          : `This creative can publish to only one ${intendedPlatform} account. Review the destination and try again.`,
      );
    }
    const samePlatformAccounts = liveAccounts.filter((account) => account.platform === intendedPlatform);
    if (acct && samePlatformAccounts.length > 1) {
      const scoreAccount = (account: { fullname: string | null; username: string | null }) => {
        const haystack = `${account.fullname ?? ""} ${account.username ?? ""}`.toLowerCase();
        const strongTokens = new Set<string>();
        const weakTokens = new Set<string>();
        for (const token of acct.defaultValue.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length >= 4)) {
          strongTokens.add(token);
        }
        if (acct.accountType === "Business") {
          strongTokens.add("credunique");
          weakTokens.add("company");
          weakTokens.add("business");
          weakTokens.add("page");
        } else {
          strongTokens.add("bhavani");
          strongTokens.add("prasad");
          weakTokens.add("personal");
        }
        let score = 0;
        for (const token of strongTokens) if (haystack.includes(token)) score += 10;
        for (const token of weakTokens) if (haystack.includes(token)) score += 2;
        return score;
      };
      const scored = samePlatformAccounts
        .map((account) => ({ account, score: scoreAccount(account) }))
        .sort((a, b) => b.score - a.score);
      const selectedScore = scored.find((entry) => entry.account.id === allowedTargetIds[0])?.score ?? 0;
      const topScore = scored[0]?.score ?? 0;
      const topScoreCount = scored.filter((entry) => entry.score === topScore).length;
      if (selectedScore === 0 || selectedScore < topScore || topScoreCount > 1) {
        throw new Error(
          `Selected ${intendedPlatform} account does not clearly match this ${acct.accountLabel} creative. Review the destination and try again.`,
        );
      }
    }
    const useTelugu = data.language === "te";
    const teCaptions = (pkg as { captions_te?: Record<string, string> } | null)?.captions_te;
    const teFor = (key: string) => (teCaptions?.[key] ?? "").trim();
    if (useTelugu && !teFor(captionKey)) {
      throw new Error(
        `No Telugu caption is available for this ${captionKey || "platform"} creative. Regenerate the package or publish in English.`,
      );
    }
    let resolved = (useTelugu ? teFor(captionKey) : captionFor(pkg, captionKey).trim());
    const hashtagList = (pkg?.hashtags?.[captionKey] ?? []) as string[];
    if (!resolved) {
      const { logStudioFailure } = await import("@/lib/studio/ai-gateway.server");
      logStudioFailure(
        "publishers",
        "publishAssetToBlotato:caption-fallback",
        new Error("No publishing_package caption resolved; using safe default."),
        { asset_id: data.asset_id, captionKey, accountKey, platform: metadata?.platform ?? null, language: data.language },
      );
      resolved = "New from Credunique.";
    }
    const finalCaption = hashtagList.length
      ? `${resolved}\n\n${hashtagList.join(" ")}`
      : resolved;

    // Build per-Blotato-platform captions from the publishing_package so
    // LinkedIn, X, IG, and Facebook each get the tailored copy the AI already
    // generated (Pain / Solution / CTA per platform norms), instead of one
    // shared caption. Falls back to `finalCaption` when a target platform
    // has no distinct entry in the package.
    const CAPTION_KEY_BY_BLOTATO_PLATFORM = {
      twitter: "twitter",
      linkedin: "linkedin_post",
      facebook: "facebook_post",
      instagram: "instagram_post",
      threads: "instagram_post",
      bluesky: "twitter",
    } as const;
    const captionsByPlatform: Record<string, string> = {};
    for (const [blotatoPlatform, key] of Object.entries(CAPTION_KEY_BY_BLOTATO_PLATFORM)) {
      const text = useTelugu ? teFor(key) : captionFor(pkg, key).trim();
      if (!text) continue;
      const rawTags = (pkg?.hashtags?.[key] ?? []) as string[];
      // Defensive per-platform post-processing. Even though package.server.ts
      // caps hashtags via HASHTAG_RULES and clamps the X caption, older
      // publishing_packages persisted before those caps may still have >5 IG
      // tags or >280-char X strings. Enforce again here so a legacy asset
      // cannot trigger Blotato 422s at publish time.
      let tags = rawTags;
      if (blotatoPlatform === "instagram" || blotatoPlatform === "threads") {
        tags = rawTags.slice(0, 5);
      }
      let assembled = tags.length ? `${text}\n\n${tags.join(" ")}` : text;
      if (blotatoPlatform === "twitter" || blotatoPlatform === "bluesky") {
        // Hard 280-char cap for X (Bluesky = 300 but 280 is safe for both).
        const MAX_TWEET = 280;
        if (assembled.length > MAX_TWEET) {
          const cut = assembled.slice(0, MAX_TWEET - 1);
          const lastSpace = cut.lastIndexOf(" ");
          const stem = lastSpace > MAX_TWEET * 0.5 ? cut.slice(0, lastSpace) : cut;
          assembled = `${stem.replace(/[.,;:!?\-–—]+$/, "")}…`;
        }
      }
      captionsByPlatform[blotatoPlatform] = assembled;
    }

    try {
      const result = await publishToBlotato(
        {
          id: (asset as { id: string }).id,
          url: signed.signedUrl,
          mimeType: (asset as { mime_type: string | null }).mime_type ?? null,
          title: (asset as { title: string | null }).title ?? null,
          caption: finalCaption,
          captionsByPlatform,
        },
        allowedTargetIds,
        data.scheduled_at ?? null,
        { linkedinAsPage: accountKey === "linkedin_business" },
      );

      const patch = result.scheduled
        ? { publish_status: "scheduled", scheduled_at: result.scheduledAt ?? data.scheduled_at ?? null, publish_error: null }
        : { publish_status: "published", published_at: new Date().toISOString(), publish_error: null };
      // Blotato already accepted the submission by this point. If the DB
      // update fails, the asset would silently stay as "not_connected" while
      // the post is genuinely live — the exact bug from 2026-07-17. Retry
      // once, then log loudly via logStudioFailure so it's never invisible.
      const applyPatch = async () =>
        supabase.from("studio_assets").update(patch).eq("id", data.asset_id);
      let updErr = (await applyPatch()).error;
      if (updErr) {
        await new Promise((r) => setTimeout(r, 400));
        updErr = (await applyPatch()).error;
      }
      if (updErr) {
        const { logStudioFailure } = await import("@/lib/studio/ai-gateway.server");
        logStudioFailure(
          "publishers",
          "publishAssetToBlotato:status-update-failed",
          updErr as unknown as Error,
          {
            asset_id: data.asset_id,
            blotatoPostId: result.blotatoPostId,
            scheduled: result.scheduled,
            patch,
          },
        );
      }
      await supabase.from("studio_publish_log").insert({
        post_id: (asset as { post_id: string | null }).post_id,
        action: result.scheduled ? "blotato_schedule" : "blotato_publish",
        platform: null,
        status: "accepted",
        actor: userId,
        detail: asJson({
          asset_id: data.asset_id,
          target_account_ids: allowedTargetIds,
          intended_platform: intendedPlatform,
          scheduled_at: data.scheduled_at ?? null,
          blotatoPostId: result.blotatoPostId,
          outcomes: result.outcomes,
          diagnostics: result.raw ?? {},
        }),
      });
      // STEP 0 FIX — per-account fan-out failures used to be invisible.
      // `publishToBlotato` only throws when EVERY target account fails, so a
      // submission where one account was rejected (e.g. Instagram/X 422) and
      // another succeeded was logged as a single "accepted" row with the error
      // buried inside detail.outcomes. Blotato's dashboard therefore showed
      // 20+ 422s while studio_publish_log had 3 failure rows. Every failed
      // outcome now gets its OWN "failed" audit row.
      const failedOutcomes = (result.outcomes ?? []).filter((o) => !o.ok);
      if (failedOutcomes.length) {
        await supabase.from("studio_publish_log").insert(
          failedOutcomes.map((o) => ({
            post_id: (asset as { post_id: string | null }).post_id,
            action: result.scheduled ? "blotato_schedule" : "blotato_publish",
            platform: o.platform ?? null,
            status: "failed",
            actor: userId,
            detail: asJson({
              asset_id: data.asset_id,
              partial_failure: true,
              account_id: o.accountId,
              intended_platform: intendedPlatform,
              scheduled_at: data.scheduled_at ?? null,
              error: o.error ?? "Blotato rejected this account.",
              diagnostics: o.diagnostic ?? {},
            }),
          })),
        );
      }

      return {
        ok: true as const,
        blotatoPostId: result.blotatoPostId,
        scheduled: result.scheduled,
        scheduledAt: result.scheduledAt ?? null,
      };
    } catch (e) {
      const msg = (e as Error).message;
      const diagnostic = e instanceof BlotatoPublishFailure
        ? { outcomes: e.outcomes, diagnostics: e.raw }
        : { error_name: e instanceof Error ? e.name : typeof e };
      await supabase
        .from("studio_assets")
        .update({ publish_status: "failed", publish_error: msg })
        .eq("id", data.asset_id);
      await supabase.from("studio_publish_log").insert({
        post_id: (asset as { post_id: string | null }).post_id,
        action: data.scheduled_at ? "blotato_schedule" : "blotato_publish",
        platform: null,
        status: "failed",
        actor: userId,
        detail: asJson({
          asset_id: data.asset_id,
          target_account_ids: allowedTargetIds,
          requested_target_account_ids: data.target_account_ids,
          intended_platform: intendedPlatform,
          scheduled_at: data.scheduled_at ?? null,
          error: msg,
          ...diagnostic,
        }),
      });
      throw e;
    }
  });
