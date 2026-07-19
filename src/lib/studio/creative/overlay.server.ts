/**
 * Adaptive, box-free brand logo overlay.
 *
 * After the AI generates a creative, this composites the OFFICIAL CredUnique
 * logo (a real, transparent-PNG mark uploaded in Brand Assets — never an
 * AI-drawn mark) onto the photo. Unlike the old fixed top-left white badge,
 * this step:
 *
 *   1. Loads BOTH marks from Brand Assets — logo_path (navy mark) and
 *      logo_white_path (white mark), each a transparent PNG.
 *   2. Samples the generated photo in two candidate corners (top-left and
 *      top-right) for luminance + busyness (variance) and places the logo in
 *      the flatter, less busy corner.
 *   3. Picks the navy or white mark based on that corner's brightness so the
 *      logo always contrasts with the background.
 *   4. Composites the transparent mark directly (NO white box / fill) with a
 *      soft drop shadow so it stays legible on any background.
 *
 * Implemented with a pure-JS PNG codec (upng-js) so it runs identically in the
 * Node dev SSR runtime and on the Cloudflare edge — no native/WASM dependency.
 */

import UPNG from "upng-js";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const STORAGE_BUCKET = "studio-assets";

/**
 * Overlay sizing is relative to the image's SHORTER side (not just its width),
 * so the mark stays proportionate on every aspect ratio — a wide/landscape
 * creative no longer gets an oversized logo scaled off its long edge.
 */
const BADGE_WIDTH_RATIO = 0.23;
/** Horizontal lockup is wider — scale down slightly so wordmark height still reads. */
const BADGE_WIDTH_RATIO_HORIZONTAL = 0.345;
const BADGE_MARGIN_RATIO = 0.045;
const BADGE_MIN_WIDTH = 260;
const BADGE_MAX_WIDTH = 1200;
/**
 * Bump this whenever trim/sizing/decoding logic changes — it's baked into the
 * markCache key so old decoded RGBA (e.g. pre-trimAlpha) is invalidated
 * automatically on next generation. No manual restart required.
 */
const OVERLAY_LOGIC_VERSION = "v4-ycbcr-face-avoid";
/** Minimum alpha (0-255) to consider a pixel "visible" when trimming padding. */
const ALPHA_TRIM_THRESHOLD = 8;

/**
 * Corner sampling region: widened from 22%×20% to 30%×28% so a subject's head
 * that sits slightly inside the frame still lands inside the sample window.
 */
const REGION_W_RATIO = 0.3;
const REGION_H_RATIO = 0.28;
/** Coarse sample grid per region (GRID×GRID points). Bumped 14→20 for stability. */
const SAMPLE_GRID = 20;
/**
 * Below this average luminance (0–255) a corner is "dark" → use the white mark.
 */
const DARK_LUMA_THRESHOLD = 130;
/**
 * Face-avoidance scoring weights. The corner-selection score is:
 *   score = variance
 *         + skinFraction * SKIN_PENALTY
 *         + edgeDensity  * EDGE_PENALTY
 *         + (top-right ? TOP_LEFT_BIAS : 0)
 *         + (skinFraction > SKIN_VETO_THRESHOLD ? SKIN_VETO_PENALTY : 0)
 * Lower score wins. Skin dominates when a face is present; edge density is
 * a backup for skin-tone false negatives. The absolute veto ensures even a
 * corner with high variance elsewhere still loses to a skin-heavy alternative.
 */
const SKIN_PENALTY = 12000;
const EDGE_PENALTY = 400;
const TOP_LEFT_BIAS = 400;
/** A corner is flagged "face-occupied" for logging if skin fraction exceeds this. */
const SKIN_FLAG_THRESHOLD = 0.08;
/** Above this skin fraction, apply an absolute veto (very large penalty). */
const SKIN_VETO_THRESHOLD = 0.15;
const SKIN_VETO_PENALTY = 50000;

/** Soft drop-shadow tuning (relative to the placed mark width). */
const SHADOW_BLUR_RATIO = 0.035;
const SHADOW_OFFSET_RATIO = 0.02;
const SHADOW_ALPHA = 0.42;

interface RGBA {
  w: number;
  h: number;
  data: Uint8Array;
}

type Corner = "top-left" | "top-right";

function decodeRGBA(buf: Uint8Array): RGBA {
  const img = UPNG.decode(buf);
  const rgba = new Uint8Array(UPNG.toRGBA8(img)[0]);
  return { w: img.width, h: img.height, data: rgba };
}

