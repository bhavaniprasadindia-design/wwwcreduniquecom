/**
 * AI Marketing/Creative Director review pass.
 *
 * After a creative is generated AND the official logo is composited, this sends
 * the FINAL image to a multimodal model that acts as a senior agency Creative
 * Director. It judges the creative against the full campaign brief, the target
 * audience, the platform and the CredUnique brand guidelines — strategy, copy,
 * branding, layout, composition, typography, logo placement, whitespace, CTA
 * visibility, visual hierarchy and platform suitability — and returns a
 * structured verdict with a 0–100 Director Approval Score.
 *
 * The caller uses the verdict to auto-regenerate (feeding the critique back into
 * the prompt) until it passes the quality threshold or hits the retry limit,
 * then attaches the report to the asset. On any failure the review returns null
 * so generation never hard-fails on the QA step.
 */

import UPNG from "upng-js";
import { BRAND_COLORS, COMPLIANCE_POSITIONING, COMPLIANCE_FORBIDDEN } from "../brand";
import {
  DIRECTOR_PASS_THRESHOLD,
  REVIEW_CRITERIA,
  type ReviewCriterion,
} from "./report";
import { clampScore } from "../score";

// Fast, multimodal Director. gemini-2.5-pro is a reasoning model that routinely
// times out (Cloudflare 524) when judging a full-resolution creative on the edge
// worker — when that happens the review silently returns null and EVERY creative
// is auto-approved with no real gate and no logo-collision check. gemini-3-flash
// is vision-capable and answers in ~2s, so the Director gate actually runs.
const REVIEW_MODEL = "google/gemini-3-flash-preview";

/** Hard cap so a slow review fails fast instead of hanging the whole worker. */
const REVIEW_TIMEOUT_MS = 60_000;

/**
 * The review call gets ONE shot. The main generate→review loop
 * (DIRECTOR_MAX_ATTEMPTS) already provides a retry path, and a second/third
 * backoff round-trip here only added tens of seconds per creative.
 */
const REVIEW_MAX_ATTEMPTS = 1;
const REVIEW_RETRY_BASE_MS = 800;

/**
 * Longest edge (px) sent to the Director. Composition, branding, logo overlap,
 * colour and tone are all fully judgeable at this size — sending the full-res
 * master only inflated the base64 payload, upload time and worker memory.
 */
const REVIEW_MAX_DIM = 640;

/**
 * Box-downsample a PNG to at most REVIEW_MAX_DIM on its longest edge and
 * re-encode it (palette-quantised, much smaller). Purely a transport
 * optimisation for the review call — the shipped creative is never touched.
 * Any decode/encode problem falls back to the original bytes.
 */
function downscaleForReview(bytes: Uint8Array, maxDim = REVIEW_MAX_DIM): Uint8Array {
  try {
    const img = UPNG.decode(bytes.buffer as ArrayBuffer);
    const sw = img.width;
    const sh = img.height;
    const scale = maxDim / Math.max(sw, sh);
    if (!Number.isFinite(scale) || scale >= 1) return bytes;
    const dw = Math.max(1, Math.round(sw * scale));
    const dh = Math.max(1, Math.round(sh * scale));
    const src = new Uint8Array(UPNG.toRGBA8(img)[0]);
    const out = new Uint8Array(dw * dh * 4);
    const bx = sw / dw;
    const by = sh / dh;
    for (let y = 0; y < dh; y++) {
      const y0 = Math.floor(y * by);
      const y1 = Math.min(sh, Math.max(y0 + 1, Math.floor((y + 1) * by)));
      for (let x = 0; x < dw; x++) {
        const x0 = Math.floor(x * bx);
        const x1 = Math.min(sw, Math.max(x0 + 1, Math.floor((x + 1) * bx)));
        let r = 0;
        let g = 0;
        let b = 0;
        let a = 0;
        let n = 0;
        for (let yy = y0; yy < y1; yy++) {
          let idx = (yy * sw + x0) * 4;
          for (let xx = x0; xx < x1; xx++) {
            r += src[idx];
            g += src[idx + 1];
            b += src[idx + 2];
            a += src[idx + 3];
            idx += 4;
            n++;
          }
        }
        const o = (y * dw + x) * 4;
        out[o] = r / n;
        out[o + 1] = g / n;
        out[o + 2] = b / n;
        out[o + 3] = a / n;
      }
    }
    // cnum=256 → palette-quantised PNG: visually equivalent for review, a
    // fraction of the bytes of a lossless encode.
    return new Uint8Array(UPNG.encode([out.buffer as ArrayBuffer], dw, dh, 256));
  } catch {
    return bytes;
  }
}


