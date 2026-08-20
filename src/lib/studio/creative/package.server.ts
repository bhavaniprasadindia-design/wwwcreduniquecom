/**
 * One-click publishing package generator (server-only).
 *
 * When a creative is generated the studio also produces EVERYTHING needed to
 * publish it in one click: title, per-platform captions, platform-specific
 * hashtags, SEO keywords, alt text, CTA, a suggested publish time, plus YouTube
 * thumbnail and Pinterest pin copy.
 *
 * Captions are generated PER PLATFORM (same pattern as hashtags) in ONE cheap
 * text call — a Facebook caption reads differently from a LinkedIn or Instagram
 * caption (tone, length, platform-native style), and each builds in the correct
 * website-link behaviour for that platform. Captions do NOT auto-insert
 * cross-platform "follow us on X/Instagram/…" lines — cross-promotion is a
 * deliberate strategic choice, not an automatic addition. This caps IMAGE
 * generations (one AI IMAGE per creative), not copywriting. On any AI failure
 * we fall back to a safe, brand-derived package so generation never hard-fails.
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
import {
  CAPTION_PLATFORMS,
  CAPTION_PLATFORM_KEYS,
  type CaptionPlatform,
} from "./handles";
import { objectiveByValue, type BusinessObjective } from "./objectives";
import { containsPlaceSubstring, stripPlaceNames } from "./place-names";

/**
 * Location-agnostic policy rule injected into every marketing prompt in this
 * module. No city, neighborhood, locality, district, state, landmark, or
 * geographic area may appear in generated copy or tags — captions, titles,
 * alt text, hashtags, SEO keywords, Pinterest fields, personal-voice
 * captions. The single locked exception is the address in the contact
 * stack, which is rendered separately (not via any AI copy).
 */
const NO_LOCATION_RULE =
  'LOCATION POLICY: NEVER mention any city, neighborhood, locality, district, state, region, landmark, or geographic area (e.g. "Hyderabad", "Secunderabad", "Jubilee Hills", "Banjara Hills", "HITEC City", "Gachibowli", "Madhapur", "Kondapur", "Ameerpet", "Telangana", "Andhra Pradesh", or any other place name) in ANY caption, title, alt text, SEO keyword, Pinterest field or hashtag. Keep everything fully location-agnostic. Audience context (e.g. "tech professionals", "business owners") should inform tone, never surface as a place name. Do NOT emit hashtags that embed place names such as #Hyderabad, #JubileeHills, #Madhapur, #HitechCity, #HyderabadRealEstate or #TelanganaBusiness.';

/** Sanitize a prose field; falls back to `fb` when result is broken/empty. */
function sanitizeProse(text: string, fb: string, minLen = 8): string {
  const stripped = stripPlaceNames(text, { minLen });
  return stripped && stripped.length >= minLen ? stripped : fb;
}

/** Drop any hashtag whose text contains a place-name substring. */
function filterPlaceHashtags(tags: string[]): string[] {
  return tags.filter((t) => !containsPlaceSubstring(t));
}

/** Drop any SEO keyword phrase containing a place-name substring. */
function filterPlaceKeywords(keywords: string[]): string[] {
  return keywords.filter((k) => !containsPlaceSubstring(k));
}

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
  /** Creative-concept label (e.g. "Premium Corporate") — varies copy by concept. */
  conceptLabel?: string;
  /** Brand website (e.g. "www.credunique.com") for clickable-link CTAs. */
  website?: string;
  /** Brand social handles (social_links) for cross-platform follow mentions. */
  social?: Record<string, string>;
  /**
   * Knowledge Base grounding (optional). `faqs` = real customer questions and
   * answers; `topPosts` = past posts that actually performed well. Both are
   * injected as REFERENCE for language and structure — never copied verbatim.
   */
  faqs?: string;
  topPosts?: string;

}


function clampStr(text: unknown, max: number, fallback: string): string {
  if (typeof text !== "string" || !text.trim()) return fallback;
  return text.trim().replace(/\s+/g, " ").slice(0, max);
}

/** Like clampStr but preserves intentional line breaks (for captions). */
function clampMultiline(text: unknown, max: number, fallback: string): string {
  if (typeof text !== "string" || !text.trim()) return fallback;
  return text.trim().replace(/[ \t]+/g, " ").slice(0, max);
}

