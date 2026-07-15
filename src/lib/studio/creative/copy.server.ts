/**
 * Hero copy generator (server-only).
 *
 * The deterministic renderer needs short, punchy, compliant copy for the Hero
 * template: an eyebrow, a tight headline, one support line and an approved CTA.
 * This produces it with a fast text model (no image) — consistent with the
 * "one AI IMAGE per creative" rule, which limits IMAGE generations, not the
 * cheap copywriting step.
 *
 * The footer and disclaimer are LOCKED brand values (never AI-written), and the
 * CTA is always snapped to the approved CTA library. On any AI failure we fall
 * back to safe, brand-derived copy so generation never hard-fails.
 */

import { aiChatJson, logStudioFailure } from "../ai-gateway.server";
import {
  CTA_LIBRARY,
  COMPLIANCE_FORBIDDEN,
  COMPLIANCE_POSITIONING,
  
  type BrandProfile,
} from "../brand";
import { objectiveByValue, type BusinessObjective } from "./objectives";
import { stripPlaceNames } from "./place-names";
import type { HeroCopy } from "./render.server";

const COPY_MODEL = "google/gemini-3-flash-preview";
const COPY_TIMEOUT_MS = 30_000;

export interface CopyContext {
  brief: string;
  creativeTypeLabel?: string;
  loanTopic?: string;
  audience?: string;
  platform?: string;
  brandVoice?: string;
  /** Business objective value — adapts copy angle, eyebrow and CTA. */
  objective?: string;
  /** Creative-concept mood cue — varies wording between concepts in a campaign. */
  conceptMood?: string;
}


/** Snap any model-suggested CTA to the closest approved CTA in the library. */
function snapCta(suggested: string | undefined, library: string[]): string {
  const list = library.length ? library : CTA_LIBRARY;
  if (!suggested) return list[0];
  const s = suggested.trim().toLowerCase();
  const exact = list.find((c) => c.toLowerCase() === s);
  if (exact) return exact;
  const partial = list.find(
    (c) => c.toLowerCase().includes(s) || s.includes(c.toLowerCase()),
  );
  return partial ?? list[0];
}

function clamp(text: unknown, max: number, fallback: string): string {
  if (typeof text !== "string" || !text.trim()) return fallback;
  return text.trim().replace(/\s+/g, " ").slice(0, max);
}

/**
 * Strip internal brief-label leaks (e.g. "TOPIC:", "AUDIENCE:", "BRIEF:") that
 * the model occasionally echoes from the prompt into the generated headline /
 * support text. Removes any line whose leading token is a known label followed
 * by a colon, and removes inline "LABEL: value" fragments anywhere in the
 * string. Returns undefined when nothing usable remains, so callers fall back
 * to the safe brand-derived copy.
 */
const LABEL_TOKENS =
  "BRIEF|TOPIC|AUDIENCE|PLATFORM|CREATIVE\\s*TYPE|CREATIVE\\s*MOOD|OBJECTIVE|BRAND\\s*VOICE|SHARED\\s*BRIEF";
const LEADING_LABEL_RE = new RegExp(`^\\s*(?:${LABEL_TOKENS})\\s*:\\s*`, "i");
const INLINE_LABEL_RE = new RegExp(`\\b(?:${LABEL_TOKENS})\\s*:\\s*`, "gi");
function sanitizeLabelLeak(text: unknown): string | undefined {
  if (typeof text !== "string") return undefined;
  const cleanedLines = text
    .split(/\r?\n/)
    .map((line) => {
      // Drop lines that are purely a label prefix ("TOPIC: business loan").
      if (LEADING_LABEL_RE.test(line)) return "";
      // Strip inline "LABEL:" occurrences but keep the surrounding text.
      return line.replace(INLINE_LABEL_RE, "").trim();
    })
    .filter((line) => line.length > 0);
  const cleaned = cleanedLines.join(" ").replace(/\s+/g, " ").trim();
  // Guard against too-short / malformed leftovers.
  if (cleaned.length < 4) return undefined;
  return cleaned;
}

