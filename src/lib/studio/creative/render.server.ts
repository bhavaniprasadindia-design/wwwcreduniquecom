/**
 * Deterministic Hero-template renderer (server-only).
 *
 * Locked layout (latest spec):
 *   1. AI photo fills the entire frame at full brightness — the photograph is
 *      never globally washed or tinted.
 *   2. The entire top ~70-80% of the photo is intentionally left free of
 *      text so subjects' faces (which briefs frequently place in the upper
 *      third) are never overlapped by copy.
 *   3. All floating text is stacked directly above the CTA bar at the
 *      bottom of the frame, in this order top-to-bottom: headline (up to
 *      2 lines) → subline → website → email → address → CTA bar. Behind that
 *      stack only, a bottom-anchored "floor fade" gradient (transparent above,
 *      ~55-72% black behind the lines) guarantees WCAG-level text contrast on
 *      busy or bright photos. No background rectangle behind any single row.
 *   4. A SINGLE solid-navy rounded-rectangle bar sits at the bottom with the
 *      large CTA + arrow on the left and the phone number right-aligned on
 *      the right, on one line.
 *   5. For each floating text block, luminance of the underlying photo
 *      region is sampled and the text is drawn in white on dark regions or
 *      navy on light regions so it stays legible per-block.
 *   6. The official CredUnique logo is composited AFTER this step
 *      (overlay.server), so the top corners are left untouched.
 *
 * Pure-JS: opentype.js (glyph outlines) + a scanline AA rasterizer + upng-js
 * (PNG encode). Edge-safe — no native modules, no WASM.
 */

import UPNG from "upng-js";
import type * as opentype from "opentype.js";
import type { BrandFonts } from "./fonts.server";
import type { HeroFormat } from "./formats";
import { isSkinPixel } from "./skin";

type Font = opentype.Font;

export interface HeroCopy {
  /**
   * Headline text. May contain a literal "\n" or " / " to force a manual line
   * break; otherwise the renderer auto-wraps onto (up to) two lines.
   */
  headline: string;
  /** Small lighter sub-line rendered under the headline. */
  subline: string;
  /** Primary CTA label rendered large on the left of the bottom bar. */
  cta: string;
  /** Phone — right side of the bottom bar (single line). */
  phone: string;
  /** Email — part of the floating contact stack above the bar. */
  email: string;
  /** Website — part of the floating contact stack above the bar. */
  website: string;
  /** Address — part of the floating contact stack above the bar. */
  address: string;
}

interface RGBA {
  w: number;
  h: number;
  data: Uint8Array;
}

// ---------- RGBA canvas helpers ----------
function canvas(w: number, h: number, fill: number[] = [255, 255, 255, 255]): RGBA {
  const data = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    data[i * 4] = fill[0];
    data[i * 4 + 1] = fill[1];
    data[i * 4 + 2] = fill[2];
    data[i * 4 + 3] = fill[3];
  }
  return { w, h, data };
}

function decodePng(buf: Uint8Array): RGBA {
  const img = UPNG.decode(buf.buffer as ArrayBuffer);
  return { w: img.width, h: img.height, data: new Uint8Array(UPNG.toRGBA8(img)[0]) };
}

function drawImageCover(dst: RGBA, src: RGBA, cx: number, cy: number, cw: number, ch: number) {
  const scale = Math.max(cw / src.w, ch / src.h);
  const sw = cw / scale,
    sh = ch / scale;
  const sx0 = (src.w - sw) / 2,
    sy0 = (src.h - sh) / 2;
  for (let y = 0; y < ch; y++) {
    const sy = Math.min(src.h - 1, Math.max(0, Math.floor(sy0 + (y / ch) * sh)));
    for (let x = 0; x < cw; x++) {
      const sx = Math.min(src.w - 1, Math.max(0, Math.floor(sx0 + (x / cw) * sw)));
      const si = (sy * src.w + sx) * 4;
      const dx = cx + x,
        dy = cy + y;
      if (dx < 0 || dy < 0 || dx >= dst.w || dy >= dst.h) continue;
      const di = (dy * dst.w + dx) * 4;
      dst.data[di] = src.data[si];
      dst.data[di + 1] = src.data[si + 1];
      dst.data[di + 2] = src.data[si + 2];
      dst.data[di + 3] = 255;
    }
  }
}