/**
 * Trim fully-transparent padding around a mark so the placed logo's pixels
 * actually fill the computed target width. Uploaded transparent PNGs often
 * have significant empty canvas around the visible glyph.
 */
function trimAlpha(src: RGBA, threshold = ALPHA_TRIM_THRESHOLD): RGBA {
  const { w, h, data } = src;
  let minX = w, minY = h, maxX = -1, maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > threshold) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return src;
  const nw = maxX - minX + 1;
  const nh = maxY - minY + 1;
  if (nw === w && nh === h) return src;
  const out = new Uint8Array(nw * nh * 4);
  for (let y = 0; y < nh; y++) {
    const srcRow = ((y + minY) * w + minX) * 4;
    out.set(data.subarray(srcRow, srcRow + nw * 4), y * nw * 4);
  }
  return { w: nw, h: nh, data: out };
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

/** Perceptual luminance of an RGB triplet (0–255). */
function luma(r: number, g: number, b: number): number {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

/**
 * Skin-tone test in YCbCr colour space. The Cb/Cr chrominance ranges below
 * cover a broad set of human skin tones under varied lighting and are the
 * standard first-pass detector in classic face-region heuristics (Chai &
 * Ngan; Kovac et al.). Cheaper than a full colour-space convert — we compute
 * only what's needed. Combined with an RGB sanity check to reject clearly
 * non-skin pixels (deep blacks, extreme saturation).
 */
function isSkinPixel(r: number, g: number, b: number): boolean {
  // RGB sanity: skin is warmer than green/blue and not extremely dark.
  if (r < 40) return false;
  if (r <= g || r <= b) return false;
  // YCbCr (BT.601): full-range, offset 128 for chroma.
  const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
  const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
  // Empirical skin cluster.
  if (cb < 77 || cb > 127) return false;
  if (cr < 133 || cr > 173) return false;
  // Reject grey/desaturated pixels that happen to land in-range.
  const maxC = Math.max(r, g, b);
  const minC = Math.min(r, g, b);
  if (maxC - minC < 12) return false;
  return true;
}

/**
 * Sample a rectangular region of the photo on a coarse grid and return the
 * average luminance, luminance variance (busyness), skin-tone fraction, and
 * edge density (fraction of adjacent-sample luma deltas above a threshold).
 */
function sampleRegion(img: RGBA, x0: number, y0: number, rw: number, rh: number) {
  const grid = SAMPLE_GRID;
  const lumas = new Float32Array(grid * grid);
  let sum = 0;
  let skin = 0;
  for (let gy = 0; gy < grid; gy++) {
    for (let gx = 0; gx < grid; gx++) {
      const px = Math.min(img.w - 1, Math.round(x0 + ((gx + 0.5) / grid) * rw));
      const py = Math.min(img.h - 1, Math.round(y0 + ((gy + 0.5) / grid) * rh));
      const i = (py * img.w + px) * 4;
      const r = img.data[i], g = img.data[i + 1], b = img.data[i + 2];
      const l = luma(r, g, b);
      lumas[gy * grid + gx] = l;
      sum += l;
      if (isSkinPixel(r, g, b)) skin++;
    }
  }
  const n = grid * grid;
  const mean = sum / n;
  let varAcc = 0;
  for (let i = 0; i < n; i++) varAcc += (lumas[i] - mean) * (lumas[i] - mean);
  const variance = varAcc / n;
  // Edge density: neighbour luma delta > 25 counts as an edge sample.
  let edges = 0;
  let edgeChecks = 0;
  for (let gy = 0; gy < grid; gy++) {
    for (let gx = 0; gx < grid; gx++) {
      const c = lumas[gy * grid + gx];
      if (gx + 1 < grid) {
        edgeChecks++;
        if (Math.abs(c - lumas[gy * grid + gx + 1]) > 25) edges++;
      }
      if (gy + 1 < grid) {
        edgeChecks++;
        if (Math.abs(c - lumas[(gy + 1) * grid + gx]) > 25) edges++;
      }
    }
  }
  const edgeDensity = edgeChecks > 0 ? edges / edgeChecks : 0;
  const skinFraction = skin / n;
  return { mean, variance, skinFraction, edgeDensity };
}


/**
 * Build a blurred, semi-transparent dark drop shadow from a mark's alpha.
 * Returns a padded RGBA (black pixels, blurred alpha) plus the padding so the
 * caller can align it back under the mark.
 */
function makeShadow(mark: RGBA, blur: number, alphaScale: number): { shadow: RGBA; pad: number } {
  const pad = Math.max(1, Math.ceil(blur) + 1);
  const w = mark.w + pad * 2;
  const h = mark.h + pad * 2;

  // Seed alpha buffer from the mark's alpha channel.
  const a0 = new Float32Array(w * h);
  for (let y = 0; y < mark.h; y++) {
    for (let x = 0; x < mark.w; x++) {
      a0[(y + pad) * w + (x + pad)] = mark.data[(y * mark.w + x) * 4 + 3];
    }
  }

  const r = Math.max(1, Math.round(blur));
  const a1 = boxBlur1D(a0, w, h, r, true);
  const a2 = boxBlur1D(a1, w, h, r, false);

  const data = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    // rgb stays black (0); alpha = blurred alpha * shadow strength.
    data[i * 4 + 3] = Math.min(255, Math.round(a2[i] * alphaScale));
  }
  return { shadow: { w, h, data }, pad };
}

