/**
 * Brand font loader (server-only).
 *
 * The deterministic Hero renderer needs real glyph outlines to rasterize crisp,
 * vector-quality typography (no fuzzy AI-rendered text). The official brand
 * fonts live in storage alongside the logo badge:
 *   studio-assets/brand/fonts/Poppins-Bold.ttf     (headline)
 *   studio-assets/brand/fonts/Poppins-SemiBold.ttf (CTA)
 *   studio-assets/brand/fonts/Montserrat-Medium.ttf (eyebrow / support / footer)
 *
 * They are downloaded and parsed at most once per worker isolate (module-level
 * cache), matching the logo-badge pattern in overlay.server.ts. Pure-JS
 * (opentype.js) so it runs identically in Node dev SSR and on the edge.
 */

import * as opentypeNS from "opentype.js";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

/**
 * opentype.js is a CommonJS module. Under some bundlers / the Vite SSR dev
 * runtime, `import * as opentype` puts the callable API (`parse`, `Font`, …)
 * on the interop `.default` rather than the namespace root, so `opentype.parse`
 * is `undefined` ("__vite_ssr_import_0__.parse is not a function"). Resolve the
 * real module object once, covering both shapes, so the hybrid renderer never
 * silently degrades to the legacy path.
 */
const opentype = ((opentypeNS as unknown as { default?: typeof opentypeNS })
  .default ?? opentypeNS) as typeof opentypeNS;

const STORAGE_BUCKET = "studio-assets";
const FONT_DIR = "brand/fonts";

export interface BrandFonts {
  poppinsBold: opentypeNS.Font;
  poppinsSemi: opentypeNS.Font;
  montMedium: opentypeNS.Font;
}

let fontsCache: BrandFonts | null = null;

/** Hard timeout on each font download so a hung storage call fails fast and
 * loudly instead of silently stalling the generation into the legacy path. */
const FONT_DOWNLOAD_TIMEOUT_MS = 15_000;

/** Distinct failure categories so logs say WHY font loading failed, not just
 * that it did — the difference between "storage is down", "the interop broke"
 * and "a .ttf is corrupt" is the difference between a 2-minute and a 2-hour fix. */
type FontFailureStage = "download" | "empty" | "interop" | "parse";

class FontLoadError extends Error {
  stage: FontFailureStage;
  file: string;
  constructor(stage: FontFailureStage, file: string, message: string) {
    super(message);
    this.name = "FontLoadError";
    this.stage = stage;
    this.file = file;
  }
}

async function loadFont(file: string): Promise<opentypeNS.Font> {
  // opentype.parse must be a real function; if the CJS/ESM interop resolves to
  // the wrong shape, EVERY parse throws and we silently ship legacy AI text.
  // Surface that as its own category rather than a generic parse failure.
  if (typeof opentype.parse !== "function") {
    throw new FontLoadError(
      "interop",
      file,
      "opentype.parse is not a function (module interop resolved to the wrong shape)",
    );
  }

  const timeout = new Promise<never>((_, reject) =>
    setTimeout(
      () =>
        reject(
          new FontLoadError(
            "download",
            file,
            `download timed out after ${FONT_DOWNLOAD_TIMEOUT_MS}ms`,
          ),
        ),
      FONT_DOWNLOAD_TIMEOUT_MS,
    ),
  );

  const download = supabaseAdmin.storage
    .from(STORAGE_BUCKET)
    .download(`${FONT_DIR}/${file}`);

  const { data, error } = await Promise.race([download, timeout]);
  if (error || !data) {
    throw new FontLoadError(
      "download",
      file,
      `storage download failed: ${error?.message ?? "not found"}`,
    );
  }

  const buf = new Uint8Array(await data.arrayBuffer());
  if (buf.byteLength === 0) {
    throw new FontLoadError("empty", file, "downloaded font file is empty (0 bytes)");
  }

  // opentype.parse needs an ArrayBuffer whose bounds match the file exactly.
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
  try {
    return opentype.parse(ab);
  } catch (e) {
    throw new FontLoadError(
      "parse",
      file,
      `opentype failed to parse ${buf.byteLength} bytes: ${(e as Error).message}`,
    );
  }
}

/**
 * Load (and cache) the three brand fonts. Returns null on any failure so the
 * caller can fall back to the legacy AI path instead of hard-failing.
 *
 * On failure this logs the exact stage + file so a fallback is diagnosable at a
 * glance (`[fonts] load failed stage=download file=Poppins-Bold.ttf ...`)
 * instead of surfacing only downstream as a run of Director rejections.
 */
export async function loadBrandFonts(): Promise<BrandFonts | null> {
  if (fontsCache) return fontsCache;
  try {
    const [poppinsBold, poppinsSemi, montMedium] = await Promise.all([
      loadFont("Poppins-Bold.ttf"),
      loadFont("Poppins-SemiBold.ttf"),
      loadFont("Montserrat-Medium.ttf"),
    ]);
    fontsCache = { poppinsBold, poppinsSemi, montMedium };
    return fontsCache;
  } catch (e) {
    if (e instanceof FontLoadError) {
      console.error(
        `[fonts] load failed stage=${e.stage} file=${e.file}: ${e.message} — ` +
          `hybrid vector-text renderer DISABLED, creatives will use the legacy AI-text path`,
      );
    } else {
      console.error(
        `[fonts] load failed (unexpected): ${(e as Error).message} — ` +
          `hybrid vector-text renderer DISABLED, creatives will use the legacy AI-text path`,
      );
    }
    return null;
  }
}