/**
 * Word-boundary trim with ellipsis, used to keep the X (Twitter) caption
 * under Blotato/Meta's hard 280-character post limit. We cap the caption at
 * a lower budget than 280 so the appended hashtags (avg ~50 chars total for
 * 2–3 approved tags) still fit within the platform limit. A defensive final
 * clamp on the assembled `caption + \n\n + hashtags` string runs in the
 * Blotato publisher (`blotato.functions.ts`) as a safety net.
 */
export function clampTweetCaption(text: string, max = 220): string {
  const t = (text || "").trim().replace(/\s+/g, " ");
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  const stem = lastSpace > max * 0.5 ? cut.slice(0, lastSpace) : cut;
  return `${stem.replace(/[.,;:!?\-–—]+$/, "")}…`;
}

function asStringArray(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return v.filter((x): x is string => typeof x === "string" && x.trim().length > 0);
}

/**
 * Which hashtag policies apply for this creative. In the account-centric batch a
 * single creative is generated per account, but the publishing package is shared
 * shape across the whole batch, so we always produce a hashtag set for EVERY
 * distinct caption platform (derived from the configured accounts) that has a
 * rule — this guarantees each account's `hashtagKey` resolves in the exports,
 * regardless of which single render format triggered this generation. X
 * (twitter) is always included since captions are frequently cross-posted there.
 */
function hashtagPlatformsFor(platforms: string[]): string[] {
  const set = new Set<string>(["twitter"]);
  for (const p of platforms) {
    if (HASHTAG_RULES[p]) set.add(p);
  }
  // Cover every configured account's hashtag key that has a rule.
  for (const k of CAPTION_PLATFORM_KEYS) {
    if (HASHTAG_RULES[k]) set.add(k);
  }
  // Instagram story shares Instagram's pool cap; ensure the feed rule exists too.
  if (set.has("instagram_story")) set.add("instagram_post");
  return [...set];
}

/** Approved hashtag pool for an objective (brand tag always first, location tags filtered). */
function objectiveHashtagPool(objective: BusinessObjective): string[] {
  return filterPlaceHashtags(
    [BRAND_HASHTAG, ...objective.hashtags].filter(
      (v, i, a) => a.indexOf(v) === i,
    ),
  );
}

/* ------------------------------------------------------------------ *
 * Per-platform caption helpers (website link + cross-platform mention)
 * ------------------------------------------------------------------ */

