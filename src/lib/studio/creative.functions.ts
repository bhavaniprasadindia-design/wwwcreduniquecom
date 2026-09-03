import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import { loadBrandProfile } from "./brand.functions";
import { buildCreativePrompt, platformByValue } from "./brand";
import {
  DIRECTOR_MAX_ATTEMPTS,
  DIRECTOR_PASS_THRESHOLD,
  DIRECTOR_STATUS,
  type DirectorReport,
} from "./creative/report";
import {
  heroFormatForAspect,
  PLATFORM_OUTPUTS,
  PLATFORM_OUTPUT_VALUES,
  type HeroFormat,
  type PlatformOutput,
  type PublishingPackage,
} from "./creative/formats";
import type { HeroCopy } from "./creative/render.server";
import { objectiveByValue } from "./creative/objectives";
import {
  conceptByValue,
  buildConceptDirection,
  conceptMedium,
  CREATIVE_CONCEPTS,
} from "./creative/concepts";
import { modelForMedium } from "./creative/art-director.functions";
import { validateAiImage } from "./creative/image-validate";

/** Image models permitted for medium→model routing (allowlist-guarded). */
const ALLOWED_IMAGE_MODELS = new Set<string>([
  "openai/gpt-image-2",
  "openai/gpt-image-1-mini",
  "google/gemini-3-pro-image",
  "google/gemini-3.1-flash-lite-image",
  "google/gemini-3.1-flash-image",
  "google/gemini-2.5-flash-image",
]);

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
  { value: "social_image", label: "Image", defaultAspect: "square" },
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
  director_score: number | null;
  director_pass: boolean | null;
  director_status: string;
  director_report: DirectorReport | null;
  director_reviewed_at: string | null;
  review_status: "pending" | "approved" | "rejected";
  publish_status: "not_connected" | "ready" | "scheduled" | "published" | "failed";
  scheduled_at: string | null;
  published_at: string | null;
  publish_error: string | null;
  /** Last time the publish status was confirmed against Blotato (reconciliation). */
  publish_checked_at?: string | null;
  /** Real public URL of the live post, as reported by Blotato. */
  publish_public_url?: string | null;
  metadata: CreativeVariantMeta | null;
  /**
   * Platform variants that FAILED to render/upload during this generation run
   * (master is unaffected). Present only on the freshly-generated master
   * returned by `generateCreative` — never persisted. Surfaced in the UI with a
   * retry action so a partial run is never silently hidden from the operator.
   */
  failed_platforms?: string[];
}


/**
 * Stored on studio_assets.metadata. Groups platform variants produced from ONE
 * AI photo and remembers the source photo path so more platform sizes can be
 * rendered later with zero additional AI cost.
 */
export interface CreativeVariantMeta {
  variant_group?: string;
  is_master?: boolean;
  platform?: string | null;
  source_photo_path?: string | null;
  copy?: HeroCopy | null;
  /** One-click publishing package (title, caption, per-platform hashtags, SEO…). */
  publishing_package?: PublishingPackage | null;
  /** Founder personal-voice captions (first-person), keyed per platform. Legacy assets may hold a single string. */
  personal_caption?: Record<string, string> | string | null;
  /** Campaign grouping — a campaign contains many concepts, each concept many platform variants. */
  campaign_group?: string | null;
  campaign_name?: string | null;
  /** Creative-concept label (e.g. "Premium Corporate") for grouping & filenames. */
  concept?: string | null;
  /** Account-centric batch: which configured account (PLATFORM_ACCOUNTS.key) this image belongs to. */
  account_key?: string | null;
  /** Account display label ("Personal" | "Business" | "Square" | "Vertical" | "Status"). */
  account_label?: string | null;
  /** Network display name ("Facebook", "WhatsApp", …) for the account. */
  network?: string | null;
  /** Phase 3 — destination-aware naming. See GenerateInput.destination_kind/_key. */
  destination_kind?: "home_page" | "landing_page" | null;
  destination_key?: string | null;
  /** Phase 4 — which on-image content blocks were included at render time.
   * Drives the "With Content" / "Without Content" split in the Managing UI.
   * Missing = legacy assets, treated as With Content (defaults are all true). */
  include?: { headline: boolean; cta: boolean; address: boolean } | null;
  /**
   * Recorded when an admin uses "Manual approve" on a Director-held creative.
   * Presence of this object = the asset bypassed the automated Director gate
   * via human override, distinct from ones that passed the AI review cleanly.
   */
  manual_approval?: {
    reason: string;
    at: string;
    by: string | null;
    /** Director status the asset had immediately before the override. */
    prior_status?: string | null;
    /** Director score at the time of the override (may be null). */
    prior_score?: number | null;
  } | null;
}


const ASSET_SELECT =
  "id, asset_type, creative_type, source, storage_path, mime_type, width, height, size_bytes, aspect, prompt, title, original_name, post_id, created_at, director_score, director_pass, director_status, director_report, director_reviewed_at, review_status, publish_status, scheduled_at, published_at, publish_error, metadata";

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

interface CampaignContext {
  audience?: string;
  loanProduct?: string;
  offer?: string;
  objective?: string;
}

/**
 * Resolve the campaign brief context for a creative via its linked post, so the
 * Director can judge brief / audience / platform match — not just the prompt.
 */
async function loadCampaignContext(
  supabase: StudioSupabase,
  postId: string | undefined,
): Promise<CampaignContext> {
  if (!postId) return {};
  const { data: post } = await supabase
    .from("studio_posts")
    .select("campaign_id")
    .eq("id", postId)
    .single();
  const campaignId = post?.campaign_id;
  if (!campaignId) return {};
  const { data: campaign } = await supabase
    .from("studio_campaigns")
    .select("objective, inputs")
    .eq("id", campaignId)
    .single();
  if (!campaign) return {};
  const inputs = (campaign.inputs ?? {}) as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined);
  return {
    audience: str(inputs.audience),
    loanProduct: str(inputs.loanProduct),
    offer: str(inputs.offer),
    objective: str(campaign.objective),
  };
}

/**
 * Build a compact "lessons learned" note from the Director's recent verdicts so
 * future generations repeat what worked and avoid common failure reasons.
 */
async function loadDirectorLessons(supabase: StudioSupabase): Promise<string> {
  const { data } = await supabase
    .from("studio_assets")
    .select("director_status, director_report")
    .eq("source", "ai")
    .not("director_report", "is", null)
    .order("created_at", { ascending: false })
    .limit(20);
  if (!data || data.length === 0) return "";

  const wins: string[] = [];
  const fails: string[] = [];
  for (const row of data) {
    const report = row.director_report as unknown as DirectorReport | null;
    if (!report) continue;
    if (row.director_status === "held" || !report.pass) {
      for (const issue of report.issues ?? []) fails.push(issue);
    } else {
      for (const reason of report.reasons ?? []) wins.push(reason);
    }
  }

  const top = (arr: string[], n: number) => {
    const counts = new Map<string, number>();
    for (const s of arr) {
      const key = s.trim().toLowerCase().slice(0, 90);
      if (!key) continue;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, n)
      .map(([s]) => s);
  };

  const avoid = top(fails, 4);
  const keep = top(wins, 3);
  const parts: string[] = [];
  if (avoid.length) parts.push(`Avoid these recurring problems: ${avoid.join("; ")}.`);
  if (keep.length) parts.push(`Keep doing what works: ${keep.join("; ")}.`);
  return parts.join(" ").slice(0, 600);
}

