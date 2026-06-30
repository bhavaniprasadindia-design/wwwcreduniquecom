/**
 * Brand-lock logo overlay.
 *
 * After the AI generates a creative, this composites the OFFICIAL CredUnique
 * logo (a pre-rendered white badge containing the real logo artwork — never an
 * AI-drawn mark) into the top-left corner. This is the server-side guarantee
 * behind the "always use the official logo" brand rule: the prompt tells the AI
 * to leave the corner clear, and this step places the real, untouched logo.
 *
 * Implemented with a pure-JS PNG codec (upng-js) so it runs identically in the
 * Node dev SSR runtime and on the Cloudflare edge — no native/WASM dependency.
 */

import UPNG from "upng-js";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const STORAGE_BUCKET = "studio-assets";
const BADGE_PATH = "brand/logo-badge.png";

/** Overlay sizing relative to the base image width. */
const BADGE_WIDTH_RATIO = 0.24;
const BADGE_MARGIN_RATIO = 0.035;
const BADGE_MIN_WIDTH = 200;
const BADGE_MAX_WIDTH = 440;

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

// Module-level cache so the badge is downloaded at most once per isolate.
let badgeCache: RGBA | null = null;

async function loadBadge(): Promise<RGBA | null> {
  if (badgeCache) return badgeCache;
  const { data, error } = await supabaseAdmin.storage.from(STORAGE_BUCKET).download(BADGE_PATH);
  if (error || !data) {
    console.error("[overlay] failed to download brand logo badge:", error?.message);
    return null;
  }
  const buf = new Uint8Array(await data.arrayBuffer());
  badgeCache = decodeRGBA(buf);
  return badgeCache;
}

/**
 * Composite the official CredUnique logo into the top-left of a generated PNG.
 * On any failure the original bytes are returned unchanged so generation never
 * hard-fails on the overlay step.
 */
export async function applyBrandLogo(baseBytes: Uint8Array): Promise<Uint8Array> {
  try {
    const badge = await loadBadge();
    if (!badge) return baseBytes;

    const base = decodeRGBA(baseBytes);
    const targetW = Math.max(
      BADGE_MIN_WIDTH,
      Math.min(BADGE_MAX_WIDTH, Math.round(base.w * BADGE_WIDTH_RATIO)),
    );
    const targetH = Math.round((targetW * badge.h) / badge.w);
    const scaled = downscale(badge, targetW, targetH);
    const margin = Math.round(base.w * BADGE_MARGIN_RATIO);
    over(base, scaled, margin, margin);

    const encoded = UPNG.encode([base.data.buffer as ArrayBuffer], base.w, base.h, 0);
    return new Uint8Array(encoded);
  } catch (e) {
    console.error("[overlay] logo overlay failed, returning original:", (e as Error).message);
    return baseBytes;
  }
}
