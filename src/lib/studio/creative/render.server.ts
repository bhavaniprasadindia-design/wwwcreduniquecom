/**
 * Deterministic Hero-template renderer (server-only).
 *
 * New layout (locked spec):
 *   1. AI photo fills the entire frame at full brightness — NO scrims, NO
 *      gradient washes, NO navy tint over the photograph.
 *   2. Three separate solid-navy rounded-rectangle bars stacked near the
 *      bottom, all sharing the same width and left/right inset with a visible
 *      gap between them:
 *        - Bar 1 (headline): 2-line bold white headline + smaller gold/light
 *          sub-line beneath.
 *        - Bar 2 (CTA): large "<cta> →" on the left; phone + email stacked on
 *          the right (right-aligned, smaller white/light text).
 *        - Bar 3 (contact): website on the left, address on the right, small
 *          light-grey text.
 *   3. The official CredUnique logo is composited AFTER this step
 *      (overlay.server), so the top area is left completely untouched.
 *
 * Pure-JS: opentype.js (glyph outlines) + a scanline AA rasterizer + upng-js
 * (PNG encode). Edge-safe — no native modules, no WASM.
 */

import UPNG from "upng-js";
import type * as opentype from "opentype.js";
import type { BrandFonts } from "./fonts.server";
import type { HeroFormat } from "./formats";

type Font = opentype.Font;