const GenerateInput = z.object({
  creative_type: z.enum(CREATIVE_TYPE_VALUES),
  prompt: z.string().trim().min(3, "Describe the creative you want.").max(800),
  aspect: z.enum(ASPECT_VALUES),
  loan_topic: z.string().trim().max(60).optional(),
  /** Business objective the creative serves (partner recruitment, hiring, etc.). */
  objective: z.string().trim().max(60).optional(),
  template: z.string().trim().max(60).optional(),
  platform: z.string().trim().max(60).optional(),
  /**
   * Multi-platform generation: render EVERY selected platform variant from ONE
   * AI photo (zero extra AI cost). When provided, the first value is the master.
   */
  platforms: z.array(z.enum(PLATFORM_OUTPUT_VALUES as [string, ...string[]])).max(10).optional(),
  /** Creative-concept value (concepts.ts) — steers photo art-direction & copy mood. */
  concept: z.string().trim().max(60).optional(),
  /** Human concept label (e.g. "Premium Corporate") stored for grouping & filenames. */
  concept_label: z.string().trim().max(80).optional(),
  /**
   * Pre-generated, batch-diverged on-image copy. When present it replaces the
   * per-creative `generateHeroCopy` call so headlines are guaranteed distinct
   * across a campaign batch (see copy.functions.ts). Only the four text fields
   * are accepted; footer/disclaimer/CTA are re-locked server-side.
   */
  hero_copy: z
    .object({
      eyebrow: z.string().trim().max(80).optional(),
      headline: z.string().trim().max(120).optional(),
      support: z.string().trim().max(200).optional(),
      cta: z.string().trim().max(80).optional(),
    })
    .optional(),
  /** Account-centric batch: the configured account this image belongs to (PLATFORM_ACCOUNTS.key). */
  account_key: z.string().trim().max(60).optional(),
  /** Account display label ("Personal" | "Business" | "Square" | "Vertical" | "Status"). */
  account_label: z.string().trim().max(40).optional(),
  /** Network display name ("Facebook", "WhatsApp", …) for the account. */
  network: z.string().trim().max(40).optional(),
  /**
   * "Same image across all platforms" mode: account attribution for the EXTRA
   * platform variants rendered from the one AI photo, keyed by platform value.
   * Purely metadata — the render pipeline is untouched. Omitted → variants keep
   * today's behavior (no account fields).
   */
  variant_accounts: z
    .array(
      z.object({
        platform: z.string().trim().max(60),
        account_key: z.string().trim().max(60).optional(),
        account_label: z.string().trim().max(40).optional(),
        network: z.string().trim().max(40).optional(),
      }),
    )
    .max(20)
    .optional(),
  /**
   * No-Repeat Rule: labels of the OTHER concepts in this campaign, so the AI is
   * told to make this creative look nothing like its siblings.
   */
  sibling_concepts: z.array(z.string().trim().max(80)).max(32).optional(),
  /** Campaign grouping id (shared across all concepts of one campaign). */
  campaign_group: z.string().uuid().optional(),
  /**
   * Client-supplied variant-group id. Lets the UI poll live progress while the
   * platform variants render sequentially. Omitted → generated server-side
   * exactly as before.
   */
  variant_group: z.string().uuid().optional(),

  /** Human campaign name stored for grouping & filenames. */
  campaign_name: z.string().trim().max(80).optional(),
  post_id: z.string().uuid().optional(),
  replace_asset_id: z.string().uuid().optional(),
  /**
   * Per-generation content toggles (Phase 4). Each block defaults to true so
   * existing callers see today's behavior unchanged. When `include_headline`
   * is false, the on-image copy AI call is skipped too (cost saving).
   */
  include_headline: z.boolean().optional(),
  include_cta: z.boolean().optional(),
  include_address: z.boolean().optional(),
  /**
   * Optional live web-search grounding (OFF by default — no cost impact unless
   * explicitly enabled for a generation). When true, one extra cheap grounded
   * text call fetches what is CURRENTLY happening in India (festivals, current
   * events, RBI / banking updates) and the campaign angle is anchored to it.
   * Same grounded-search pattern as the Trend Research module.
   */
  grounded_angle: z.boolean().optional(),

  /**
   * Phase 3 — destination-aware naming. Stamped on the asset's metadata so
   * cards can show "Home Page" or the actual landing-page name instead of
   * the generic creative_type label. Never touches the render pipeline.
   *   destination_kind: "home_page" | "landing_page"
   *   destination_key:  LP_OFFERS slug (only meaningful when kind = landing_page)
   */
  destination_kind: z.enum(["home_page", "landing_page"]).optional(),
  destination_key: z.string().trim().max(80).optional(),
  /**
   * Divergence-checked Art Director shot brief for this concept
   * (art-director.functions.ts). When present it overrides the static concept
   * direction with concrete art direction and routes the image to the model
   * chosen for its medium. Omitted → engine behaves exactly as before.
   */
  visual_brief: z
    .object({
      subject: z.string().max(600).optional(),
      setting: z.string().max(600).optional(),
      composition: z.string().max(600).optional(),
      camera: z.string().max(300).optional(),
      lighting: z.string().max(300).optional(),
      palette: z.string().max(300).optional(),
      region_context: z.string().max(600).optional(),
      attire: z.string().max(600).optional(),
      setting_cues: z.string().max(600).optional(),
      restrictions: z.string().max(600).optional(),
      medium: z.enum(["photo", "illustration", "abstract"]).optional(),
      archetype: z.string().max(60).optional(),
      model: z.string().max(80).optional(),
    })
    .optional(),
});

