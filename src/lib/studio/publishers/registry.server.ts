/**
 * Adapter registry — the single place the engine resolves a platform to its
 * automatic publisher. Add a platform by registering its adapter here; no
 * other code needs to change.
 *
 * Server-only (imports concrete `*.server.ts` adapters). Import this only
 * inside server handlers (server functions / server routes).
 */
import type { PlatformAdapter } from "./types";
import { publerAdapters } from "./publer-adapters.server";

/**
 * All publishing runs through Publer now: the studio connects each social
 * account once inside Publer, and these adapters cross-post to all of them via
 * one stable API. (The old per-platform Meta/LinkedIn/X/YouTube adapters were
 * removed — they required per-app review and tokens that kept breaking.)
 */
export const ADAPTERS: PlatformAdapter[] = [...publerAdapters];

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
