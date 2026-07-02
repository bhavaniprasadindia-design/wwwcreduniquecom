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
  FIXED_DISCLAIMER,
  type BrandProfile,
} from "../brand";
import { objectiveByValue, type BusinessObjective } from "./objectives";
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
 * Generate on-image Hero copy. `footer` and `disclaimer` are always the locked
 * brand values; only eyebrow / headline / support / cta come from the model.
 */
export async function generateHeroCopy(
  profile: BrandProfile,
  ctx: CopyContext,
): Promise<HeroCopy> {
  const footerContact = [profile.website, (profile.phone || "").trim()]
    .filter(Boolean)
    .join("   ·   ");
  const disclaimer = profile.disclaimer || FIXED_DISCLAIMER;
  const objective: BusinessObjective = objectiveByValue(ctx.objective);
  // CTA library is objective-aware: prefer the objective's CTAs, then any
  // custom brand CTAs, then the built-in library.
  const ctaLib = [
    ...objective.ctas,
    ...(profile.cta_library?.length ? profile.cta_library : CTA_LIBRARY),
  ].filter((v, i, a) => a.indexOf(v) === i);

  // Safe, brand-derived fallback used if the model fails or returns junk.
  const fallback: HeroCopy = {
    eyebrow: objective.eyebrow || COMPLIANCE_POSITIONING[0],
    headline: clamp(ctx.brief, 60, "Strategic guidance for your next stage of growth"),
    support:
      "Structured loan guidance, business banking and financial advisory for Indian businesses.",
    cta: ctaLib[0],
    footer: footerContact,
    disclaimer,
  };

  const apiKey = process.env.LOVABLE_API_KEY;
  if (!apiKey) return fallback;

  const system = [
    "You are a senior financial-brand copywriter for CredUnique, a premium India-first financial advisory brand (Strategic Loan Guidance, Business Banking Solutions & Financial Advisory). CredUnique is NOT a lender.",
    "Write short, premium, agency-grade ad copy for ONE marketing creative. Calm, confident, advisory — never pushy or hypey.",
    `CAMPAIGN OBJECTIVE: ${objective.label}. ${objective.copyAngle}`,
    "Return STRICT JSON only:",
    '{"eyebrow": string, "headline": string, "support": string, "cta": string}',
    "Rules:",
    `- eyebrow: 2–4 words, a positioning label (Title Case). Prefer something aligned with "${objective.eyebrow}".`,
    "- headline: ONE punchy line, MAX ~60 characters, no ending period. Benefit-led and on-objective.",
    "- support: ONE sentence, MAX ~120 characters.",
    `- cta: choose the single best option from this exact list: ${ctaLib.join(" | ")}.`,
    `- COMPLIANCE: never imply ${COMPLIANCE_FORBIDDEN.slice(0, 5).join(", ")} or any guaranteed outcome. Position as ${COMPLIANCE_POSITIONING.slice(0, 4).join(", ")}.`,
    "- Correct spelling and grammar. No emojis. No hashtags. No quotes around values.",
  ].join("\n");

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

    return {
      eyebrow: clamp(raw.eyebrow, 40, fallback.eyebrow),
      headline: clamp(raw.headline, 60, fallback.headline),
      support: clamp(raw.support, 120, fallback.support),
      cta: snapCta(typeof raw.cta === "string" ? raw.cta : undefined, ctaLib),
      footer: footerContact,
      disclaimer,
    };
  } catch (e) {
    logStudioFailure("creative", "heroCopy", e);
    return fallback;
  }
}
