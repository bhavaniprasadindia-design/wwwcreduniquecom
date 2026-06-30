import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import { loadBrandProfile } from "./brand.functions";
import { buildCreativePrompt, platformByValue } from "./brand";

type StudioSupabase = SupabaseClient<Database>;

/**
 * Creative Studio — credit-light, on-demand.
 *
 * Generates on-brand CredUnique creatives with a single Lovable AI image call
 * (only when an admin clicks), or records externally-uploaded assets
 * (Canva exports, MP4/MOV videos). Every asset can be previewed, downloaded,
 * replaced and (for AI assets) regenerated.
 *
 * Assets are permanently linked into the marketing package chain:
 *   Trend → Content (post) → Creatives (assets) → Campaign → Published.
 * The link is held on `studio_assets.post_id` AND mirrored onto
 * `studio_posts.asset_ids` so the publishing module sees the full package.
 *
 * AI generation produces images. Short marketing videos are supported through
 * upload (MP4 / MOV) — there is no runtime video model.
 */

const STORAGE_BUCKET = "studio-assets";

export const CREATIVE_TYPES = [
  { value: "social_image", label: "Social media image", defaultAspect: "square" },
  { value: "carousel", label: "Carousel slide", defaultAspect: "square" },
  { value: "infographic", label: "Infographic", defaultAspect: "portrait" },
  { value: "educational", label: "Educational creative", defaultAspect: "square" },
  { value: "promotional", label: "Promotional creative", defaultAspect: "square" },
  { value: "festival", label: "Festival creative", defaultAspect: "square" },
  { value: "youtube_thumbnail", label: "YouTube thumbnail", defaultAspect: "landscape" },
] as const;

export const CREATIVE_ASPECTS = [
  { value: "square", label: "Square 1:1", size: "1024x1024", width: 1024, height: 1024 },
  { value: "portrait", label: "Portrait 4:5", size: "1024x1536", width: 1024, height: 1536 },
  { value: "landscape", label: "Landscape 16:9", size: "1536x1024", width: 1536, height: 1024 },
] as const;

type CreativeType = (typeof CREATIVE_TYPES)[number]["value"];
type AspectValue = (typeof CREATIVE_ASPECTS)[number]["value"];

const CREATIVE_TYPE_VALUES = CREATIVE_TYPES.map((c) => c.value) as [CreativeType, ...CreativeType[]];
const ASPECT_VALUES = CREATIVE_ASPECTS.map((a) => a.value) as [AspectValue, ...AspectValue[]];

const TYPE_LABEL: Record<string, string> = Object.fromEntries(
  CREATIVE_TYPES.map((c) => [c.value, c.label]),
);

export interface CreativeAsset {
  id: string;
  asset_type: string;
  creative_type: string | null;
  source: string;
  storage_path: string;
  mime_type: string | null;
  width: number | null;
  height: number | null;
  size_bytes: number | null;
  aspect: string | null;
  prompt: string | null;
  title: string | null;
  original_name: string | null;
  post_id: string | null;
  created_at: string;
}

const ASSET_SELECT =
  "id, asset_type, creative_type, source, storage_path, mime_type, width, height, size_bytes, aspect, prompt, title, original_name, post_id, created_at";

async function assertAdmin(supabase: StudioSupabase, userId: string) {
  const { data: isAdmin, error } = await supabase.rpc("has_role", {
    _user_id: userId,
    _role: "admin",
  });
  if (error) throw new Error(error.message);
  if (!isAdmin) throw new Error("Forbidden: admin role required.");
}

/** Keep studio_posts.asset_ids in sync with the canonical asset.post_id link. */
async function addAssetToPost(
  supabase: StudioSupabase,
  postId: string,
  assetId: string,
) {
  const { data: post } = await supabase
    .from("studio_posts")
    .select("asset_ids")
    .eq("id", postId)
    .single();
  const current: string[] = Array.isArray(post?.asset_ids) ? post.asset_ids : [];
  if (!current.includes(assetId)) {
    await supabase
      .from("studio_posts")
      .update({ asset_ids: [...current, assetId], updated_at: new Date().toISOString() })
      .eq("id", postId);
  }
}

async function removeAssetFromPost(
  supabase: StudioSupabase,
  postId: string,
  assetId: string,
) {
  const { data: post } = await supabase
    .from("studio_posts")
    .select("asset_ids")
    .eq("id", postId)
    .single();
  const current: string[] = Array.isArray(post?.asset_ids) ? post.asset_ids : [];
  if (current.includes(assetId)) {
    await supabase
      .from("studio_posts")
      .update({
        asset_ids: current.filter((id) => id !== assetId),
        updated_at: new Date().toISOString(),
      })
      .eq("id", postId);
  }
}