/** Bare website display, e.g. "www.credunique.com" → "credunique.com". */
function websiteDisplay(website?: string): string {
  const w = (website || "www.credunique.com")
    .replace(/^https?:\/\//i, "")
    .replace(/\/+$/, "")
    .trim();
  return w.replace(/^www\./i, "") || "credunique.com";
}

// Cross-platform "follow us on <other platform>" mentions were removed from
// caption generation by design. The helper that resolved handles from
// social_links (mentionHandle) and its accountPrefixForCaptionKey import were
// deleted along with the prompt lines that used them.


/** Platform-native tone guidance for the caption prompt. */
const CAPTION_STYLE: Record<string, string> = {
  facebook_post:
    "Friendly, approachable middle-ground tone. 2–4 short sentences.",
  instagram_post:
    "Casual, warm and a little more personality. Short punchy sentences, line breaks welcome, tasteful.",
  linkedin_post:
    "Professional, insight-led and slightly longer-form (3–5 sentences). Thought-leadership register.",
  twitter:
    "Short, tight and punchy — respect X brevity, keep the whole caption well under 280 characters including any link.",
};

function styleFor(key: string): string {
  return (
    CAPTION_STYLE[key] ||
    "Clear, on-brand and concise, tailored to this platform's native style."
  );
}

/** Build a safe, brand-derived per-platform caption used as a fallback. */
function fallbackCaptionFor(
  p: CaptionPlatform,
  _i: number,
  ctx: PackageContext,
  base: string,
  cta: string,
): string {
  const site = websiteDisplay(ctx.website);
  const linkLine =
    p.link === "url"
      ? `Visit ${site} to check your eligibility.`
      : `Link in bio to check your eligibility.`;
  return [base, cta, linkLine]
    .map((s) => (s ?? "").trim())
    .filter(Boolean)
    .join("\n\n");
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
  const topicRaw = ctx.loanTopic || ctx.creativeTypeLabel || objective.label;
  const topic = stripPlaceNames(topicRaw, { minLen: 2 }) || objective.label;
  const conceptBit = ctx.conceptLabel ? ` — ${ctx.conceptLabel}` : "";
  const titleDefault = `CredUnique — ${topic}`;
  const title = sanitizeProse(
    clampStr(ctx.headline || ctx.brief, 80, titleDefault),
    titleDefault,
  );
  const baseDefault = `Strategic loan guidance, business banking solutions and financial advisory for Indian businesses${conceptBit}.`;
  const base = sanitizeProse(
    clampStr(ctx.support || ctx.brief, 240, baseDefault),
    baseDefault,
  );
  const cta = ctx.cta || ctaLib[0];

  const captions: Record<string, string> = {};
  CAPTION_PLATFORMS.forEach((p, i) => {
    captions[p.key] = fallbackCaptionFor(p, i, ctx, base, cta);
  });
  if (captions.twitter) captions.twitter = clampTweetCaption(captions.twitter);

  const hashtags: Record<string, string[]> = {};
  for (const p of hashtagPlatformsFor(ctx.platforms)) {
    hashtags[p] = capHashtags(pool, p);
  }
  const altDefault = `CredUnique branded creative about ${topic}`;
  // Telugu fallback: no offline translation available, so mirror the English
  // captions per platform. This guarantees `captions_te` is ALWAYS present in
  // the saved package — even when the AI package call errors/times out — so
  // the Publishing Package panel's Telugu block never silently disappears.
  const captions_te: Record<string, string> = { ...captions };

  return {
    title,
    captions,
    captions_te,
    hashtags,
    seo_keywords: filterPlaceKeywords(objective.seoKeywords),
    alt_text: sanitizeProse(
      clampStr(ctx.headline || ctx.brief, 120, altDefault),
      altDefault,
    ),
    cta,
    suggested_publish_time: "Tue–Thu, 11:00 AM or 7:00 PM IST",
    youtube_thumbnail_title: sanitizeProse(
      clampStr(ctx.headline || topic, 40, "CredUnique Guidance"),
      "CredUnique Guidance",
      4,
    ),
    pinterest_title: sanitizeProse(
      clampStr(ctx.headline || `CredUnique — ${topic}`, 100, "CredUnique Financial Guidance"),
      "CredUnique Financial Guidance",
    ),
    pinterest_description: base,
  };
}


/**
 * Generate the full publishing package. Captions AND hashtags are produced per
 * platform in a single call; hashtags are always constrained to the approved
 * brand pool and capped per platform via {@link capHashtags}.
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

  const site = websiteDisplay(ctx.website);
  // Per-platform caption instructions (tone + link behaviour). No automatic
  // cross-platform "follow us on X" promo lines — cross-promotion is a
  // deliberate manual choice, never inserted by default.
  const captionRules = CAPTION_PLATFORMS.map((p) => {
    const linkRule =
      p.link === "url"
        ? `Include the clickable website URL ${site} with a natural CTA (e.g. "Visit ${site} to check your eligibility"). ${site} auto-hyperlinks here.`
        : `Do NOT paste any URL (Instagram caption links are not clickable). Use "Link in bio" as the CTA instead.`;
    return `- "${p.key}" (${p.label}): ${styleFor(p.key)} ${linkRule}`;
  }).join("\n");
  const captionKeysJson = CAPTION_PLATFORM_KEYS.map((k) => `"${k}"`).join(", ");

  const system = [
    "You are a senior social-media marketing strategist for CredUnique, a premium India-first financial advisory brand (Strategic Loan Guidance, Business Banking Solutions & Financial Advisory). CredUnique is NOT a lender — we are advisors who match business owners and salaried professionals to the right lender from a 60+ bank/NBFC panel.",
    "BRAND DIFFERENTIATORS (weave ONE naturally per caption — never list them together, never all at once): 8+ years of advisory experience; access to 60+ banks and NBFCs; NO cold calls, ever; success-fee model — you only pay when a loan is actually disbursed; advisory-first (never pushy).",
    "Produce a COMPLETE publishing package for ONE marketing creative. Calm, confident, advisory — never pushy, never hypey, never salesy.",
    "Return STRICT JSON only with this exact shape:",
    '{"title": string, "captions": { "<platform>": string }, "captions_te": { "<platform>": string }, "hashtags": { "<platform>": string[] }, "seo_keywords": string[], "alt_text": string, "cta": string, "suggested_publish_time": string, "youtube_thumbnail_title": string, "pinterest_title": string, "pinterest_description": string}',
    `CAPTIONS (English) — write a GENUINELY DISTINCT, platform-native English caption for EACH of these keys: ${captionKeysJson}. They must NOT be the same text reworded slightly; vary tone, length and style per platform per the rules below:`,
    captionRules,
    "MANDATORY CAPTION STRUCTURE per caption (adapted to each platform's tone/length, NOT literal labels): (1) a SPECIFIC pain point a real customer of THIS loan product actually faces — describe the concrete situation in plain words (e.g. 'six lenders quoted six different rates on the same file', 'the top-up you were promised got stuck in verification for weeks', 'salary slips are clean but the score dropped 40 points after one missed EMI two years ago'). No vague hooks. (2) CredUnique's fix, tied to ONE concrete differentiator from the list above — reference it in natural prose, not as a bullet list. (3) A clear, low-pressure CTA (check eligibility, get a call back, DM us, visit the website — vary it).",
    "SPECIFICITY IS MANDATORY: read the BRIEF, HEADLINE, SUPPORT LINE and TOPIC below and write copy that could ONLY belong to this specific creative and product. Reference concrete numbers, lender behaviour, document realities, real decision moments. Do NOT write copy that would fit any other loan product with a name swap.",
    "BANNED PATTERNS (auto-reject and rewrite if you catch yourself using them): hollow openers ('In today's fast-paced world…', 'Are you struggling with…', 'Unlock your…', 'Dreams come true when…'); day-of-the-week filler ('Today is Saturday and…', 'This Monday morning…'); vague generic promises ('high conversion', 'best rates', 'smooth process'); feature-brochure lists; adjective piles; any sentence that would apply equally to a different loan/product creative.",
    "PREFER: one concrete observation from real advisory conversations; plain Indian-English words; short sentences; specific numbers over adjectives; a single insight per caption. Value-first, soft CTA at the end.",
    "DO NOT insert any 'follow us on <other platform>' / 'catch our updates on <other platform>' / cross-platform promo lines. Never mention or link to another social platform inside a caption.",
    `CAPTIONS (Telugu) — write a Telugu version of EACH platform caption in the "captions_te" object, using the SAME platform keys: ${captionKeysJson}. Rules: write in natural Telugu script (NOT transliteration, NOT Roman-Telugu). Keep the same 3-part structure (specific pain → CredUnique fix with one differentiator → CTA). Financial terms like "EMI", "credit score", "top-up", "NBFC", "OD limit", "LAP", "GST" MAY stay in English inside the Telugu sentence — that's how real Telugu-speaking business owners talk. Match the platform's tone/length exactly the way the English version does. Do NOT machine-translate the English — write it as if a bilingual Telugu-first copywriter drafted it fresh for a Telugu-speaking audience. Brand name "CredUnique" stays in English.`,
    "TELUGU PLAIN-LANGUAGE RULE (non-negotiable, applies to every captions_te entry): write everyday spoken Telugu the way a common person actually talks — the same plain-language bar we hold English to. A shopkeeper, driver, small-business owner or salaried worker with normal schooling should get the meaning in 2 seconds on first read. NO bookish, literary, Sanskritised, government-notice or news-anchor Telugu. NO stiff literal translation of polished English lines. NO Telugu equivalents of corporate/bookish jargon (e.g. do NOT translate 'optimize', 'leverage', 'seamless', 'empower', 'unlock', 'holistic', 'restructure', 'streamline', 'flexibility', 'breathing room', 'navigate', 'journey', 'transform', 'ecosystem' into their formal Telugu counterparts — rewrite the idea in plain spoken words instead). Prefer short sentences, everyday verbs, concrete nouns. If the English caption uses a corporate/abstract word, the Telugu MUST rephrase the underlying idea in common Telugu, not mirror the abstract word. Read each Telugu line aloud in your head — if it sounds like a bank circular, a legal notice, or a school textbook, rewrite it until it sounds like normal conversation.",
    "HASHTAG RULES — generate a dedicated set PER platform, respecting these counts:",
    rulesText,
    `Always include ${BRAND_HASHTAG} in every non-empty hashtag set.`,
    `CAMPAIGN OBJECTIVE: ${objective.label}. ${objective.copyAngle}`,
    `Choose ONLY relevant hashtags from or closely aligned to this approved pool: ${pool.join(" ")}.`,
    "Hashtag selection must match THIS creative's concept and topic — no generic filler, no repeating the same 3–4 tags across every platform, no tags unrelated to the specific angle. Mix broad industry + niche service tags. NO spam, NO random trending tags, NO duplicates, NO misleading tags.",
    NO_LOCATION_RULE,
    "Field rules:",
    "- title: MAX ~80 chars, benefit-led, no ending period.",
    "- each caption (both languages): MAX ~600 chars (X far shorter). Line breaks allowed inside the string.",
    "- seo_keywords: 5–8 lowercase English search phrases.",
    "- alt_text: MAX ~120 chars, factual English description of the creative for accessibility/SEO.",
    `- cta: choose the single best option from: ${ctaLib.join(" | ")}.`,
    "- suggested_publish_time: a concise IST recommendation (day window + time).",
    "- youtube_thumbnail_title: MAX ~40 chars, punchy.",
    "- pinterest_title: MAX ~100 chars keyword-rich. pinterest_description: MAX ~300 chars keyword-rich.",
    `- COMPLIANCE: never imply ${COMPLIANCE_FORBIDDEN.slice(0, 5).join(", ")} or guaranteed outcomes. Position as ${COMPLIANCE_POSITIONING.slice(0, 4).join(", ")}.`,
    "- Correct spelling/grammar in BOTH languages. No emojis inside title/alt_text. Hashtag arrays contain '#Tag' strings only.",
  ].join("\n");

  const user = [
    `BRIEF: ${ctx.brief}`,
    ctx.conceptLabel ? `CREATIVE CONCEPT: ${ctx.conceptLabel}` : "",
    ctx.headline ? `HEADLINE ON IMAGE: ${ctx.headline}` : "",
    ctx.support ? `SUPPORT LINE ON IMAGE: ${ctx.support}` : "",
    ctx.creativeTypeLabel ? `CREATIVE TYPE: ${ctx.creativeTypeLabel}` : "",
    ctx.loanTopic ? `TOPIC / SERVICE: ${ctx.loanTopic}` : "",
    ctx.audience ? `AUDIENCE: ${ctx.audience}` : "",
    ctx.offer ? `OFFER: ${ctx.offer}` : "",
    `WEBSITE: ${site}`,
    // Knowledge Base grounding: real questions people actually ask, and posts
    // that actually performed. Reference for language and structure only.
    ctx.faqs
      ? `REAL CUSTOMER QUESTIONS FROM OUR KNOWLEDGE BASE (use this real language and address these actual concerns in the caption where relevant; do NOT copy verbatim):\n${ctx.faqs}`
      : "",
    ctx.topPosts
      ? `OUR TOP-PERFORMING PAST POSTS (match the proven tone, hook style, structure and length; do NOT reuse the same wording):\n${ctx.topPosts}`
      : "",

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

    // Captions (English): keep only known platform keys, backfill missing from fallback.
    const rawCaptions = (raw.captions && typeof raw.captions === "object"
      ? (raw.captions as Record<string, unknown>)
      : {}) as Record<string, unknown>;
    const captions: Record<string, string> = {};
    CAPTION_PLATFORM_KEYS.forEach((key) => {
      const rawStr = clampMultiline(rawCaptions[key], 600, fallback.captions[key]);
      captions[key] = sanitizeProse(rawStr, fallback.captions[key], 12);
    });
    if (captions.twitter) captions.twitter = clampTweetCaption(captions.twitter);

    // Captions (Telugu): optional, per-platform. Fall back to English if a
    // key is missing so the panel always has something to display. Telugu
    // text passes through sanitizeProse (which only strips English place
    // names) untouched.
    const rawCaptionsTe = (raw.captions_te && typeof raw.captions_te === "object"
      ? (raw.captions_te as Record<string, unknown>)
      : {}) as Record<string, unknown>;
    const captions_te: Record<string, string> = {};
    CAPTION_PLATFORM_KEYS.forEach((key) => {
      const enFallback = captions[key];
      const rawStr = clampMultiline(rawCaptionsTe[key], 600, enFallback);
      captions_te[key] = sanitizeProse(rawStr, enFallback, 4);
    });
    if (captions_te.twitter) captions_te.twitter = clampTweetCaption(captions_te.twitter);


    // Rebuild hashtags safely: only approved-style tags, brand tag first, capped.
    const rawHashtags = (raw.hashtags && typeof raw.hashtags === "object"
      ? (raw.hashtags as Record<string, unknown>)
      : {}) as Record<string, unknown>;
    const hashtags: Record<string, string[]> = {};
    for (const p of platforms) {
      const suggested = asStringArray(rawHashtags[p])
        .map(cleanHashtag)
        .filter((t): t is string => t !== null);
      // Drop any hashtag containing a place-name substring (substring match
      // because compound tags like "#HyderabadRealEstate" have no word
      // boundary between the place and the trailing keyword). Backfill from
      // the (already location-filtered) objective pool so the platform
      // minimum is still met.
      const cleanSuggested = filterPlaceHashtags(suggested);
      const platformPool = cleanSuggested.length ? [...cleanSuggested, ...pool] : pool;
      hashtags[p] = capHashtags(platformPool, p);
    }

    const seo = filterPlaceKeywords(
      asStringArray(raw.seo_keywords)
        .map((s) => s.trim().toLowerCase())
        .slice(0, 8),
    );

    return {
      title: sanitizeProse(clampStr(raw.title, 80, fallback.title), fallback.title),
      captions,
      captions_te,
      hashtags,
      seo_keywords: seo.length ? seo : fallback.seo_keywords,
      alt_text: sanitizeProse(
        clampStr(raw.alt_text, 120, fallback.alt_text),
        fallback.alt_text,
      ),
      cta: clampStr(raw.cta, 60, fallback.cta),
      suggested_publish_time: clampStr(
        raw.suggested_publish_time,
        60,
        fallback.suggested_publish_time,
      ),
      youtube_thumbnail_title: sanitizeProse(
        clampStr(raw.youtube_thumbnail_title, 40, fallback.youtube_thumbnail_title),
        fallback.youtube_thumbnail_title,
        4,
      ),
      pinterest_title: sanitizeProse(
        clampStr(raw.pinterest_title, 100, fallback.pinterest_title),
        fallback.pinterest_title,
      ),
      pinterest_description: sanitizeProse(
        clampStr(raw.pinterest_description, 300, fallback.pinterest_description),
        fallback.pinterest_description,
      ),
    };
  } catch (e) {
    logStudioFailure("creative", "publishingPackage", e);
    return fallback;
  }
}

/* ------------------------------------------------------------------ *
 * Founder personal-voice captions (per platform)
 * ------------------------------------------------------------------ */

const PERSONAL_MODEL = "google/gemini-3-flash-preview";
const PERSONAL_TIMEOUT_MS = 30_000;

/** Founder name used for the first-person personal-voice caption. */
const FOUNDER_NAME = "Bhavani Prasad";

/** Safe, brand-derived per-platform personal captions if the model fails. */
function fallbackPersonalCaptions(ctx: PackageContext): Record<string, string> {
  const topicRaw = ctx.loanTopic || ctx.creativeTypeLabel || "business finance";
  const topic = stripPlaceNames(topicRaw, { minLen: 2 }) || "business finance";
  const site = websiteDisplay(ctx.website);
  const story = `Over the years, I've sat across the table from so many business owners who felt stuck — not because their business wasn't good, but because the funding side felt confusing and overwhelming. What I've learned is that the right guidance at the right time changes everything, especially around ${topic}. That's exactly why we built CredUnique — to guide, not to pressure.`;
  const out: Record<string, string> = {};
  CAPTION_PLATFORMS.forEach((p) => {
    const linkLine =
      p.link === "url"
        ? `If it helps, you can check your eligibility at ${site}.`
        : `If it helps, the link is in my bio.`;
    out[p.key] = [story, linkLine]
      .map((s) => s.trim())
      .filter(Boolean)
      .join("\n\n");
  });
  return out;
}

/**
 * Generate first-person, founder personal-voice captions PER PLATFORM (a
 * separate cheap text call, no image), written as if from {@link FOUNDER_NAME}.
 * Each is a short personal story/observation tied to the concept, tailored to
 * the platform's norms — Facebook/LinkedIn/Instagram/X do NOT read identically.
 * Website-link behaviour is built in per platform. Captions do NOT auto-insert
 * cross-platform "follow me on X" mentions. On any AI failure we fall back to
 * safe brand-derived captions.
 */
export async function generatePersonalCaption(
  profile: BrandProfile,
  ctx: PackageContext,
): Promise<Record<string, string>> {
  const fallback = fallbackPersonalCaptions(ctx);
  const apiKey = process.env.LOVABLE_API_KEY;
  if (!apiKey) return fallback;

  const topic = ctx.loanTopic || ctx.creativeTypeLabel || "business finance";
  const site = websiteDisplay(ctx.website);
  const captionRules = CAPTION_PLATFORMS.map((p) => {
    const linkRule =
      p.link === "url"
        ? `You may include ${site} once with a soft invitation (e.g. "check your eligibility at ${site}").`
        : `Do NOT paste any URL — say "link in my bio" instead.`;
    return `- "${p.key}" (${p.label}): ${styleFor(p.key)} First-person founder voice. ${linkRule}`;
  }).join("\n");
  const captionKeysJson = CAPTION_PLATFORM_KEYS.map((k) => `"${k}"`).join(", ");

  const system = [
    `You write in the FIRST-PERSON voice of ${FOUNDER_NAME}, the founder of CredUnique — an India-first financial advisory brand (Strategic Loan Guidance, Business Banking Solutions & Financial Advisory). CredUnique is NOT a lender.`,
    "Write personal-voice social captions as if the founder is speaking directly and warmly to their own network — a short personal story, observation or reflection tied to the topic.",
    "STYLE: first-person ('I', 'we'), warm, human, humble and conversational — NOT corporate, NOT a sales pitch, NO hype.",
    "STRUCTURE: open with the personal story/observation. Mention CredUnique NATURALLY only near the END, as a soft, low-key invitation — never open with a pitch.",
    `Write a GENUINELY DISTINCT caption for EACH of these platform keys: ${captionKeysJson}. They must differ per platform (tone/length/style), not one paragraph copy-pasted everywhere:`,
    captionRules,
    "SPECIFICITY: the story/observation must be tied to THIS creative's concept, headline and topic — a concrete moment, conversation or realisation, not a generic advisory platitude. Avoid stock openers and buzzwords.",
    "DO NOT insert any 'follow us on <other platform>' / 'follow along on <other platform>' / cross-platform promo lines. Never mention or link to another social platform inside a caption.",
    "LENGTH: roughly 3–5 short sentences / small paragraphs each (X shorter). No headings, no bullet points.",
    "COMPLIANCE: never imply guaranteed loans, guaranteed approval or guaranteed outcomes. Position as guidance, clarity and support.",
    NO_LOCATION_RULE,
    'Return STRICT JSON only: {"captions": { "<platform>": string }}. Each caption is plain text (line breaks allowed inside the string).',
  ].join("\n");


  const user = [
    `TOPIC / CONCEPT: ${topic}`,
    ctx.conceptLabel ? `CREATIVE CONCEPT: ${ctx.conceptLabel}` : "",
    ctx.brief ? `CAMPAIGN BRIEF: ${ctx.brief}` : "",
    ctx.headline ? `RELATED HEADLINE: ${ctx.headline}` : "",
    ctx.audience ? `AUDIENCE: ${ctx.audience}` : "",
    profile.brand_voice ? `BRAND VOICE (adapt to a personal register): ${profile.brand_voice}` : "",
    `WEBSITE: ${site}`,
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
    const rawCaptions = (raw.captions && typeof raw.captions === "object"
      ? (raw.captions as Record<string, unknown>)
      : {}) as Record<string, unknown>;
    const out: Record<string, string> = {};
    CAPTION_PLATFORM_KEYS.forEach((key) => {
      const raw = clampMultiline(rawCaptions[key], 1200, fallback[key]);
      out[key] = sanitizeProse(raw, fallback[key], 20);
    });
    return out;
  } catch (e) {
    logStudioFailure("creative", "personalCaption", e);
    return fallback;
  }
}
