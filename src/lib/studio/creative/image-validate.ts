/**
 * Cheap, allocation-free validation of raw AI-generated PNG bytes.
 *
 * Purpose: fail fast BEFORE the expensive compositing pipeline
 * (`renderHeroCreative` → `applyBrandLogo` → upload → Director review) ever
 * touches a bad image. A corrupt/truncated response used to be discovered deep
 * inside `UPNG.decode` ("The input is not a PNG file!"), by which point the
 * request had already paid the full-resolution RGBA + PNG-encode memory peak —
 * the main contributor to "Worker exceeded memory limit" on retry-heavy runs.
 *
 * This module ONLY reads the PNG header/trailer bytes. It never decodes pixels,
 * never allocates a canvas, and never modifies the image. Rendering,
 * compositing, encoding and output quality are completely untouched.
 */

/** PNG signature: 89 50 4E 47 0D 0A 1A 0A */
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** Anything below this is certainly not a usable image response. */
const MIN_PLAUSIBLE_BYTES = 1024;

/** Guards against absurd/garbage header dimensions before we allocate buffers. */
const MAX_PLAUSIBLE_DIM = 8192;

export interface PngHeader {
  width: number;
  height: number;
}

/** True when the first 8 bytes are the PNG signature. */
export function hasPngSignature(bytes: Uint8Array): boolean {
  if (bytes.length < PNG_SIGNATURE.length) return false;
  for (let i = 0; i < PNG_SIGNATURE.length; i++) {
    if (bytes[i] !== PNG_SIGNATURE[i]) return false;
  }
  return true;
}

/**
 * Read width/height from the IHDR chunk (bytes 16..23) without decoding.
 * Returns null when the header is missing or implausible.
 */
export function readPngHeader(bytes: Uint8Array): PngHeader | null {
  if (!hasPngSignature(bytes) || bytes.length < 33) return null;
  // Bytes 12..15 must spell "IHDR" for a well-formed PNG.
  if (
    bytes[12] !== 0x49 ||
    bytes[13] !== 0x48 ||
    bytes[14] !== 0x44 ||
    bytes[15] !== 0x52
  ) {
    return null;
  }
  const readU32 = (o: number) =>
    ((bytes[o] << 24) | (bytes[o + 1] << 16) | (bytes[o + 2] << 8) | bytes[o + 3]) >>> 0;
  const width = readU32(16);
  const height = readU32(20);
  if (width < 1 || height < 1) return null;
  if (width > MAX_PLAUSIBLE_DIM || height > MAX_PLAUSIBLE_DIM) return null;
  return { width, height };
}

/**
 * True when the stream ends with an IEND chunk — i.e. the response is complete
 * rather than truncated mid-transfer.
 */
export function hasPngTrailer(bytes: Uint8Array): boolean {
  const n = bytes.length;
  if (n < 12) return false;
  // IEND chunk: length(0) + "IEND" + CRC → the tag sits 8 bytes from the end.
  return (
    bytes[n - 8] === 0x49 &&
    bytes[n - 7] === 0x45 &&
    bytes[n - 6] === 0x4e &&
    bytes[n - 5] === 0x44
  );
}

export type ImageValidation =
  | { ok: true; header: PngHeader }
  | { ok: false; reason: string };

/**
 * Validate raw model output before it enters the compositing pipeline.
 *
 * Deliberately conservative — it rejects only images that provably cannot
 * render (bad signature, missing/implausible IHDR, truncated stream, absurdly
 * small payload). It does NOT reject on a size mismatch against the requested
 * dimensions: models legitimately return nearby sizes and the existing render
 * path already resizes, so failing those would break generations that ship
 * correctly today.
 */
export function validateAiImage(bytes: Uint8Array | null | undefined): ImageValidation {
  if (!bytes || bytes.length === 0) return { ok: false, reason: "empty_image_response" };
  if (bytes.length < MIN_PLAUSIBLE_BYTES) return { ok: false, reason: "image_too_small" };
  if (!hasPngSignature(bytes)) return { ok: false, reason: "not_a_png" };
  const header = readPngHeader(bytes);
  if (!header) return { ok: false, reason: "invalid_png_header" };
  if (!hasPngTrailer(bytes)) return { ok: false, reason: "truncated_png" };
  return { ok: true, header };
}
