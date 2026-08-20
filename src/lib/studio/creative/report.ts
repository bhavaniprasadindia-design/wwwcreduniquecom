/**
 * Client-safe types and labels for the Director Approval report.
 *
 * Shared between the server-only reviewer (`review.server.ts`), the generation
 * functions, and the Creative Studio UI. Keep this free of any server imports.
 */

/** Default Director pass threshold (0–100). */
export const DIRECTOR_PASS_THRESHOLD = 80;

/**
 * Maximum generate → review attempts before a creative is held.
 * Capped at 2 (attempt #1 + one Director-triggered retry) per the approved
 * Phase 0 spec in ENGINE_SPEC.md — a third attempt rarely flips a verdict and
 * costs a full extra image generation.
 */
export const DIRECTOR_MAX_ATTEMPTS = 2;


/**
 * Canonical Director verdict statuses persisted on `studio_assets.director_status`.
 * - approved           → passed the gate (≥ threshold, no logo overlap). Library-ready.
 * - held               → reviewed and FAILED the gate after retries. Needs attention.
 * - review_unavailable → the gate could NOT run (timeout / model / config error).
 *                        NEVER silently approved — needs a manual review.
 */
export const DIRECTOR_STATUS = {
  APPROVED: "approved",
  HELD: "held",
  REVIEW_UNAVAILABLE: "review_unavailable",
} as const;

export type DirectorStatus = (typeof DIRECTOR_STATUS)[keyof typeof DIRECTOR_STATUS];

/** Only genuinely approved creatives are shown in the shippable Library. */
export function isLibraryReady(status: string): boolean {
  return status === DIRECTOR_STATUS.APPROVED;
}

/** Held or un-reviewed creatives must surface in a "Needs attention" strip. */
export function needsAttention(status: string): boolean {
  return (
    status === DIRECTOR_STATUS.HELD || status === DIRECTOR_STATUS.REVIEW_UNAVAILABLE
  );
}

/** The criteria the Director scores, in priority order. */
export const REVIEW_CRITERIA = [
  "brief_match",
  "audience_fit",
  "copy",
  "branding",
  "layout",
  "composition",
  "typography",
  "logo_placement",
  "whitespace",
  "cta_visibility",
  "visual_hierarchy",
  "platform_suitability",
  "compliance",
] as const;

export type ReviewCriterion = (typeof REVIEW_CRITERIA)[number];

export const CRITERION_LABEL: Record<ReviewCriterion, string> = {
  brief_match: "Brief match",
  audience_fit: "Audience fit",
  copy: "Copy",
  branding: "Branding",
  layout: "Layout",
  composition: "Composition",
  typography: "Typography",
  logo_placement: "Logo placement",
  whitespace: "Whitespace",
  cta_visibility: "CTA visibility",
  visual_hierarchy: "Visual hierarchy",
  platform_suitability: "Platform suitability",
  compliance: "Compliance",
};

/**
 * The full Director Approval report persisted on `studio_assets.director_report`
 * and rendered beside every creative.
 */
export interface DirectorReport {
  /** 0–100 Director Approval Score. */
  score: number;
  /** true = approved to ship. */
  pass: boolean;
  /** How many generate→review attempts were made. */
  attempts: number;
  /** Per-criterion scores (0–100). */
  criteria: Partial<Record<ReviewCriterion, number>>;
  /** Specific problems the Director flagged on the final creative. */
  issues: string[];
  /** What was improved across regenerations to reach approval. */
  improvements_made: string[];
  /** Why the Director approved (or, when held, why it was rejected). */
  reasons: string[];
  /** Whether the creative matched the brief / audience / platform. */
  matched: {
    brief: boolean;
    audience: boolean;
    platform: boolean;
  };
  reviewed_at: string;
  /**
   * Normalised primary failure category when the creative was held, e.g.
   * "chrome_color" (Tier-1 UI colour — a code bug), "photo_tone" (Tier-2 photo
   * tone off-brand — regenerate), "logo_overlap", "copy", etc. Empty/absent
   * when approved. Drives the batch guardrail and diagnosable held reasons.
   */
  failure_category?: string;
}

/** Human-readable label for a Director failure category. */
export const FAILURE_CATEGORY_LABEL: Record<string, string> = {
  chrome_color: "CTA / logo / panel colour mismatch — template code issue",
  photo_tone: "Generated image tone outside brand range — regenerate",
  logo_overlap: "Logo overlaps text or subject",
  copy: "Copy / wording problem",
  layout: "Layout / spacing problem",
  compliance: "Compliance / positioning problem",
  brief: "Doesn't match the brief",
  other: "Other quality issue",
};

export function scoreColor(score: number): string {
  if (score >= DIRECTOR_PASS_THRESHOLD) return "text-emerald-600";
  if (score >= 60) return "text-amber-600";
  return "text-red-600";
}
