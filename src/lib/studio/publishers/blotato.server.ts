/**
 * Blotato publishing adapter — STUB.
 *
 * Blotato is a unified social publishing API. The owner will paste a
 * `BLOTATO_API_KEY` into Project Settings → Secrets once the subscription is
 * active. Until then `isBlotatoConfigured()` returns false and every publish
 * path in the app disables itself and shows a "Connect Blotato in Settings"
 * tooltip.
 *
 * The actual HTTP request shape is intentionally NOT invented here. We will
 * fill in the real endpoint, body and error handling once we review Blotato's
 * live publish endpoint docs together with the owner.
 *
 * Server-only.
 */

export interface BlotatoPublishTarget {
  /** Blotato account id the post should go out from. */
  accountId: string;
  /** Optional platform hint for logs/UI; not required by Blotato. */
  platform?: string | null;
}

export interface BlotatoAssetInput {
  id: string;
  /** Publicly fetchable (signed) URL Blotato can pull the media from. */
  url: string;
  mimeType: string | null;
  title: string | null;
  /** Ready-to-post caption for whichever platform we're targeting. */
  caption?: string | null;
  hashtags?: string[];
}

export interface BlotatoPublishResult {
  /** Blotato's own post/job id (populated once the real API call is wired). */
  blotatoPostId: string;
  /** True if the item was queued for a future time rather than posted now. */
  scheduled: boolean;
  scheduledAt?: string | null;
  raw?: Record<string, unknown>;
}

/**
 * True only once the owner has added `BLOTATO_API_KEY` to Project Settings →
 * Secrets. Callers use this to disable/enable the Publish UI.
 */
export function isBlotatoConfigured(): boolean {
  const key = process.env.BLOTATO_API_KEY;
  return typeof key === "string" && key.trim().length > 0;
}

/**
 * Publish (or schedule) a single creative to Blotato.
 *
 * ⚠️ STUB — the real Blotato API request is not implemented yet. When
 * `isBlotatoConfigured()` is false this throws a clear, user-facing error.
 * Once the owner provides the API key we'll swap the marked TODO block below
 * for the actual `fetch(...)` call using Blotato's live endpoint docs.
 */
export async function publishToBlotato(
  asset: BlotatoAssetInput,
  targetAccountIds: string[],
  scheduledAt?: string | null,
): Promise<BlotatoPublishResult> {
  if (!isBlotatoConfigured()) {
    throw new Error(
      "Blotato is not connected yet. Add BLOTATO_API_KEY in Project Settings → Secrets to activate publishing.",
    );
  }
  if (!targetAccountIds || targetAccountIds.length === 0) {
    throw new Error("No Blotato target accounts were selected for this publish.");
  }

  // ─────────────────────────────────────────────────────────────────────────
  // TODO: verify exact request/response shape against live Blotato API docs
  // once credentials are available (https://help.blotato.com/api).
  //
  // Planned structure (do NOT ship as-is — confirm against docs first):
  //   POST https://api.blotato.com/v1/posts
  //   Authorization: Bearer <BLOTATO_API_KEY>
  //   body: {
  //     accountIds: string[],           // one or more connected account ids
  //     mediaUrls: [asset.url],         // pass signed Supabase URL directly;
  //                                     // Blotato pulls the media, so we skip
  //                                     // the separate presigned-upload flow
  //                                     // that would be needed for local files
  //     caption: asset.caption,
  //     scheduledTime: scheduledAt ?? undefined, // ISO 8601 when scheduling
  //   }
  // On success return { blotatoPostId, scheduled: Boolean(scheduledAt),
  // scheduledAt, raw }. On failure throw with a descriptive message so the
  // caller can persist it into `studio_assets.publish_error`.
  // ─────────────────────────────────────────────────────────────────────────

  throw new Error(
    "Blotato publish endpoint not yet implemented — awaiting live API docs review with the owner.",
  );
}
