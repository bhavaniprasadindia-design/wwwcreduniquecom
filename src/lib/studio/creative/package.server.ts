/**
 * One-click publishing package generator (server-only).
 *
 * When a creative is generated the studio also produces EVERYTHING needed to
 * publish it in one click: title, caption, platform-specific hashtags, SEO
 * keywords, alt text, CTA, a suggested publish time, plus YouTube thumbnail and
 * Pinterest pin copy.
 *
 * This is ONE cheap text call (no image) — consistent with the "one AI IMAGE
 * per creative" rule, which caps IMAGE generations, not copywriting. On any AI
 * failure we fall back to a safe, brand-derived package so generation never
 * hard-fails.
 */

import { aiChatJson, logStudioFailure } from "../ai-gateway.server";
import {
  CTA_LIBRARY,
  COMPLIANCE_FORBIDDEN,
  COMPLIANCE_POSITIONING,
  type BrandProfile,
} from "../brand";
import {
  BRAND_HASHTAG,
  HASHTAG_RULES,
  capHashtags,
  cleanHashtag,
  type PublishingPackage,
} from "./formats";
import { objectiveByValue, type BusinessObjective } from "./objectives";

const PKG_MODEL = "google/gemini-3-flash-preview";
const PKG_TIMEOUT_MS = 30_000;

export interface PackageContext {
  brief: string;
  headline?: string;
  support?: string;
  creativeTypeLabel?: string;
  loanTopic?: string;
  audience?: string;
  offer?: string;
  /** Platform output values the creative is being rendered for. */
  platforms: string[];
  cta?: string;
  /** Business objective value — adapts caption, hashtags, CTA and SEO. */
  objective?: string;
}


function clampStr(text: unknown, max: number, fallback: string): string {
  if (typeof text !== "string" || !text.trim()) return fallback;
  return text.trim().replace(/\s+/g, " ").slice(0, max);
}

function asStringArray(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return v.filter((x): x is string => typeof x === "string" && x.trim().length > 0);
}

/**
 * Which hashtag policies apply for this creative. Instagram/Facebook/LinkedIn/
 * Pinterest/YouTube/WhatsApp map from the selected outputs; X (twitter) is
 * always included because captions are frequently cross-posted there.
 */
function hashtagPlatformsFor(platforms: string[]): string[] {
  const set = new Set<string>(["twitter"]);
  for (const p of platforms) {
    if (HASHTAG_RULES[p]) set.add(p);
  }
  // Instagram story shares Instagram's pool cap; ensure the feed rule exists too.
  if (set.has("instagram_story")) set.add("instagram_post");
  return [...set];
}

/** Approved hashtag pool for an objective (brand tag always first). */
function objectiveHashtagPool(objective: BusinessObjective): string[] {
  return [BRAND_HASHTAG, ...objective.hashtags].filter(
    (v, i, a) => a.indexOf(v) === i,
  );
}

/** Safe, brand-derived package used if the model fails or returns junk. */
function fallbackPackage(
  profile: BrandProfile,
  ctx: PackageContext,
): PublishingPackage {
  const objective = objectiveByValue(ctx.objective);
  const pool = objectiveHashtagPool(objective);
  const ctaLib = [
    ...objective.ctas,
    ...(profile.cta_library?.length ? profile.cta_library : CTA_LIBRARY),
  ].filter((v, i, a) => a.indexOf(v) === i);
  const topic = ctx.loanTopic || ctx.creativeTypeLabel || objective.label;
  const title = clampStr(ctx.headline || ctx.brief, 80, `CredUnique — ${topic}`);
  const caption = clampStr(
    ctx.support || ctx.brief,
    280,
    `Strategic loan guidance, business banking solutions and financial advisory for Indian businesses. ${ctaLib[0]}.`,
  );
  const hashtags: Record<string, string[]> = {};
  for (const p of hashtagPlatformsFor(ctx.platforms)) {
    hashtags[p] = capHashtags(pool, p);
  }
  return {
    title,
    caption,
    hashtags,
    seo_keywords: objective.seoKeywords,
    alt_text: clampStr(
      ctx.headline || ctx.brief,
      120,
      `CredUnique branded creative about ${topic}`,
    ),
    cta: ctx.cta || ctaLib[0],
    suggested_publish_time: "Tue–Thu, 11:00 AM or 7:00 PM IST",
    youtube_thumbnail_title: clampStr(ctx.headline || topic, 40, "CredUnique Guidance"),
    pinterest_title: clampStr(ctx.headline || `CredUnique — ${topic}`, 100, "CredUnique Financial Guidance"),
    pinterest_description: caption,
  };
}


/**
 * Generate the full publishing package. Hashtags are always constrained to the
 * approved brand pool and capped per platform via {@link capHashtags}.
 */