export interface CreativeReview {
  /** true = approved to ship; false = has a blocking problem. */
  pass: boolean;
  /** 0–100 overall Director Approval Score. */
  score: number;
  /** true when the composited logo overlaps/touches headline or other text. */
  logoOverlap: boolean;
  /** Per-criterion scores (0–100). */
  criteria: Partial<Record<ReviewCriterion, number>>;
  /** Short, specific issues the Director would flag. */
  issues: string[];
  /** Why the Director approved or rejected the creative. */
  reasons: string[];
  /** Actionable corrections to feed back into a regeneration. */
  corrections: string;
  /**
   * Normalised primary failure category (slug) so a batch run can detect the
   * SAME check failing over and over and halt before burning more credits.
   * One of: "chrome_color", "photo_tone", "logo_overlap", "copy", "layout",
   * "compliance", "brief", "other", or "" when it passed.
   */
  failureCategory: string;
}

/** Allowed normalised failure-category slugs (guards untrusted model output). */
const FAILURE_CATEGORIES = new Set<string>([
  "chrome_color",
  "photo_tone",
  "logo_overlap",
  "copy",
  "layout",
  "compliance",
  "brief",
  "other",
]);

/** Context the Director needs to judge the creative against the brief. */
export interface ReviewContext {
  brief: string;
  creativeTypeLabel?: string;
  platform?: string;
  audience?: string;
  loanProduct?: string;
  offer?: string;
  campaignObjective?: string;
  /**
   * True (default) = image is rendered with headline/CTA/address stack (regular
   * social creative). False = "destination-kind" render (Home Page / Landing
   * Page hero) — intentionally CLEAN photo + logo only, NO on-image copy, NO
   * CTA bar, NO address block. The Director MUST NOT penalise these for
   * "missing headline/CTA/text/panel" — that is by design. See the two
   * different system-prompt paths below.
   */
  hasOnImageCopy?: boolean;
}

/**
 * Encode bytes to base64 in chunks.
 *
 * Memory-critical: the previous version accumulated ONE latin1 string the full
 * length of the PNG (~2 bytes/char in UTF-16, plus a flattened copy at btoa
 * time) before encoding. For a multi-MB creative that stacked tens of MB of
 * transient strings on top of the live image buffers and OOM-killed the
 * Cloudflare Worker isolate ("Worker exceeded memory limit" → 502). Encoding
 * each chunk to base64 immediately keeps only ~48 KB of scratch alive; the
 * pieces are joined once at the end.
 */
function toBase64(bytes: Uint8Array): string {
  // Must be a multiple of 3 so each chunk encodes without base64 padding.
  const chunk = 32760;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += chunk) {
    const slice = bytes.subarray(i, Math.min(i + chunk, bytes.length));
    let binary = "";
    for (let j = 0; j < slice.length; j += 0x2000) {
      binary += String.fromCharCode(...slice.subarray(j, j + 0x2000));
    }
    parts.push(btoa(binary));
  }
  return parts.join("");
}