/**
 * Strip any Hyderabad-area place names that leaked into the headline/support.
 * Copy must be pain-point + solution only — fully location-agnostic. The
 * locked address field in the contact stack is unaffected (rendered
 * separately, not via this sanitizer).
 *
 * If removing a matched place name leaves the sentence broken/incomplete
 * (too short, or ends with a dangling preposition/connector), return
 * undefined so the caller falls back to the brand-derived safe copy.
 */
const PLACE_NAMES = [
  "Hyderabad",
  "Secunderabad",
  "Jubilee Hills",
  "Banjara Hills",
  "HITEC City",
  "Hitech City",
  "Gachibowli",
  "Madhapur",
  "Kondapur",
  "Ameerpet",
  "Kukatpally",
  "Begumpet",
  "Somajiguda",
  "Punjagutta",
  "Himayatnagar",
  "Abids",
  "Charminar",
  "Uppal",
  "LB Nagar",
  "Miyapur",
  "Financial District",
  "Nanakramguda",
  "Kokapet",
  "Manikonda",
  "Nizampet",
  "Dilsukhnagar",
  "Malakpet",
  "Tolichowki",
  "Shamshabad",
];
const PLACE_RE = new RegExp(
  `\\b(?:${PLACE_NAMES.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})\\b`,
  "gi",
);
const DANGLING_TAIL_RE =
  /\b(?:in|at|for|from|near|around|of|to|the|our|your|serving)\s*[,–—-]?\s*$/i;
function sanitizePlaceLeak(text: unknown): string | undefined {
  if (typeof text !== "string") return undefined;
  if (!PLACE_RE.test(text)) {
    // Reset lastIndex — PLACE_RE is a /g regex reused across calls.
    PLACE_RE.lastIndex = 0;
    return text;
  }
  PLACE_RE.lastIndex = 0;
  const stripped = text
    .replace(PLACE_RE, "")
    // Collapse stray commas / dashes left behind by the removal.
    .replace(/\s*,\s*,+/g, ", ")
    .replace(/\s+[,–—-]\s*(?=[,.!?]|$)/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^[,\s–—-]+|[,\s–—-]+$/g, "")
    .trim();
  if (stripped.length < 8) return undefined;
  if (DANGLING_TAIL_RE.test(stripped)) return undefined;
  return stripped;
}

/**
 * Objective-aware CTA library: prefer the objective's CTAs, then any custom
 * brand CTAs, then the built-in library (de-duplicated, order preserved).
 */
function ctaLibrary(profile: BrandProfile, objective: BusinessObjective): string[] {
  return [
    ...objective.ctas,
    ...(profile.cta_library?.length ? profile.cta_library : CTA_LIBRARY),
  ].filter((v, i, a) => a.indexOf(v) === i);
}

/** Short address for the Hero bar 3 (right side). Derived from `contact.ts`. */
function shortAddress(): string {
  return "Ameerpet, Hyderabad – 500073";
}

