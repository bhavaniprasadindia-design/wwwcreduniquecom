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
    const { isBlotatoConfigured, listBlotatoAccounts } = await import("./blotato.server");
    if (!isBlotatoConfigured()) return { configured: false as const, accounts: [] };
    const accounts = await listBlotatoAccounts();
    return { configured: true as const, accounts };
  });

async function assertAdmin(supabase: {
  rpc: (fn: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }>;
}, userId: string) {
  const { data, error } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (error) throw new Error("Failed to verify admin role.");
  if (!data) throw new Error("Admins only.");
}

function asJson(value: unknown): Json {
  return JSON.parse(JSON.stringify(value)) as Json;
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
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await assertAdmin(supabase as never, userId);

    const { publishToBlotato, isBlotatoConfigured, BlotatoPublishFailure } = await import("./blotato.server");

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
      .select("id, post_id, storage_path, mime_type, title, review_status")
      .eq("id", data.asset_id)
      .maybeSingle();
    if (readErr) throw new Error(readErr.message);
    if (!asset) throw new Error("Asset not found.");
    if ((asset as { review_status?: string }).review_status !== "approved") {
      throw new Error("Only approved creatives can be published.");
    }

    const nowMs = Date.now();
    const scheduledMs = data.scheduled_at ? new Date(data.scheduled_at).getTime() : NaN;
    if (data.scheduled_at && (!Number.isFinite(scheduledMs) || scheduledMs <= nowMs)) {
      throw new Error("Schedule time must be in the future.");
    }
    const signedUrlTtlSeconds = data.scheduled_at
      ? Math.min(
          Math.max(Math.ceil((scheduledMs - nowMs) / 1000) + 24 * 60 * 60, 60 * 60),
          7 * 24 * 60 * 60,
        )
      : 60 * 60;
    if (data.scheduled_at && scheduledMs - nowMs > 6 * 24 * 60 * 60 * 1000) {
      throw new Error(
        "Schedule within 6 days or the private creative media link may expire before Blotato can fetch it.",
      );
    }

    const { data: signed, error: signErr } = await supabase.storage
      .from("studio-assets")
      .createSignedUrl((asset as { storage_path: string }).storage_path, signedUrlTtlSeconds);
    if (signErr || !signed?.signedUrl) throw new Error(signErr?.message ?? "Failed to sign asset URL.");

    try {
      const result = await publishToBlotato(
        {
          id: (asset as { id: string }).id,
          url: signed.signedUrl,
          mimeType: (asset as { mime_type: string | null }).mime_type ?? null,
          title: (asset as { title: string | null }).title ?? null,
        },
        data.target_account_ids,
        data.scheduled_at ?? null,
      );

      const patch = result.scheduled
        ? { publish_status: "scheduled", scheduled_at: result.scheduledAt ?? data.scheduled_at ?? null, publish_error: null }
        : { publish_status: "published", published_at: new Date().toISOString(), publish_error: null };
      await supabase.from("studio_assets").update(patch).eq("id", data.asset_id);
      await supabase.from("studio_publish_log").insert({
        post_id: (asset as { post_id: string | null }).post_id,
        action: result.scheduled ? "blotato_schedule" : "blotato_publish",
        platform: null,
        status: "accepted",
        actor: userId,
        detail: asJson({
          asset_id: data.asset_id,
          target_account_ids: data.target_account_ids,
          scheduled_at: data.scheduled_at ?? null,
          blotatoPostId: result.blotatoPostId,
          outcomes: result.outcomes,
          diagnostics: result.raw ?? {},
        }),
      });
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
          target_account_ids: data.target_account_ids,
          scheduled_at: data.scheduled_at ?? null,
          error: msg,
          ...diagnostic,
        }),
      });
      throw e;
    }
  });