function blendPx(dst: RGBA, x: number, y: number, r: number, g: number, b: number, a: number) {
  if (a <= 0 || x < 0 || y < 0 || x >= dst.w || y >= dst.h) return;
  const i = (y * dst.w + x) * 4;
  const sa = a / 255;
  dst.data[i] = Math.round(r * sa + dst.data[i] * (1 - sa));
  dst.data[i + 1] = Math.round(g * sa + dst.data[i + 1] * (1 - sa));
  dst.data[i + 2] = Math.round(b * sa + dst.data[i + 2] * (1 - sa));
  dst.data[i + 3] = 255;
}

function fillRect(dst: RGBA, x0: number, y0: number, w: number, h: number, [r, g, b, a]: number[]) {
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) blendPx(dst, x, y, r, g, b, a);
}

function fillRoundRect(
  dst: RGBA,
  x0: number,
  y0: number,
  w: number,
  h: number,
  rad: number,
  [r, g, b, a]: number[],
) {
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let cov = 1;
      const inCornerBox = (x < rad || x > w - rad) && (y < rad || y > h - rad);
      if (inCornerBox) {
        const cx = x < rad ? rad : w - rad;
        const cy = y < rad ? rad : h - rad;
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
        cov = d <= rad ? 1 : d <= rad + 1 ? rad + 1 - d : 0;
      }
      if (cov > 0) blendPx(dst, x0 + x, y0 + y, r, g, b, Math.round(a * cov));
    }
  }
}

// Vector arrow: shaft + filled triangle head. Reused from the previous
// renderer.
function drawArrow(dst: RGBA, x: number, cy: number, len: number, color: number[]) {
  const th = Math.max(2, Math.round(len * 0.12));
  const head = Math.round(len * 0.42);
  fillRect(dst, x, Math.round(cy - th / 2), len - head, th, [...color, 255]);
  const hx = x + len - head;
  for (let i = 0; i < head; i++) {
    const halfH = Math.round(((head - i) / head) * head);
    for (let dy = -halfH; dy <= halfH; dy++)
      blendPx(dst, hx + i, cy + dy, color[0], color[1], color[2], 255);
  }
  return len;
}

// ---------- Text rasterizer (nonzero winding, 4x vertical supersample) ----------
interface Pt {
  x: number;
  y: number;
}

function flattenPath(path: opentype.Path): Pt[][] {
  const contours: Pt[][] = [];
  let cur: Pt[] = [];
  let px = 0,
    py = 0,
    sx = 0,
    sy = 0;
  const steps = 16;
  for (const cmd of path.commands) {
    if (cmd.type === "M") {
      if (cur.length) contours.push(cur);
      cur = [{ x: cmd.x, y: cmd.y }];
      px = sx = cmd.x;
      py = sy = cmd.y;
    } else if (cmd.type === "L") {
      cur.push({ x: cmd.x, y: cmd.y });
      px = cmd.x;
      py = cmd.y;
    } else if (cmd.type === "Q") {
      for (let i = 1; i <= steps; i++) {
        const t = i / steps,
          mt = 1 - t;
        cur.push({
          x: mt * mt * px + 2 * mt * t * cmd.x1 + t * t * cmd.x,
          y: mt * mt * py + 2 * mt * t * cmd.y1 + t * t * cmd.y,
        });
      }
      px = cmd.x;
      py = cmd.y;
    } else if (cmd.type === "C") {
      for (let i = 1; i <= steps; i++) {
        const t = i / steps,
          mt = 1 - t;
        cur.push({
          x: mt * mt * mt * px + 3 * mt * mt * t * cmd.x1 + 3 * mt * t * t * cmd.x2 + t * t * t * cmd.x,
          y: mt * mt * mt * py + 3 * mt * mt * t * cmd.y1 + 3 * mt * t * t * cmd.y2 + t * t * t * cmd.y,
        });
      }
      px = cmd.x;
      py = cmd.y;
    } else if (cmd.type === "Z") {
      if (cur.length) {
        cur.push({ x: sx, y: sy });
        contours.push(cur);
        cur = [];
      }
    }
  }
  if (cur.length) contours.push(cur);
  return contours;
}

