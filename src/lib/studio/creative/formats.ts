/**
 * Hero-template output formats (client-safe — no server imports).
 *
 * The hybrid engine generates ONE AI photo and renders the finished creative
 * deterministically at the exact platform dimensions below. The AI photo is
 * generated at the closest gpt-image-2 size and cover-fit into these frames.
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