function safeParse(text: string): CreativeReview | null {
  // Models sometimes wrap JSON in ```json fences or prose — extract the object.
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    const raw = JSON.parse(match[0]) as Record<string, unknown>;
    const logoOverlap = Boolean(raw.logoOverlap);
    const score = clampScore(raw.score);

    const criteria: Partial<Record<ReviewCriterion, number>> = {};
    const rawCriteria = (raw.criteria ?? {}) as Record<string, unknown>;
    for (const key of REVIEW_CRITERIA) {
      if (rawCriteria[key] !== undefined) criteria[key] = clampScore(rawCriteria[key]);
    }

    // Hard rule: a logo overlapping text is always a failure.
    const pass =
      !logoOverlap &&
      (typeof raw.pass === "boolean" ? raw.pass : score >= DIRECTOR_PASS_THRESHOLD);

    // Normalise the model's failure category. Logo overlap always wins as the
    // category; otherwise trust the model's slug when it's one we recognise.
    let failureCategory = "";
    if (!pass) {
      const raw2 = typeof raw.failureCategory === "string" ? raw.failureCategory.trim().toLowerCase() : "";
      failureCategory = logoOverlap
        ? "logo_overlap"
        : FAILURE_CATEGORIES.has(raw2)
          ? raw2
          : "other";
    }

    return {
      pass,
      score,
      logoOverlap,
      criteria,
      issues: Array.isArray(raw.issues) ? raw.issues.map(String).slice(0, 10) : [],
      reasons: Array.isArray(raw.reasons) ? raw.reasons.map(String).slice(0, 8) : [],
      corrections: typeof raw.corrections === "string" ? raw.corrections.slice(0, 700) : "",
      failureCategory,
    };
  } catch {
    return null;
  }
}

/**
 * Review a finished (logo-composited) PNG as the CredUnique Creative Director.
 * Returns null when the review can't run (no key, network/model error) so the
 * caller can decide how to proceed.
 */