/** Separable box blur over a single-channel float buffer. */
function boxBlur1D(src: Float32Array, w: number, h: number, r: number, horizontal: boolean): Float32Array {
  const out = new Float32Array(w * h);
  const win = r * 2 + 1;
  if (horizontal) {
    for (let y = 0; y < h; y++) {
      let acc = 0;
      const row = y * w;
      for (let x = -r; x <= r; x++) acc += src[row + Math.min(w - 1, Math.max(0, x))];
      for (let x = 0; x < w; x++) {
        out[row + x] = acc / win;
        const add = Math.min(w - 1, x + r + 1);
        const sub = Math.max(0, x - r);
        acc += src[row + add] - src[row + sub];
      }
    }
  } else {
    for (let x = 0; x < w; x++) {
      let acc = 0;
      for (let y = -r; y <= r; y++) acc += src[Math.min(h - 1, Math.max(0, y)) * w + x];
      for (let y = 0; y < h; y++) {
        out[y * w + x] = acc / win;
        const add = Math.min(h - 1, y + r + 1);
        const sub = Math.max(0, y - r);
        acc += src[add * w + x] - src[sub * w + x];
      }
    }
  }
  return out;
}

// Module-level cache so each mark is downloaded/decoded at most once per isolate.
// We ONLY keep the trimmed RGBA (the raw buffer goes out of scope after trim
// and is GC-eligible immediately) — the previous version retained both raw and
// trimmed for every cached variant, which stacked with the base-image RGBA
// pushed the isolate over Cloudflare's 128 MB cap → 502 "Worker exceeded
// memory limit". Keyed by `${path}::${OVERLAY_LOGIC_VERSION}` so trim/sizing
// changes automatically invalidate stale RGBA left in a warm isolate.
interface LoadedMark {
  trimmed: RGBA;
  origW: number;
  origH: number;
}

/**
 * LRU cap: at most this many decoded/trimmed variants are retained across
 * requests in a warm isolate. In practice only ONE variant is chosen per
 * generation, so a cap of 1 keeps steady-state resident memory to a single
 * trimmed logo RGBA — even if the chosen variant shifts between requests
 * (e.g. alternating landscape and portrait creatives). Negative-result
 * entries (null) are tiny and share the same cap for simplicity.
 */
const MARK_CACHE_MAX = 1;
const markCache = new Map<string, LoadedMark | null>();

function cacheSet(key: string, value: LoadedMark | null): void {
  if (markCache.has(key)) markCache.delete(key);
  markCache.set(key, value);
  while (markCache.size > MARK_CACHE_MAX) {
    const oldest = markCache.keys().next().value;
    if (oldest === undefined) break;
    markCache.delete(oldest);
  }
}

async function downloadMark(path: string): Promise<LoadedMark | null> {
  const key = `${path}::${OVERLAY_LOGIC_VERSION}`;
  if (markCache.has(key)) {
    const hit = markCache.get(key) ?? null;
    // Touch for LRU ordering.
    markCache.delete(key);
    markCache.set(key, hit);
    return hit;
  }
  try {
    const { data, error } = await supabaseAdmin.storage.from(STORAGE_BUCKET).download(path);
    if (error || !data) {
      console.error("[overlay] failed to download logo mark:", path, error?.message);
      cacheSet(key, null);
      return null;
    }
    const buf = new Uint8Array(await data.arrayBuffer());
    const raw = decodeRGBA(buf);
    const origW = raw.w;
    const origH = raw.h;
    const trimmed = trimAlpha(raw);
    // `raw` and `buf` are intentionally NOT retained past this point. When
    // trimAlpha trimmed anything, trimmed.data is a fresh smaller buffer and
    // raw becomes unreachable on return. When no trim was needed, trimmed
    // aliases raw — one buffer either way.
    const loaded: LoadedMark = { trimmed, origW, origH };
    cacheSet(key, loaded);
    return loaded;
  } catch (e) {
    console.error("[overlay] logo mark decode failed:", path, (e as Error).message);
    cacheSet(key, null);
    return null;
  }
}

