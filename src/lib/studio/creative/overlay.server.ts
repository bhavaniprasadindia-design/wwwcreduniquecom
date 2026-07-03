/**
 * Brand-lock logo overlay.
 *
 * After the AI generates a creative, this composites the OFFICIAL CredUnique
 * logo (the real uploaded icon-only mark — never an AI-drawn logo) onto the
 * finished creative. This is the server-side guarantee behind the "always use
 * the official logo" brand rule: the prompt tells the AI to leave a corner
 * clear, and this step places the real, untouched logo there.
 *
 * Two art-direction behaviours run here, both using data that already exists:
 *
 *  1. Contrast-aware variant selection. The pixel region where the logo will
 *     land is sampled for average luminance. A light region gets the dark navy
 *     mark (`logo_path`); a dark region gets the white/reversed mark
 *     (`logo_white_path`). This keeps the logo visible whatever the photo does
 *     behind it, instead of a dark mark vanishing into a dark background.
 *
 *  2. Composition-aware placement. The Art Director's visual brief already
 *     records the composition (where the subject sits, where the empty/negative
 *     space is). We read that to choose the top corner (top-left or top-right)
 *     that actually has clear space, so the logo never lands on a face or a busy
 *     area. When the composition doesn't clearly imply a side, we fall back to
 *     the default top-left corner rather than guessing.
 *
 * Implemented with a pure-JS PNG codec (upng-js) so it runs identically in the
 * Node dev SSR runtime and on the Cloudflare edge — no native/WASM dependency.
 */

import UPNG from "upng-js";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const STORAGE_BUCKET = "studio-assets";
/** Legacy pre-rendered badge — used only as a last-resort fallback. */
const LEGACY_BADGE_PATH = "brand/logo-badge.png";

/** Overlay sizing relative to the base image width. */
const BADGE_WIDTH_RATIO = 0.16;
const BADGE_MARGIN_RATIO = 0.045;
const BADGE_MIN_WIDTH = 150;
const BADGE_MAX_WIDTH = 300;

/**
 * Luminance threshold (0-255) separating a "light" region from a "dark" one.
 * At/above this the region is light → dark mark; below → white mark.
 */
const LIGHT_REGION_THRESHOLD = 128;

export type LogoCorner = "left" | "right";

export interface BrandLogoOptions {
  /** Navy/dark mark (`logo_path`) — used on LIGHT regions. */
  darkLogoPath?: string | null;
  /** White/reversed mark (`logo_white_path`) — used on DARK regions. */
  lightLogoPath?: string | null;
  /**
   * Art Director composition line (visual_brief.composition). Used to pick the
   * top corner with genuine empty space. Ambiguous / absent → default corner.
   */
  composition?: string | null;
}

interface RGBA {
  w: number;
  h: number;
  data: Uint8Array;
}

function decodeRGBA(buf: Uint8Array): RGBA {
  const img = UPNG.decode(buf);
  const rgba = new Uint8Array(UPNG.toRGBA8(img)[0]);
  return { w: img.width, h: img.height, data: rgba };
}

/** High-quality box-average downscale (alpha-premultiplied to avoid halos). */
function downscale(src: RGBA, tw: number, th: number): RGBA {
  const { w: sw, h: sh, data: s } = src;
  const out = new Uint8Array(tw * th * 4);
  for (let ty = 0; ty < th; ty++) {
    const y0 = Math.floor((ty * sh) / th);
    const y1 = Math.max(y0 + 1, Math.floor(((ty + 1) * sh) / th));
    for (let tx = 0; tx < tw; tx++) {
      const x0 = Math.floor((tx * sw) / tw);
      const x1 = Math.max(x0 + 1, Math.floor(((tx + 1) * sw) / tw));
      let r = 0, g = 0, b = 0, a = 0, n = 0;
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const i = (y * sw + x) * 4;
          const al = s[i + 3] / 255;
          r += s[i] * al;
          g += s[i + 1] * al;
          b += s[i + 2] * al;
          a += s[i + 3];
          n++;
        }
      }
      const o = (ty * tw + tx) * 4;
      const av = a / n;
      const inv = a > 0 ? 255 / a : 0;
      out[o] = Math.round(r * inv);
      out[o + 1] = Math.round(g * inv);
      out[o + 2] = Math.round(b * inv);
      out[o + 3] = Math.round(av);
    }
  }
  return { w: tw, h: th, data: out };
}