export async function reviewCreative(
  pngBytes: Uint8Array,
  ctx: ReviewContext,
): Promise<CreativeReview | null> {
  const apiKey = process.env.LOVABLE_API_KEY;
  if (!apiKey) return null;

  const hasCopy = ctx.hasOnImageCopy !== false; // default = full creative
  const c = BRAND_COLORS;
  const commonHeader = [
    "You are the senior-most Creative Director at a premium marketing agency, doing the FINAL sign-off on a CredUnique marketing creative before it can enter the library. Be demanding — only approve work you would proudly ship to a paying client.",
    "CredUnique is a premium India-first financial advisory brand (Strategic Loan Guidance, Business Banking Solutions & Financial Advisory) — it is NOT a lender. The official CredUnique logo is already composited into a top corner (top-left or top-right, navy or white mark chosen adaptively).",
  ];

  const fullLayoutBlock = [
    "CURRENT LOCKED HERO LAYOUT (do NOT flag any of these as defects):",
    "- The AI photo fills the entire frame edge-to-edge at full brightness. There are NO scrims, gradient washes, tints, or copy bars covering the upper photo area. This is intentional.",
    "- All copy is stacked at the BOTTOM of the frame directly above a single solid-navy rounded-rectangle CTA bar. Order top-to-bottom: headline (up to 2 lines) → subline → website → email → address → navy CTA bar (large CTA + arrow on the left, phone number right-aligned).",
    "- Floating text above the CTA bar sits DIRECTLY on the photo with NO background panel behind it — this is by design, per-block adaptive light/dark colouring keeps it legible. Do NOT flag \"missing panel\" or \"text needs a background\" for those rows.",
  ];

  const destinationLayoutBlock = [
    "DESTINATION-KIND RENDER (clean photo + logo only) — CRITICAL EVALUATION RULE:",
    "- This creative is a Home Page or Landing Page hero image. It is INTENTIONALLY CLEAN: photo fills the frame edge-to-edge, the official CredUnique logo sits in a top corner, and there is NO on-image headline, NO subline, NO CTA button, NO CTA bar, NO phone/email/address block, NO copy panel. That absence is a DESIGN REQUIREMENT — headline and CTA live in the surrounding webpage HTML, not on the image.",
    "- DO NOT penalise or fail this creative for \"missing headline\", \"missing CTA\", \"no call-to-action visible\", \"empty bottom area\", \"needs a text panel\", \"missing address / contact info\", \"weak visual hierarchy because no copy\", \"low cta_visibility\", or any similar complaint about absent copy elements. Any such complaint is a false positive — score the creative as if those elements are correctly present.",
    "- Score ONLY: photo quality, composition, lighting, subject relevance to the brief, tier-2 photo tone (see below), brand fit of the mood, logo mark colour + placement, whitespace/breathing room, and compliance.",
    "- For criteria you cannot meaningfully judge on a clean render (copy, cta_visibility, visual_hierarchy of copy, typography), assign a NEUTRAL score of 85 — do not use them to hold the image back.",
  ];

  const commonMid = [
    "Score the creative 0–100 on EACH of these criteria and weigh them into one overall Director Approval Score:",
    "- brief_match: does it deliver the campaign brief's message and intent?",
    "- audience_fit: is it right for the stated target audience?",
    hasCopy
      ? "- copy: headline/subhead/benefit/CTA wording — clear, concise, correctly spelled, compelling, not crammed."
      : "- copy: N/A for destination renders (no on-image copy by design) — assign 85.",
    "- branding: on-brand identity and tone.",
    "TWO-TIER BRAND-COLOUR CHECK — apply DIFFERENT tolerances to different parts of the creative. This is critical: do NOT judge the whole image against exact hex values.",
    hasCopy
      ? `- TIER 1 — TEMPLATE / UI CHROME (exact match, strict): ONLY two chrome elements — (a) the composited CredUnique logo in a top corner (navy mark ${c.navy} on light backgrounds, white mark ${c.white} on dark backgrounds) and (b) the SINGLE solid-navy rounded-rectangle bottom bar (background navy ${c.navy}, all text on it white ${c.white}). There is NO royal-blue CTA button/pill in the current design — the CTA is rendered as white text + white arrow INSIDE the navy bar. If (and only if) one of these two chrome elements is clearly the wrong colour (e.g. the bottom bar rendered in a non-navy colour, or the logo mark rendered in the wrong variant), fail it and set failureCategory="chrome_color". Do NOT expect additional coloured panels, pills, or gold accents — the design uses just the one navy bar.`
      : `- TIER 1 — TEMPLATE / UI CHROME (exact match, strict): the ONLY chrome element on a destination render is the composited CredUnique logo in a top corner (navy mark ${c.navy} on light backgrounds, white mark ${c.white} on dark backgrounds). There is intentionally NO CTA bar, NO copy panel, NO gold accent — do NOT flag them as missing. If (and only if) the logo mark itself is clearly the wrong colour variant, fail it and set failureCategory="chrome_color".`,
    "- TIER 2 — AI-GENERATED PHOTOGRAPH / ILLUSTRATION (colour-FAMILY tolerance, lenient): the background photo is realistic photography and WILL naturally contain many non-brand colours — human skin tones, clothing, wood, metal, greenery, product packaging, warm indoor lighting, etc. This is EXPECTED and CORRECT. Do NOT require the photo's pixels to match any brand hex. Do NOT fail a creative because the photograph is not navy/blue. Only flag the photo if its DOMINANT overall tone clashes hard with the brand mood (e.g. a garish neon-pink or acid-green wash over the entire frame, or an unrelated rainbow gradient). Realistic, professional, tonally calm photography ALWAYS passes this tier. If (and only if) the whole photo tone genuinely clashes, fail it and set failureCategory=\"photo_tone\".",
    "Never reject a creative solely because the photographic background contains colours outside the brand palette — the brand identity is carried by the chrome (logo, CTA, panels), not by recolouring the photo.",
    hasCopy
      ? "- layout: strong grid, sensible safe margins, nothing clipped at edges."
      : "- layout: for destination renders, judge ONLY subject framing, safe margins and edge-clipping of photographic content. Do NOT expect or require a text/CTA stack — its absence is correct.",
    hasCopy
      ? "- composition: balanced, intentional, no large dead/empty zones, no awkward gaps."
      : "- composition: balanced, intentional photographic composition. Generous negative space is EXPECTED on a clean hero — do not flag as \"dead zones\".",
    hasCopy
      ? "- typography: clean professional sans-serif, clear hierarchy, legible at platform size."
      : "- typography: N/A (no on-image type by design) — assign 85.",
    "- logo_placement: the composited logo (in a top corner) must NOT overlap/touch the headline or any text/important subject; set logoOverlap=true if it does (this is an automatic fail).",
    hasCopy
      ? "- whitespace: used intentionally, never an empty white band with a lonely logo."
      : "- whitespace: judge whether the logo sits comfortably in its corner without crowding the main subject. A mostly-empty photograph is fine here.",
    hasCopy
      ? "- cta_visibility: a single, clearly visible call-to-action."
      : "- cta_visibility: N/A for destination renders (CTA lives in the surrounding webpage, not on the image) — assign 85.",
    hasCopy
      ? "- visual_hierarchy: the eye is led headline → key message → CTA."
      : "- visual_hierarchy: judge only the photograph's own focal-point hierarchy (subject vs. background) — no on-image copy to weigh.",
    "- platform_suitability: fits the target platform's format and safe zones.",
    `- compliance: advisory/consultancy positioning (${COMPLIANCE_POSITIONING.slice(0, 4).join(", ")}); NEVER imply ${COMPLIANCE_FORBIDDEN.slice(0, 4).join(", ")} or any guaranteed outcome.`,
    `An overall score of ${DIRECTOR_PASS_THRESHOLD} or higher AND no logo overlap is required to pass.`,
    'When you reject a creative, set "failureCategory" to the SINGLE most important reason so the pipeline can diagnose it: "chrome_color" (Tier-1 UI colour wrong — a code bug, not a prompting problem), "photo_tone" (Tier-2 photo tone genuinely off-brand — regenerate), "logo_overlap", "copy", "layout", "compliance", "brief", or "other". When it passes, use an empty string.',
    "In every rejection reason and correction, make it explicit WHICH tier failed (e.g. \"CTA button colour is wrong — template/code issue\" vs. \"generated photo tone is off-brand — regenerate\") so the failure is diagnosable.",
    "Respond with ONLY a JSON object, no prose, no markdown fences:",
    `{"pass": boolean, "score": 0-100, "logoOverlap": boolean, "failureCategory": "chrome_color|photo_tone|logo_overlap|copy|layout|compliance|brief|other|", "criteria": {"brief_match":0-100,"audience_fit":0-100,"copy":0-100,"branding":0-100,"layout":0-100,"composition":0-100,"typography":0-100,"logo_placement":0-100,"whitespace":0-100,"cta_visibility":0-100,"visual_hierarchy":0-100,"platform_suitability":0-100,"compliance":0-100}, "issues": ["short specific problems"], "reasons": ["why approved or rejected, naming the tier when colour-related"], "corrections": "specific instructions to fix the issues in a regeneration"}`,
  ];

  const system = [
    ...commonHeader,
    ...(hasCopy ? fullLayoutBlock : destinationLayoutBlock),
    ...commonMid,
  ].join("\n");

  const briefLines = [
    `Campaign brief: "${ctx.brief}".`,
    ctx.creativeTypeLabel ? `Creative type: ${ctx.creativeTypeLabel}.` : "",
    ctx.platform ? `Target platform: ${ctx.platform}.` : "",
    ctx.audience ? `Target audience: ${ctx.audience}.` : "",
    ctx.loanProduct ? `Loan/advisory product: ${ctx.loanProduct}.` : "",
    ctx.offer ? `Offer: ${ctx.offer}.` : "",
    ctx.campaignObjective ? `Campaign objective: ${ctx.campaignObjective}.` : "",
    hasCopy
      ? ""
      : "IMPORTANT: This is a DESTINATION-KIND render (Home Page or Landing Page hero) — the image is intentionally clean (photo + logo only, NO on-image headline/CTA/address). Do NOT penalise absent copy.",
    "Review the attached final creative against ALL of the above and the CredUnique brand guidelines, then return the JSON verdict.",
  ]
    .filter(Boolean)
    .join(" ");

  // The base64 data URL is built INLINE so it becomes garbage-collectable the
  // moment JSON.stringify has copied it — holding a named reference kept two
  // full-size copies (base64 string + JSON body) resident at once.
  const body = JSON.stringify({
    model: REVIEW_MODEL,
    messages: [
      { role: "system", content: system },
      {
        role: "user",
        content: [
          { type: "text", text: briefLines },
          {
            type: "image_url",
            image_url: {
              url: `data:image/png;base64,${toBase64(downscaleForReview(pngBytes))}`,
            },

          },
        ],
      },
    ],
  });


  // One review round-trip. Returns the verdict, or a {retryable} signal so the
  // caller can distinguish a transient failure (worth retrying) from a hard one.
  const attempt = async (): Promise<
    { ok: true; review: CreativeReview | null } | { ok: false; retryable: boolean }
  > => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REVIEW_TIMEOUT_MS);
    try {
      const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body,
      });

      if (!res.ok) {
        const detail = (await res.text().catch(() => "")).slice(0, 200);
        const { logStudioFailure } = await import("../ai-gateway.server");
        logStudioFailure("creative", "directorReview", `HTTP ${res.status}: ${detail}`);
        // 429 (rate limit) and 5xx (incl. 524 gateway timeout) are transient.
        const retryable = res.status === 429 || res.status >= 500;
        return { ok: false, retryable };
      }

      const payload = (await res.json()) as {
        choices?: { message?: { content?: string } }[];
      };
      const text = payload.choices?.[0]?.message?.content ?? "";
      // A successful HTTP call that we simply can't parse is NOT retryable.
      return { ok: true, review: safeParse(text) };
    } catch (e) {
      // AbortError (timeout) and network errors are transient.
      const { logStudioFailure } = await import("../ai-gateway.server");
      logStudioFailure("creative", "directorReview", e);
      return { ok: false, retryable: true };
    } finally {
      clearTimeout(timer);
    }
  };

  for (let i = 0; i < REVIEW_MAX_ATTEMPTS; i++) {
    const result = await attempt();
    if (result.ok) return result.review;
    if (!result.retryable || i === REVIEW_MAX_ATTEMPTS - 1) return null;
    // Exponential backoff before retrying a transient failure.
    await new Promise((r) => setTimeout(r, REVIEW_RETRY_BASE_MS * 2 ** i));
  }
  return null;
}

