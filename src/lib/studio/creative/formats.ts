/**
 * Hero-template output formats (client-safe — no server imports).
 *
 * The hybrid engine generates ONE AI photo and renders the finished creative
 * deterministically at the exact platform dimensions below. The AI photo is
 * generated once at the master platform's size and cover-fit into every other
 * frame — so producing (or later adding) more platform variants costs ZERO
 * additional AI generations.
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

/**
 * Platform output presets. Each maps a PLATFORM_FORMATS value (brand.ts) to the
 * exact pixel dimensions that platform expects, plus the gpt-image-2 source size
 * used ONLY when this platform is the master (the single AI photo is reused for
 * all other platforms via cover-fit). `orientation` mirrors brand.ts.
 */
export interface PlatformOutput extends HeroFormat {
  /** PLATFORM_FORMATS value from brand.ts. */
  platform: string;
  orientation: "square" | "portrait" | "landscape";
}

export const PLATFORM_OUTPUTS: Record<string, PlatformOutput> = {
  instagram_post: {
    platform: "instagram_post",
    name: "instagram_post",
    orientation: "square",
    w: 1080,
    h: 1080,
    aiSize: "1024x1024",
  },
  instagram_story: {
    platform: "instagram_story",
    name: "instagram_story",
    orientation: "portrait",
    w: 1080,
    h: 1920,
    aiSize: "1024x1536",
  },
  facebook_post: {
    platform: "facebook_post",
    name: "facebook_post",
    orientation: "landscape",
    w: 1200,
    h: 630,
    aiSize: "1536x1024",
  },
  linkedin_post: {
    platform: "linkedin_post",
    name: "linkedin_post",
    orientation: "square",
    w: 1200,
    h: 1200,
    aiSize: "1024x1024",
  },
  youtube_thumbnail: {
    platform: "youtube_thumbnail",
    name: "youtube_thumbnail",
    orientation: "landscape",
    w: 1280,
    h: 720,
    aiSize: "1536x1024",
  },
  whatsapp_status: {
    platform: "whatsapp_status",
    name: "whatsapp_status",
    orientation: "portrait",
    w: 1080,
    h: 1920,
    aiSize: "1024x1536",
  },
  pinterest_pin: {
    platform: "pinterest_pin",
    name: "pinterest_pin",
    orientation: "portrait",
    w: 1000,
    h: 1500,
    aiSize: "1024x1536",
  },
};

export function platformOutput(value: string): PlatformOutput | undefined {
  return PLATFORM_OUTPUTS[value];
}

/** All supported platform output values (for iteration / validation). */
export const PLATFORM_OUTPUT_VALUES = Object.keys(PLATFORM_OUTPUTS);
