/**
 * Adapter registry — the single place the engine resolves a platform to its
 * automatic publisher. Add a platform by registering its adapter here; no
 * other code needs to change.
 *
 * Server-only (imports concrete `*.server.ts` adapters). Import this only
 * inside server handlers (server functions / server routes).
 */
import type { PlatformAdapter } from "./types";
import { facebookAdapter } from "./facebook.server";
import { instagramAdapter } from "./instagram.server";
import { linkedinAdapter } from "./linkedin.server";
import { xAdapter } from "./x.server";
import { youtubeAdapter } from "./youtube.server";

export const ADAPTERS: PlatformAdapter[] = [
  facebookAdapter,
  instagramAdapter,
  linkedinAdapter,
  xAdapter,
  youtubeAdapter,
];

/** Map of studio platform key -> adapter (one adapter may serve several keys). */
const BY_STUDIO_KEY: Record<string, PlatformAdapter> = (() => {
  const map: Record<string, PlatformAdapter> = {};
  for (const a of ADAPTERS) for (const k of a.studioKeys) map[k] = a;
  return map;
})();

/** The automatic-publishing adapter for a studio platform key, if any. */
export function resolveAdapter(studioKey: string): PlatformAdapter | null {
  return BY_STUDIO_KEY[studioKey] ?? null;
}

/** All studio platform keys that have an automatic adapter (auto-capable). */
export function autoCapableKeys(): string[] {
  return Object.keys(BY_STUDIO_KEY);
}