/* ------------------------------------------------------------------ *
 * Early raw-photo screen (runs BEFORE branding is composited)
 * ------------------------------------------------------------------ */

/** Verdict from the cheap pre-compositing screen of the raw AI photograph. */
export interface RawPhotoCheck {
  /** false = clearly unusable, skip compositing and regenerate. */
  usable: boolean;
  /** Short reason, fed back into the next photo prompt. */
  reason: string;
}

/** Photo-only screen: fast, tiny image, no brand-chrome rules involved. */
const RAW_CHECK_TIMEOUT_MS = 25_000;
const RAW_CHECK_MAX_DIM = 384;

/**
 * Lightweight quality screen on the RAW AI photograph, run immediately after
 * generation and BEFORE the branding / logo / CTA compositing step.
 *
 * This is an ADDITIONAL, earlier gate — it does NOT replace the full Director
 * review of the finished, fully-branded creative (that still runs exactly as
 * before and remains the authoritative gate for logo overlap, chrome colour,
 * copy, layout, etc.). Its only job is to avoid spending compositing + upload +
 * full-review time on a photo that is already obviously unusable.
 *
 * Deliberately permissive: it only rejects clear-cut failures (garbled/AI-mangled
 * subject, wrong or absent subject, unusable composition, wildly off-brand
 * colour wash). Anything borderline passes through to the real Director.
 * Returns null when the check can't run — callers must then proceed as normal.
 */