export async function generatePublishingPackage(
  profile: BrandProfile,
  ctx: PackageContext,
): Promise<PublishingPackage> {
  const fallback = fallbackPackage(profile, ctx);
  const apiKey = process.env.LOVABLE_API_KEY;
  if (!apiKey) return fallback;

  const objective = objectiveByValue(ctx.objective);
  const pool = objectiveHashtagPool(objective);
  const ctaLib = [
    ...objective.ctas,
    ...(profile.cta_library?.length ? profile.cta_library : CTA_LIBRARY),
  ].filter((v, i, a) => a.indexOf(v) === i);
  const platforms = hashtagPlatformsFor(ctx.platforms);
  const rulesText = platforms
    .map((p) => {
      const r = HASHTAG_RULES[p];
      return `- ${r.label} (${p}): ${r.min}–${r.max} hashtags`;
    })
    .join("\n");

  const system = [
    "You are a senior social-media marketing strategist for CredUnique, a premium India-first financial advisory brand (Strategic Loan Guidance, Business Banking Solutions & Financial Advisory). CredUnique is NOT a lender.",
    "Produce a COMPLETE publishing package for ONE marketing creative. Calm, confident, advisory — never pushy or hypey.",
    "Return STRICT JSON only with this exact shape:",
    '{"title": string, "caption": string, "hashtags": { "<platform>": string[] }, "seo_keywords": string[], "alt_text": string, "cta": string, "suggested_publish_time": string, "youtube_thumbnail_title": string, "pinterest_title": string, "pinterest_description": string}',
    "HASHTAG RULES — generate a dedicated set PER platform, respecting these counts:",
    rulesText,
    `Always include ${BRAND_HASHTAG} in every non-empty set.`,
    `CAMPAIGN OBJECTIVE: ${objective.label}. ${objective.copyAngle}`,
    `Choose ONLY relevant hashtags from or closely aligned to this approved pool: ${pool.join(" ")}.`,
    "Mix broad industry + niche service + (when applicable) local/India hashtags. NO spam, NO random trending tags, NO duplicates, NO misleading tags.",
    "Field rules:",
    "- title: MAX ~80 chars, benefit-led, no ending period.",
    "- caption: 2–4 short sentences, MAX ~300 chars, value-first with a soft CTA.",
    "- seo_keywords: 5–8 lowercase search phrases.",
    "- alt_text: MAX ~120 chars, factual description of the creative for accessibility/SEO.",
    `- cta: choose the single best option from: ${ctaLib.join(" | ")}.`,
    "- suggested_publish_time: a concise IST recommendation (day window + time).",
    "- youtube_thumbnail_title: MAX ~40 chars, punchy.",
    "- pinterest_title: MAX ~100 chars keyword-rich. pinterest_description: MAX ~300 chars keyword-rich.",
    `- COMPLIANCE: never imply ${COMPLIANCE_FORBIDDEN.slice(0, 5).join(", ")} or guaranteed outcomes. Position as ${COMPLIANCE_POSITIONING.slice(0, 4).join(", ")}.`,
    "- Correct spelling/grammar. No emojis inside title/alt_text. Hashtag arrays contain '#Tag' strings only.",
  ].join("\n");

  const user = [
    `BRIEF: ${ctx.brief}`,
    ctx.headline ? `HEADLINE ON IMAGE: ${ctx.headline}` : "",
    ctx.support ? `SUPPORT LINE ON IMAGE: ${ctx.support}` : "",
    ctx.creativeTypeLabel ? `CREATIVE TYPE: ${ctx.creativeTypeLabel}` : "",
    ctx.loanTopic ? `TOPIC / SERVICE: ${ctx.loanTopic}` : "",
    ctx.audience ? `AUDIENCE: ${ctx.audience}` : "",
    ctx.offer ? `OFFER: ${ctx.offer}` : "",
    `TARGET PLATFORMS: ${platforms.join(", ")}`,
  ]
    .filter(Boolean)
    .join("\n");

  try {
    const raw = (await aiChatJson({
      apiKey,
      model: PKG_MODEL,
      system,
      user,
      module: "creative",
      operation: "publishingPackage",
      timeoutMs: PKG_TIMEOUT_MS,
    })) as Record<string, unknown>;

    // Rebuild hashtags safely: only approved-style tags, brand tag first, capped.
    const rawHashtags = (raw.hashtags && typeof raw.hashtags === "object"
      ? (raw.hashtags as Record<string, unknown>)
      : {}) as Record<string, unknown>;
    const hashtags: Record<string, string[]> = {};
    for (const p of platforms) {
      const suggested = asStringArray(rawHashtags[p])
        .map(cleanHashtag)
        .filter((t): t is string => t !== null);
      // Backfill from the objective pool so we always meet the platform minimum.
      const platformPool = suggested.length ? [...suggested, ...pool] : pool;
      hashtags[p] = capHashtags(platformPool, p);
    }

    const seo = asStringArray(raw.seo_keywords)
      .map((s) => s.trim().toLowerCase())
      .slice(0, 8);

    return {
      title: clampStr(raw.title, 80, fallback.title),
      caption: clampStr(raw.caption, 300, fallback.caption),
      hashtags,
      seo_keywords: seo.length ? seo : fallback.seo_keywords,
      alt_text: clampStr(raw.alt_text, 120, fallback.alt_text),
      cta: clampStr(raw.cta, 60, fallback.cta),
      suggested_publish_time: clampStr(
        raw.suggested_publish_time,
        60,
        fallback.suggested_publish_time,
      ),
      youtube_thumbnail_title: clampStr(
        raw.youtube_thumbnail_title,
        40,
        fallback.youtube_thumbnail_title,
      ),
      pinterest_title: clampStr(raw.pinterest_title, 100, fallback.pinterest_title),
      pinterest_description: clampStr(
        raw.pinterest_description,
        300,
        fallback.pinterest_description,
      ),
    };
  } catch (e) {
    logStudioFailure("creative", "publishingPackage", e);
    return fallback;
  }
}