export const generateCreative = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => GenerateInput.parse(data))
  .handler(async ({ data, context }): Promise<CreativeAsset> => {
    const { supabase, userId } = context;
    await assertAdmin(supabase, userId);

    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("AI is not configured (missing LOVABLE_API_KEY).");

    // These four reads are independent of one another, so a single Promise.all
    // fires them concurrently instead of paying four sequential DB round-trips
    // per creative: brand profile, brand-voice KB, campaign context, and the
    // Director's learning-loop lessons.
    const _dbReadsStart = Date.now();
    const [brand, kbRes, campaignCtx, lessons] = await Promise.all([
      // Brand lock: load the permanent CredUnique brand profile.
      loadBrandProfile(supabase, userId),
      // Light grounding in the Knowledge Base: brand voice (prompt tone) plus
      // FAQs and top-performing past posts, which are fed to the caption
      // generator as real-language / proven-style reference (same entry types
      // the Content module reads).
      supabase
        .from("studio_knowledge_base")
        .select("entry_type, title, content")
        .eq("is_active", true)
        .in("entry_type", ["brand_voice", "faq", "top_post"])
        .limit(30),

      // Campaign context — when the creative is linked to a post that belongs
      // to a campaign, the Director judges it against the real brief / audience
      // / platform, not just the raw prompt.
      loadCampaignContext(supabase, data.post_id),
      // Learning loop — lessons from the Director's recent approvals and
      // rejections, fed into the prompt so future creatives avoid repeats.
      loadDirectorLessons(supabase),
    ]);
    console.info(
      `[studio:creative] db_reads_parallel elapsed_ms=${Date.now() - _dbReadsStart} reads=4`,
    );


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

    const kbEntries = kbRes.data ?? [];
    const kbGrouped = (type: string, max: number) =>
      kbEntries
        .filter((e) => e.entry_type === type)
        .slice(0, max)
        .map((e) => `- ${e.title}: ${e.content}`)
        .join("\n")
        .slice(0, 1800);
    const brandVoice = kbEntries
      .filter((e) => e.entry_type === "brand_voice")
      .slice(0, 3)
      .map((e) => e.content)
      .join(" ")
      .slice(0, 600);
    // Caption grounding (Fix 7): real customer questions + posts that actually
    // performed, handed to the publishing-package generator as reference.
    const kbFaqs = kbGrouped("faq", 8);
    const kbTopPosts = kbGrouped("top_post", 6);


    // Resolve the business objective the creative serves. An explicit operator
    // choice wins; otherwise fall back to the linked campaign's objective, and
    // finally to the loan-lead default. This adapts the photo subject, on-image
    // copy angle / CTA, and per-platform hashtags — branding stays locked.
    const objective = objectiveByValue(data.objective || campaignCtx.objective);
    const objectiveValue = objective.value;

    // Resolve the creative concept (visual art-direction). Distinct concepts
    // within one campaign force distinct photos & copy so nothing feels cloned.
    const concept = conceptByValue(data.concept);

    // Medium → model routing. The Art Director brief's medium is authoritative
    // when present; otherwise fall back to the concept's own medium. Illustration
    // / abstract concepts render on a different model (different visual prior) so
    // a campaign can't collapse into "the same photoreal shot" every time.
    const vb = data.visual_brief;
    const routeMedium = vb?.medium ?? conceptMedium(concept);
    const photoModel =
      vb?.model && ALLOWED_IMAGE_MODELS.has(vb.model)
        ? vb.model
        : modelForMedium(routeMedium);



    const { applyBrandLogo } = await import("./creative/overlay.server");
    const { reviewCreative, reviewRawPhoto } = await import("./creative/review.server");
    const { aiGenerateImageBytes, aiGenerateImageBytesRouted } = await import(
      "./ai-gateway.server"
    );
    const { loadBrandFonts } = await import("./creative/fonts.server");
    const { renderHeroCreative } = await import("./creative/render.server");
    const { buildPhotoBrief } = await import("./creative/photo-brief");
    const { generateHeroCopy, composeHeroCopy } = await import("./creative/copy.server");
    const { generatePublishingPackage, generatePersonalCaption } = await import("./creative/package.server");

    // Hybrid engine: the AI generates ONLY the hero photograph; crisp branding,
    // typography and CTA are rendered deterministically (vector-quality, never
    // fuzzy AI text). If the brand fonts can't be loaded we fall back to the
    // legacy path (AI renders the whole creative) so the studio never breaks.
    const fonts = await loadBrandFonts();
    const useHybrid = fonts !== null;

    // Resolve platform output targets. Multi-platform generation produces ONE AI
    // photo and renders EVERY selected platform variant from it (zero extra AI
    // cost). Falls back to the single requested platform, else the base aspect.
    const requestedPlatforms = (
      data.platforms && data.platforms.length
        ? data.platforms
        : data.platform && PLATFORM_OUTPUTS[data.platform]
          ? [data.platform]
          : []
    ).filter((p) => PLATFORM_OUTPUTS[p]);
    // De-dupe while preserving order (first = master).
    const targets: PlatformOutput[] = [...new Set(requestedPlatforms)].map(
      (p) => PLATFORM_OUTPUTS[p],
    );
    // Master format drives the AI photo size + Director review; every other
    // target is rendered from the same approved photo.
    const heroFormat: HeroFormat = targets[0] ?? heroFormatForAspect(aspectValue);
    const masterPlatform: string | null = targets[0]?.platform ?? null;

    // Hero copy is generated once and reused for every render attempt — only the
    // photo changes on a Director-triggered retry. In a campaign batch the copy
    // is pre-generated together (copy.functions.ts) so every headline is
    // guaranteed distinct across siblings; here we just re-lock it against this
    // brand's footer/disclaimer/CTA. Single generations still write their own.
    // Fix 8 — OPTIONAL live web-search grounding. Off unless the operator turns
    // it on for this generation, so there is zero extra cost by default. One
    // cheap grounded text call (same pattern as Trend Research) returns what is
    // actually happening in India right now; the angle is then anchored to it.
    let groundedAngle = "";
    if (data.grounded_angle) {
      try {
        const { aiChatJson } = await import("./ai-gateway.server");
        const g = (await aiChatJson({
          apiKey,
          model: "google/gemini-3-flash-preview",
          system:
            "You are a financial-services current-affairs researcher for India. Use LIVE web results, never memory. Return ONLY valid minified JSON, no markdown, no commentary.",
          user: `Using CURRENT, up-to-date live web search for India, find what is happening RIGHT NOW that is relevant to this marketing brief: "${data.prompt}".
Return ONLY minified JSON: {"angle": "one or two sentences naming the single most relevant current hook (a festival or season happening now, a recent RBI / banking / MSME-scheme change, or a current event) and how it connects to this brief", "facts": ["2-4 short dated factual points from real current sources"]}
Only include things you can actually source right now. If nothing current is genuinely relevant, return {"angle":"","facts":[]}.`,
          module: "creative",
          operation: "groundedAngle",
          webSearch: true,
          timeoutMs: 30_000,
        })) as Record<string, unknown>;
        const angle = typeof g?.angle === "string" ? g.angle.trim() : "";
        const facts = Array.isArray(g?.facts)
          ? (g.facts as unknown[]).map(String).slice(0, 4)
          : [];
        groundedAngle = [angle, facts.length ? facts.map((f) => `• ${f}`).join(" ") : ""]
          .filter(Boolean)
          .join(" ")
          .slice(0, 700);
      } catch (e) {
        // Non-fatal: generation proceeds ungrounded exactly as before.
        const { logStudioFailure } = await import("./ai-gateway.server");
        logStudioFailure("creative", "groundedAngle", e);
      }
    }
    const groundedBrief = groundedAngle
      ? `${data.prompt}\n\nCURRENT LIVE CONTEXT (from web search — anchor the angle to this; never invent facts beyond it): ${groundedAngle}`
      : data.prompt;

    const copyCtx = {
      brief: groundedBrief,

      creativeTypeLabel: TYPE_LABEL[data.creative_type],
      loanTopic: campaignCtx.loanProduct || data.loan_topic,
      audience: campaignCtx.audience,
      platform: platform?.label ?? data.platform,
      brandVoice: brandVoice || brand.brand_voice,
      objective: objectiveValue,
      conceptMood: concept?.mood,
    };
    // Phase-4 toggles: default ON = today's behavior.
    const includeHeadline = data.include_headline ?? true;
    const includeCTA = data.include_cta ?? true;
    const includeAddress = data.include_address ?? true;

    // Cost saving: when the headline block is skipped, don't burn credits on
    // the AI copy call — compose deterministic brand-derived fallback copy
    // (still needed to supply CTA label / phone / address to the render
    // pipeline when those blocks ARE drawn).
    const heroCopy = !useHybrid
      ? null
      : data.hero_copy
        ? composeHeroCopy(brand, copyCtx, data.hero_copy)
        : includeHeadline
          ? await generateHeroCopy(brand, copyCtx)
          : composeHeroCopy(brand, copyCtx, {});

    // One-click publishing package — generated ONCE per creative (cheap text
    // call, no image). Provides title, caption, per-platform hashtags, SEO
    // keywords, alt text, CTA, publish time, and YouTube/Pinterest copy. In
    // parallel we also generate a founder personal-voice caption (a separate
    // cheap text call) so the daily poster gets ready-to-paste copy in BOTH the
    // CredUnique business voice and the founder's personal voice. Both stored
    // with the asset so they're ready at scheduling, publishing and CSV export.
    const packageCtx = {
      brief: groundedBrief,
      headline: heroCopy?.headline,
      support: heroCopy?.subline,
      creativeTypeLabel: TYPE_LABEL[data.creative_type],
      loanTopic: campaignCtx.loanProduct || data.loan_topic,
      audience: campaignCtx.audience,
      offer: campaignCtx.offer,
      platforms: targets.length ? targets.map((t) => t.platform) : [data.platform].filter(Boolean) as string[],
      cta: heroCopy?.cta,
      objective: objectiveValue,
      conceptLabel: data.concept_label || concept?.label || undefined,
      website: brand.website,
      social: brand.social_links,
      // Fix 7 — Knowledge Base grounding for captions.
      faqs: kbFaqs || undefined,
      topPosts: kbTopPosts || undefined,
    };

    const [publishingPackage, personalCaption] = await Promise.all([
      generatePublishingPackage(brand, packageCtx),
      generatePersonalCaption(brand, packageCtx),
    ]);

    let feedback: string | undefined; // legacy: full-prompt corrections
    let photoFeedback: string | undefined; // hybrid: photo composition notes

    // Gemini image models (illustration / abstract routing) are ~14x pricier
    // than gpt-image-2 and occasionally hang or get cancelled upstream (observed
    // http 499 after ~17s in production). Cap their wait well above a normal
    // success (~24s) so a genuine render still completes, but stop burning the
    // full 60s default on a call that is going to fail — then fall back to
    // gpt-image-2 so the concept is never lost. Model ROUTING is unchanged; this
    // is a runtime resilience fallback only.
    const GEMINI_IMAGE_TIMEOUT_MS = 40_000;
    const isGeminiImageModel = photoModel.startsWith("google/");

    /**
     * Pre-compositing gate. Raw model bytes are header-validated (signature,
     * IHDR, trailer) BEFORE any render/logo/upload work happens, so a corrupt or
     * truncated response costs nothing but the call that produced it. Applies to
     * every path — Gemini primary, Gemini retry, gpt-image-2 fallback and the
     * legacy full-render — not just Gemini as before.
     */
    const assertUsableImage = async (
      bytes: Uint8Array,
      ctx: { model: string; operation: string; attempt: number },
    ): Promise<Uint8Array> => {
      const check = validateAiImage(bytes);
      if (check.ok) return bytes;
      const { logStudioFailure } = await import("./ai-gateway.server");
      logStudioFailure("creative", ctx.operation, new Error(check.reason), {
        model: ctx.model,
        attempt: ctx.attempt,
        bytes: bytes?.length ?? 0,
      });
      throw new Error(`invalid_image_from_model:${check.reason}`);
    };

    const generatePhotoBytes = async (prompt: string): Promise<Uint8Array> => {
      const callModel = (model: string, operation: string, timeoutMs?: number) =>
        model === "openai/gpt-image-2"
          ? aiGenerateImageBytes({
              apiKey,
              model,
              prompt,
              size: heroFormat.aiSize,
              quality: "low",
              module: "creative",
              operation,
            })
          : aiGenerateImageBytesRouted({
              apiKey,
              model,
              prompt,
              size: heroFormat.aiSize,
              quality: "low",
              module: "creative",
              operation,
              timeoutMs,
            });

      try {
        const first = await callModel(
          photoModel,
          "generatePhoto",
          isGeminiImageModel ? GEMINI_IMAGE_TIMEOUT_MS : undefined,
        );
        try {
          return await assertUsableImage(first, {
            model: photoModel,
            operation: "generatePhoto",
            attempt: 1,
          });
        } catch (invalid) {
          // Non-Gemini models have no retry budget here — surface as before.
          if (!isGeminiImageModel) throw invalid;
          // `not_a_png` is a MODEL FORMAT property, not a transient glitch: a
          // model that answers in JPEG will answer in JPEG again, so retrying it
          // is guaranteed waste. Go straight to the fallback for that reason.
          if (invalid instanceof Error && invalid.message.endsWith(":not_a_png")) {
            throw invalid;
          }
          // Transient bad response: retry the same model once. The rejected
          // buffer is unreachable from this point on.
          const second = await callModel(
            photoModel,
            "generatePhoto",
            GEMINI_IMAGE_TIMEOUT_MS,
          );
          return await assertUsableImage(second, {
            model: photoModel,
            operation: "generatePhoto",
            attempt: 2,
          });
        }
      } catch (err) {
        // Only the Gemini image path gets the safety net — gpt-image-2 failures
        // are surfaced as before.
        if (!isGeminiImageModel) throw err;
        const { logStudioFailure } = await import("./ai-gateway.server");
        logStudioFailure("creative", "generatePhoto", err, {
          from: photoModel,
          fallback: "openai/gpt-image-2",
          reason:
            err instanceof Error && err.message.startsWith("invalid_image_from_model")
              ? err.message
              : "gemini_call_failed",
        });
        const fallback = await callModel("openai/gpt-image-2", "generatePhotoFallback");
        return await assertUsableImage(fallback, {
          model: "openai/gpt-image-2",
          operation: "generatePhotoFallback",
          attempt: 1,
        });
      }
    };


    /**
     * Produce one finished (logo-composited) MASTER creative, returning the raw
     * AI photo so the other platform variants can be rendered from it for free.
     *
     * Fix 4 — before any compositing happens, the RAW photo goes through a cheap
     * triage screen (`reviewRawPhoto`). If the photo is clearly unusable we
     * return `{ rejected: reason }` so the caller can go straight to a retry
     * instead of paying for render + logo compositing + upload + a full Director
     * review on work that was never going to ship. This is an ADDITIONAL early
     * gate — the full Director review of the finished, branded creative below is
     * unchanged and remains the authoritative sign-off.
     */
    type GenAttempt =
      | { finished: Uint8Array; photo: Uint8Array | null; rejected?: undefined }
      | { rejected: string; finished?: undefined; photo?: undefined };

    const generateOne = async (): Promise<GenAttempt> => {
      if (useHybrid && fonts && heroCopy) {
        const photoPrompt = buildPhotoBrief(brand, {
          brief: groundedBrief,
          loanTopic: campaignCtx.loanProduct || data.loan_topic,
          objectiveSubject: objective.photoSubject,
          conceptStyle: concept ? buildConceptDirection(concept) : undefined,
          conceptLabel: concept?.label,
          medium: routeMedium,
          visualBrief: vb
            ? {
                subject: vb.subject,
                setting: vb.setting,
                composition: vb.composition,
                camera: vb.camera,
                lighting: vb.lighting,
                palette: vb.palette,
                region_context: vb.region_context,
                attire: vb.attire,
                setting_cues: vb.setting_cues,
                restrictions: vb.restrictions,
              }
            : undefined,
          avoidStyles: data.sibling_concepts,
          photoFeedback,
        });
        const photoBytes = await generatePhotoBytes(photoPrompt);

        // Early screen on the raw photograph (never blocks on failure: a null
        // verdict means "couldn't check" and generation continues as before).
        const rawCheck = await reviewRawPhoto(photoBytes, {
          brief: groundedBrief,
          subject: vb?.subject ?? objective.photoSubject,
          medium: routeMedium,
        });
        if (rawCheck && !rawCheck.usable) {
          return { rejected: rawCheck.reason || "Raw photo was unusable." };
        }

        const rendered = renderHeroCreative({
          format: heroFormat,
          photoBytes,
          copy: heroCopy,
          fonts,
          scrimAccent: concept?.scrimAccent,
          include: { headline: includeHeadline, cta: includeCTA, address: includeAddress },
        });
        // Brand lock: composite the OFFICIAL CredUnique logo into the top-left.
        return { finished: await applyBrandLogo(rendered), photo: photoBytes };
      }


      // Legacy fallback — the AI renders the entire creative.
      const fullPrompt = buildCreativePrompt(brand, {
        brief: data.prompt,
        creativeTypeLabel: TYPE_LABEL[data.creative_type],
        loanTopic: data.loan_topic,
        template: data.template,
        platform: data.platform,
        brandVoiceContext: brandVoice || undefined,
        reviewFeedback: feedback,
        lessonsLearned: lessons || undefined,
      });
      const rawBytes = await aiGenerateImageBytes({
        apiKey,
        model: "openai/gpt-image-2",
        prompt: fullPrompt,
        size: aspect.size,
        quality: "low",
        module: "creative",
        operation: "generateImage",
      });
      // Pre-compositing gate on the legacy full-render path too.
      const legacyCheck = validateAiImage(rawBytes);
      if (!legacyCheck.ok) {
        return { rejected: `Model returned an unusable image (${legacyCheck.reason}).` };
      }
      return { finished: await applyBrandLogo(rawBytes), photo: null };
    };

    // Creative Director gate: generate → review → (on rejection) regenerate with
    // corrective feedback. Both engines get the same attempt budget
    // (DIRECTOR_MAX_ATTEMPTS) — more chances to clear the SAME bar; the pass
    // threshold is never lowered.
    //
    // MEMORY LIFECYCLE (step-1 fix): each attempt runs inside `runAttempt`, which
    // returns image buffers ONLY when the attempt is the one we keep. A rejected
    // or lower-scoring attempt's master + raw photo become unreachable the moment
    // that function returns — i.e. BEFORE the next attempt allocates anything —
    // so retries are additive in time, not in memory. Selection logic, scores,
    // feedback and the pass threshold are unchanged.
    const maxAttempts = DIRECTOR_MAX_ATTEMPTS;

    // Memory-crash plan, point 1 — stage-by-stage byte instrumentation. Every
    // heavy allocation stage logs its buffer sizes so a real "Worker exceeded
    // memory limit" 502 can be attributed to a concrete stage from the server
    // logs instead of inferred. Cheap: one structured console line per stage.
    const runStartedAt = Date.now();
    const logStage = (stage: string, extra: Record<string, unknown> = {}) => {
      try {
        console.info(
          JSON.stringify({
            evt: "studio.creative.stage",
            stage,
            ms: Date.now() - runStartedAt,
            user: userId,
            platforms: targets.length,
            ...extra,
          }),
        );
      } catch {
        /* logging must never break a generation run */
      }
    };
    logStage("run_start", { hybrid: useHybrid, creative_type: data.creative_type });

    type DirectorVerdict = import("./creative/review.server").CreativeReview;

    /** Everything an attempt hands forward. Buffers are present only when kept. */
    interface AttemptOutcome {
      /** Kept master + raw photo, or null when this attempt is discarded. */
      keep: { finished: Uint8Array; photo: Uint8Array | null } | null;
      review: DirectorVerdict | null;
      /** Director review could not run — keep the work, flag for manual review. */
      reviewUnavailable: boolean;
      /** Passed the Director gate → stop retrying. */
      passed: boolean;
      /** Note for improvements_made (raw-photo rejection or Director critique). */
      improvement?: string;
      /** Corrective feedback fed into the next attempt's prompts. */
      nextFeedback?: string;
    }

    const runAttempt = async (bestScore: number | null): Promise<AttemptOutcome> => {
      const candidate = await generateOne();
      logStage("candidate_ready", {
        rejected: candidate.rejected !== undefined,
        photo_bytes: candidate.photo?.byteLength ?? 0,
        master_bytes: candidate.finished?.byteLength ?? 0,
      });


      // The raw image failed the pre-compositing gate / early screen: no render,
      // no logo compositing, no upload, no Director review was paid for.
      if (candidate.rejected !== undefined) {
        const reason = candidate.rejected.slice(0, 600);
        return {
          keep: null,
          review: null,
          reviewUnavailable: false,
          passed: false,
          improvement: `Raw photo rejected before compositing: ${candidate.rejected}`,
          nextFeedback: reason,
        };
      }

      const review = await reviewCreative(candidate.finished, {
        brief: groundedBrief,

        creativeTypeLabel: TYPE_LABEL[data.creative_type],
        platform: platform?.label ?? data.platform,
        audience: campaignCtx.audience,
        loanProduct: campaignCtx.loanProduct || data.loan_topic,
        offer: campaignCtx.offer,
        campaignObjective: campaignCtx.objective || objective.label,
        // Destination renders (Home Page / Landing Page) intentionally have NO
        // on-image copy — switch the Director rubric so it doesn't fail them
        // for "missing headline/CTA/address" (Issue 2 fix).
        hasOnImageCopy: includeHeadline || includeCTA || includeAddress,
      });

      // Review could NOT run even after its own retries. Keep the candidate so
      // work isn't lost, but NEVER fake an approval — flag for manual review.
      if (!review) {
        return {
          keep: { finished: candidate.finished, photo: candidate.photo },
          review: null,
          reviewUnavailable: true,
          passed: false,
        };
      }

      // Keep only when this attempt is the best so far (identical rule to before).
      const isBest = bestScore === null || review.score > bestScore;
      const outcome: AttemptOutcome = {
        keep: isBest || review.pass
          ? { finished: candidate.finished, photo: candidate.photo }
          : null,
        review,
        reviewUnavailable: false,
        passed: review.pass,
      };

      if (!review.pass) {
        const combined = [review.corrections, review.issues.join("; ")]
          .filter(Boolean)
          .join(" — ")
          .slice(0, 600);
        if (review.corrections) outcome.improvement = review.corrections;
        outcome.nextFeedback = combined;
      }

      return outcome;
    };

    let bytes: Uint8Array | null = null;
    let approvedPhoto: Uint8Array | null = null;
    let bestReview: DirectorVerdict | null = null;
    const improvements: string[] = [];
    let attemptsRun = 0;
    let reviewUnavailable = false;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      attemptsRun = attempt + 1;

      const outcome = await runAttempt(bestReview ? bestReview.score : null);

      if (outcome.improvement) improvements.push(outcome.improvement);
      if (outcome.nextFeedback !== undefined) {
        photoFeedback = outcome.nextFeedback;
        feedback = outcome.nextFeedback;
      }

      if (outcome.keep) {
        // Release the superseded master/photo before adopting the new one.
        bytes = null;
        approvedPhoto = null;
        bytes = outcome.keep.finished;
        approvedPhoto = outcome.keep.photo;
        bestReview = outcome.review;
        outcome.keep = null; // drop this holder's reference too
      }

      if (outcome.reviewUnavailable) {
        bestReview = null;
        reviewUnavailable = true;
        break;
      }

      if (outcome.passed) break;
    }



    if (!bytes) throw new Error("The AI did not return an image. Try a clearer brief.");

    // Real output dimensions: hybrid renders at the exact platform format; the
    // legacy fallback uses the requested aspect's size.
    const outW = useHybrid ? heroFormat.w : aspect.width;
    const outH = useHybrid ? heroFormat.h : aspect.height;

    // Assemble the honest Director Approval report + status. There is NO
    // fake-approve path: a creative is only "approved" when the Director
    // actually reviewed it AND it passed the gate.
    const reviewed = !reviewUnavailable && bestReview !== null;
    const report: DirectorReport = {
      score: reviewed ? bestReview!.score : 0,
      pass: reviewed ? bestReview!.pass : false,
      attempts: attemptsRun,
      criteria: reviewed ? bestReview!.criteria : {},
      issues: reviewed ? bestReview!.issues : [],
      improvements_made: improvements.slice(0, 8),
      reasons: reviewed
        ? bestReview!.reasons
        : ["Director review could not run — needs manual review."],
      matched: {
        brief: reviewed ? (bestReview!.criteria.brief_match ?? 0) >= 60 : false,
        audience: reviewed ? (bestReview!.criteria.audience_fit ?? 0) >= 60 : false,
        platform: reviewed ? (bestReview!.criteria.platform_suitability ?? 0) >= 60 : false,
      },
      reviewed_at: new Date().toISOString(),
      failure_category:
        reviewed && !bestReview!.pass ? bestReview!.failureCategory || "other" : undefined,
    };
    // Library = approved only. Reviewed-but-failed → held. Never-reviewed →
    // review_unavailable. Neither held nor unavailable can silently ship.
    const directorStatus = reviewed
      ? report.pass
        ? DIRECTOR_STATUS.APPROVED
        : DIRECTOR_STATUS.HELD
      : DIRECTOR_STATUS.REVIEW_UNAVAILABLE;

    const path = `creatives/${userId}/${crypto.randomUUID()}.png`;

    logStage("master_upload_start", {
      master_bytes: bytes.byteLength,
      photo_bytes: approvedPhoto?.byteLength ?? 0,
    });
    const { error: upErr } = await supabase.storage
      .from(STORAGE_BUCKET)
      .upload(path, bytes, { contentType: "image/png", upsert: false });
    if (upErr) throw new Error(`Upload failed: ${upErr.message}`);
    logStage("master_upload_done");

    const directorFields = {
      director_score: report.score,
      director_pass: report.pass,
      director_status: directorStatus,
      director_report: report as unknown as Database["public"]["Tables"]["studio_assets"]["Row"]["director_report"],
      director_reviewed_at: report.reviewed_at,
    };

    // Multi-format grouping: persist the ONE approved AI photo so extra platform
    // variants can be rendered later with ZERO additional AI cost. Non-fatal if
    // the source can't be stored — the master creative is still saved.
    const variantGroup = data.variant_group ?? crypto.randomUUID();
    let sourcePhotoPath: string | null = null;
    if (useHybrid && approvedPhoto && !data.replace_asset_id) {
      const sp = `sources/${userId}/${variantGroup}.png`;
      logStage("source_upload_start", { photo_bytes: approvedPhoto.byteLength });
      const { error: srcErr } = await supabase.storage
        .from(STORAGE_BUCKET)
        .upload(sp, approvedPhoto, { contentType: "image/png", upsert: false });
      if (!srcErr) {
        sourcePhotoPath = sp;
        // Put the bare photo on the Repurpose shelf immediately, so it stays
        // reusable even after the branded creative is published and its file
        // is removed. Non-fatal by design.
        const { registerSourcePhoto } = await import("./repurpose.server");
        await registerSourcePhoto(supabase, {
          storage_path: sp,
          origin: "creative",
          title: data.prompt.slice(0, 80),
          created_by: userId,
        });
      }
      logStage("source_upload_done", { ok: !srcErr });
    }
    const masterAspect = targets[0]?.orientation ?? data.aspect;
    const conceptLabel = data.concept_label || concept?.label || null;
    // Finalized, divergence-checked Art Director brief (with routed model &
    // medium) persisted for audit/debug and future display.
    const finalizedBrief = vb
      ? {
          ...vb,
          concept: data.concept ?? null,
          label: conceptLabel,
          medium: routeMedium,
          model: photoModel,
        }
      : null;
    const masterMeta = {
      variant_group: variantGroup,
      is_master: true,
      platform: masterPlatform,
      source_photo_path: sourcePhotoPath,
      copy: heroCopy,
      publishing_package: publishingPackage,
      personal_caption: personalCaption,
      campaign_group: data.campaign_group ?? null,
      campaign_name: data.campaign_name ?? null,
      concept: conceptLabel,
      account_key: data.account_key ?? null,
      account_label: data.account_label ?? null,
      network: data.network ?? null,
      destination_kind: data.destination_kind ?? null,
      destination_key: data.destination_key ?? null,
      include: { headline: includeHeadline, cta: includeCTA, address: includeAddress },
      visual_brief: finalizedBrief,
    } as unknown as Database["public"]["Tables"]["studio_assets"]["Insert"]["metadata"];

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
          width: outW,
          height: outH,
          size_bytes: bytes.byteLength,
          aspect: data.aspect,
          creative_type: data.creative_type,
          prompt: data.prompt,
          source: "ai",
          asset_type: "image",
          metadata: masterMeta,
          ...directorFields,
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
        width: outW,
        height: outH,
        size_bytes: bytes.byteLength,
        aspect: masterAspect,
        prompt: data.prompt,
        title: `${TYPE_LABEL[data.creative_type]}${masterPlatform ? ` — ${masterPlatform}` : ""} — ${data.prompt.slice(0, 48)}`,
        post_id: data.post_id ?? null,
        created_by: userId,
        metadata: masterMeta,
        visual_brief: (finalizedBrief ??
          null) as Database["public"]["Tables"]["studio_assets"]["Insert"]["visual_brief"],
        ...directorFields,
      })
      .select(ASSET_SELECT)
      .single();
    if (insErr) throw new Error(insErr.message);
    logStage("master_row_inserted", { asset_id: inserted.id });

    if (data.post_id) await addAssetToPost(supabase, data.post_id, inserted.id);

    // Free the finished master PNG (multi-MB) before the variant loop starts
    // allocating fresh RGBA canvases + encoded PNGs per iteration. Cloudflare
    // Worker isolates were OOM-killing ("Worker exceeded memory limit" 502s)
    // when this buffer stayed live alongside per-variant buffers.
    bytes = null;

    // Zero-cost multi-format: render EVERY remaining selected platform from the
    // SAME approved photo. Each variant decodes the photo to RGBA, allocates a
    // full-size canvas RGBA, and re-decodes the rendered PNG inside the logo
    // overlay — roughly 30–40 MB of transient buffers per variant. Rendering
    // them concurrently (one Promise per target) stacked those buffers and blew
    // the Worker isolate's memory budget on multi-platform campaigns
    // ("Worker exceeded memory limit" 502s, which also killed unrelated
    // requests sharing the isolate). We now render variants SEQUENTIALLY so at
    // most one heavy RGBA pipeline is resident at a time — peak memory stays
    // flat regardless of how many platforms are selected. Error isolation is
    // preserved with a per-variant try/catch: one variant failing must never
    // lose the master or block the others.
    // Variants that could NOT be produced. Reported back to the caller so the UI
    // can say "5 of 6 generated — 1 failed" and offer a targeted retry, instead
    // of silently dropping platforms.
    const failedPlatforms: string[] = [];
    if (useHybrid && fonts && heroCopy && approvedPhoto && targets.length > 1) {
      const photoForVariants = approvedPhoto;
      const _variantCount = targets.length - 1;
      const _variantsStart = Date.now();
      for (const pf of targets.slice(1)) {

        try {
          logStage("variant_render_start", {
            platform: pf.platform,
            w: pf.w,
            h: pf.h,
            photo_bytes: photoForVariants.byteLength,
            canvas_bytes_est: pf.w * pf.h * 4,
          });
          let rendered: Uint8Array | null = renderHeroCreative({
            format: pf,
            photoBytes: photoForVariants,
            copy: heroCopy,
            fonts,
            scrimAccent: concept?.scrimAccent,
            include: { headline: includeHeadline, cta: includeCTA, address: includeAddress },
          });
          logStage("variant_rendered", { platform: pf.platform, png_bytes: rendered.byteLength });
          let withLogo: Uint8Array | null = await applyBrandLogo(rendered);
          // Free the pre-logo RGBA/PNG buffer immediately — logo compositing
          // has already copied what it needs.
          rendered = null;
          const vpath = `creatives/${userId}/${crypto.randomUUID()}.png`;
          const withLogoSize = withLogo.byteLength;
          logStage("variant_logo_done", { platform: pf.platform, png_bytes: withLogoSize });
          const { error: vUpErr } = await supabase.storage
            .from(STORAGE_BUCKET)
            .upload(vpath, withLogo, { contentType: "image/png", upsert: false });
          if (vUpErr) {
            withLogo = null;
            failedPlatforms.push(pf.platform);
            const { logStudioFailure } = await import("./ai-gateway.server");
            logStudioFailure("creative", "renderVariantUpload", new Error(vUpErr.message), {
              platform: pf.platform,
            });
            continue;
          }

          // Release the encoded PNG before the DB insert + next iteration.
          withLogo = null;
          const { data: vAsset } = await supabase
            .from("studio_assets")
            .insert({
              asset_type: "image",
              creative_type: data.creative_type,
              source: "ai",
              storage_path: vpath,
              mime_type: "image/png",
              width: pf.w,
              height: pf.h,
              size_bytes: withLogoSize,
              aspect: pf.orientation,
              prompt: data.prompt,
              title: `${TYPE_LABEL[data.creative_type]} — ${pf.platform}`,
              post_id: data.post_id ?? null,
              created_by: userId,
              metadata: {
                variant_group: variantGroup,
                is_master: false,
                platform: pf.platform,
                source_photo_path: sourcePhotoPath,
                copy: heroCopy,
                publishing_package: publishingPackage,
                personal_caption: personalCaption,
                campaign_group: data.campaign_group ?? null,
                campaign_name: data.campaign_name ?? null,
                concept: conceptLabel,
                // Shared-image mode: keep account attribution on each variant so
                // the Managing UI can still group them per account.
                account_key:
                  data.variant_accounts?.find((v) => v.platform === pf.platform)?.account_key ??
                  null,
                account_label:
                  data.variant_accounts?.find((v) => v.platform === pf.platform)?.account_label ??
                  null,
                network:
                  data.variant_accounts?.find((v) => v.platform === pf.platform)?.network ?? null,
                destination_kind: data.destination_kind ?? null,
                destination_key: data.destination_key ?? null,
                include: { headline: includeHeadline, cta: includeCTA, address: includeAddress },
              } as unknown as Database["public"]["Tables"]["studio_assets"]["Insert"]["metadata"],
              ...directorFields,
            })
            .select("id")
            .single();
          if (data.post_id && vAsset) await addAssetToPost(supabase, data.post_id, vAsset.id);
        } catch (e) {
          failedPlatforms.push(pf.platform);
          const { logStudioFailure } = await import("./ai-gateway.server");
          logStudioFailure("creative", "renderVariant", e, { platform: pf.platform });
        }
      }
      console.info(
        `[studio:creative] variants_sequential elapsed_ms=${Date.now() - _variantsStart} variants=${_variantCount} failed=${failedPlatforms.length}`,
      );
    }

    return { ...(inserted as CreativeAsset), failed_platforms: failedPlatforms };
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

