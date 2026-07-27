/**
 * Shared skin-tone detection used by BOTH the logo placement logic
 * (overlay.server.ts) and the text-legibility / face-avoidance logic
 * (render.server.ts), so both surfaces make the same call about where a
 * person's face or hands are in a photo.
 *
 * Skin-tone test in YCbCr colour space. The Cb/Cr chrominance ranges below
 * cover a broad set of human skin tones under varied lighting and are the
 * standard first-pass detector in classic face-region heuristics (Chai &
 * Ngan; Kovac et al.). Cheaper than a full colour-space convert — we compute
 * only what's needed. Combined with an RGB sanity check to reject clearly
 * non-skin pixels (deep blacks, extreme saturation).
 */
export function isSkinPixel(r: number, g: number, b: number): boolean {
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