export interface HeroCopy {
  /**
   * Headline text. May contain a literal "\n" or " / " to force a manual line
   * break; otherwise the renderer auto-wraps onto (up to) two lines.
   */
  headline: string;
  /** Small lighter/gold sub-line rendered under the headline (Bar 1). */
  subline: string;
  /** Primary CTA label rendered large on the left of Bar 2 (with an arrow). */
  cta: string;
  /** Right-column contact — Bar 2 top row. */
  phone: string;
  /** Right-column contact — Bar 2 bottom row. */
  email: string;
  /** Left side of Bar 3. */
  website: string;
  /** Right side of Bar 3. */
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
// renderer — this is the only glyph-drawn ornament in the new layout.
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

/** Fit text into up to `maxLines` at `maxW`, stepping the size down as needed. */
function fitText(
  font: Font,
  text: string,
  startSize: number,
  maxW: number,
  maxLines: number,
  minSize: number,
): { size: number; lines: string[] } {
  const step = Math.max(1, Math.round(startSize * 0.03));
  for (let size = startSize; size >= minSize; size -= step) {
    const lines = wrap(font, text, size, maxW);
    if (lines.length <= maxLines) return { size, lines };
  }
  const lines = wrap(font, text, minSize, maxW);
  if (lines.length <= maxLines) return { size: minSize, lines };
  const clamped = lines.slice(0, maxLines);
  let last = clamped[maxLines - 1];
  while (last.includes(" ") && measure(font, last + "…", minSize) > maxW) {
    last = last.slice(0, last.lastIndexOf(" "));
  }
  clamped[maxLines - 1] = last + "…";
  return { size: minSize, lines: clamped };
}

/**
 * Fit a single line of text to `maxW` by only stepping the font size down —
 * never wraps. Used for the right-column contact rows where wrapping would
 * disrupt the two-row stack.
 */
function fitOneLine(font: Font, text: string, startSize: number, maxW: number, minSize: number): number {
  let size = startSize;
  while (size > minSize && measure(font, text, size) > maxW) size -= 1;
  return size;
}

/**
 * Split a headline into up to two lines. Honours an explicit break marker
 * ("\n" or " / "); otherwise auto-splits near the middle on a word boundary
 * so the two lines read as a balanced couplet rather than a long ribbon.
 */
function splitHeadline(text: string): string[] {
  const t = text.replace(/\s+/g, " ").trim();
  if (!t) return [""];
  const explicit = t.split(/\s*(?:\n|\s\/\s)\s*/).filter(Boolean);
  if (explicit.length >= 2) return explicit.slice(0, 2);
  const words = t.split(" ");
  if (words.length < 4) return [t];
  // Find the split point closest to the middle by word count.
  const mid = Math.round(words.length / 2);
  const a = words.slice(0, mid).join(" ");
  const b = words.slice(mid).join(" ");
  return [a, b];
}

// ---------- Brand tokens ----------
const NAVY = [11, 27, 52]; // #0B1B34 — brand navy
const WHITE = [255, 255, 255];
const GOLD = [200, 169, 107]; // #C8A96B — brand gold
const LIGHT_GREY = [214, 222, 236];
const SOFT_WHITE = [235, 240, 250];

/**
 * Single source of truth for Hero-template tuning. All ratios are relative to
 * `base = min(w, h)` unless suffixed `LineH` (multiplier of the type size).
 */
const HERO_CONFIG = {
  /** Left/right inset from the frame edges — same for all three bars. */
  sideInsetRatio: 0.055,
  /** Bottom inset from the frame edge to the bottom of the last bar. */
  bottomInsetRatio: 0.055,
  /** Vertical gap between the three bars. */
  gapBetweenBarsRatio: 0.025,
  /** Rounded-rectangle corner radius (applied to every bar). */
  cornerRadiusRatio: 0.028,
  /** Bar background — solid brand navy. */
  barAlpha: 245,
  bar1: {
    padXRatio: 0.038,
    padYRatio: 0.032,
    headlineRatio: 0.062,
    headlineLineH: 1.1,
    sublineRatio: 0.026,
    gapHeadlineToSubRatio: 0.02,
    /** Auto-fit floors. */
    headlineMinFactor: 0.6,
    sublineMinFactor: 0.75,
  },
  bar2: {
    padXRatio: 0.038,
    padYRatio: 0.03,
    ctaRatio: 0.052,
    arrowGapRatio: 0.55, // × cta size
    arrowLenRatio: 0.95, // × cta size
    rightRowRatio: 0.024,
    rightGapRatio: 0.006,
    /** Column split — left CTA column gets ~60% of inner width, right stack ~40%. */
    leftColShareMin: 0.55,
    ctaMinFactor: 0.6,
  },
  bar3: {
    padXRatio: 0.038,
    padYRatio: 0.026,
    textRatio: 0.023,
    textMinFactor: 0.7,
  },
} as const;

// ---------- Hero template: photo + three navy bars ----------
function renderHero(fmt: HeroFormat, photo: RGBA, copy: HeroCopy, fonts: BrandFonts): RGBA {
  const { poppinsBold, poppinsSemi, montMedium } = fonts;
  const cfg = HERO_CONFIG;
  const { w, h } = fmt;
  const base = Math.min(w, h);

  const inset = Math.round(base * cfg.sideInsetRatio);
  const bottomInset = Math.round(base * cfg.bottomInsetRatio);
  const gap = Math.round(base * cfg.gapBetweenBarsRatio);
  const radius = Math.round(base * cfg.cornerRadiusRatio);
  const barW = w - inset * 2;
  const barX = inset;

  const c = canvas(w, h, [...NAVY, 255]);

  // 1) Full-bleed photo — no scrims, no gradients, no tints.
  drawImageCover(c, photo, 0, 0, w, h);

  // ---------- Pre-compute bar heights (bottom-up stack) ----------

  // Bar 1: headline (2 lines) + subline
  const b1 = cfg.bar1;
  const b1PadX = Math.round(base * b1.padXRatio);
  const b1PadY = Math.round(base * b1.padYRatio);
  const b1InnerW = barW - b1PadX * 2;

  const hlLines = splitHeadline(copy.headline);
  const hlIdeal = Math.round(base * b1.headlineRatio);
  // Fit each headline line independently so the smaller size wins — keeps both
  // lines the same size and inside the bar.
  let hlSize = hlIdeal;
  const hlFloor = Math.round(hlIdeal * b1.headlineMinFactor);
  for (const line of hlLines) {
    const s = fitOneLine(poppinsBold, line, hlSize, b1InnerW, hlFloor);
    if (s < hlSize) hlSize = s;
  }
  const hlLineH = Math.round(hlSize * b1.headlineLineH);

  const sublineIdeal = Math.round(base * b1.sublineRatio);
  const sublineSize = copy.subline
    ? fitOneLine(
        montMedium,
        copy.subline,
        sublineIdeal,
        b1InnerW,
        Math.round(sublineIdeal * b1.sublineMinFactor),
      )
    : sublineIdeal;
  const gapHlSub = Math.round(base * b1.gapHeadlineToSubRatio);

  const b1H =
    b1PadY * 2 +
    hlLines.length * hlLineH +
    (copy.subline ? gapHlSub + sublineSize : 0);

  // Bar 2: CTA on left, phone/email stacked on right
  const b2 = cfg.bar2;
  const b2PadX = Math.round(base * b2.padXRatio);
  const b2PadY = Math.round(base * b2.padYRatio);
  const b2InnerW = barW - b2PadX * 2;

  const rightRowSize = Math.round(base * b2.rightRowRatio);
  const rightGap = Math.round(base * b2.rightGapRatio);
  // Right column: width = max of the two right rows.
  const rightW = Math.max(
    measure(montMedium, copy.phone, rightRowSize),
    measure(montMedium, copy.email, rightRowSize),
  );
  // Column split: left gets at least leftColShareMin of inner width.
  const leftColMin = Math.round(b2InnerW * b2.leftColShareMin);
  const columnGap = Math.round(base * 0.02);
  const leftColW = Math.max(leftColMin, b2InnerW - Math.round(rightW) - columnGap);

  // Fit the CTA (label + gap + arrow) into leftColW.
  const ctaIdeal = Math.round(base * b2.ctaRatio);
  const ctaFloor = Math.round(ctaIdeal * b2.ctaMinFactor);
  let ctaSize = ctaIdeal;
  const measureCtaTotal = (s: number) =>
    measure(poppinsBold, copy.cta, s) +
    Math.round(s * b2.arrowGapRatio) +
    Math.round(s * b2.arrowLenRatio);
  while (ctaSize > ctaFloor && measureCtaTotal(ctaSize) > leftColW) ctaSize -= 1;

  const rightStackH = rightRowSize * 2 + rightGap;
  const b2H = b2PadY * 2 + Math.max(ctaSize, rightStackH);

  // Bar 3: website left, address right
  const b3 = cfg.bar3;
  const b3PadX = Math.round(base * b3.padXRatio);
  const b3PadY = Math.round(base * b3.padYRatio);
  const b3InnerW = barW - b3PadX * 2;
  const b3Ideal = Math.round(base * b3.textRatio);
  const b3Floor = Math.round(b3Ideal * b3.textMinFactor);
  // Fit website and address on one row combined with a small gap.
  let b3Size = b3Ideal;
  const b3Gap = Math.round(base * 0.02);
  const b3Fit = (s: number) =>
    measure(montMedium, copy.website, s) + b3Gap + measure(montMedium, copy.address, s);
  while (b3Size > b3Floor && b3Fit(b3Size) > b3InnerW) b3Size -= 1;
  // If still overflowing, truncate the address with ellipsis (keeps website intact).
  let addressText = copy.address;
  while (
    addressText.includes(" ") &&
    measure(montMedium, copy.website, b3Size) +
      b3Gap +
      measure(montMedium, addressText + "…", b3Size) >
      b3InnerW
  ) {
    addressText = addressText.slice(0, addressText.lastIndexOf(" "));
  }
  if (addressText !== copy.address) addressText = addressText + "…";
  const b3H = b3PadY * 2 + b3Size;

  // ---------- Draw bars bottom-up ----------
  const b3Y = h - bottomInset - b3H;
  const b2Y = b3Y - gap - b2H;
  const b1Y = b2Y - gap - b1H;

  const NAVY_RGBA = [...NAVY, cfg.barAlpha];

  // Bar 1
  fillRoundRect(c, barX, b1Y, barW, b1H, radius, NAVY_RGBA);
  let ty = b1Y + b1PadY;
  for (const line of hlLines) {
    drawText(c, poppinsBold, line, barX + b1PadX, ty + hlSize * 0.82, hlSize, WHITE);
    ty += hlLineH;
  }
  if (copy.subline) {
    ty += gapHlSub - (hlLineH - hlSize); // baseline gap between the last headline baseline and subline
    drawText(c, montMedium, copy.subline, barX + b1PadX, ty + sublineSize * 0.82, sublineSize, GOLD);
  }

  // Bar 2
  fillRoundRect(c, barX, b2Y, barW, b2H, radius, NAVY_RGBA);
  // Left column: CTA + arrow, vertically centered.
  const b2Mid = b2Y + b2H / 2;
  const ctaBaseline = b2Mid + ctaSize * 0.34;
  const ctaLabelW = measure(poppinsBold, copy.cta, ctaSize);
  drawText(c, poppinsBold, copy.cta, barX + b2PadX, ctaBaseline, ctaSize, WHITE);
  const arrowX = barX + b2PadX + Math.round(ctaLabelW) + Math.round(ctaSize * b2.arrowGapRatio);
  drawArrow(c, arrowX, Math.round(b2Mid), Math.round(ctaSize * b2.arrowLenRatio), WHITE);
  // Right column: phone above email, right-aligned.
  const rightEdge = barX + barW - b2PadX;
  const stackTopY = b2Mid - rightStackH / 2;
  const phoneW = measure(montMedium, copy.phone, rightRowSize);
  const emailW = measure(montMedium, copy.email, rightRowSize);
  drawText(
    c,
    montMedium,
    copy.phone,
    rightEdge - Math.round(phoneW),
    stackTopY + rightRowSize * 0.82,
    rightRowSize,
    SOFT_WHITE,
  );
  drawText(
    c,
    montMedium,
    copy.email,
    rightEdge - Math.round(emailW),
    stackTopY + rightRowSize + rightGap + rightRowSize * 0.82,
    rightRowSize,
    SOFT_WHITE,
  );

  // Bar 3
  fillRoundRect(c, barX, b3Y, barW, b3H, radius, NAVY_RGBA);
  const b3Baseline = b3Y + b3PadY + b3Size * 0.82;
  drawText(c, montMedium, copy.website, barX + b3PadX, b3Baseline, b3Size, LIGHT_GREY);
  const addrW = measure(montMedium, addressText, b3Size);
  drawText(
    c,
    montMedium,
    addressText,
    barX + barW - b3PadX - Math.round(addrW),
    b3Baseline,
    b3Size,
    LIGHT_GREY,
  );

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
  /**
   * Deprecated. The new layout renders the photo untouched — this option is
   * accepted only to keep existing call sites compiling and is ignored.
   */
  scrimAccent?: readonly number[];
}): Uint8Array {
  const photo = decodePng(opts.photoBytes);
  const c = renderHero(opts.format, photo, opts.copy, opts.fonts);
  return encode(c);
}
