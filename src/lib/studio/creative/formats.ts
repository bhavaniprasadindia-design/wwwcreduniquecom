/**
 * Hero-template output formats (client-safe — no server imports).
 *
 * The hybrid engine generates ONE AI photo and renders the finished creative
 * deterministically at the exact platform dimensions below. The AI photo is
 * generated once at the master platform's size and cover-fit into every other
 * frame — so producing (or later adding) more platform variants costs ZERO
 * additional AI generations.
 */

export interface HeroFormat {
  name: string;
  /** Final rendered width in px. */
  w: number;
  /** Final rendered height in px. */
  h: number;
  /** gpt-image-2 generation size for the source photo. */
  aiSize: string;
}

/** Requested aspect (CREATIVE_ASPECTS value) → hero output format. */
export const HERO_FORMAT_BY_ASPECT: Record<string, HeroFormat> = {
  square: { name: "square", w: 1080, h: 1080, aiSize: "1024x1024" },
  portrait: { name: "story", w: 1080, h: 1920, aiSize: "1024x1536" },
  landscape: { name: "landscape", w: 1200, h: 628, aiSize: "1536x1024" },
};

export function heroFormatForAspect(aspect: string): HeroFormat {
  return HERO_FORMAT_BY_ASPECT[aspect] ?? HERO_FORMAT_BY_ASPECT.square;
}

/**
 * Platform output presets. Each maps a PLATFORM_FORMATS value (brand.ts) to the
 * exact pixel dimensions that platform expects, plus the gpt-image-2 source size
 * used ONLY when this platform is the master (the single AI photo is reused for
 * all other platforms via cover-fit). `orientation` mirrors brand.ts.
 */
export interface PlatformOutput extends HeroFormat {
  /** PLATFORM_FORMATS value from brand.ts. */
  platform: string;
  orientation: "square" | "portrait" | "landscape";
}

export const PLATFORM_OUTPUTS: Record<string, PlatformOutput> = {
  instagram_post: {
    platform: "instagram_post",
    name: "instagram_post",
    orientation: "square",
    w: 1080,
    h: 1080,
    aiSize: "1024x1024",
  },
  instagram_story: {
    platform: "instagram_story",
    name: "instagram_story",
    orientation: "portrait",
    w: 1080,
    h: 1920,
    aiSize: "1024x1536",
  },
  facebook_post: {
    platform: "facebook_post",
    name: "facebook_post",
    orientation: "landscape",
    w: 1200,
    h: 630,
    aiSize: "1536x1024",
  },
  linkedin_post: {
    platform: "linkedin_post",
    name: "linkedin_post",
    orientation: "square",
    w: 1200,
    h: 1200,
    aiSize: "1024x1024",
  },
  youtube_thumbnail: {
    platform: "youtube_thumbnail",
    name: "youtube_thumbnail",
    orientation: "landscape",
    w: 1280,
    h: 720,
    aiSize: "1536x1024",
  },
  x_post: {
    platform: "x_post",
    name: "x_post",
    orientation: "landscape",
    w: 1600,
    h: 900,
    aiSize: "1536x1024",
  },
  whatsapp_square: {
    platform: "whatsapp_square",
    name: "whatsapp_square",
    orientation: "square",
    w: 1080,
    h: 1080,
    aiSize: "1024x1024",
  },
  whatsapp_vertical: {
    platform: "whatsapp_vertical",
    name: "whatsapp_vertical",
    orientation: "portrait",
    w: 1080,
    h: 1350,
    aiSize: "1024x1536",
  },
  whatsapp_status: {
    platform: "whatsapp_status",
    name: "whatsapp_status",
    orientation: "portrait",
    w: 1080,
    h: 1920,
    aiSize: "1024x1536",
  },
  pinterest_pin: {
    platform: "pinterest_pin",
    name: "pinterest_pin",
    orientation: "portrait",
    w: 1000,
    h: 1500,
    aiSize: "1024x1536",
  },
  // Website destinations (Phase 2/3 wiring) — Home Page + Landing Pages render
  // at 1920×1080 so they can be dropped straight into website hero slots. Same
  // render target for both destination kinds; the destination_kind/_key on the
  // asset metadata drives the label.
  website_hero: {
    platform: "website_hero",
    name: "website_hero",
    orientation: "landscape",
    w: 1920,
    h: 1080,
    aiSize: "1536x1024",
  },
};

export function platformOutput(value: string): PlatformOutput | undefined {
  return PLATFORM_OUTPUTS[value];
}