const GenerateInput = z.object({
  creative_type: z.enum(CREATIVE_TYPE_VALUES),
  prompt: z.string().trim().min(3, "Describe the creative you want.").max(800),
  aspect: z.enum(ASPECT_VALUES),
  loan_topic: z.string().trim().max(60).optional(),
  template: z.string().trim().max(60).optional(),
  platform: z.string().trim().max(60).optional(),
  post_id: z.string().uuid().optional(),
  replace_asset_id: z.string().uuid().optional(),
});

export const generateCreative = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => GenerateInput.parse(data))
  .handler(async ({ data, context }): Promise<CreativeAsset> => {
    const { supabase, userId } = context;
    await assertAdmin(supabase, userId);

    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("AI is not configured (missing LOVABLE_API_KEY).");

    // Brand lock: load the permanent CredUnique brand profile.
    const brand = await loadBrandProfile(supabase, userId);

    // Highest-priority rule: never let the AI invent the logo. The official
    // logo must exist before any creative can be generated.
    if (!brand.logo_path && !brand.logo_white_path) {
      throw new Error(
        "No official CredUnique logo is configured. Upload it in Settings → Brand Assets before generating creatives.",
      );
    }

    // Platform (if chosen) decides the aspect, respecting platform-safe formats.
    const platform = platformByValue(data.platform);
    const aspectValue = platform?.aspect ?? data.aspect;
    const aspect = CREATIVE_ASPECTS.find((a) => a.value === aspectValue) ?? CREATIVE_ASPECTS[0];

    // Light grounding in the brand-voice Knowledge Base.
    const { data: kb } = await supabase
      .from("studio_knowledge_base")
      .select("content")
      .eq("is_active", true)
      .eq("entry_type", "brand_voice")
      .limit(3);
    const brandVoice = (kb ?? []).map((e) => e.content).join(" ").slice(0, 600);

    const { applyBrandLogo } = await import("./creative/overlay.server");
    const { reviewCreative } = await import("./creative/review.server");

    // Generate one finished (logo-composited) creative for a given prompt.
    const generateOne = async (promptText: string): Promise<Uint8Array> => {
      let res: Response;
      try {
        res = await fetch("https://ai.gateway.lovable.dev/v1/images/generations", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "openai/gpt-image-2",
            prompt: promptText,
            size: aspect.size,
            quality: "low",
            n: 1,
          }),
        });
      } catch (e) {
        throw new Error(`AI request failed: ${(e as Error).message}`);
      }

      if (res.status === 429)
        throw new Error("AI is rate-limited right now. Please try again in a moment.");
      if (res.status === 402)
        throw new Error("AI credits are exhausted. Add credits to continue.");
      if (!res.ok) {
        const body = await res.text().catch(() => "");
        throw new Error(`AI error ${res.status}: ${body.slice(0, 300)}`);
      }

      const payload = (await res.json()) as { data?: { b64_json?: string }[] };
      const b64 = payload.data?.[0]?.b64_json;
      if (!b64) throw new Error("The AI did not return an image. Try a clearer brief.");

      const rawBytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      // Brand lock: composite the OFFICIAL CredUnique logo into the top-left.
      return applyBrandLogo(rawBytes);
    };

    // Generate → senior art-director review → auto-regenerate once on failure,
    // then ship the best-scoring result.
    const MAX_ATTEMPTS = 2;
    let bytes: Uint8Array | null = null;
    let bestScore = -1;
    let feedback: string | undefined;

    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      const fullPrompt = buildCreativePrompt(brand, {
        brief: data.prompt,
        creativeTypeLabel: TYPE_LABEL[data.creative_type],
        loanTopic: data.loan_topic,
        template: data.template,
        platform: data.platform,
        brandVoiceContext: brandVoice || undefined,
        reviewFeedback: feedback,
      });

      const candidate = await generateOne(fullPrompt);
      const review = await reviewCreative(candidate, { brief: data.prompt });

      // Review unavailable (no key / model error): accept the first candidate.
      if (!review) {
        bytes = candidate;
        break;
      }
      if (review.score > bestScore) {
        bestScore = review.score;
        bytes = candidate;
      }
      // Passed the art-director check — ship it.
      if (review.pass) {
        bytes = candidate;
        break;
      }
      // Failed: feed the critique back so the next attempt fixes it.
      feedback = [review.corrections, review.issues.join("; ")]
        .filter(Boolean)
        .join(" — ")
        .slice(0, 600);
    }

    if (!bytes) throw new Error("The AI did not return an image. Try a clearer brief.");

    const path = `creatives/${userId}/${crypto.randomUUID()}.png`;

    const { error: upErr } = await supabase.storage
      .from(STORAGE_BUCKET)
      .upload(path, bytes, { contentType: "image/png", upsert: false });
    if (upErr) throw new Error(`Upload failed: ${upErr.message}`);

    // Regenerate: replace an existing AI asset in place (keep its post link).
    if (data.replace_asset_id) {
      const { data: existing } = await supabase
        .from("studio_assets")
        .select("storage_path, post_id")
        .eq("id", data.replace_asset_id)
        .single();
      if (existing?.storage_path) {
        await supabase.storage.from(STORAGE_BUCKET).remove([existing.storage_path]);
      }
      const { data: updated, error: updErr } = await supabase
        .from("studio_assets")
        .update({
          storage_path: path,
          mime_type: "image/png",
          width: aspect.width,
          height: aspect.height,
          size_bytes: bytes.byteLength,
          aspect: data.aspect,
          creative_type: data.creative_type,
          prompt: data.prompt,
          source: "ai",
          asset_type: "image",
        })
        .eq("id", data.replace_asset_id)
        .select(ASSET_SELECT)
        .single();
      if (updErr) throw new Error(updErr.message);
      return updated as CreativeAsset;
    }

    const { data: inserted, error: insErr } = await supabase
      .from("studio_assets")
      .insert({
        asset_type: "image",
        creative_type: data.creative_type,
        source: "ai",
        storage_path: path,
        mime_type: "image/png",
        width: aspect.width,
        height: aspect.height,
        size_bytes: bytes.byteLength,
        aspect: data.aspect,
        prompt: data.prompt,
        title: `${TYPE_LABEL[data.creative_type]} — ${data.prompt.slice(0, 60)}`,
        post_id: data.post_id ?? null,
        created_by: userId,
      })
      .select(ASSET_SELECT)
      .single();
    if (insErr) throw new Error(insErr.message);

    if (data.post_id) await addAssetToPost(supabase, data.post_id, inserted.id);

    return inserted as CreativeAsset;
  });