/* ------------------------------------------------------------------ *
 * Founder personal-voice caption
 * ------------------------------------------------------------------ */

const PERSONAL_MODEL = "google/gemini-3-flash-preview";
const PERSONAL_TIMEOUT_MS = 30_000;

/** Founder name used for the first-person personal-voice caption. */
const FOUNDER_NAME = "Bhavani Prasad";

/** Safe, brand-derived personal caption used if the model fails or returns junk. */
function fallbackPersonalCaption(ctx: PackageContext): string {
  const topic = ctx.loanTopic || ctx.creativeTypeLabel || "business finance";
  return [
    `Over the years, I've sat across the table from so many business owners who felt stuck — not because their business wasn't good, but because the funding side felt confusing and overwhelming.`,
    `What I've learned is that the right guidance at the right time changes everything. Clear steps, honest advice, and someone who actually understands ${topic}.`,
    `That's exactly why we built CredUnique — to guide, not to pressure. If you're thinking about your next step, I'm always happy to help.`,
  ].join("\n\n");
}

/**
 * Generate a first-person, founder personal-voice caption written as if from
 * {@link FOUNDER_NAME}: a short personal story / observation / reflection tied
 * to the concept, warm and human, mentioning CredUnique naturally near the END
 * rather than opening with a pitch. This is a separate cheap text call (no
 * image) that runs alongside the business publishing package. On any AI failure
 * we fall back to a safe brand-derived caption so generation never hard-fails.
 */
export async function generatePersonalCaption(
  profile: BrandProfile,
  ctx: PackageContext,
): Promise<string> {
  const fallback = fallbackPersonalCaption(ctx);
  const apiKey = process.env.LOVABLE_API_KEY;
  if (!apiKey) return fallback;

  const topic = ctx.loanTopic || ctx.creativeTypeLabel || "business finance";
  const system = [
    `You write in the FIRST-PERSON voice of ${FOUNDER_NAME}, the founder of CredUnique — an India-first financial advisory brand (Strategic Loan Guidance, Business Banking Solutions & Financial Advisory). CredUnique is NOT a lender.`,
    "Write ONE personal-voice social caption as if the founder is speaking directly and warmly to their own network — a short personal story, observation or reflection tied to the topic.",
    "STYLE: first-person ('I', 'we'), warm, human, humble and conversational — NOT corporate, NOT a sales pitch, NO hype.",
    "STRUCTURE: open with the personal story/observation. Mention CredUnique NATURALLY only near the END, as a soft, low-key invitation — never open with a pitch.",
    "LENGTH: 3–5 short sentences / small paragraphs, roughly 400–700 characters. No headings, no bullet points, no emojis.",
    "COMPLIANCE: never imply guaranteed loans, guaranteed approval or guaranteed outcomes. Position as guidance, clarity and support.",
    'Return STRICT JSON only: {"caption": string}. The caption is plain text (line breaks allowed inside the string).',
  ].join("\n");

  const user = [
    `TOPIC / CONCEPT: ${topic}`,
    ctx.brief ? `CAMPAIGN BRIEF: ${ctx.brief}` : "",
    ctx.headline ? `RELATED HEADLINE: ${ctx.headline}` : "",
    ctx.audience ? `AUDIENCE: ${ctx.audience}` : "",
    profile.brand_voice ? `BRAND VOICE (adapt to a personal register): ${profile.brand_voice}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  try {
    const raw = (await aiChatJson({
      apiKey,
      model: PERSONAL_MODEL,
      system,
      user,
      module: "creative",
      operation: "personalCaption",
      timeoutMs: PERSONAL_TIMEOUT_MS,
    })) as Record<string, unknown>;
    const caption = typeof raw.caption === "string" ? raw.caption.trim() : "";
    return caption.length >= 40 ? caption.slice(0, 1200) : fallback;
  } catch (e) {
    logStudioFailure("creative", "personalCaption", e);
    return fallback;
  }
}