/** All supported platform output values (for iteration / validation). */
export const PLATFORM_OUTPUT_VALUES = Object.keys(PLATFORM_OUTPUTS);

/* ------------------------------------------------------------------ *
 * One-click publishing package (client-safe types + platform rules)
 * ------------------------------------------------------------------ */

/**
 * Per-platform hashtag policy. `min`/`max` follow the reach guidelines each
 * network rewards (Instagram loves many, LinkedIn/X reward restraint). These
 * caps are enforced BOTH when generating and when appending during publishing.
 */
export interface HashtagRule {
  platform: string;
  label: string;
  min: number;
  max: number;
}

export const HASHTAG_RULES: Record<string, HashtagRule> = {
  // Instagram (feed + story): hard-capped to 5 because Blotato/Meta's IG
  // publish endpoint rejects any post with more than 5 hashtags (HTTP 422:
  // "Instagram allows a maximum of 5 hashtags per post."). Both instagram_post
  // and instagram_story share this limit.
  instagram_post: { platform: "instagram_post", label: "Instagram", min: 3, max: 5 },
  instagram_story: { platform: "instagram_story", label: "Instagram Story", min: 3, max: 5 },
  facebook_post: { platform: "facebook_post", label: "Facebook", min: 3, max: 5 },
  linkedin_post: { platform: "linkedin_post", label: "LinkedIn", min: 3, max: 5 },
  twitter: { platform: "twitter", label: "X (Twitter)", min: 2, max: 3 },
  pinterest_pin: { platform: "pinterest_pin", label: "Pinterest", min: 5, max: 10 },
  youtube_thumbnail: { platform: "youtube_thumbnail", label: "YouTube", min: 3, max: 5 },
  whatsapp_status: { platform: "whatsapp_status", label: "WhatsApp", min: 0, max: 3 },
};

/** Approved, brand-relevant hashtags. The engine only picks from this pool. */
export const BRAND_HASHTAG = "#CredUnique";
export const APPROVED_HASHTAGS = [
  "#CredUnique",
  "#BusinessLoan",
  "#MSMEFinance",
  "#LoanAgainstProperty",
  "#WorkingCapital",
  "#HomeLoan",
  "#BusinessGrowth",
  "#FinancialGuidance",
  "#BusinessBanking",
  "#StartupFunding",
  "#CreditScore",
  "#ProjectFinance",
  "#LoanConsultancy",
  "#FinancialAdvisory",
  "#SMEFinance",
  "#Entrepreneurship",
  "#IndianBusiness",
  "#FundingReady",
];

/** Complete publishing package generated alongside each creative. */
export interface PublishingPackage {
  title: string;
  /**
   * platform value → genuinely distinct, platform-native, ready-to-paste
   * English caption. Same keying pattern as `hashtags`. A legacy single-string
   * `caption` may still exist on old stored assets — read via `captionFor()`.
   */
  captions: Record<string, string>;
  /**
   * Optional per-platform Telugu caption (natural Telugu script). Displayed
   * alongside the English caption for reuse (WhatsApp forwards, manual reposts).
   * Publishing to the image itself still uses the English caption — Telugu is
   * a reference block, never overrides the primary caption.
   */
  captions_te?: Record<string, string>;
  /** platform value → ordered hashtag list (already capped per HASHTAG_RULES). */
  hashtags: Record<string, string[]>;
  seo_keywords: string[];
  alt_text: string;
  cta: string;
  suggested_publish_time: string;
  youtube_thumbnail_title: string;
  pinterest_title: string;
  pinterest_description: string;
}

/**
 * Read the caption for a platform from a package, tolerant of BOTH the new
 * per-platform `captions` record and legacy single-string `caption` (old
 * batches). Falls back to the first available caption so a row is never blank.
 */
export function captionFor(
  pkg:
    | (Partial<PublishingPackage> & { caption?: string | Record<string, string> })
    | null
    | undefined,
  platformKey: string,
): string {
  if (!pkg) return "";
  const captions = pkg.captions;
  if (captions && typeof captions === "object") {
    if (captions[platformKey]) return captions[platformKey];
    const first = Object.values(captions).find((v) => v && v.trim());
    if (first) return first;
  }
  // Legacy shape: caption could be a plain string or an old record.
  const legacy = (pkg as { caption?: string | Record<string, string> }).caption;
  if (typeof legacy === "string") return legacy;
  if (legacy && typeof legacy === "object") {
    return legacy[platformKey] || Object.values(legacy).find((v) => v && v.trim()) || "";
  }
  return "";
}