/** Alpha-composite `ov` over `base` at (ox, oy), clipped to base bounds. */
function over(base: RGBA, ov: RGBA, ox: number, oy: number): void {
  const { w: bw, h: bh, data: b } = base;
  const { w: ow, h: oh, data: o } = ov;
  for (let y = 0; y < oh; y++) {
    const by = oy + y;
    if (by < 0 || by >= bh) continue;
    for (let x = 0; x < ow; x++) {
      const bx = ox + x;
      if (bx < 0 || bx >= bw) continue;
      const oi = (y * ow + x) * 4;
      const sa = o[oi + 3] / 255;
      if (sa <= 0) continue;
      const bi = (by * bw + bx) * 4;
      const da = b[bi + 3] / 255;
      const outA = sa + da * (1 - sa);
      const denom = outA || 1;
      for (let c = 0; c < 3; c++) {
        b[bi + c] = Math.round((o[oi + c] * sa + b[bi + c] * da * (1 - sa)) / denom);
      }
      b[bi + 3] = Math.round(outA * 255);
    }
  }
}

/**
 * Average perceptual luminance (0-255) of a rectangular region of `img`,
 * clipped to bounds. Uses Rec.709 weights over the (fully opaque) base photo.
 */
export function regionLuminance(
  img: RGBA,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
): number {
  const { w, h, data } = img;
  const x0 = Math.max(0, Math.floor(rx));
  const y0 = Math.max(0, Math.floor(ry));
  const x1 = Math.min(w, Math.ceil(rx + rw));
  const y1 = Math.min(h, Math.ceil(ry + rh));
  if (x1 <= x0 || y1 <= y0) return LIGHT_REGION_THRESHOLD;
  let sum = 0;
  let n = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = (y * w + x) * 4;
      sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
      n++;
    }
  }
  return n > 0 ? sum / n : LIGHT_REGION_THRESHOLD;
}

/**
 * Decide which top corner has genuine empty space, from the Art Director's
 * composition line. Kept to top-left / top-right only (never bottom). Anything
 * ambiguous returns the default "left" corner — the historical placement — so
 * we never guess when the brief doesn't clearly imply a side.
 */
export function decideCorner(composition?: string | null): LogoCorner {
  const DEFAULT: LogoCorner = "left";
  if (!composition) return DEFAULT;
  const c = composition.toLowerCase();

  // 1) Explicit empty / negative space cue wins — the logo goes INTO that space.
  //    Matched in natural English order ("negative space to the right") plus the
  //    adjacent form ("right-hand negative space"), so a side word belonging to
  //    the OTHER half of the sentence can't leak in.
  const space = "(?:negative|empty|open|copy|clear|clean|dead)\\s+space";
  const spaceRight =
    new RegExp(`${space}\\s+(?:to|on|in|at)\\s+the\\s+right`).test(c) ||
    new RegExp(`\\bright(?:-|\\s)(?:hand\\s+|side\\s+)?${space}`).test(c);
  const spaceLeft =
    new RegExp(`${space}\\s+(?:to|on|in|at)\\s+the\\s+left`).test(c) ||
    new RegExp(`\\bleft(?:-|\\s)(?:hand\\s+|side\\s+)?${space}`).test(c);
  if (spaceRight && !spaceLeft) return "right";
  if (spaceLeft && !spaceRight) return "left";

  // 2) Subject placement — the logo goes into the OPPOSITE corner. Anchored to a
  //    subject noun within a tight window so a side word attached to the scenery
  //    (e.g. "open sky to the left") doesn't get read as the subject's side.
  const subj =
    "(?:subject|figure|person|man|woman|hero|portrait|face|advisor|couple|family|model|professional)";
  const subjectLeft = new RegExp(`${subj}[^.]{0,25}\\bleft\\b`).test(c);
  const subjectRight = new RegExp(`${subj}[^.]{0,25}\\bright\\b`).test(c);
  if (subjectLeft && !subjectRight) return "right";
  if (subjectRight && !subjectLeft) return "left";

  // Ambiguous / no clean left-right signal — keep the historical default corner
  // rather than guessing.
  return DEFAULT;
}


