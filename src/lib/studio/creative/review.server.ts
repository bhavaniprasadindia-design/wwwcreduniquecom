/**
 * AI Art-Director review pass ("senior designer QA").
 *
 * After a creative is generated AND the official logo is composited, this sends
 * the FINAL image to a multimodal model that acts as a senior poster/video
 * designer. It checks the things that ruin a brand creative — logo overlapping
 * the headline, off-brand colours, illegible/misspelled text, broken margins —
 * and returns a structured verdict.
 *
 * The caller uses the verdict to auto-regenerate once (feeding the critique
 * back into the prompt) and ship the best result. On any failure the review
 * returns null so generation never hard-fails on the QA step.
 */

import { BRAND_COLORS, COMPLIANCE_POSITIONING } from "../brand";

const REVIEW_MODEL = "google/gemini-2.5-pro";

export interface CreativeReview {
  /** true = ready to ship; false = has a blocking design problem. */
  pass: boolean;
  /** 0–100 overall design quality score. */
  score: number;
  /** true when the composited logo overlaps/touches headline or other text. */
  logoOverlap: boolean;
  /** Short, specific issues an art director would flag. */
  issues: string[];
  /** Actionable corrections to feed back into a regeneration. */
  corrections: string;
}

/** Encode bytes to base64 in chunks (avoids call-stack limits on large images). */
function toBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function safeParse(text: string): CreativeReview | null {
  // Models sometimes wrap JSON in ```json fences or prose — extract the object.
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    const raw = JSON.parse(match[0]) as Partial<CreativeReview>;
    const logoOverlap = Boolean(raw.logoOverlap);
    const score = typeof raw.score === "number" ? Math.max(0, Math.min(100, raw.score)) : 0;
    // Hard rule: a logo overlapping text is always a failure.
    const pass = !logoOverlap && (typeof raw.pass === "boolean" ? raw.pass : score >= 75);
    return {
      pass,
      score,
      logoOverlap,
      issues: Array.isArray(raw.issues) ? raw.issues.map(String).slice(0, 8) : [],
      corrections: typeof raw.corrections === "string" ? raw.corrections.slice(0, 600) : "",
    };
  } catch {
    return null;
  }
}

/**
 * Review a finished (logo-composited) PNG. Returns null when the review can't
 * run (no key, network/model error) so the caller ships the current image.
 */
export async function reviewCreative(
  pngBytes: Uint8Array,
  ctx: { brief: string },
): Promise<CreativeReview | null> {
  const apiKey = process.env.LOVABLE_API_KEY;
  if (!apiKey) return null;

  const c = BRAND_COLORS;
  const system = [
    "You are the senior-most poster and brand creative director reviewing a finished CredUnique marketing creative before it ships.",
    "CredUnique is a premium India-first financial advisory brand (NOT a lender). The official CredUnique logo is composited into the TOP-LEFT corner.",
    "Judge it like a demanding art director. Check, in priority order:",
    `1. LOGO: does the top-left logo overlap, touch, or sit on top of the headline or any other text/important subject? Any overlap = logoOverlap true and a fail.`,
    `2. COLOUR: are only the brand colours used — navy ${c.navy}, royal blue ${c.royalBlue}, white ${c.white}, gold ${c.gold}? Flag off-brand colours or unrelated gradients.`,
    "3. TEXT: is on-image text legible, correctly spelled, not cut off, and not crammed? Flag misspellings and clutter.",
    "4. LAYOUT: balanced composition, sensible safe margins, clear hierarchy, nothing clipped at edges.",
    `5. POSITIONING: advisory/consultancy tone (${COMPLIANCE_POSITIONING.slice(0, 4).join(", ")}), never guaranteed-outcome claims.`,
    "Respond with ONLY a JSON object, no prose, no markdown fences:",
    `{"pass": boolean, "score": 0-100, "logoOverlap": boolean, "issues": string[], "corrections": "specific instructions to fix the issues in a regeneration"}`,
  ].join("\n");

  const dataUrl = `data:image/png;base64,${toBase64(pngBytes)}`;

  try {
    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: REVIEW_MODEL,
        messages: [
          { role: "system", content: system },
          {
            role: "user",
            content: [
              {
                type: "text",
                text: `Brief for this creative: "${ctx.brief}". Review the attached final creative and return the JSON verdict.`,
              },
              { type: "image_url", image_url: { url: dataUrl } },
            ],
          },
        ],
      }),
    });

    if (!res.ok) {
      console.error("[review] art-director review failed:", res.status, (await res.text().catch(() => "")).slice(0, 200));
      return null;
    }

    const payload = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const text = payload.choices?.[0]?.message?.content ?? "";
    return safeParse(text);
  } catch (e) {
    console.error("[review] art-director review error:", (e as Error).message);
    return null;
  }
}
