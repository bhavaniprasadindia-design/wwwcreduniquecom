/**
 * Photo-only editorial brief builder (client-safe).
 *
 * Under the hybrid engine the AI generates ONLY a photograph — never text,
 * logos, bullets or contact info. This assembles a tight editorial photography
 * brief so the model returns a premium, realistic Indian business image with a
 * calm lower region where the deterministic branding layer sits.
 */

import {
  DEFAULT_HUMAN_IMAGE_STYLE,
  pickVisual,
  type BrandProfile,
} from "../brand";

export interface PhotoBriefOptions {
  brief: string;
  loanTopic?: string;
  /**
   * Objective-specific photo subject. When set (non-loan objectives) it
   * overrides the loan-topic visual so the photograph matches the campaign goal
   * (partner recruitment, hiring, testimonials, etc.).
   */
  objectiveSubject?: string;
  /**
   * Creative-concept art direction — the full art-director "thought" for this
   * creative (concepts.ts `buildConceptDirection`): style, camera, lighting and
   * composition. This is what makes each concept feel designed by a different
   * agency rather than a re-skin of the same template.
   */
  conceptStyle?: string;
  /** Human concept label (e.g. "Family Dream Home") for the uniqueness note. */
  conceptLabel?: string;
  /**
   * No-Repeat Rule: the OTHER concept labels in this same campaign. The image
   * is told to look nothing like these — different people, angle, environment,
   * composition and colour dominance.
   */
  avoidStyles?: string[];
  /**
   * Divergence-checked Art Director shot brief (art-director.functions.ts).
   * When present it overrides the static concept direction with concrete
   * subject, setting, composition, camera, lighting and palette so each concept
   * in a campaign renders a distinctly different image.
   */
  visualBrief?: {
    subject?: string;
    setting?: string;
    composition?: string;
    camera?: string;
    lighting?: string;
    palette?: string;
    region_context?: string;
    attire?: string;
    setting_cues?: string;
    restrictions?: string;
  };
  /** Art-director composition feedback fed back on a Director-triggered retry. */
  photoFeedback?: string;
}