interface BrandLogoPaths {
  navyStacked: string | null;
  whiteStacked: string | null;
  navyHorizontal: string | null;
  whiteHorizontal: string | null;
}

async function loadBrandLogoPaths(): Promise<BrandLogoPaths | null> {
  const { data, error } = await supabaseAdmin
    .from("studio_brand_profile")
    .select("logo_path, logo_white_path, logo_horizontal_path, logo_white_horizontal_path")
    .limit(1)
    .maybeSingle();
  if (error || !data) {
    if (error) console.error("[overlay] failed to load brand profile:", error.message);
    return null;
  }
  const row = data as {
    logo_path: string | null;
    logo_white_path: string | null;
    logo_horizontal_path: string | null;
    logo_white_horizontal_path: string | null;
  };
  return {
    navyStacked: row.logo_path,
    whiteStacked: row.logo_white_path,
    navyHorizontal: row.logo_horizontal_path,
    whiteHorizontal: row.logo_white_horizontal_path,
  };
}

type VariantKey = "navyStacked" | "whiteStacked" | "navyHorizontal" | "whiteHorizontal";

function variantOrder(wantHorizontal: boolean, preferWhite: boolean): VariantKey[] {
  if (wantHorizontal) {
    return preferWhite
      ? ["whiteHorizontal", "navyHorizontal", "whiteStacked", "navyStacked"]
      : ["navyHorizontal", "whiteHorizontal", "navyStacked", "whiteStacked"];
  }
  return preferWhite
    ? ["whiteStacked", "navyStacked", "whiteHorizontal", "navyHorizontal"]
    : ["navyStacked", "whiteStacked", "navyHorizontal", "whiteHorizontal"];
}

/**
 * Composite the official CredUnique logo onto a generated PNG, choosing the
 * flatter corner, contrasting mark colour, AND the lockup (stacked vs
 * horizontal) that best fits the creative's aspect ratio.
 *
 * Memory: only the ONE logo variant actually needed is downloaded and decoded.
 * The base RGBA struct is dereferenced before PNG re-encode so peak resident
 * memory during overlay is roughly (base RGBA) + (one trimmed logo RGBA) +
 * (encoded PNG), instead of (base RGBA) + (4× raw + 4× trimmed logo RGBA).
 */
