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
  const normalized = text.trim().replace(/\s+/g, " ");
  if (normalized.length <= max) return normalized;
  // Word-boundary aware truncation with ellipsis so downstream renderers
  // never receive mid-word slices like "trusted loan solu".
  const hardCut = normalized.slice(0, max);
  const lastSpace = hardCut.lastIndexOf(" ");
  const safeCut =
    lastSpace > Math.floor(max * 0.6) ? hardCut.slice(0, lastSpace) : hardCut;
  return safeCut.replace(/[\s.,;:!?-]+$/, "") + "…";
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
 * Strip any place names that leaked into the headline/support. Copy must be
 * pain-point + solution only — fully location-agnostic. Delegates to the
 * shared {@link stripPlaceNames} helper so the list stays in one place.
 */
function sanitizePlaceLeak(text: unknown): string | undefined {
  return stripPlaceNames(text);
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
    headline: clamp(safeHeadline, 60, fb.headline),
    subline: clamp(safeSupport, 70, fb.subline),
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
    "- headline: ONE punchy line, MAX ~60 characters, no ending period.",
    "",
    "- PLAIN-LANGUAGE RULE (non-negotiable): Write like you're speaking to a working-class or middle-class Indian customer whose English is functional, not fluent, and who has no financial-industry vocabulary. The headline must name the customer's EXACT pain point in the words THEY would use, then state the simple, concrete solution. A reader should understand the whole offer in 2 seconds, on the first read, without re-reading.",
    "- Prefer short, common words a shopkeeper, salaried employee, driver, homemaker, or small-business owner uses in daily conversation.",
    "- BANNED words/phrasing (never use — they are too abstract, corporate, or bookish): optimize, optimise, structure, restructure (as a verb in headline), leverage, engineering, precision, seamless, empower, unlock, elevate, enhance, enhanced, flexibility, breathing room, navigate, streamline, holistic, tailored, bespoke, curated, robust, unparalleled, comprehensive, ecosystem, journey, dream (as filler), deserves, ensure your, take control, redefine, transform your, embrace, discover, explore, effortless. Also avoid English idioms that don't translate literally.",
    "- BANNED jargon (never use in headline or support without a plain-language re-phrase): EMI stress → 'too many EMIs / big EMIs'; debt consolidation → 'combine your loans into one'; OTS → 'settle with the bank'; CIBIL → 'credit score'; NPA/incipient stress → 'loan going bad / bank calling you'; principal outflow → 'monthly payment'; liquidity → 'cash in hand'; working capital → 'money to run your business'; funding readiness → 'ready to get a loan'; portfolio → 'your loans'.",
    "- FORMAT that works best: either (a) a short QUESTION naming the pain ('Bank rejected your loan?', 'Too many EMIs eating your salary?', 'CIBIL score too low?') followed in the support line by the simple fix, or (b) a plain STATEMENT of pain + fix in one line ('Too many EMIs? Combine them into one.', 'Loan stuck? We fix it.').",
    "- GOOD examples (copy this energy — plain, direct, everyday):",
    "  • 'Bank said no? Let's fix it.'  |  'Too many EMIs? Combine them into one.'",
    "  • 'CIBIL score too low for a loan?'  |  'Loan rejected 3 times? Talk to us.'",
    "  • 'Cash tight this month?'  |  'Home loan feeling heavy?'",
    "  • 'Business slow? Get working money.'  |  'Settle your loan with the bank.'",
    "- BAD examples (never write like this — abstract, bookish, corporate):",
    "  • 'Get the breathing room your business deserves' → too abstract; try 'Business EMIs too heavy? Lower them.'",
    "  • 'Optimize your debt structure with precision' → jargon; try 'Too many loans? Combine into one small EMI.'",
    "  • 'Navigate financial complexity seamlessly' → meaningless; try 'Loan trouble? We handle the paperwork.'",
    "  • 'Enhanced flexibility for your growth journey' → filler; try 'Need more time to pay? We can help.'",
    "  • 'Pre-emptive restructuring for incipient stress' → jargon salad; try 'Loan going bad? Fix it before the bank calls.'",
    "- 2-SECOND TEST (apply before returning): read the headline once at normal speed. If a customer with basic English would need to re-read, pause on a word, or ask 'what does that mean?', REWRITE it simpler. Cut adjectives. Use verbs a child would know. Shorter beats cleverer every time.",
    "",
    "- support: ONE sentence, MAX ~65 characters. Same plain-language rules. It must be a COMPLETE thought that fits fully — do not exceed 65 characters even if a longer sentence sounds richer.",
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
  const { getRecentMemory, memoryPromptBlock, getActiveLessons, lessonsPromptBlock } =
    await import("../memory.server");
  const memoryBlock = memoryPromptBlock(await getRecentMemory(30));
  const lessonsBlock = lessonsPromptBlock(await getActiveLessons());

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
    lessonsBlock,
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
  const { getRecentMemory, memoryPromptBlock, getActiveLessons, lessonsPromptBlock } =
    await import("../memory.server");
  const memoryBlock = memoryPromptBlock(await getRecentMemory(30));
  const lessonsBlock = lessonsPromptBlock(await getActiveLessons());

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
    lessonsBlock,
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