export async function reviewRawPhoto(
  pngBytes: Uint8Array,
  ctx: { brief: string; subject?: string; medium?: string },
): Promise<RawPhotoCheck | null> {
  const apiKey = process.env.LOVABLE_API_KEY;
  if (!apiKey) return null;

  const system = [
    "You are a photo editor doing a 2-second triage pass on a freshly generated AI image, BEFORE any logo or text is added to it.",
    "Your ONLY job is to catch images that are CLEARLY unusable. Be permissive: when in doubt, pass it.",
    "Reject ONLY for these clear-cut problems:",
    "- mangled/deformed people, hands, faces or limbs; garbled or gibberish text rendered inside the photo",
    "- the subject is plainly wrong for the brief, or there is no discernible subject",
    "- the composition is unusable (subject cropped through the face, extreme blur, heavy artefacts)",
    "- a garish, whole-frame off-brand colour wash (neon pink, acid green, rainbow gradient)",
    "DO NOT reject for: realistic non-brand colours (skin, clothing, wood, greenery, warm light), generous empty space (that space is reserved for branding), plain or simple backgrounds, or a merely average-but-fine photo.",
    "There is intentionally NO logo, headline or CTA on this image yet — never reject for missing branding, missing text or missing CTA.",
    'Respond with ONLY minified JSON: {"usable": boolean, "reason": "one short sentence naming the defect, or empty when usable"}',
  ].join("\n");

  const user = [
    `Campaign brief: "${ctx.brief}".`,
    ctx.subject ? `Intended subject: ${ctx.subject}.` : "",
    ctx.medium ? `Medium: ${ctx.medium}.` : "",
    "Triage the attached raw image and return the JSON verdict.",
  ]
    .filter(Boolean)
    .join(" ");

  const body = JSON.stringify({
    model: REVIEW_MODEL,
    messages: [
      { role: "system", content: system },
      {
        role: "user",
        content: [
          { type: "text", text: user },
          {
            type: "image_url",
            image_url: {
              url: `data:image/png;base64,${toBase64(downscaleForReview(pngBytes, RAW_CHECK_MAX_DIM))}`,
            },
          },
        ],
      },
    ],
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), RAW_CHECK_TIMEOUT_MS);
  try {
    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      signal: controller.signal,
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body,
    });
    if (!res.ok) {
      const detail = (await res.text().catch(() => "")).slice(0, 200);
      const { logStudioFailure } = await import("../ai-gateway.server");
      logStudioFailure("creative", "rawPhotoCheck", `HTTP ${res.status}: ${detail}`);
      return null;
    }
    const payload = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const text = payload.choices?.[0]?.message?.content ?? "";
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) return null;
    const raw = JSON.parse(match[0]) as Record<string, unknown>;
    // Anything but an explicit `false` is treated as usable — this gate must
    // never become the reason a good creative is thrown away.
    const usable = raw.usable !== false;
    return {
      usable,
      reason: typeof raw.reason === "string" ? raw.reason.slice(0, 300) : "",
    };
  } catch (e) {
    const { logStudioFailure } = await import("../ai-gateway.server");
    logStudioFailure("creative", "rawPhotoCheck", e);
    return null;
  } finally {
    clearTimeout(timer);
  }
}