/** Website label rendered on the Hero bar 3 (left side). */
function websiteLabel(profile: BrandProfile): string {
  const raw = (profile.website || "www.credunique.com").trim();
  return raw.replace(/^https?:\/\//i, "").replace(/\/$/, "");
}

/** Safe, brand-derived fallback copy for one creative. */
function fallbackCopy(
  profile: BrandProfile,
  ctx: CopyContext,
  _objective: BusinessObjective,
  ctaLib: string[],
): HeroCopy {
  return {
    headline: clamp(ctx.brief, 70, "Your dream home,\nour trusted loan solutions"),
    subline: "Simple Process • Quick Approval • Trusted Guidance",
    cta: ctaLib[0],
    phone: profile.phone || "",
    email: profile.email || "",
    website: websiteLabel(profile),
    address: shortAddress(),
  };
}

/**
 * Compose a final HeroCopy from model-suggested (or pre-generated) fields.
 * The renderer's contact fields (phone/email/website/address) are always the
 * locked brand values; headline / subline are clamped and the CTA is snapped
 * to the approved library. The model may still return `support` — we accept
 * it as the subline, which keeps the existing AI prompt schema unchanged.
 */
export function composeHeroCopy(
  profile: BrandProfile,
  ctx: CopyContext,
  fields: {
    eyebrow?: unknown;
    headline?: unknown;
    support?: unknown;
    cta?: unknown;
  },
): HeroCopy {
  const objective = objectiveByValue(ctx.objective);
  const ctaLib = ctaLibrary(profile, objective);
  const fb = fallbackCopy(profile, ctx, objective, ctaLib);
  // Guard: strip internal brief labels ("TOPIC:", "AUDIENCE:", …) that the
  // model has been observed to echo from the prompt into on-image copy.
  const safeHeadline = sanitizePlaceLeak(sanitizeLabelLeak(fields.headline));
  const safeSupport = sanitizePlaceLeak(sanitizeLabelLeak(fields.support));
  return {
    headline: clamp(safeHeadline, 70, fb.headline),
    subline: clamp(safeSupport, 90, fb.subline),
    cta: snapCta(typeof fields.cta === "string" ? fields.cta : undefined, ctaLib),
    phone: fb.phone,
    email: fb.email,
    website: fb.website,
    address: fb.address,
  };
}

/** Shared compliance/quality rules injected into both single and batch prompts. */
function copyRules(ctaLib: string[]): string[] {
  return [
    "- eyebrow: 2–4 words, a positioning label (Title Case).",
    "- headline: ONE punchy line, MAX ~60 characters, no ending period. Benefit-led and on-objective.",
    "- Write headlines in plain, simple Indian English — everyday words a normal person understands immediately, not abstract business language like 'optimize,' 'structure,' 'precision,' 'leverage,' or 'engineering.' A reader should understand exactly what the offer is about within the first 3-4 words. Prefer a direct, human phrasing over a clever or corporate-sounding one.",
    "- support: ONE sentence, MAX ~120 characters.",
    "- NEVER mention any city, neighborhood, locality, landmark, or geographic area (e.g. Jubilee Hills, Banjara Hills, HITEC City, Gachibowli, Madhapur, Kondapur, Ameerpet, Secunderabad, Hyderabad, or any other place name) in the headline or support line. Keep copy fully location-agnostic — pain point and solution only. Audience context (e.g. \"tech professionals,\" \"business owners\") should inform tone, never surface as a place name.",
    `- cta: choose the single best option from this exact list: ${ctaLib.join(" | ")}.`,
    `- COMPLIANCE: never imply ${COMPLIANCE_FORBIDDEN.slice(0, 5).join(", ")} or any guaranteed outcome. Position as ${COMPLIANCE_POSITIONING.slice(0, 4).join(", ")}.`,
    "- Correct spelling and grammar. No emojis. No hashtags. No quotes around values.",
  ];
}

/**
 * Generate on-image Hero copy for ONE creative. `footer` and `disclaimer` are
 * always the locked brand values; only eyebrow / headline / support / cta come
 * from the model. On any AI failure it returns safe, brand-derived copy.
 */
export async function generateHeroCopy(
  profile: BrandProfile,
  ctx: CopyContext,
): Promise<HeroCopy> {
  const objective: BusinessObjective = objectiveByValue(ctx.objective);
  const ctaLib = ctaLibrary(profile, objective);
  const fallback = fallbackCopy(profile, ctx, objective, ctaLib);

  const apiKey = process.env.LOVABLE_API_KEY;
  if (!apiKey) return fallback;

  // Content memory: plain DB read (no AI call) of recently-used headlines so
  // this copy avoids repeating them.
  const { getRecentMemory, memoryPromptBlock } = await import("../memory.server");
  const memoryBlock = memoryPromptBlock(await getRecentMemory(30));

  const system = [
    "You are a senior financial-brand copywriter for CredUnique, a premium India-first financial advisory brand (Strategic Loan Guidance, Business Banking Solutions & Financial Advisory). CredUnique is NOT a lender.",
    "Write short, premium, agency-grade ad copy for ONE marketing creative. Calm, confident, advisory — never pushy or hypey.",
    `CAMPAIGN OBJECTIVE: ${objective.label}. ${objective.copyAngle}`,
    "Return STRICT JSON only:",
    '{"eyebrow": string, "headline": string, "support": string, "cta": string}',
    "Rules:",
    `- eyebrow prefers something aligned with "${objective.eyebrow}".`,
    ...copyRules(ctaLib),
    memoryBlock,
  ]
    .filter(Boolean)
    .join("\n");

  const user = [
    `BRIEF: ${ctx.brief}`,
    `OBJECTIVE: ${objective.label}`,
    ctx.creativeTypeLabel ? `CREATIVE TYPE: ${ctx.creativeTypeLabel}` : "",
    ctx.loanTopic ? `TOPIC: ${ctx.loanTopic}` : "",
    ctx.audience ? `AUDIENCE: ${ctx.audience}` : "",
    ctx.platform ? `PLATFORM: ${ctx.platform}` : "",
    ctx.conceptMood ? `CREATIVE MOOD: ${ctx.conceptMood}` : "",
    ctx.brandVoice ? `BRAND VOICE: ${ctx.brandVoice}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  try {
    const raw = (await aiChatJson({
      apiKey,
      model: COPY_MODEL,
      system,
      user,
      module: "creative",
      operation: "heroCopy",
      timeoutMs: COPY_TIMEOUT_MS,
    })) as Record<string, unknown>;

    return composeHeroCopy(profile, ctx, raw);
  } catch (e) {
    logStudioFailure("creative", "heroCopy", e);
    return fallback;
  }
}

/**
 * Generate on-image Hero copy for a WHOLE batch of creatives in ONE AI call, so
 * every headline sees its siblings and is forced to diverge. This fixes the
 * near-duplicate-headline bug that happened when each creative was written
 * independently from the same brief/objective (e.g. two headlines both opening
 * "Fuel Your Scale With Precision…").
 *
 * Order is preserved: result[i] corresponds to contexts[i]. On a full AI
 * failure it falls back to independent `generateHeroCopy` calls; on a
 * per-item gap (missing/blank entry) that single item falls back too, so
 * generation never hard-fails.
 */
export async function generateHeroCopyBatch(
  profile: BrandProfile,
  contexts: CopyContext[],
): Promise<HeroCopy[]> {
  if (contexts.length === 0) return [];
  // A single item has no siblings to diverge from — use the single-item path.
  if (contexts.length === 1) return [await generateHeroCopy(profile, contexts[0])];

  const fallbackAll = () =>
    Promise.all(contexts.map((ctx) => generateHeroCopy(profile, ctx)));

  const apiKey = process.env.LOVABLE_API_KEY;
  if (!apiKey) return fallbackAll();

  // The batch shares one objective (first item's) for the campaign-level angle,
  // but each item keeps its own concept mood / platform for divergence.
  const objective: BusinessObjective = objectiveByValue(contexts[0].objective);
  const ctaLib = ctaLibrary(profile, objective);

  // Content memory: plain DB read (no AI call) of recently-used headlines so the
  // whole batch avoids repeating them, not just each other.
  const { getRecentMemory, memoryPromptBlock } = await import("../memory.server");
  const memoryBlock = memoryPromptBlock(await getRecentMemory(30));

  const system = [
    "You are a senior financial-brand copywriter for CredUnique, a premium India-first financial advisory brand (Strategic Loan Guidance, Business Banking Solutions & Financial Advisory). CredUnique is NOT a lender.",
    "Write short, premium, agency-grade ad copy for a BATCH of marketing creatives that all belong to the SAME campaign. Calm, confident, advisory — never pushy or hypey.",
    `CAMPAIGN OBJECTIVE: ${objective.label}. ${objective.copyAngle}`,
    `You will receive ${contexts.length} creatives. Return STRICT JSON only — an ARRAY with exactly ${contexts.length} objects, one per input item, IN THE SAME ORDER:`,
    '[{"index": number, "eyebrow": string, "headline": string, "support": string, "cta": string}]',
    "CRITICAL DIVERGENCE RULE: Every headline in this batch MUST take a genuinely different angle and different opening words — no two headlines may share the same first 3+ words or the same core phrase, even if they share the same brief/objective. Vary the angle: one might lead with a benefit, another with a question, another with urgency-free reassurance, another with a number or timeframe. Eyebrows and support lines should also avoid repeating the same phrasing across the batch.",
    "Rules (apply to EVERY item):",
    `- eyebrow prefers something aligned with "${objective.eyebrow}".`,
    ...copyRules(ctaLib),
    memoryBlock,
  ]
    .filter(Boolean)
    .join("\n");

  const sharedBrief = contexts[0].brief;
  const items = contexts
    .map((ctx, i) =>
      [
        `#${i}:`,
        ctx.brief && ctx.brief !== sharedBrief ? `  BRIEF: ${ctx.brief}` : "",
        ctx.creativeTypeLabel ? `  CREATIVE TYPE: ${ctx.creativeTypeLabel}` : "",
        ctx.loanTopic ? `  TOPIC: ${ctx.loanTopic}` : "",
        ctx.platform ? `  PLATFORM: ${ctx.platform}` : "",
        ctx.conceptMood ? `  CREATIVE MOOD: ${ctx.conceptMood}` : "",
      ]
        .filter(Boolean)
        .join("\n"),
    )
    .join("\n");

  const user = [
    `SHARED BRIEF: ${sharedBrief}`,
    `OBJECTIVE: ${objective.label}`,
    contexts[0].audience ? `AUDIENCE: ${contexts[0].audience}` : "",
    contexts[0].brandVoice ? `BRAND VOICE: ${contexts[0].brandVoice}` : "",
    "",
    `CREATIVES (${contexts.length}) — write one genuinely distinct set of copy for each:`,
    items,
  ]
    .filter(Boolean)
    .join("\n");

  try {
    const raw = (await aiChatJson({
      apiKey,
      model: COPY_MODEL,
      system,
      user,
      module: "creative",
      operation: "heroCopyBatch",
      timeoutMs: COPY_TIMEOUT_MS,
    })) as unknown;

    // Accept either a bare array or an object wrapping the array.
    const arr: unknown[] = Array.isArray(raw)
      ? raw
      : Array.isArray((raw as { items?: unknown[] })?.items)
        ? (raw as { items: unknown[] }).items
        : Array.isArray((raw as { results?: unknown[] })?.results)
          ? (raw as { results: unknown[] }).results
          : [];

    // Map each returned object to its input index (respect an explicit `index`
    // when present, else positional).
    const byIndex = new Map<number, Record<string, unknown>>();
    arr.forEach((entry, pos) => {
      if (!entry || typeof entry !== "object") return;
      const obj = entry as Record<string, unknown>;
      const idx =
        typeof obj.index === "number" && Number.isInteger(obj.index) ? obj.index : pos;
      if (idx >= 0 && idx < contexts.length && !byIndex.has(idx)) byIndex.set(idx, obj);
    });

    // Compose each item; any missing item falls back to an independent call so
    // the batch never leaves a creative without copy.
    return Promise.all(
      contexts.map(async (ctx, i) => {
        const obj = byIndex.get(i);
        if (obj) return composeHeroCopy(profile, ctx, obj);
        return generateHeroCopy(profile, ctx);
      }),
    );
  } catch (e) {
    logStudioFailure("creative", "heroCopyBatch", e);
    return fallbackAll();
  }
}