/**
 * Read a per-platform personal (founder-voice) caption, tolerant of the new
 * `Record<string,string>` shape and the legacy single string.
 */
export function personalCaptionFor(
  personal: Record<string, string> | string | null | undefined,
  platformKey: string,
): string {
  if (!personal) return "";
  if (typeof personal === "string") return personal;
  if (personal[platformKey]) return personal[platformKey];
  return Object.values(personal).find((v) => v && v.trim()) || "";
}

/**
 * Normalise a raw tag into a valid, deduped hashtag (`#CamelCase`, no spaces,
 * alphanumerics only). Returns null for junk so callers can drop it.
 */
export function cleanHashtag(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const body = raw.replace(/[^0-9a-zA-Z]/g, "");
  if (!body || /^\d+$/.test(body)) return null;
  return `#${body}`;
}

/**
 * Build the final hashtag list for a platform: brand tag first, deduped,
 * capped to the platform's max. `pool` should already be cleaned.
 */
export function capHashtags(pool: string[], platform: string): string[] {
  const rule = HASHTAG_RULES[platform];
  const max = rule ? rule.max : 5;
  const seen = new Set<string>();
  const out: string[] = [];
  const add = (t: string) => {
    const key = t.toLowerCase();
    if (!seen.has(key) && out.length < max) {
      seen.add(key);
      out.push(t);
    }
  };
  if (max > 0) add(BRAND_HASHTAG);
  for (const t of pool) {
    const c = cleanHashtag(t);
    if (c) add(c);
  }
  return out;
}

/* ------------------------------------------------------------------ *
 * Human-readable download filenames
 * ------------------------------------------------------------------ */

/** Minimal asset shape needed to build a clean download filename. */
export interface DownloadNamable {
  asset_type?: string | null;
  creative_type?: string | null;
  aspect?: string | null;
  mime_type?: string | null;
  width?: number | null;
  height?: number | null;
  original_name?: string | null;
  source?: string | null;
  metadata?: {
    platform?: string | null;
    campaign_name?: string | null;
    concept?: string | null;
  } | null;
}

const MIME_EXT: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "video/mp4": "mp4",
  "video/quicktime": "mov",
};

