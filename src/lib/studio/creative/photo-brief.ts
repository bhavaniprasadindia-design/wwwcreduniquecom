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
   * Creative-concept art direction (concepts.ts `photoStyle`). Distinguishes
   * concepts within one campaign so no two creatives look alike.
   */
  conceptStyle?: string;
  /** Art-director composition feedback fed back on a Director-triggered retry. */
  photoFeedback?: string;
}

export function buildPhotoBrief(profile: BrandProfile, opts: PhotoBriefOptions): string {
  const { topic, visual } = pickVisual(opts.loanTopic);
  const humanStyle = profile.human_image_style || DEFAULT_HUMAN_IMAGE_STYLE;
  const subjectLine = opts.objectiveSubject?.trim()
    ? `SUBJECT: ${opts.objectiveSubject.trim()}.`
    : `SUBJECT: ${visual} — topic: ${topic.label}.`;

  return [
    `Create ONE premium, photorealistic editorial photograph for a high-end financial-advisory brand campaign. This is a PHOTOGRAPH ONLY — it will be used as a full-bleed background, with all text, logos and graphics added afterwards by a designer.`,
    ``,
    `CAMPAIGN CONTEXT (for mood and subject only — do NOT render any of these words): ${opts.brief}`,
    subjectLine,
    opts.conceptStyle?.trim()
      ? `CREATIVE CONCEPT / ART DIRECTION: ${opts.conceptStyle.trim()}.`
      : ``,

    `PHOTOGRAPHY STYLE: ${humanStyle}`,
    `Use authentic Indian business settings and people (MSME owners, traders, manufacturers, retailers, professionals, offices, warehouses) as relevant. Natural skin tones, genuine expressions, real hands, soft professional lighting, shallow depth of field, cinematic and aspirational but believable.`,
    ``,
    `COMPOSITION: place the main subject in the upper two-thirds and toward one side, leaving the lower portion calmer and less busy so headline text can sit over it comfortably. Cohesive, understated colour palette (cool neutrals, navy, soft daylight) that pairs with a deep navy overlay.`,
    ``,
    `STRICT RULES: absolutely NO text, letters, numbers, words, captions, watermarks, logos, brand marks, UI, charts with legible labels, posters or signage in the image. No collage, no split screens, no borders or frames. No fake or distorted faces or hands. Photograph only — clean, single scene.`,
    opts.photoFeedback
      ? `ART-DIRECTOR NOTES (the previous photo was rejected — improve these): ${opts.photoFeedback}`
      : ``,
  ]
    .filter(Boolean)
    .join("\n");
}
