/**
 * Adapter registry — the single place the engine resolves a platform to its
 * automatic publisher.
 *
 * The previous cross-posting engine integration was removed; a replacement is
 * planned. Until then no platform has an auto-publish adapter, so every post
 * routes to the one-click manual handoff path in the engine.
 *
 * Server-only.
 */
import type { PlatformAdapter } from "./types";

export const ADAPTERS: PlatformAdapter[] = [];

const BY_STUDIO_KEY: Record<string, PlatformAdapter> = {};

/** The automatic-publishing adapter for a studio platform key, if any. */
export function resolveAdapter(studioKey: string): PlatformAdapter | null {
  return BY_STUDIO_KEY[studioKey] ?? null;
}

/** All studio platform keys that have an automatic adapter (auto-capable). */
export function autoCapableKeys(): string[] {
  return [];
}