/**
 * Human review sign-off on an individual creative. This is separate from the
 * Director's AI quality gate (director_status) — a Director-approved creative
 * still needs a human "approved" here before it counts as signed-off.
 */
export const setAssetReviewStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        asset_id: z.string().uuid(),
        status: z.enum(["pending", "approved", "rejected"]),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await assertAdmin(supabase, userId);
    const { error } = await supabase
      .from("studio_assets")
      .update({ review_status: data.status })
      .eq("id", data.asset_id);
    if (error) throw new Error(error.message);
    return { ok: true, status: data.status };
  });

/** Bulk variant of `setAssetReviewStatus` — one round-trip for many ids. */
export const setAssetReviewStatusBulk = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        asset_ids: z.array(z.string().uuid()).min(1).max(500),
        status: z.enum(["pending", "approved", "rejected"]),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await assertAdmin(supabase, userId);
    const { error } = await supabase
      .from("studio_assets")
      .update({ review_status: data.status })
      .in("id", data.asset_ids);
    if (error) throw new Error(error.message);
    return { ok: true, count: data.asset_ids.length, status: data.status };
  });

/**
 * Manual override for a Director-held creative.
 *
 * When the automated Director gate holds a creative, an admin can review it
 * and force-approve it into the Library by supplying a written justification.
 * The prior Director status/score are preserved inside `metadata.manual_approval`
 * so we can always tell — later — that this specific asset bypassed the AI gate
 * via a human override, and why.
 *
 * Effects:
 *   • director_status → "approved", director_pass → true
 *   • review_status   → "approved" (so Library filters accept it)
 *   • metadata.manual_approval = { reason, at, by, prior_status, prior_score }
 *   • An activity-log row is appended for the History strip.
 *
 * Non-held creatives are rejected — manual approval is only meaningful as an
 * override of a held/unreviewable verdict.
 */