/** Lowercase + collapse anything non-alphanumeric into single underscores. */
function slug(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function extForAsset(asset: DownloadNamable): string {
  if (asset.mime_type && MIME_EXT[asset.mime_type]) return MIME_EXT[asset.mime_type];
  if (asset.original_name && asset.original_name.includes(".")) {
    const e = asset.original_name.split(".").pop()!.toLowerCase();
    if (e) return e;
  }
  return asset.asset_type === "video" ? "mp4" : "png";
}

/**
 * Build a clear, professional, self-explanatory download filename following the
 * convention:
 *   credunique_<campaign>_<concept>_<platform>_<WxH>.<ext>
 * e.g. `credunique_home-loan_premium-corporate_instagram-post_1080x1080.png`.
 *
 * Every segment is optional and dropped cleanly when unknown (never `undefined`
 * or a UUID). Uploaded (non-AI) files keep their original base name plus the
 * size suffix when dimensions are known.
 */
export function creativeFilename(asset: DownloadNamable): string {
  const ext = extForAsset(asset);
  const size =
    asset.width && asset.height ? `${asset.width}x${asset.height}` : "";

  // Uploaded assets: preserve the operator's own name, add size when known.
  if (asset.source && asset.source !== "ai" && asset.original_name) {
    const dot = asset.original_name.lastIndexOf(".");
    const base = slug(dot > 0 ? asset.original_name.slice(0, dot) : asset.original_name);
    const parts = [base || "credunique_asset", size].filter(Boolean);
    return `${parts.join("_")}.${ext}`;
  }

  const campaign = asset.metadata?.campaign_name ? slug(asset.metadata.campaign_name) : "";
  const concept = asset.metadata?.concept ? slug(asset.metadata.concept) : "";
  const platform =
    asset.metadata?.platform || asset.creative_type || asset.aspect || "creative";
  const parts = ["credunique", campaign, concept, slug(platform), size].filter(Boolean);
  return `${parts.join("_")}.${ext}`;
}

/* ------------------------------------------------------------------ *
 * Ad-campaign size presets (Meta + LinkedIn paid placements)
 *
 * A separate, opt-in list of ad-buy sizes surfaced in Creative Studio's
 * "Ad Campaign Sizes" section. Every preset maps to an EXISTING
 * PLATFORM_OUTPUTS render target so the image pipeline stays untouched —
 * we don't add new render targets, we just re-label existing sizes with the
 * network-specific ad label so the operator picks the right placement.
 *
 * Meta covers Facebook + Instagram — they share identical ad specs, so one
 * render serves both networks with no duplicate generation.
 * ------------------------------------------------------------------ */

export type AdCampaignGroup = "meta" | "linkedin";

export interface AdCampaignPreset {
  /** Unique preset id (checkbox key + synthetic account-key prefix). */
  id: string;
  group: AdCampaignGroup;
  label: string;
  /**
   * Compact destination label shown on asset cards / gallery / Excel.
   * These images are for manual upload into Meta Ads Manager or LinkedIn
   * Campaign Manager — they are NOT auto-published to any specific connected
   * social account — so we surface the ad platform + format instead of a
   * misleading organic-network name like "Instagram Post".
   */
  displayLabel: string;
  width: number;
  height: number;
  /** PLATFORM_OUTPUTS key the render actually uses. */
  underlyingFormat: string;
  /** Optional footnote shown next to the checkbox. */
  note?: string;
  /**
   * Carousel = 2–10 DISTINCT images per placement, NOT one image repeated.
   * When true, the operator sees a cost warning before generating.
   */
  carousel?: boolean;
}

export const AD_CAMPAIGN_PRESETS: AdCampaignPreset[] = [
  { id: "meta_square",           group: "meta",     label: "Square",        displayLabel: "Meta Ads - Square",         width: 1080, height: 1080, underlyingFormat: "instagram_post" },
  { id: "meta_portrait_4x5",     group: "meta",     label: "Portrait 4:5",  displayLabel: "Meta Ads - Portrait",       width: 1080, height: 1350, underlyingFormat: "whatsapp_vertical" },
  { id: "meta_story_reels",      group: "meta",     label: "Story / Reels", displayLabel: "Meta Ads - Story/Reels",    width: 1080, height: 1920, underlyingFormat: "instagram_story" },
  { id: "meta_carousel",         group: "meta",     label: "Carousel",      displayLabel: "Meta Ads - Carousel",       width: 1080, height: 1080, underlyingFormat: "instagram_post", carousel: true },
  { id: "linkedin_square",       group: "linkedin", label: "Square",        displayLabel: "LinkedIn Ads - Square",     width: 1200, height: 1200, underlyingFormat: "linkedin_post" },
  { id: "linkedin_landscape",    group: "linkedin", label: "Landscape",     displayLabel: "LinkedIn Ads - Landscape",  width: 1200, height: 627,  underlyingFormat: "facebook_post" },
  { id: "linkedin_portrait_4x5", group: "linkedin", label: "Portrait 4:5",  displayLabel: "LinkedIn Ads - Portrait",   width: 1080, height: 1350, underlyingFormat: "whatsapp_vertical", note: "mobile-only, won't display on desktop" },
];

/** Distinct images generated when the Carousel checkbox is on. */
export const AD_CAMPAIGN_CAROUSEL_COUNT = 3;

/**
 * Resolve the ad-preset display label from a synthetic account_key like
 * `ad_meta_carousel_2_v1`. Returns null when the key isn't an ad-preset key.
 * Handles carousel slot suffixes (`_1`, `_2`, …) and variation suffixes
 * (`_v1`, `_v2`, …). Some preset ids themselves end in digits
 * (e.g. `meta_portrait_4x5`), so we try the full remainder first before
 * stripping a trailing numeric slot.
 */
export function adPresetLabelFromKey(key: string | null | undefined): string | null {
  if (!key || !key.startsWith("ad_")) return null;
  const base = key.replace(/^ad_/, "").replace(/_v\d+$/, "");
  const candidates = [base, base.replace(/_\d+$/, "")];
  for (const cand of candidates) {
    const hit = AD_CAMPAIGN_PRESETS.find((p) => p.id === cand);
    if (hit) return hit.displayLabel;
  }
  return null;
}

/** Network half of the display label (e.g. "Meta Ads"). */
export function adPresetNetworkFromKey(key: string | null | undefined): string | null {
  const label = adPresetLabelFromKey(key);
  if (!label) return null;
  return label.split(" - ")[0] ?? label;
}
/** Format half of the display label (e.g. "Square", "Story/Reels"). */
export function adPresetFormatFromKey(key: string | null | undefined): string | null {
  const label = adPresetLabelFromKey(key);
  if (!label) return null;
  const parts = label.split(" - ");
  return parts[1] ?? label;
}