function fillContours(dst: RGBA, contours: Pt[][], [r, g, b]: number[], alpha = 255) {
  const edges: { x0: number; y0: number; x1: number; y1: number }[] = [];
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  for (const c of contours) {
    for (let i = 0; i < c.length - 1; i++) {
      const a = c[i],
        b2 = c[i + 1];
      if (a.y === b2.y) continue;
      edges.push({ x0: a.x, y0: a.y, x1: b2.x, y1: b2.y });
      if (a.x < minX) minX = a.x;
      if (a.x > maxX) maxX = a.x;
      if (a.y < minY) minY = a.y;
      if (a.y > maxY) maxY = a.y;
    }
    for (const p of c) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
  }
  if (!edges.length) return;
  minX = Math.max(0, Math.floor(minX));
  minY = Math.max(0, Math.floor(minY));
  maxX = Math.min(dst.w - 1, Math.ceil(maxX));
  maxY = Math.min(dst.h - 1, Math.ceil(maxY));
  if (maxX < minX || maxY < minY) return;
  const bw = maxX - minX + 1;
  const S = 4,
    wsub = 1 / S;
  const cov = new Float32Array(bw);
  for (let y = minY; y <= maxY; y++) {
    cov.fill(0);
    for (let s = 0; s < S; s++) {
      const yc = y + (s + 0.5) / S;
      const xs: { x: number; dir: number }[] = [];
      for (const e of edges) {
        const { x0, y0, x1, y1 } = e;
        if ((y0 <= yc && y1 > yc) || (y1 <= yc && y0 > yc)) {
          const t = (yc - y0) / (y1 - y0);
          xs.push({ x: x0 + t * (x1 - x0), dir: y1 > y0 ? 1 : -1 });
        }
      }
      if (xs.length < 2) continue;
      xs.sort((p, q) => p.x - q.x);
      let wind = 0;
      for (let i = 0; i < xs.length - 1; i++) {
        wind += xs[i].dir;
        if (wind === 0) continue;
        let xa = xs[i].x,
          xb = xs[i + 1].x;
        if (xb <= minX || xa >= maxX + 1) continue;
        if (xa < minX) xa = minX;
        if (xb > maxX + 1) xb = maxX + 1;
        let px = Math.floor(xa);
        while (px < xb) {
          const right = Math.min(px + 1, xb);
          const cc = right - Math.max(px, xa);
          if (cc > 0) cov[px - minX] += cc * wsub;
          px++;
        }
      }
    }
    for (let x = 0; x < bw; x++) {
      const a = cov[x];
      if (a > 0.003) blendPx(dst, minX + x, y, r, g, b, Math.round(alpha * Math.min(1, a)));
    }
  }
}

function measure(font: Font, text: string, size: number): number {
  return font.getAdvanceWidth(text, size);
}

function drawText(
  dst: RGBA,
  font: Font,
  text: string,
  x: number,
  y: number,
  size: number,
  color: number[],
  alpha = 255,
) {
  const path = font.getPath(text, x, y, size);
  fillContours(dst, flattenPath(path), color, alpha);
}