export function buildPhotoBrief(
  profile: BrandProfile,
  opts: PhotoBriefOptions & { medium?: "photo" | "illustration" | "abstract" },
): string {
  const { topic, visual } = pickVisual(opts.loanTopic);
  const humanStyle = profile.human_image_style || DEFAULT_HUMAN_IMAGE_STYLE;
  const medium = opts.medium ?? "photo";
  const vb = opts.visualBrief;
  const subjectLine = vb?.subject?.trim()
    ? `SUBJECT: ${vb.subject.trim()}.`
    : opts.objectiveSubject?.trim()
      ? `SUBJECT: ${opts.objectiveSubject.trim()}.`
      : `SUBJECT: ${visual} — topic: ${topic.label}.`;

  // Divergence-checked Art Director shot brief — concrete, per-concept direction
  // that overrides the generic template so no two concepts render alike.
  const shotBrief = vb
    ? [
        `ART DIRECTOR SHOT BRIEF (follow precisely — this is what makes this concept unique):`,
        vb.region_context?.trim() ? `REGION & REPRESENTATION: ${vb.region_context.trim()}.` : "",
        vb.setting?.trim() ? `SETTING: ${vb.setting.trim()}.` : "",
        vb.setting_cues?.trim() ? `SETTING CUES: ${vb.setting_cues.trim()}.` : "",
        vb.attire?.trim() ? `ATTIRE: ${vb.attire.trim()}.` : "",
        vb.composition?.trim() ? `COMPOSITION: ${vb.composition.trim()}.` : "",
        vb.camera?.trim() ? `CAMERA & FRAMING: ${vb.camera.trim()}.` : "",
        vb.lighting?.trim() ? `LIGHTING: ${vb.lighting.trim()}.` : "",
        vb.palette?.trim() ? `COLOUR PALETTE: ${vb.palette.trim()}.` : "",
        vb.restrictions?.trim() ? `RESTRICTIONS: ${vb.restrictions.trim()}.` : "",
      ]
        .filter(Boolean)
        .join("\n")
    : "";

  // No-Repeat Rule — explicitly forbid looking like the campaign's other concepts.
  const avoid = (opts.avoidStyles ?? [])
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 6);
  const noRepeatLine = avoid.length
    ? `NO-REPEAT RULE (critical): this creative shares a campaign with other concepts (${avoid.join("; ")}). It MUST look nothing like them — use a DIFFERENT subject, a DIFFERENT camera angle, DIFFERENT lighting, a DIFFERENT environment/background, a DIFFERENT composition and a DIFFERENT colour dominance. Do NOT reuse the same person, face, clothing, pose, office or building. Two creatives from this campaign should be less than 30% visually similar.`
    : "";

  if (medium !== "photo") {
    // Illustration / 3D / abstract concepts — do not force a photograph.
    const kind = medium === "abstract" ? "abstract graphic artwork" : "illustration / rendered artwork";
    return [
      `Create ONE premium ${kind} for a high-end financial-advisory brand campaign. This is a BACKGROUND VISUAL ONLY — all text, logos and graphics are added afterwards by a designer, so do NOT include any of them.`,
      ``,
      `CAMPAIGN CONTEXT (for mood only — do NOT render any of these words): ${opts.brief}`,
      opts.conceptLabel ? `CONCEPT: ${opts.conceptLabel}.` : ``,
      opts.conceptStyle?.trim()
        ? `CREATIVE CONCEPT / ART DIRECTION: ${opts.conceptStyle.trim()}.`
        : ``,
      shotBrief,
      noRepeatLine,
      `Use the specific colour palette described in the CREATIVE CONCEPT / ART DIRECTION above as this artwork's dominant colour story — do NOT default to navy blue and gold unless that direction explicitly specifies it. Navy/gold branding is applied separately afterward via the logo, CTA button and footer bar — this artwork itself should commit fully to its own concept's colours.`,
      `COMPOSITION: keep the lower portion calmer / emptier so headline text can sit over it comfortably.`,
      ``,
      `STRICT RULES: absolutely NO text, letters, numbers, words, captions, watermarks, logos, brand marks, legible UI or chart labels, posters or signage. No collage, no split screens, no borders or frames. Single cohesive artwork.`,
      opts.photoFeedback
        ? `ART-DIRECTOR NOTES (the previous version was rejected — improve these): ${opts.photoFeedback}`
        : ``,
    ]
      .filter(Boolean)
      .join("\n");
  }

  return [
    `Create ONE premium, photorealistic editorial photograph for a high-end financial-advisory brand campaign. This is a PHOTOGRAPH ONLY — it will be used as a full-bleed background, with all text, logos and graphics added afterwards by a designer.`,
    ``,
    `CAMPAIGN CONTEXT (for mood and subject only — do NOT render any of these words): ${opts.brief}`,
    subjectLine,
    opts.conceptLabel ? `CONCEPT: ${opts.conceptLabel}.` : ``,
    opts.conceptStyle?.trim()
      ? `CREATIVE CONCEPT / ART DIRECTION: ${opts.conceptStyle.trim()}.`
      : ``,
    shotBrief,
    noRepeatLine,

    `PHOTOGRAPHY STYLE: ${humanStyle}`,
    `The photo must feel like a real, natural moment happening — authentic Indian setting, genuine unposed expression, believable lighting. Avoid anything that reads as generic stock photography or obviously staged. Premium and real at the same time.`,
    `Use authentic Indian business settings and people (MSME owners, traders, manufacturers, retailers, professionals, offices, warehouses) as relevant. Natural skin tones, genuine expressions, real hands, soft professional lighting, shallow depth of field, aspirational but believable, matching the brightness and mood specified in this concept's own lighting direction above — do not default to dark, moody or low-key lighting unless the concept explicitly calls for it. Commit fully to THIS concept's specific camera angle, lighting and environment above — do not default to a generic businessman in a generic office.`,
    ``,
    `COMPOSITION: honour this concept's composition idea, but always leave the lower portion calmer and less busy so headline text can sit over it comfortably. Cohesive colour palette suited to this specific concept's lighting and mood as described above.`,
    ``,
    `STRICT RULES: absolutely NO text, letters, numbers, words, captions, watermarks, logos, brand marks, UI, charts with legible labels, posters or signage in the image. No collage, no split screens, no borders or frames. No fake or distorted faces or hands. Photograph only — clean, single scene.`,
    opts.photoFeedback
      ? `ART-DIRECTOR NOTES (the previous photo was rejected — improve these): ${opts.photoFeedback}`
      : ``,
  ]
    .filter(Boolean)
    .join("\n");
}