// Per-path badge cache so each logo variant is downloaded at most once per isolate.
const logoCache = new Map<string, RGBA | null>();

async function loadLogo(path: string): Promise<RGBA | null> {
  if (logoCache.has(path)) return logoCache.get(path) ?? null;
  const { data, error } = await supabaseAdmin.storage.from(STORAGE_BUCKET).download(path);
  if (error || !data) {
    console.error(`[overlay] failed to download logo "${path}":`, error?.message);
    logoCache.set(path, null);
    return null;
  }
  try {
    const buf = new Uint8Array(await data.arrayBuffer());
    const decoded = decodeRGBA(buf);
    logoCache.set(path, decoded);
    return decoded;
  } catch (e) {
    console.error(`[overlay] failed to decode logo "${path}":`, (e as Error).message);
    logoCache.set(path, null);
    return null;
  }
}

/**
 * Composite the official CredUnique logo onto a finished creative PNG.
 *
 * - The corner (top-left / top-right) is chosen from the composition brief.
 * - The variant (dark vs white mark) is chosen from the luminance of that
 *   specific corner region so the mark always stays legible.
 *
 * On any failure the original bytes are returned unchanged so generation never
 * hard-fails on the overlay step.
 */
export async function applyBrandLogo(
  baseBytes: Uint8Array,
  opts: BrandLogoOptions = {},
): Promise<Uint8Array> {
  try {
    const base = decodeRGBA(baseBytes);

    const targetW = Math.max(
      BADGE_MIN_WIDTH,
      Math.min(BADGE_MAX_WIDTH, Math.round(base.w * BADGE_WIDTH_RATIO)),
    );
    const margin = Math.round(base.w * BADGE_MARGIN_RATIO);

    // 1) Composition-aware corner.
    const corner = decideCorner(opts.composition);

    // 2) Contrast-aware variant. Sample the region the logo will actually cover
    //    (use a square probe at the corner; the logo height isn't known until a
    //    variant is picked, so probe a badge-width square — a safe approximation
    //    of the corner area behind the mark).
    const probeH = targetW;
    const ox = corner === "right" ? base.w - margin - targetW : margin;
    const oy = margin;
    const lum = regionLuminance(base, ox, oy, targetW, probeH);
    const lightRegion = lum >= LIGHT_REGION_THRESHOLD;

    // Light region → dark navy mark; dark region → white mark.
    // Fall back to whichever variant exists (finally the legacy badge).
    const primary = lightRegion ? opts.darkLogoPath : opts.lightLogoPath;
    const secondary = lightRegion ? opts.lightLogoPath : opts.darkLogoPath;

    let badge: RGBA | null = null;
    for (const p of [primary, secondary, LEGACY_BADGE_PATH]) {
      if (!p) continue;
      badge = await loadLogo(p);
      if (badge) break;
    }
    if (!badge) return baseBytes;

    const targetH = Math.round((targetW * badge.h) / badge.w);
    const scaled = downscale(badge, targetW, targetH);

    // Re-anchor X for the (now known) real height at the chosen corner.
    over(base, scaled, ox, oy);

    const encoded = UPNG.encode([base.data.buffer as ArrayBuffer], base.w, base.h, 0);
    return new Uint8Array(encoded);
  } catch (e) {
    console.error("[overlay] logo overlay failed, returning original:", (e as Error).message);
    return baseBytes;
  }
}