export async function applyBrandLogo(baseBytes: Uint8Array): Promise<Uint8Array> {
  try {
    const brand = await loadBrandLogoPaths();
    if (!brand) return baseBytes;
    if (
      !brand.navyStacked &&
      !brand.whiteStacked &&
      !brand.navyHorizontal &&
      !brand.whiteHorizontal
    ) {
      return baseBytes;
    }

    let base: RGBA | null = decodeRGBA(baseBytes);

    // --- Choose corner (flatter, no face, low edge density) and read its brightness. ---
    let corner: Corner = "top-left";
    let cornerLuma = 128;
    try {
      const rw = Math.round(base.w * REGION_W_RATIO);
      const rh = Math.round(base.h * REGION_H_RATIO);
      const left = sampleRegion(base, 0, 0, rw, rh);
      const right = sampleRegion(base, base.w - rw, 0, rw, rh);
      const leftScore =
        left.variance +
        left.skinFraction * SKIN_PENALTY +
        left.edgeDensity * EDGE_PENALTY +
        (left.skinFraction > SKIN_VETO_THRESHOLD ? SKIN_VETO_PENALTY : 0);
      const rightScore =
        right.variance +
        right.skinFraction * SKIN_PENALTY +
        right.edgeDensity * EDGE_PENALTY +
        (right.skinFraction > SKIN_VETO_THRESHOLD ? SKIN_VETO_PENALTY : 0) +
        TOP_LEFT_BIAS;
      console.log(
        "[overlay:corner]",
        JSON.stringify({
          left: {
            variance: Math.round(left.variance),
            skinFraction: +left.skinFraction.toFixed(3),
            edgeDensity: +left.edgeDensity.toFixed(3),
            score: Math.round(leftScore),
            faceFlag: left.skinFraction > SKIN_FLAG_THRESHOLD,
            veto: left.skinFraction > SKIN_VETO_THRESHOLD,
          },
          right: {
            variance: Math.round(right.variance),
            skinFraction: +right.skinFraction.toFixed(3),
            edgeDensity: +right.edgeDensity.toFixed(3),
            score: Math.round(rightScore),
            faceFlag: right.skinFraction > SKIN_FLAG_THRESHOLD,
            veto: right.skinFraction > SKIN_VETO_THRESHOLD,
          },
        }),
      );
      if (rightScore < leftScore) {
        corner = "top-right";
        cornerLuma = right.mean;
      } else {
        corner = "top-left";
        cornerLuma = left.mean;
      }
    } catch (e) {
      console.error("[overlay] corner sampling failed, defaulting top-left:", (e as Error).message);
    }


    // --- Decide which single variant we want, THEN download only that one.
    //     Falls back through the other three only if the preferred variant
    //     is missing or fails to decode. ---
    const isLandscape = base.w > base.h * 1.1;
    const wantHorizontal = isLandscape;
    const preferWhite = cornerLuma < DARK_LUMA_THRESHOLD;

    let chosen: LoadedMark | null = null;
    let chosenKey: VariantKey | null = null;
    for (const key of variantOrder(wantHorizontal, preferWhite)) {
      const path = brand[key];
      if (!path) continue;
      // eslint-disable-next-line no-await-in-loop -- fallback must be sequential
      const loaded = await downloadMark(path);
      if (loaded) {
        chosen = loaded;
        chosenKey = key;
        break;
      }
    }
    if (!chosen || !chosenKey) return baseBytes;

    const usingHorizontal =
      chosenKey === "navyHorizontal" || chosenKey === "whiteHorizontal";
    const usingWhite =
      chosenKey === "whiteStacked" || chosenKey === "whiteHorizontal";
    const mark = chosen.trimmed;

    // --- Sizing: scale off the SHORTER side; horizontal lockups get a
    //     slightly larger ratio because they are visually shorter. ---
    const shortSide = Math.min(base.w, base.h);
    const ratio = usingHorizontal ? BADGE_WIDTH_RATIO_HORIZONTAL : BADGE_WIDTH_RATIO;
    const targetW = Math.max(
      BADGE_MIN_WIDTH,
      Math.min(BADGE_MAX_WIDTH, Math.round(shortSide * ratio)),
    );
    const targetH = Math.round((targetW * mark.h) / mark.w);

    console.log(
      "[overlay]",
      JSON.stringify({
        v: OVERLAY_LOGIC_VERSION,
        base: `${base.w}x${base.h}`,
        lockup: usingHorizontal ? "horizontal" : "stacked",
        color: usingWhite ? "white" : "navy",
        corner,
        cornerLuma: Math.round(cornerLuma),
        markOrig: `${chosen.origW}x${chosen.origH}`,
        markTrimmed: `${mark.w}x${mark.h}`,
        ratio,
        targetW,
        targetH,
      }),
    );

    const scaled = downscale(mark, targetW, targetH);
    const margin = Math.round(base.w * BADGE_MARGIN_RATIO);

    const ox = corner === "top-right" ? base.w - margin - targetW : margin;
    const oy = margin;

    const blur = Math.max(1.5, targetW * SHADOW_BLUR_RATIO);
    const shadowOffset = Math.max(1, Math.round(targetW * SHADOW_OFFSET_RATIO));
    const { shadow, pad } = makeShadow(scaled, blur, SHADOW_ALPHA);
    over(base, shadow, ox - pad + shadowOffset, oy - pad + shadowOffset);
    over(base, scaled, ox, oy);

    const baseW = base.w;
    const baseH = base.h;
    const baseBuffer = base.data.buffer as ArrayBuffer;
    // Drop the RGBA struct reference before re-encode so any transient state
    // in the encoder is the only large allocation still live.
    base = null;

    const encoded = UPNG.encode([baseBuffer], baseW, baseH, 0);
    return new Uint8Array(encoded);
  } catch (e) {
    console.error("[overlay] logo overlay failed, returning original:", (e as Error).message);
    return baseBytes;
  }
}

