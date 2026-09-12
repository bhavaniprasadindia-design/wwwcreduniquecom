/**
 * Temporary feature flags for Vaikunta Studio.
 *
 * CREATIVE_GENERATION_PAUSED — when true, ALL AI image/creative generation is
 * disabled in the Studio UI (Nirmana "Haribol" single generation, the Srishti
 * batch/campaign trigger, and every "Regenerate" button). Everything else —
 * review, approval, publishing, scheduling, downloads, Koshalaya, Darpana,
 * settings — keeps working unchanged.
 *
 * To re-enable generation, set this back to `false` (single change, no other
 * code was removed or commented out).
 */
export const CREATIVE_GENERATION_PAUSED = true;

/** Short user-facing note shown on disabled generation controls. */
export const GENERATION_PAUSED_NOTE = "Generation paused";
