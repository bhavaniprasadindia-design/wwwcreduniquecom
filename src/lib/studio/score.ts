/**
 * Shared score utilities for the Marketing Studio.
 *
 * Several modules (Director, Creative review, Research) coerce a model-supplied
 * value into a 0–100 integer score. This is the single source of truth so the
 * clamping behaviour stays identical everywhere.
 */

/**
 * Coerce an unknown value into an integer score in the range [0, 100].
 * Non-numeric / non-finite input returns `fallback` (default 0).
 */
export function clampScore(value: unknown, fallback = 0): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(100, Math.round(n)));
}