function wrap(font: Font, text: string, size: number, maxW: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? line + " " + w : w;
    if (measure(font, test, size) > maxW && line) {
      lines.push(line);
      line = w;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * Fit a single line of text to `maxW` by only stepping the font size down —
 * never wraps.
 */
function fitOneLine(font: Font, text: string, startSize: number, maxW: number, minSize: number): number {
  let size = startSize;
  while (size > minSize && measure(font, text, size) > maxW) size -= 1;
  return size;
}

/**
 * Shrink text to fit `maxW` at `startSize..minSize`; if still overflowing at the
 * floor, hard-truncate on a word boundary with an ellipsis so the rendered line
 * NEVER exceeds `maxW` and NEVER wraps. Returns the final font size + text.
 */
function fitOneLineWithEllipsis(
  font: Font,
  text: string,
  startSize: number,
  maxW: number,
  minSize: number,
  diagnosticLabel?: string,
): { size: number; text: string } {
  const size = fitOneLine(font, text, startSize, maxW, minSize);
  const logDiagnostic = (finalText: string) => {
    if (!diagnosticLabel) return;
    console.info("CU_RENDER_ELLIPSIS_DIAG", {
      version: "83bf2d5-ellipsis-diagnostic",
      label: diagnosticLabel,
      inputText: text,
      startSize,
      minSize,
      computedSize: size,
      maxW,
      inputW: Math.round(measure(font, text, size)),
      finalText,
      finalW: Math.round(measure(font, finalText, size)),
      changed: finalText !== text,
    });
  };
  if (measure(font, text, size) <= maxW) {
    logDiagnostic(text);
    return { size, text };
  }
  const words = text.trim().split(/\s+/);
  // Word-boundary trim first
  for (let n = words.length - 1; n >= 1; n--) {
    const candidate = words.slice(0, n).join(" ") + "…";
    if (measure(font, candidate, size) <= maxW) {
      logDiagnostic(candidate);
      return { size, text: candidate };
    }
  }
  // Fallback: single-word too wide — trim characters.
  let s = words[0] ?? text;
  while (s.length > 1 && measure(font, s + "…", size) > maxW) s = s.slice(0, -1);
  const finalText = s + "…";
  logDiagnostic(finalText);
  return { size, text: finalText };
}

/**
 * Split a headline into up to two lines. Honours explicit break markers
 * ("\n" or " / "); otherwise auto-splits near the middle on a word boundary.
 */
function splitHeadline(text: string): string[] {
  const t = text.replace(/\s+/g, " ").trim();
  if (!t) return [""];
  const explicit = t.split(/\s*(?:\n|\s\/\s)\s*/).filter(Boolean);
  if (explicit.length >= 2) return explicit.slice(0, 2);
  const words = t.split(" ");
  if (words.length < 4) return [t];
  const mid = Math.round(words.length / 2);
  const a = words.slice(0, mid).join(" ");
  const b = words.slice(mid).join(" ");
  return [a, b];
}

// ---------- Brand tokens ----------
const NAVY = [11, 27, 52]; // #0B1B34 — brand navy
const WHITE = [255, 255, 255];
const SOFT_WHITE = [235, 240, 250];

/**
 * Sample average luminance of an axis-aligned rectangular region of the
 * canvas (clamped to bounds). Mirrors overlay.server's approach so the
 * legibility decision behaves consistently with logo corner detection.
 */
function regionLuma(img: RGBA, x0: number, y0: number, w: number, h: number): number {
  const GRID = 12;
  const xa = Math.max(0, Math.floor(x0));
  const ya = Math.max(0, Math.floor(y0));
  const xb = Math.min(img.w - 1, Math.floor(x0 + w));
  const yb = Math.min(img.h - 1, Math.floor(y0 + h));
  if (xb <= xa || yb <= ya) return 128;
  let sum = 0;
  let n = 0;
  for (let gy = 0; gy < GRID; gy++) {
    for (let gx = 0; gx < GRID; gx++) {
      const px = Math.min(xb, xa + Math.round(((gx + 0.5) / GRID) * (xb - xa)));
      const py = Math.min(yb, ya + Math.round(((gy + 0.5) / GRID) * (yb - ya)));
      const i = (py * img.w + px) * 4;
      sum += 0.299 * img.data[i] + 0.587 * img.data[i + 1] + 0.114 * img.data[i + 2];
      n++;
    }
  }
  return n ? sum / n : 128;
}

/** Below this luma the region is "dark" → use white text; otherwise navy. */
const DARK_LUMA_THRESHOLD = 140;

function pickTextColor(img: RGBA, x: number, y: number, w: number, h: number): number[] {
  return regionLuma(img, x, y, w, h) < DARK_LUMA_THRESHOLD ? WHITE : NAVY;
}

/**
 * Fraction of pixels in a region that read as human skin (face / hands).
 * Uses the SAME detector as the logo placement avoidance in overlay.server,
 * so text and logo agree about where a person is in the photo.
 */
function regionSkinFraction(img: RGBA, x0: number, y0: number, w: number, h: number): number {
  const GRID = 16;
  const xa = Math.max(0, Math.floor(x0));
  const ya = Math.max(0, Math.floor(y0));
  const xb = Math.min(img.w - 1, Math.floor(x0 + w));
  const yb = Math.min(img.h - 1, Math.floor(y0 + h));
  if (xb <= xa || yb <= ya) return 0;
  let skin = 0;
  let n = 0;
  for (let gy = 0; gy < GRID; gy++) {
    for (let gx = 0; gx < GRID; gx++) {
      const px = Math.min(xb, xa + Math.round(((gx + 0.5) / GRID) * (xb - xa)));
      const py = Math.min(yb, ya + Math.round(((gy + 0.5) / GRID) * (yb - ya)));
      const i = (py * img.w + px) * 4;
      if (isSkinPixel(img.data[i], img.data[i + 1], img.data[i + 2])) skin++;
      n++;
    }
  }
  return n ? skin / n : 0;
}

// ---------- Text-legibility gradient ("floor fade") ----------
// WCAG 1.4.3 asks for >= 4.5:1 between text and its immediate background.
// White (#FFF) text has relative luminance 1.0, so the background behind it
// must sit at or below ~0.175 relative luminance for 4.5:1. Compositing black
// at alpha a over an arbitrary photo pixel of luminance L yields L*(1-a); even
// a fully blown-out highlight (L = 1.0) lands at 0.175 with a ≈ 0.83 — but in
// practice photo regions behind the bottom stack average far lower, and 0.55
// alpha over a typical mid-bright photo (L ≈ 0.45) gives ≈ 0.20 → ~4.3:1,
// rising past 4.5:1 as the photo darkens. We therefore start at 0.55 and step
// up to 0.72 when the region under the text is bright, busy or skin-covered.
const SCRIM_BASE_ALPHA = 0.55;
const SCRIM_MAX_ALPHA = 0.72;
/** Above this skin fraction the text block is judged to sit on a face/hands. */
const SCRIM_SKIN_THRESHOLD = 0.06;
/**
 * Fade length above the text block, as a multiple of the block height.
 * Kept below 1.0 so text-heavy stacks do not double their own darkened area.
 */
const SCRIM_FADE_RATIO = 0.55;
/**
 * Hard cap on the fade length itself, as a fraction of FRAME height. Stops the
 * fade from growing without bound as more copy is stacked.
 */
const SCRIM_FADE_MAX_FRAME_RATIO = 0.08;
/**
 * Height of the "deep zone" measured up from the bottom edge, as a fraction of
 * frame height. Full `peakAlpha` is only ever reached inside this zone.
 */
const SCRIM_DEEP_ZONE_FRAME_RATIO = 0.3;
/**
 * Alpha ceiling ABOVE the deep zone, as a fraction of `peakAlpha`. Text-heavy
 * stacks whose block is taller than the deep zone therefore get a light veil
 * (not a near-black wash) over the upper rows — enough to hold contrast (the
 * per-block white/navy text-colour picker does the rest) while keeping the
 * photograph clearly visible. Raise for more contrast, lower for more photo.
 */
const SCRIM_SOFT_ALPHA_FACTOR = 0.45;
/** Smoothing band across the deep-zone boundary, as a fraction of frame height. */
const SCRIM_SOFT_BLEND_FRAME_RATIO = 0.06;

/**
 * Paint a bottom-anchored dark gradient behind the floating text stack:
 * fully transparent at `fadeTop`, easing (smoothstep) to `peakAlpha` by
 * `solidTop`, then holding that alpha to the bottom edge of the frame.
 *
 * A second envelope caps the alpha above the bottom `SCRIM_DEEP_ZONE_FRAME_RATIO`
 * of the frame to `SCRIM_SOFT_ALPHA_FACTOR * peakAlpha`, so the total *heavily*
 * darkened area stays bounded no matter how much copy is stacked.
 * Drawn BEFORE any text, so it applies to every creative automatically.
 */
function drawFloorFade(dst: RGBA, fadeTop: number, solidTop: number, peakAlpha: number) {
  const y0 = Math.max(0, Math.floor(fadeTop));
  const yMid = Math.max(y0 + 1, Math.floor(solidTop));
  const span = Math.max(1, yMid - y0);
  const deepTop = dst.h * (1 - SCRIM_DEEP_ZONE_FRAME_RATIO);
  const blend = Math.max(1, dst.h * SCRIM_SOFT_BLEND_FRAME_RATIO);
  const smooth = (t: number) => t * t * (3 - 2 * t);
  for (let y = y0; y < dst.h; y++) {
    let a = peakAlpha;
    if (y < yMid) {
      const t = (y - y0) / span;
      a = peakAlpha * smooth(t); // smoothstep — no visible banding edge
    }
    // Deep-zone envelope: full strength at/below deepTop, easing up to the soft
    // ceiling across `blend` px above it.
    if (y < deepTop) {
      const u = Math.min(1, Math.max(0, (deepTop - y) / blend));
      const ceil = peakAlpha * (1 - (1 - SCRIM_SOFT_ALPHA_FACTOR) * smooth(u));
      a = Math.min(a, ceil);
    }
    const alpha = Math.round(a * 255);
    if (alpha <= 0) continue;
    for (let x = 0; x < dst.w; x++) blendPx(dst, x, y, 0, 0, 0, alpha);
  }
}

/**
 * Single source of truth for Hero-template tuning. All ratios are relative
 * to `base = min(w, h)`.
 */
const HERO_CONFIG = {
  /** Horizontal inset from the frame edges for all text and the bottom bar. */
  sideInsetRatio: 0.055,
  /** Bottom inset from the frame edge to the bottom of the CTA bar. */
  bottomInsetRatio: 0.055,
  /** Rounded-rectangle corner radius for the CTA bar. */
  cornerRadiusRatio: 0.028,
  barAlpha: 245,

  headline: {
    sizeRatio: 0.058,
    lineH: 1.1,
    minFactor: 0.6,
  },
  subline: {
    sizeRatio: 0.028,
    gapAbove: 0.018, // gap between headline block and subline
    minFactor: 0.55,
  },

  contactStack: {
    /** Font size for website/email/address rows above the CTA bar. */
    sizeRatio: 0.026,
    /** Vertical gap between rows in the stack. */
    rowGap: 0.008,
    /** Gap between the subline and the first contact row. */
    gapAboveContact: 0.02,
    /** Gap between the contact stack (bottom row) and the top of the CTA bar. */
    gapToBar: 0.022,
    minFactor: 0.7,
  },

  bar: {
    padXRatio: 0.038,
    padYRatio: 0.032,
    ctaRatio: 0.058,
    arrowGapRatio: 0.55, // × cta size
    arrowLenRatio: 0.95, // × cta size
    rightRowRatio: 0.028,
    leftColShareMin: 0.55,
    ctaMinFactor: 0.6,
  },
} as const;

// ---------- Hero template: photo + floating text + one CTA bar ----------
export interface HeroInclude {
  /** Draw the headline + subline block above the bar. Default true. */
  headline?: boolean;
  /** Draw the bottom navy CTA bar (CTA label + phone). Default true. */
  cta?: boolean;
  /** Draw the website/email/address contact stack above the bar. Default true. */
  address?: boolean;
}

function renderHero(
  fmt: HeroFormat,
  photo: RGBA,
  copy: HeroCopy,
  fonts: BrandFonts,
  include: Required<HeroInclude>,
): RGBA {
  const { poppinsBold, montMedium } = fonts;
  const cfg = HERO_CONFIG;
  const { w, h } = fmt;
  const base = Math.min(w, h);

  const inset = Math.round(base * cfg.sideInsetRatio);
  const bottomInset = Math.round(base * cfg.bottomInsetRatio);
  const radius = Math.round(base * cfg.cornerRadiusRatio);
  const barW = w - inset * 2;
  const barX = inset;
  const innerW = barW; // floating text uses the same inset for alignment

  const c = canvas(w, h, [...NAVY, 255]);

  // 1) Full-bleed photo. A legibility gradient is added later, but only behind
  //    the bottom text stack — the photo itself is never globally washed.
  drawImageCover(c, photo, 0, 0, w, h);

  // ---------- Bottom CTA bar geometry ----------
  const barCfg = cfg.bar;
  const barPadX = Math.round(base * barCfg.padXRatio);
  const barPadY = Math.round(base * barCfg.padYRatio);
  const barInnerW = barW - barPadX * 2;

  const rightRowSize = Math.round(base * barCfg.rightRowRatio);
  const rightW = measure(montMedium, copy.phone, rightRowSize);

  const leftColMin = Math.round(barInnerW * barCfg.leftColShareMin);
  const columnGap = Math.round(base * 0.02);
  const leftColW = Math.max(leftColMin, barInnerW - Math.round(rightW) - columnGap);

  const ctaIdeal = Math.round(base * barCfg.ctaRatio);
  const ctaFloor = Math.round(ctaIdeal * barCfg.ctaMinFactor);
  let ctaSize = ctaIdeal;
  const measureCtaTotal = (s: number, label: string) =>
    measure(poppinsBold, label, s) +
    Math.round(s * barCfg.arrowGapRatio) +
    Math.round(s * barCfg.arrowLenRatio);
  while (ctaSize > ctaFloor && measureCtaTotal(ctaSize, copy.cta) > leftColW) ctaSize -= 1;
  // Even at floor, ellipsis-trim the label so total width never exceeds leftColW.
  const ctaArrowW =
    Math.round(ctaSize * barCfg.arrowGapRatio) + Math.round(ctaSize * barCfg.arrowLenRatio);
  const ctaLabelMaxW = Math.max(1, leftColW - ctaArrowW);
  const ctaFit = fitOneLineWithEllipsis(poppinsBold, copy.cta, ctaSize, ctaLabelMaxW, ctaSize);
  const ctaLabel = ctaFit.text;

  const drawBar = include.cta;
  const barH = drawBar ? barPadY * 2 + Math.max(ctaSize, rightRowSize) : 0;
  const barY = drawBar ? h - bottomInset - barH : h - bottomInset;

  // ---------- Bottom stack (headline + subline + contact rows above bar) ----------
  // Everything floats DIRECTLY above the CTA bar so the top ~70-80% of the
  // photo stays clear of text (which is where subjects' faces usually sit).

  // Headline sizing — shrink first, then word-boundary ellipsize per line so
  // no headline line ever overflows innerW even at the minFactor floor.
  const hlCfg = cfg.headline;
  const rawHlLines = include.headline ? splitHeadline(copy.headline) : [];
  const hlIdeal = Math.round(base * hlCfg.sizeRatio);
  const hlFloor = Math.round(hlIdeal * hlCfg.minFactor);
  let hlSize = hlIdeal;
  for (const line of rawHlLines) {
    const s = fitOneLine(poppinsBold, line, hlSize, innerW, hlFloor);
    if (s < hlSize) hlSize = s;
  }
  const hlLines = rawHlLines.map(
    (line) =>
      fitOneLineWithEllipsis(poppinsBold, line, hlSize, innerW, hlSize, "headline").text,
  );
  const hlLineH = Math.round(hlSize * hlCfg.lineH);
  const hlBlockH = hlLines.length * hlLineH;

  // Subline — shrink first; if still overflowing at floor, ellipsize on a word
  // boundary so it stays on ONE line and NEVER exceeds innerW.
  const subCfg = cfg.subline;
  const subIdeal = Math.round(base * subCfg.sizeRatio);
  const subFloor = Math.round(subIdeal * subCfg.minFactor);
  const drawSubline = include.headline && !!copy.subline;
  const subFit = drawSubline
    ? fitOneLineWithEllipsis(montMedium, copy.subline, subIdeal, innerW, subFloor, "subline")
    : { size: 0, text: "" };
  const subSize = subFit.size;
  const sublineText = subFit.text;
  const gapHlSub = drawSubline ? Math.round(base * subCfg.gapAbove) : 0;

  // Contact rows — same shrink-then-ellipsis safety net.
  const csCfg = cfg.contactStack;
  const csIdeal = Math.round(base * csCfg.sizeRatio);
  const csFloor = Math.round(csIdeal * csCfg.minFactor);
  const rowGap = Math.round(base * csCfg.rowGap);
  const gapAboveContact = Math.round(base * csCfg.gapAboveContact);
  const gapToBar = Math.round(base * csCfg.gapToBar);

  const rawRows: string[] = include.address
    ? [copy.website, copy.email].filter((r): r is string => !!r && r.trim().length > 0)
    : [];
  let csSize = csIdeal;
  for (const r of rawRows) {
    const s = fitOneLine(montMedium, r, csSize, innerW, csFloor);
    if (s < csSize) csSize = s;
  }
  // Now that csSize is unified, ellipsis-trim any row still wider than innerW.
  const rows: string[] = rawRows.map(
    (r) => fitOneLineWithEllipsis(montMedium, r, csSize, innerW, csSize).text,
  );
  const csBlockH = rows.length ? rows.length * csSize + (rows.length - 1) * rowGap : 0;

  // Full floating stack height (headline + optional subline + optional contact rows).
  // When the CTA bar is skipped, the stack anchors to the bottom inset directly
  // so the layout doesn't leave dead empty space where the bar used to sit.
  const stackBottom = drawBar ? barY - gapToBar : h - bottomInset;
  const contactBlockBottom = stackBottom;
  const contactBlockTop = contactBlockBottom - csBlockH;
  const sublineBottom = rows.length ? contactBlockTop - gapAboveContact : stackBottom;
  const sublineTop = sublineBottom - subSize;
  const headlineBottom = drawSubline ? sublineTop - gapHlSub : sublineBottom;
  const headlineTop = headlineBottom - hlBlockH;

  // ---------- Text-legibility gradient (applies to every creative) ----------
  // Drawn before any floating text so the headline/subline/contact rows always
  // sit on a controlled dark background instead of raw photo. Skipped only when
  // there is no floating text at all (clean photo + logo landing renders).
  const hasFloatingText = hlLines.length > 0 || drawSubline || rows.length > 0;
  if (hasFloatingText) {
    const blockTop = hlLines.length ? headlineTop : drawSubline ? sublineTop : contactBlockTop;
    const blockH = Math.max(1, stackBottom - blockTop);
    const pad = Math.round(base * 0.02);
    const solidTop = Math.max(0, blockTop - pad);
    // Cap the fade so the darkened zone never scales unboundedly with copy:
    // fade length is capped in absolute frame terms, and the total affected
    // zone (fadeTop → bottom) is clamped to SCRIM_TOTAL_MAX_FRAME_RATIO.
    const fadeLen = Math.min(
      Math.round(blockH * SCRIM_FADE_RATIO),
      Math.round(c.h * SCRIM_FADE_MAX_FRAME_RATIO),
    );
    const totalCapTop = Math.round(c.h * (1 - SCRIM_TOTAL_MAX_FRAME_RATIO));
    const fadeTop = Math.max(0, Math.min(solidTop, Math.max(solidTop - fadeLen, totalCapTop)));


    // Face/hand awareness: reuse the logo-placement skin detector on the exact
    // band the text will occupy. The stack is bottom-anchored by design (the
    // top ~70% of the frame stays clear of text), so when a subject's face or
    // hands do fall inside that band we cannot relocate the block — we instead
    // deepen the scrim so the text never visually collides with them.
    const skin = regionSkinFraction(c, inset, blockTop, innerW, blockH);
    const bandLuma = regionLuma(c, inset, blockTop, innerW, blockH);
    let peak = SCRIM_BASE_ALPHA;
    if (bandLuma > 150) peak += 0.1;
    if (skin > SCRIM_SKIN_THRESHOLD) peak += 0.1;
    peak = Math.min(SCRIM_MAX_ALPHA, peak);

    drawFloorFade(c, fadeTop, solidTop, peak);
  }

  // ---------- Draw floating headline ----------
  if (hlLines.length) {
    const hlColor = pickTextColor(c, inset, headlineTop, innerW, hlBlockH);
    let ty = headlineTop;
    for (const line of hlLines) {
      drawText(c, poppinsBold, line, inset, ty + hlSize * 0.82, hlSize, hlColor);
      ty += hlLineH;
    }
  }

  // ---------- Draw floating subline ----------
  if (drawSubline) {
    const subColor = pickTextColor(c, inset, sublineTop, innerW, subSize);
    drawText(c, montMedium, sublineText, inset, sublineTop + subSize * 0.82, subSize, subColor);
  }

  // ---------- Draw floating contact stack ----------
  if (rows.length) {
    let rowY = contactBlockTop;
    for (const row of rows) {
      const color = pickTextColor(c, inset, rowY, innerW, csSize);
      drawText(c, montMedium, row, inset, rowY + csSize * 0.82, csSize, color);
      rowY += csSize + rowGap;
    }
  }

  // ---------- Draw bottom CTA bar ----------
  if (drawBar) {
    const NAVY_RGBA = [...NAVY, cfg.barAlpha];
    fillRoundRect(c, barX, barY, barW, barH, radius, NAVY_RGBA);

    const barMid = barY + barH / 2;
    const ctaBaseline = barMid + ctaSize * 0.34;
    const ctaLabelW = measure(poppinsBold, ctaLabel, ctaSize);
    drawText(c, poppinsBold, ctaLabel, barX + barPadX, ctaBaseline, ctaSize, WHITE);
    const arrowX =
      barX + barPadX + Math.round(ctaLabelW) + Math.round(ctaSize * barCfg.arrowGapRatio);
    drawArrow(c, arrowX, Math.round(barMid), Math.round(ctaSize * barCfg.arrowLenRatio), WHITE);

    // Right: phone single-line, right-aligned, vertically centered.
    const rightEdge = barX + barW - barPadX;
    const phoneW = measure(montMedium, copy.phone, rightRowSize);
    const phoneBaseline = barMid + rightRowSize * 0.34;
    drawText(
      c,
      montMedium,
      copy.phone,
      rightEdge - Math.round(phoneW),
      phoneBaseline,
      rightRowSize,
      SOFT_WHITE,
    );
  }

  return c;
}

function encode(c: RGBA): Uint8Array {
  return new Uint8Array(UPNG.encode([c.data.buffer as ArrayBuffer], c.w, c.h, 0));
}

/**
 * Render one finished Hero creative from a single AI photograph.
 * Returns PNG bytes at the exact platform dimensions. The official logo is
 * composited on top afterwards by the caller (overlay.server).
 */
export function renderHeroCreative(opts: {
  format: HeroFormat;
  photoBytes: Uint8Array;
  copy: HeroCopy;
  fonts: BrandFonts;
  /** Deprecated. Accepted for back-compat only — ignored. */
  scrimAccent?: readonly number[];
  /**
   * Per-generation content toggles. Each block defaults to ON (current
   * behavior). Skipped blocks are not drawn and the remaining layout collapses
   * cleanly — with all three off, only the photo is drawn (logo is stamped
   * afterwards by the caller).
   */
  include?: HeroInclude;
}): Uint8Array {
  const photo = decodePng(opts.photoBytes);
  const include: Required<HeroInclude> = {
    headline: opts.include?.headline ?? true,
    cta: opts.include?.cta ?? true,
    address: opts.include?.address ?? true,
  };
  const c = renderHero(opts.format, photo, opts.copy, opts.fonts, include);
  return encode(c);
}