const RecordUploadInput = z.object({
  storage_path: z.string().trim().min(1).max(500),
  mime_type: z.string().trim().max(120),
  original_name: z.string().trim().max(255),
  size_bytes: z.number().int().nonnegative().optional(),
  asset_type: z.enum(["image", "video"]),
  post_id: z.string().uuid().optional(),
  replace_asset_id: z.string().uuid().optional(),
});

export const recordUploadedAsset = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => RecordUploadInput.parse(data))
  .handler(async ({ data, context }): Promise<CreativeAsset> => {
    const { supabase, userId } = context;
    await assertAdmin(supabase, userId);

    if (data.replace_asset_id) {
      const { data: existing } = await supabase
        .from("studio_assets")
        .select("storage_path")
        .eq("id", data.replace_asset_id)
        .single();
      if (existing?.storage_path && existing.storage_path !== data.storage_path) {
        await supabase.storage.from(STORAGE_BUCKET).remove([existing.storage_path]);
      }
      const { data: updated, error: updErr } = await supabase
        .from("studio_assets")
        .update({
          storage_path: data.storage_path,
          mime_type: data.mime_type,
          asset_type: data.asset_type,
          size_bytes: data.size_bytes ?? null,
          original_name: data.original_name,
          source: "upload",
        })
        .eq("id", data.replace_asset_id)
        .select(ASSET_SELECT)
        .single();
      if (updErr) throw new Error(updErr.message);
      return updated as CreativeAsset;
    }

    const { data: inserted, error: insErr } = await supabase
      .from("studio_assets")
      .insert({
        asset_type: data.asset_type,
        creative_type: null,
        source: "upload",
        storage_path: data.storage_path,
        mime_type: data.mime_type,
        size_bytes: data.size_bytes ?? null,
        original_name: data.original_name,
        title: data.original_name,
        post_id: data.post_id ?? null,
        created_by: userId,
      })
      .select(ASSET_SELECT)
      .single();
    if (insErr) throw new Error(insErr.message);

    if (data.post_id) await addAssetToPost(supabase, data.post_id, inserted.id);

    return inserted as CreativeAsset;
  });

export const setAssetPost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        asset_id: z.string().uuid(),
        post_id: z.string().uuid().nullable(),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await assertAdmin(supabase, userId);

    const { data: asset } = await supabase
      .from("studio_assets")
      .select("post_id")
      .eq("id", data.asset_id)
      .single();
    const prevPost = asset?.post_id ?? null;

    if (prevPost && prevPost !== data.post_id) {
      await removeAssetFromPost(supabase, prevPost, data.asset_id);
    }

    const { error } = await supabase
      .from("studio_assets")
      .update({ post_id: data.post_id })
      .eq("id", data.asset_id);
    if (error) throw new Error(error.message);

    if (data.post_id) await addAssetToPost(supabase, data.post_id, data.asset_id);

    return { ok: true };
  });

export const deleteCreativeAsset = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ asset_id: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await assertAdmin(supabase, userId);

    const { data: asset } = await supabase
      .from("studio_assets")
      .select("storage_path, post_id")
      .eq("id", data.asset_id)
      .single();

    if (asset?.post_id) await removeAssetFromPost(supabase, asset.post_id, data.asset_id);
    if (asset?.storage_path) {
      await supabase.storage.from(STORAGE_BUCKET).remove([asset.storage_path]);
    }

    const { error } = await supabase.from("studio_assets").delete().eq("id", data.asset_id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