export const manuallyApproveHeldAsset = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        asset_id: z.string().uuid(),
        reason: z.string().trim().min(8, "Give a short reason (at least 8 characters).").max(500),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await assertAdmin(supabase, userId);

    const { data: asset, error: getErr } = await supabase
      .from("studio_assets")
      .select("id, director_status, director_score, metadata")
      .eq("id", data.asset_id)
      .single();
    if (getErr) throw new Error(getErr.message);

    if (asset.director_status === DIRECTOR_STATUS.APPROVED) {
      throw new Error("This creative is already approved.");
    }

    const now = new Date().toISOString();
    const existingMeta = (asset.metadata ?? {}) as CreativeVariantMeta;
    const nextMeta: CreativeVariantMeta = {
      ...existingMeta,
      manual_approval: {
        reason: data.reason,
        at: now,
        by: userId,
        prior_status: asset.director_status ?? null,
        prior_score: (asset.director_score as number | null) ?? null,
      },
    };

    const { error: updErr } = await supabase
      .from("studio_assets")
      .update({
        director_status: DIRECTOR_STATUS.APPROVED,
        director_pass: true,
        review_status: "approved",
        metadata: nextMeta as never,
      })
      .eq("id", data.asset_id);
    if (updErr) throw new Error(updErr.message);

    // Best-effort audit trail — never fail the override on a logging hiccup.
    try {
      await supabase.from("studio_asset_activity_log").insert({
        asset_id: data.asset_id,
        action: "director_manual_approve",
        details: {
          reason: data.reason,
          prior_status: asset.director_status ?? null,
          prior_score: (asset.director_score as number | null) ?? null,
        } as never,
        created_by: userId,
      });
    } catch { /* non-fatal */ }

    return { ok: true as const };
  });

