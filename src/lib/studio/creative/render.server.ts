/**
 * Deterministic Hero-template renderer (server-only).
 *
 * The hybrid engine's core: the AI produces ONE editorial photograph, and this
 * module lays crisp, vector-quality branding on top of it — logo-safe corner,
 * tracked gold eyebrow, tight Poppins headline, Montserrat support line, a
 * prominent royal-blue CTA pill with a vector arrow, and a tidy footer +
 * disclaimer. No AI-rendered text ever, so typography is always sharp.
 *
 * Pure-JS: opentype.js (glyph outlines) + a scanline AA rasterizer + upng-js
 * (PNG encode). Edge-safe — no native modules, no WASM.
 *
 * The official CredUnique logo is composited AFTER this step (overlay.server),
 * so the top-left branding corner is intentionally left clear here.
 */

import UPNG from "upng-js";
import type * as opentype from "opentype.js";
import type { BrandFonts } from "./fonts.server";
import type { HeroFormat } from "./formats";

type Font = opentype.Font;

export interface HeroCopy {
  eyebrow: string;
  headline: string;
  support: string;
  cta: string;
  footer: string;
  disclaimer: string;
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

// cover-fit source into dest rect (cx,cy,cw,ch)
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

// vertical gradient scrims (navy → transparent), tunable falloff exponent
function scrimBottom(
  dst: RGBA,
  x0: number,
  y0: number,
  w: number,
  h: number,
  [r, g, b]: number[],
  maxA: number,
  exp = 2,
) {
  for (let y = 0; y < h; y++) {
    const t = y / h;
    const a = Math.round(maxA * Math.pow(t, exp));
    for (let x = 0; x < w; x++) blendPx(dst, x0 + x, y0 + y, r, g, b, a);
  }
}

function scrimTop(
  dst: RGBA,
  x0: number,
  y0: number,
  w: number,
  h: number,
  [r, g, b]: number[],
  maxA: number,
  exp = 2,
) {
  for (let y = 0; y < h; y++) {
    const t = 1 - y / h;
    const a = Math.round(maxA * Math.pow(t, exp));
    for (let x = 0; x < w; x++) blendPx(dst, x0 + x, y0 + y, r, g, b, a);
  }
}

// arrow glyph drawn as vector (shaft + filled triangle head)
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
 * Auto-fit text: step the font size down until the wrapped text fits within
 * `maxLines` at `maxW`. Guarantees no silent clipping — if the copy still can't
 * fit at the floor size (should never happen given the copy-length limits), the
 * last allowed line gets a graceful ellipsis instead of vanishing mid-word.
 */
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
  // Floor reached: wrap at minSize and clamp with an ellipsis on the last line.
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

// ---------- Brand tokens ----------
const NAVY_DEEP = [7, 17, 36];
const ROYAL = [37, 99, 235]; // #2563EB — approved CTA royal blue

const WHITE = [255, 255, 255];
const SUPPORT_GREY = [206, 216, 232];
const FOOTER_GREY = [214, 222, 236];
const DISCLAIMER_GREY = [150, 162, 182];

/**
 * Single source of truth for Hero-template tuning. All layout math in
 * `renderHero` reads exclusively from here — no inline magic numbers — so
 * future tuning (overlay strength, safe margins, type sizes, CTA, gaps) is a
 * one-line config change, never a rewrite of rendering logic.
 *
 * Size/spacing values are ratios of `base` (the shorter-axis reference), unless
 * suffixed `LineH` (multiplier of the type size) or `MaxA`/`Exp`/`Alpha`
 * (absolute overlay knobs).
 */
const HERO_CONFIG = {
  margins: {
    /** Side margin ratio, keyed by orientation. */
    sideRatio: { landscape: 0.085, portrait: 0.078 },
    /** Extra bottom inset (ratio of height) keeping copy inside the zone that
     *  Instagram / Facebook / LinkedIn / WhatsApp feed UI never overlaps. */
    bottomSafeInsetRatio: 0.05,
  },
  overlay: {
    top: { maxA: 165, exp: 1.6, heightRatio: 0.32 },
    bottom: { maxA: 250, exp: 1.5, startRatio: 0.18 },
    /** Content-zone scrim behind the white copy — darker + steeper for crisp
     *  legibility over busy photography. */
    content: { maxA: 248, exp: 0.7, riseRatio: 0.11 },
    foot: { heightRatio: 0.055, alpha: 235 },
  },
  type: {
    headlineRatio: { landscape: 0.066, portrait: 0.078 },
    headlineLineH: 1.08,
    headlineMaxLines: 3,
    supportRatio: 0.031,
    supportLineH: 1.34,
    supportMaxLines: 2,
    ctaRatio: 0.028,
    footerRatio: 0.021,
    disclaimerRatio: 0.0145,
    disclaimerLineH: 1.32,
    disclaimerMaxLines: 2,
    /** Auto-fit floors — smallest fraction of the ideal size each block may
     *  shrink to before ellipsis is used. */
    minFontFactor: { headline: 0.6, support: 0.72, disclaimer: 0.82, cta: 0.7 },
  },
  cta: {
    padXRatio: 0.042,
    padYRatio: 0.024,
    gapArrowRatio: 0.55, // × cta size
    arrowLenRatio: 0.95, // × cta size
  },
  gaps: {
    head: 0.022,
    sup: 0.045,
    cta: 0.038,
    foot: 0.016,
  },
  colors: {
    navy: NAVY_DEEP,
    royal: ROYAL,
    white: WHITE,
    support: SUPPORT_GREY,
    footer: FOOTER_GREY,
    disclaimer: DISCLAIMER_GREY,
  },
} as const;

// ---------- Hero template: editorial full-bleed ----------
/**
 * Blend a light accent tint into the navy scrim base. Navy stays dominant —
 * `strength` is intentionally low (≈0.2) so the scrim reads as "navy with a
 * touch of <accent>", never a full colour swap. Returns pure navy when no
 * accent is supplied.
 */
const SCRIM_ACCENT_STRENGTH = 0.2;
function scrimColor(navy: readonly number[], accent?: readonly number[]): number[] {
  if (!accent) return [navy[0], navy[1], navy[2]];
  const t = SCRIM_ACCENT_STRENGTH;
  return [
    Math.round(navy[0] * (1 - t) + accent[0] * t),
    Math.round(navy[1] * (1 - t) + accent[1] * t),
    Math.round(navy[2] * (1 - t) + accent[2] * t),
  ];
}

function renderHero(
  fmt: HeroFormat,
  photo: RGBA,
  copy: HeroCopy,
  fonts: BrandFonts,
  scrimAccent?: readonly number[],
): RGBA {
  const { poppinsBold, poppinsSemi, montMedium } = fonts;
  const cfg = HERO_CONFIG;
  const { w, h } = fmt;
  const land = fmt.w > fmt.h;
  const base = land ? h : w;
  const M = Math.round(Math.min(w, h) * (land ? cfg.margins.sideRatio.landscape : cfg.margins.sideRatio.portrait));
  const bottomSafe = Math.round(h * cfg.margins.bottomSafeInsetRatio);
  const contentW = w - M * 2;
  // Navy-based scrim tone, tinted lightly toward the concept accent (if any).
  const scrim = scrimColor(cfg.colors.navy, scrimAccent);
  const c = canvas(w, h, [...cfg.colors.navy, 255]);

  // 1) Full-bleed photo
  drawImageCover(c, photo, 0, 0, w, h);

  // 2) Cinematic scrims: subtle top (logo safe zone) + rich bottom (copy)
  scrimTop(c, 0, 0, w, Math.round(h * cfg.overlay.top.heightRatio), scrim, cfg.overlay.top.maxA, cfg.overlay.top.exp);
  scrimBottom(
    c,
    0,
    Math.round(h * cfg.overlay.bottom.startRatio),
    w,
    Math.round(h * (1 - cfg.overlay.bottom.startRatio)),
    scrim,
    cfg.overlay.bottom.maxA,
    cfg.overlay.bottom.exp,
  );
  // solid foot to seat the footer/disclaimer
  const footH = Math.round(h * cfg.overlay.foot.heightRatio);
  fillRect(c, 0, h - footH, w, footH, [...scrim, cfg.overlay.foot.alpha]);

  // NOTE: the official CredUnique logo is composited into the top-left AFTER
  // this render step (overlay.server). The top scrim keeps that corner clean.

  // 3) Pre-compute the bottom-anchored content block (auto-fit — never clips)
  const hlIdeal = Math.round(base * (land ? cfg.type.headlineRatio.landscape : cfg.type.headlineRatio.portrait));
  const hlFit = fitText(
    poppinsBold,
    copy.headline,
    hlIdeal,
    contentW,
    cfg.type.headlineMaxLines,
    Math.round(hlIdeal * cfg.type.minFontFactor.headline),
  );
  const hlSize = hlFit.size;
  const hlLineH = Math.round(hlSize * cfg.type.headlineLineH);
  const hlLines = hlFit.lines;

  const supIdeal = Math.round(base * cfg.type.supportRatio);
  const supFit = fitText(
    montMedium,
    copy.support,
    supIdeal,
    contentW,
    cfg.type.supportMaxLines,
    Math.round(supIdeal * cfg.type.minFontFactor.support),
  );
  const supSize = supFit.size;
  const supLineH = Math.round(supSize * cfg.type.supportLineH);
  const supLines = supFit.lines;

  const dcIdeal = Math.round(base * cfg.type.disclaimerRatio);
  const dcFit = fitText(
    montMedium,
    copy.disclaimer,
    dcIdeal,
    contentW,
    cfg.type.disclaimerMaxLines,
    Math.round(dcIdeal * cfg.type.minFontFactor.disclaimer),
  );
  const dcSize = dcFit.size;
  const dcLineH = Math.round(dcSize * cfg.type.disclaimerLineH);
  const dcLines = dcFit.lines;

  // CTA: shrink the label until the whole pill fits within contentW
  const label = copy.cta;
  const ctaIdeal = Math.round(base * cfg.type.ctaRatio);
  const ctaMin = Math.round(ctaIdeal * cfg.type.minFontFactor.cta);
  let ctaSize = ctaIdeal;
  const ctaPadX = Math.round(base * cfg.cta.padXRatio);
  const measureCtaW = (s: number) =>
    Math.round(measure(poppinsSemi, label, s)) +
    Math.round(s * cfg.cta.gapArrowRatio) +
    Math.round(s * cfg.cta.arrowLenRatio) +
    ctaPadX * 2;
  while (ctaSize > ctaMin && measureCtaW(ctaSize) > contentW) ctaSize -= 1;
  const ctaPadY = Math.round(base * cfg.cta.padYRatio);
  const ctaH = ctaSize + ctaPadY * 2;
  const gapArrow = Math.round(ctaSize * cfg.cta.gapArrowRatio);
  const arrowLen = Math.round(ctaSize * cfg.cta.arrowLenRatio);

  const ftSize = Math.round(base * cfg.type.footerRatio);

  const gHead = Math.round(base * cfg.gaps.head);
  const gSup = Math.round(base * cfg.gaps.sup);
  const gCta = Math.round(base * cfg.gaps.cta);
  const gFoot = Math.round(base * cfg.gaps.foot);

  const blockH =
    hlLines.length * hlLineH +
    gHead +
    supLines.length * supLineH +
    gSup +
    ctaH +
    gCta +
    ftSize +
    gFoot +
    dcLines.length * dcLineH;

  let top = h - M - bottomSafe - blockH;

  // 3b) Content-zone gradient — guarantees legibility over any photo
  const zoneTop = top - Math.round(base * cfg.overlay.content.riseRatio);
  scrimBottom(c, 0, zoneTop, w, h - zoneTop, scrim, cfg.overlay.content.maxA, cfg.overlay.content.exp);

  // 4) Headline (eyebrow intentionally removed — logo + headline carry brand)
  for (const line of hlLines) {
    drawText(c, poppinsBold, line, M, top + hlSize * 0.82, hlSize, cfg.colors.white);
    top += hlLineH;
  }
  top += gHead;

  // 5) Support
  for (const line of supLines) {
    drawText(c, montMedium, line, M, top + supSize * 0.82, supSize, cfg.colors.support);
    top += supLineH;
  }
  top += gSup;

  // 6) CTA pill (royal blue) with a vector arrow
  const labelW = measure(poppinsSemi, label, ctaSize);
  const ctaW = Math.round(labelW) + gapArrow + arrowLen + ctaPadX * 2;
  fillRoundRect(c, M, top, ctaW, ctaH, Math.round(ctaH / 2), [...cfg.colors.royal, 255]);
  const ctaBase = top + ctaPadY + ctaSize * 0.8;
  drawText(c, poppinsSemi, label, M + ctaPadX, ctaBase, ctaSize, cfg.colors.white);
  drawArrow(c, M + ctaPadX + Math.round(labelW) + gapArrow, top + ctaH / 2, arrowLen, cfg.colors.white);
  top += ctaH + gCta;

  // 7) Footer contact
  drawText(c, montMedium, copy.footer, M, top + ftSize * 0.82, ftSize, cfg.colors.footer);
  top += ftSize + gFoot;

  // 8) Disclaimer
  for (const line of dcLines) {
    drawText(c, montMedium, line, M, top + dcSize * 0.82, dcSize, cfg.colors.disclaimer);
    top += dcLineH;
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
  /** Optional concept accent tint blended lightly into the navy scrim. */
  scrimAccent?: readonly number[];
}): Uint8Array {
  const photo = decodePng(opts.photoBytes);
  const c = renderHero(opts.format, photo, opts.copy, opts.fonts, opts.scrimAccent);
  return encode(c);
}
