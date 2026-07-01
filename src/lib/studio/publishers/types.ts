/**
 * Publisher adapter contract — the permanent architecture for direct,
 * automatic publishing to social platforms.
 *
 * Every platform that can be published automatically implements
 * `PlatformAdapter`. The engine never special-cases a platform; it asks the
 * registry for an adapter, checks `isConfigured()`, and either calls
 * `publish()` (credentials connected) or routes the target to Manual Mode
 * (credentials not connected, or no adapter exists at all).
 *
 * Adding a platform later = drop a new `*.server.ts` adapter into the registry.
 * Connecting credentials later = set the adapter's secrets; the engine then
 * uses automatic publishing on the very next run with no code change.
 *
 * NOTE: this file is type-only and client-safe. Concrete adapters live in
 * `*.server.ts` files and are only ever imported inside server handlers.
 */

export interface PublishAsset {
  id: string;
  /** "image" | "video" | other */
  type: string;
  mimeType: string | null;
  storagePath: string;
  /** Publicly fetchable (signed) URL the platform API can read. */
  url: string;
  sizeBytes: number | null;
  /** studio_assets.metadata (variant group, publishing package…). */
  metadata?: Record<string, unknown> | null;
}

export interface PublishContext {
  postId: string;
  /** studio platform key (facebook, instagram, linkedin, x, youtube_shorts…) */
  platform: string;
  title: string;
  /** Resolved caption/body text for this platform. */
  text: string;
  hashtags: string[];
  /** Destination link with UTM parameters already applied (or null). */
  trackedUrl: string | null;
  assets: PublishAsset[];
}

export interface PublishResult {
  /** The platform's own post/media identifier. */
  platformPostId: string;
  /** Public permalink to the published post, when the API returns one. */
  permalink?: string | null;
  /** Raw provider response for the audit log (kept small). */
  raw?: Record<string, unknown>;
}

export interface PlatformAdapter {
  /** Stable adapter id (often the studio platform key). */
  id: string;
  /** Human label for logs/UI. */
  label: string;
  /** Which studio platform keys this adapter serves. */
  studioKeys: string[];
  /** Environment secret names required for automatic publishing. */
  requiredSecrets: string[];
  /** True only when every required secret is present in the environment. */
  isConfigured(): boolean;
  /**
   * Publish the post to the platform. MUST throw a descriptive Error on any
   * failure so the engine can record it and retry.
   */
  publish(ctx: PublishContext): Promise<PublishResult>;
}

/** Helper: are all of these env vars set and non-empty? */
export function hasSecrets(names: string[]): boolean {
  return names.every((n) => {
    const v = process.env[n];
    return typeof v === "string" && v.trim().length > 0;
  });
}

/** Helper: throw if a provider response is not OK, with body context. */
export async function ensureOk(res: Response, provider: string): Promise<unknown> {
  const text = await res.text();
  let body: unknown = text;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    /* keep raw text */
  }
  if (!res.ok) {
    const snippet = typeof body === "string" ? body.slice(0, 500) : JSON.stringify(body).slice(0, 500);
    throw new Error(`${provider} API error ${res.status}: ${snippet}`);
  }
  return body;
}