/**
 * Lightweight live-progress read for a multi-platform generation run.
 *
 * Platform variants are rendered SEQUENTIALLY inside `generateCreative` (memory
 * safety — do not parallelise). Because the RPC can't stream, the UI polls this
 * counter with the `variant_group` id it passed in, so the operator sees
 * "Generating platform 3 of 6…" instead of a frozen spinner.
 */
export const getVariantProgress = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({ variant_group: z.string().uuid() }).parse(data),
  )
  .handler(async ({ data, context }): Promise<{ done: number }> => {
    const { supabase, userId } = context;
    await assertAdmin(supabase, userId);
    const { count } = await supabase
      .from("studio_assets")
      .select("id", { count: "exact", head: true })
      .eq("metadata->>variant_group", data.variant_group);
    return { done: count ?? 0 };
  });

/**
 * Retry ONLY the platform variants that failed during a generation run.
 *
 * Re-renders from the master's already-approved `source_photo_path` — no new AI
 * image, no new Director review, zero extra credits. Renders sequentially for
 * the same memory reasons as the main variant loop.
 */
export const retryPlatformVariants = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        master_asset_id: z.string().uuid(),
        platforms: z
          .array(z.enum(PLATFORM_OUTPUT_VALUES as [string, ...string[]]))
          .min(1)
          .max(10),
      })
      .parse(data),
  )
  .handler(async ({ data, context }): Promise<{ created: number; failed: string[] }> => {
    const { supabase, userId } = context;
    await assertAdmin(supabase, userId);

    const { data: master, error: mErr } = await supabase
      .from("studio_assets")
      .select(
        "id, creative_type, prompt, post_id, metadata, director_score, director_pass, director_status, director_report, director_reviewed_at, review_status",
      )
      .eq("id", data.master_asset_id)
      .single();
    if (mErr) throw new Error(mErr.message);

    const meta = (master.metadata ?? {}) as CreativeVariantMeta;
    const sourcePath = meta.source_photo_path;
    if (!sourcePath) {
      throw new Error(
        "This creative has no stored source photo, so variants can't be re-rendered without a full regeneration.",
      );
    }
    if (!meta.copy) throw new Error("This creative has no stored on-image copy to re-render with.");

    const { loadBrandFonts } = await import("./creative/fonts.server");
    const fonts = await loadBrandFonts();
    if (!fonts) throw new Error("Brand fonts are unavailable — try again shortly.");
    const { renderHeroCreative } = await import("./creative/render.server");
    const { applyBrandLogo } = await import("./creative/overlay.server");

    const dl = await supabase.storage.from(STORAGE_BUCKET).download(sourcePath);
    if (dl.error || !dl.data) throw new Error("The approved source photo could not be loaded.");
    const photoBytes = new Uint8Array(await dl.data.arrayBuffer());

    const conceptForAccent = CREATIVE_CONCEPTS.find((c) => c.label === meta.concept);
    const include = meta.include ?? { headline: true, cta: true, address: true };
    const creativeType = master.creative_type ?? "social_image";

    const failed: string[] = [];
    let created = 0;
    // SEQUENTIAL on purpose — see the variant loop in generateCreative.
    for (const key of data.platforms) {
      const pf = PLATFORM_OUTPUTS[key];
      if (!pf) {
        failed.push(key);
        continue;
      }
      try {
        let rendered: Uint8Array | null = renderHeroCreative({
          format: pf,
          photoBytes,
          copy: meta.copy as HeroCopy,
          fonts,
          scrimAccent: conceptForAccent?.scrimAccent,
          include,
        });
        let withLogo: Uint8Array | null = await applyBrandLogo(rendered);
        rendered = null;
        const vpath = `creatives/${userId}/${crypto.randomUUID()}.png`;
        const size = withLogo.byteLength;
        const { error: upErr } = await supabase.storage
          .from(STORAGE_BUCKET)
          .upload(vpath, withLogo, { contentType: "image/png", upsert: false });
        withLogo = null;
        if (upErr) {
          failed.push(pf.platform);
          continue;
        }
        const { data: vAsset, error: insErr } = await supabase
          .from("studio_assets")
          .insert({
            asset_type: "image",
            creative_type: creativeType,
            source: "ai",
            storage_path: vpath,
            mime_type: "image/png",
            width: pf.w,
            height: pf.h,
            size_bytes: size,
            aspect: pf.orientation,
            prompt: master.prompt,
            title: `${TYPE_LABEL[creativeType] ?? "Creative"} — ${pf.platform}`,
            post_id: master.post_id ?? null,
            created_by: userId,
            metadata: {
              ...meta,
              is_master: false,
              platform: pf.platform,
            } as unknown as Database["public"]["Tables"]["studio_assets"]["Insert"]["metadata"],
            // Inherit the master's Director verdict — this is the SAME approved
            // photo at another size. Never fabricates an approval.
            director_score: master.director_score,
            director_pass: master.director_pass,
            director_status: master.director_status,
            director_report: master.director_report,
            director_reviewed_at: master.director_reviewed_at,
            review_status: master.review_status,
          })
          .select("id")
          .single();
        if (insErr) {
          failed.push(pf.platform);
          continue;
        }
        created += 1;
        if (master.post_id && vAsset) await addAssetToPost(supabase, master.post_id, vAsset.id);
      } catch (e) {
        failed.push(pf.platform);
        const { logStudioFailure } = await import("./ai-gateway.server");
        logStudioFailure("creative", "retryPlatformVariant", e, { platform: pf.platform });
      }
    }

    return { created, failed };
  });
