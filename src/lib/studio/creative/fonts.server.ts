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

async function loadFont(file: string): Promise<opentypeNS.Font> {
  const { data, error } = await supabaseAdmin.storage
    .from(STORAGE_BUCKET)
    .download(`${FONT_DIR}/${file}`);
  if (error || !data) {
    throw new Error(`Brand font missing: ${file} (${error?.message ?? "not found"})`);
  }
  const buf = new Uint8Array(await data.arrayBuffer());
  // opentype.parse needs an ArrayBuffer whose bounds match the file exactly.
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
  return opentype.parse(ab);
}

/**
 * Load (and cache) the three brand fonts. Returns null on any failure so the
 * caller can fall back to the legacy AI path instead of hard-failing.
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
    console.error("[fonts] failed to load brand fonts:", (e as Error).message);
    return null;
  }
}
