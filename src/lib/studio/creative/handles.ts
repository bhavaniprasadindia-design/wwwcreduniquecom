/**
 * Fixed platform + account list and social-handle resolution (client-safe).
 *
 * The platform list is intentionally FIXED — Facebook, Instagram, LinkedIn and
 * X (Twitter), each with a Personal and a Business account (8 rows). We do NOT
 * build an extensibility/settings system for adding platforms later.
 *
 * The *handles* themselves are editable in one place — Brand Assets — and are
 * stored on `studio_brand_profile.social_links` keyed by the `key` below. The
 * two X accounts don't exist yet, so their handles start blank and every CSV
 * pulls the current value at generation time.
 */

export type AccountType = "Personal" | "Business";

export interface PlatformAccount {
  /** social_links key where this handle is stored/edited. */
  key: string;
  /** Display platform name shown in the CSV "Platform" column. */
  platform: string;
  /** Personal vs Business (drives which copy voice a CSV row uses). */
  accountType: AccountType;
  /** Longer label shown in the CSV "Account Type" column. */
  accountLabel: string;
  /** Default/example handle (blank for the not-yet-created X accounts). */
  defaultValue: string;
  /** Which publishing_package.hashtags key applies to this platform. */
  hashtagKey: string;
  /**
   * Ordered preference of rendered platform-variant values used to pick the
   * image filename for this row (the first available wins).
   */
  imagePref: string[];
}

/** Placeholder shown (and written into a CSV cell) when an X handle is blank. */
export const HANDLE_NOT_SET = "X handle not set — add in Brand Assets";

export const PLATFORM_ACCOUNTS: PlatformAccount[] = [
  {
    key: "facebook_personal",
    platform: "Facebook",
    accountType: "Personal",
    accountLabel: "Personal",
    defaultValue: "facebook.com/bhavaniprasadindia",
    hashtagKey: "facebook_post",
    imagePref: ["facebook_post", "instagram_post", "linkedin_post"],
  },
  {
    key: "facebook_business",
    platform: "Facebook",
    accountType: "Business",
    accountLabel: "Business",
    defaultValue: "facebook.com/credunique",
    hashtagKey: "facebook_post",
    imagePref: ["facebook_post", "instagram_post", "linkedin_post"],
  },
  {
    key: "instagram_personal",
    platform: "Instagram",
    accountType: "Personal",
    accountLabel: "Personal",
    defaultValue: "instagram.com/bhavaniprasadindia",
    hashtagKey: "instagram_post",
    imagePref: ["instagram_post", "instagram_story", "facebook_post"],
  },
  {
    key: "instagram_business",
    platform: "Instagram",
    accountType: "Business",
    accountLabel: "Business",
    defaultValue: "instagram.com/credunique",
    hashtagKey: "instagram_post",
    imagePref: ["instagram_post", "instagram_story", "facebook_post"],
  },
  {
    key: "linkedin_personal",
    platform: "LinkedIn",
    accountType: "Personal",
    accountLabel: "Personal",
    defaultValue: "linkedin.com/in/bhavani-prasad-chittimalla",
    hashtagKey: "linkedin_post",
    imagePref: ["linkedin_post", "facebook_post", "instagram_post"],
  },
  {
    key: "linkedin_business",
    platform: "LinkedIn",
    accountType: "Business",
    accountLabel: "Business",
    defaultValue: "linkedin.com/company/credunique",
    hashtagKey: "linkedin_post",
    imagePref: ["linkedin_post", "facebook_post", "instagram_post"],
  },
  {
    key: "x_personal",
    platform: "X",
    accountType: "Personal",
    accountLabel: "Personal",
    defaultValue: "",
    hashtagKey: "twitter",
    imagePref: ["facebook_post", "linkedin_post", "instagram_post"],
  },
  {
    key: "x_business",
    platform: "X",
    accountType: "Business",
    accountLabel: "Business (CredUnique)",
    defaultValue: "",
    hashtagKey: "twitter",
    imagePref: ["facebook_post", "linkedin_post", "instagram_post"],
  },
];

/** All handle keys, for seeding the Brand Assets form. */
export const HANDLE_KEYS = PLATFORM_ACCOUNTS.map((a) => a.key);

/* ------------------------------------------------------------------ *
 * Caption platforms — the distinct networks we write per-platform copy
 * for. Derived DYNAMICALLY from PLATFORM_ACCOUNTS (never a hardcoded
 * count) so adding a platform+accounts in one place flows through to
 * per-platform caption generation and the batch spreadsheet automatically.
 * ------------------------------------------------------------------ */

export interface CaptionPlatform {
  /** Caption key — identical to the account's hashtagKey so a row can look up caption[key]. */
  key: string;
  /** Display network name, e.g. "Facebook". */
  label: string;
  /**
   * How the website link should appear in this network's caption:
   * - "url"  → paste a clickable URL (Facebook / LinkedIn / X auto-hyperlink text)
   * - "bio"  → say "Link in bio" (Instagram does NOT make caption URLs clickable)
   */
  link: "url" | "bio";
}

/** The distinct caption platforms, derived from the configured accounts. */
export const CAPTION_PLATFORMS: CaptionPlatform[] = (() => {
  const seen = new Set<string>();
  const out: CaptionPlatform[] = [];
  for (const a of PLATFORM_ACCOUNTS) {
    if (seen.has(a.hashtagKey)) continue;
    seen.add(a.hashtagKey);
    out.push({
      key: a.hashtagKey,
      label: a.platform,
      link: a.platform.toLowerCase().startsWith("instagram") ? "bio" : "url",
    });
  }
  return out;
})();

/** Caption platform keys in order (facebook_post, instagram_post, …). */
export const CAPTION_PLATFORM_KEYS = CAPTION_PLATFORMS.map((p) => p.key);

/**
 * Map a caption-platform key back to the account-key prefix used in
 * social_links (e.g. "facebook_post" → "facebook", "twitter" → "x"), so we can
 * resolve a real business handle for cross-platform "follow us" mentions.
 */
export function accountPrefixForCaptionKey(captionKey: string): string {
  const acct = PLATFORM_ACCOUNTS.find((a) => a.hashtagKey === captionKey);
  if (!acct) return captionKey.replace(/_post$/, "");
  // key looks like "facebook_business" → prefix "facebook"; X uses "x".
  return acct.key.replace(/_(business|personal)$/, "");
}

/**
 * Resolve the raw stored handle for an account, falling back to its default
 * (empty for the X accounts). Returns the trimmed stored value if present.
 */
export function rawHandle(
  social: Record<string, string> | null | undefined,
  acct: PlatformAccount,
): string {
  const stored = (social?.[acct.key] ?? "").trim();
  return stored || acct.defaultValue;
}

/**
 * The short username shown in the CSV "Account Handle" column, e.g.
 * "facebook.com/bhavaniprasadindia" → "bhavaniprasadindia". Blank handles
 * (the not-yet-created X accounts) render a clear, non-broken placeholder.
 */
export function csvHandle(
  social: Record<string, string> | null | undefined,
  acct: PlatformAccount,
): string {
  const raw = rawHandle(social, acct);
  if (!raw) return HANDLE_NOT_SET;
  // Strip protocol + domain, keep the last non-empty path segment.
  const clean = raw.replace(/^https?:\/\//i, "").replace(/^@/, "");
  const segs = clean.split("/").filter(Boolean);
  return segs.length ? segs[segs.length - 1] : clean;
}
