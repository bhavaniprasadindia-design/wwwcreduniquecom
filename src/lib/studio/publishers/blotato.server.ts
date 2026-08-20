/**
 * Blotato publishing adapter.
 *
 * Verified against live docs (2026-07-16):
 *   - https://help.blotato.com/api/start          — auth, base URL
 *   - https://help.blotato.com/api/publish-post   — POST /v2/posts shape
 *   - https://help.blotato.com/api/accounts       — GET /v2/users/me/accounts
 *   - https://help.blotato.com/support/errors     — error reference
 *
 * Key facts pinned by the docs:
 *   - Base URL:   https://backend.blotato.com/v2
 *   - Auth:       `blotato-api-key: <key>` header (NOT `Authorization: Bearer`).
 *                 The trailing `=` (base64 padding) is part of the key — do
 *                 not strip or trim it.
 *   - Publish:    POST /posts with body { post: { accountId, content, target },
 *                 scheduledTime?, useNextFreeSlot? } — one Blotato post per
 *                 accountId (fan-out client-side to cover multiple accounts).
 *   - Schedule:   `scheduledTime` is a sibling of `post`, ISO 8601 with tz
 *                 offset (e.g. "2026-03-04T16:30:00+00:00"). Nested inside
 *                 `post` it is silently ignored → publishes immediately.
 *   - Response:   201 Created { postSubmissionId } — poll GET /posts/{id}
 *                 for status. We store the submission id as a receipt.
 *   - Accounts:   GET /users/me/accounts returns { items: [{ id, platform,
 *                 fullname, username }] }. Use this to (a) show real account
 *                 labels in the UI, and (b) resolve the platform per
 *                 accountId so we can populate content.platform + target.
 *   - Subaccounts (Facebook/LinkedIn pages): GET /users/me/accounts/{id}/subaccounts.
 *                 Facebook REQUIRES target.pageId. LinkedIn pageId is optional
 *                 (omit → personal profile).
 *
 * Server-only.
 */

const BLOTATO_BASE_URL = "https://backend.blotato.com/v2";

/** Platforms we currently know how to publish to without extra per-platform
 *  input the app hasn't captured yet. TikTok/Pinterest/YouTube each need
 *  required fields (privacy flags / boardId / title+privacyStatus) so we
 *  fail fast with a clear message rather than silently guessing. */
const SUPPORTED_TARGET_TYPES = new Set([
  "twitter",
  "linkedin",
  "facebook",
  "instagram",
  "threads",
  "bluesky",
]);

export type BlotatoPlatform =
  | "twitter"
  | "linkedin"
  | "facebook"
  | "instagram"
  | "tiktok"
  | "pinterest"
  | "threads"
  | "bluesky"
  | "youtube";

export interface BlotatoAccount {
  id: string;
  platform: BlotatoPlatform;
  fullname: string | null;
  username: string | null;
}

export interface BlotatoSubaccount {
  id: string;
  accountId: string;
  name: string | null;
}

export interface BlotatoAssetInput {
  id: string;
  /** Publicly fetchable URL Blotato will pull the media from. Empty string
   *  or null → text-only post (mediaUrls: []). */
  url: string | null;
  mimeType: string | null;
  title: string | null;
  /** Fallback ready-to-post caption used when no per-platform caption is
   *  supplied for the target platform. */
  caption?: string | null;
  /** Per-Blotato-platform caption ("twitter" | "linkedin" | "facebook" |
   *  "instagram" | "threads" | "bluesky" → text). When present, the fan-out
   *  picks the caption matching each target account's platform so LinkedIn,
   *  X, IG, and Facebook each get genuinely distinct copy instead of one
   *  shared string. Missing keys fall back to `caption`. */
  captionsByPlatform?: Partial<Record<BlotatoPlatform, string>> | null;
}

export interface BlotatoPublishOutcome {
  accountId: string;
  platform: BlotatoPlatform | null;
  ok: boolean;
  /** Blotato's `postSubmissionId` when the submission was accepted. */
  postSubmissionId?: string;
  /** Provider error message when this account's submission failed. */
  error?: string;
  /** Sanitized request/response context for owner-visible diagnostics. */
  diagnostic?: Record<string, unknown>;
}

export interface BlotatoPublishResult {
  /** Blotato's own submission id from the first successful account, kept for
   *  backwards compatibility with the existing single-id column. */
  blotatoPostId: string;
  scheduled: boolean;
  scheduledAt?: string | null;
  /** Per-account outcomes so the UI can surface partial failures cleanly. */
  outcomes: BlotatoPublishOutcome[];
  raw?: Record<string, unknown>;
}

export class BlotatoRequestError extends Error {
  readonly status: number | null;
  readonly path: string;
  readonly providerBody: unknown;

  constructor(message: string, details: { status: number | null; path: string; providerBody?: unknown }) {
    super(message);
    this.name = "BlotatoRequestError";
    this.status = details.status;
    this.path = details.path;
    this.providerBody = details.providerBody ?? null;
  }
}

export class BlotatoPublishFailure extends Error {
  readonly outcomes: BlotatoPublishOutcome[];
  readonly raw: Record<string, unknown>;

  constructor(message: string, outcomes: BlotatoPublishOutcome[], raw: Record<string, unknown>) {
    super(message);
    this.name = "BlotatoPublishFailure";
    this.outcomes = outcomes;
    this.raw = raw;
  }
}

export function isBlotatoConfigured(): boolean {
  const key = process.env.BLOTATO_API_KEY;
  return typeof key === "string" && key.trim().length > 0;
}

function apiKey(): string {
  const key = process.env.BLOTATO_API_KEY;
  if (!key || !key.trim()) {
    throw new Error(
      "Blotato is not connected. Add BLOTATO_API_KEY in Project Settings → Secrets.",
    );
  }
  if (key !== key.trim() || /^["']/.test(key) || /["']$/.test(key)) {
    throw new Error(
      "BLOTATO_API_KEY appears to include pasted whitespace or quote characters. Re-save the key exactly as Blotato shows it; keep the trailing '=' if present, but remove spaces, newlines, and quotes.",
    );
  }
  // Do NOT trim — trailing "=" is significant (base64 padding).
  return key;
}

async function blotatoFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const url = `${BLOTATO_BASE_URL}${path}`;
  const headers = new Headers(init.headers);
  headers.set("blotato-api-key", apiKey());
  headers.set("Accept", "application/json");
  if (init.body != null && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let res: Response;
  try {
    res = await fetch(url, { ...init, headers });
  } catch (e) {
    throw new BlotatoRequestError(`Blotato network error: ${(e as Error).message}`, {
      status: null,
      path,
    });
  }

  const rawText = await res.text();
  let parsed: unknown = null;
  if (rawText) {
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = rawText;
    }
  }

  if (!res.ok) {
    // Blotato error bodies typically look like { error: "..." } or
    // { message: "..." }; fall back to the raw string / status text.
    const obj = (parsed && typeof parsed === "object" ? parsed : {}) as Record<string, unknown>;
    const providerMsg =
      (typeof obj.error === "string" && obj.error) ||
      (typeof obj.message === "string" && obj.message) ||
      (typeof parsed === "string" && parsed) ||
      res.statusText ||
      "Unknown error";

    if (res.status === 401 || res.status === 403) {
      throw new BlotatoRequestError(
        `Blotato rejected the API key (${res.status}). Double-check BLOTATO_API_KEY in Project Settings → Secrets — the trailing "=" is part of the key and must be preserved. Provider said: ${providerMsg}`,
        { status: res.status, path, providerBody: parsed },
      );
    }
    if (res.status === 429) {
      throw new BlotatoRequestError(
        `Blotato rate limit hit (30 req/min on /posts). Provider said: ${providerMsg}`,
        { status: res.status, path, providerBody: parsed },
      );
    }
    throw new BlotatoRequestError(`Blotato ${res.status} on ${path}: ${providerMsg}`, {
      status: res.status,
      path,
      providerBody: parsed,
    });
  }

  return (parsed ?? {}) as T;
}

function diagnosticForError(e: unknown): Record<string, unknown> | undefined {
  if (e instanceof BlotatoRequestError) {
    return {
      blotatoStatus: e.status,
      blotatoPath: e.path,
      blotatoBody: e.providerBody,
    };
  }
  return undefined;
}

function redactSignedUrl(url: string): string {
  try {
    const u = new URL(url);
    if (u.searchParams.has("token")) u.searchParams.set("token", "[REDACTED]");
    return u.toString();
  } catch {
    return url.replace(/token=[^&]+/g, "token=[REDACTED]");
  }
}

async function assertMediaUrlReachable(url: string): Promise<Record<string, unknown>> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: "GET",
      headers: { Range: "bytes=0-0" },
      redirect: "follow",
    });
  } catch (e) {
    throw new Error(`Media URL is not reachable before sending to Blotato: ${(e as Error).message}`);
  }

  const diagnostic = {
    url: redactSignedUrl(url),
    status: res.status,
    contentType: res.headers.get("content-type"),
    contentLength: res.headers.get("content-length"),
  };

  if (!res.ok) {
    throw new Error(
      `Media URL is not reachable by Blotato (preflight HTTP ${res.status}). The creative file link may be expired, private, or blocked.`,
    );
  }

  return diagnostic;
}

/** GET /v2/users/me/accounts — list every social account connected inside
 *  Blotato's own dashboard. Callers cache this at the UI layer; there is
 *  intentionally no in-memory cache here so a fresh disconnect/reconnect in
 *  Blotato is reflected on the next page load. */
export async function listBlotatoAccounts(platform?: BlotatoPlatform): Promise<BlotatoAccount[]> {
  const qs = platform ? `?platform=${encodeURIComponent(platform)}` : "";
  const data = await blotatoFetch<{ items?: unknown }>(`/users/me/accounts${qs}`, { method: "GET" });
  const items = Array.isArray(data.items) ? data.items : [];
  return items
    .map((raw) => {
      const r = (raw ?? {}) as Record<string, unknown>;
      const id = typeof r.id === "string" ? r.id : r.id != null ? String(r.id) : null;
      const plat = typeof r.platform === "string" ? (r.platform as BlotatoPlatform) : null;
      if (!id || !plat) return null;
      return {
        id,
        platform: plat,
        fullname: typeof r.fullname === "string" ? r.fullname : null,
        username: typeof r.username === "string" ? r.username : null,
      } satisfies BlotatoAccount;
    })
    .filter((x): x is BlotatoAccount => x !== null);
}

/** GET /v2/users/me/accounts/{accountId}/subaccounts — Facebook Pages,
 *  LinkedIn Company Pages, YouTube playlists. */
export async function listBlotatoSubaccounts(accountId: string): Promise<BlotatoSubaccount[]> {
  const data = await blotatoFetch<{ items?: unknown }>(
    `/users/me/accounts/${encodeURIComponent(accountId)}/subaccounts`,
    { method: "GET" },
  );
  const items = Array.isArray(data.items) ? data.items : [];
  return items
    .map((raw) => {
      const r = (raw ?? {}) as Record<string, unknown>;
      const id = typeof r.id === "string" ? r.id : r.id != null ? String(r.id) : null;
      if (!id) return null;
      return {
        id,
        accountId: typeof r.accountId === "string" ? r.accountId : accountId,
        name: typeof r.name === "string" ? r.name : null,
      } satisfies BlotatoSubaccount;
    })
    .filter((x): x is BlotatoSubaccount => x !== null);
}

interface PublishBodyPost {
  accountId: string;
  content: {
    text: string;
    mediaUrls: string[];
    platform: BlotatoPlatform;
  };
  target: Record<string, unknown> & { targetType: BlotatoPlatform };
}

interface PublishBody {
  post: PublishBodyPost;
  scheduledTime?: string;
}

/** POST /v2/posts — Blotato accepts ONE accountId per submission. To cover
 *  multiple target accounts we fan out one HTTP call each and aggregate
 *  outcomes so a single bad account doesn't kill the batch.
 *
 *  When the owner still needs to connect social accounts inside Blotato and
 *  no `targetAccountIds` were supplied by the caller, we throw with a clear
 *  next-step message rather than guessing. */
export async function publishToBlotato(
  asset: BlotatoAssetInput,
  targetAccountIds: string[],
  scheduledAt?: string | null,
  options?: { linkedinAsPage?: boolean },
): Promise<BlotatoPublishResult> {
  if (!isBlotatoConfigured()) {
    throw new Error(
      "Blotato is not connected. Add BLOTATO_API_KEY in Project Settings → Secrets to activate publishing.",
    );
  }
  if (!targetAccountIds || targetAccountIds.length === 0) {
    throw new Error(
      "No Blotato target accounts were selected. Connect the desired social account inside Blotato's dashboard, then pick it here before publishing.",
    );
  }

  // Resolve platform per accountId from the live account list so we set
  // content.platform + target.targetType correctly for whichever socials the
  // owner connected in Blotato. Doing this once (vs. per account) keeps us
  // under the 30 req/min publish limit on batches.
  const accounts = await listBlotatoAccounts();
  const byId = new Map(accounts.map((a) => [a.id, a] as const));

  const fallbackCaption = (asset.caption ?? asset.title ?? "").toString();
  const captionsByPlatform = asset.captionsByPlatform ?? {};
  const mediaUrls = asset.url ? [asset.url] : [];
  const mediaDiagnostics = mediaUrls.length
    ? await Promise.all(mediaUrls.map(assertMediaUrlReachable))
    : [];

  const outcomes: BlotatoPublishOutcome[] = [];
  let firstSubmissionId: string | null = null;

  for (const accountId of targetAccountIds) {
    const account = byId.get(accountId) ?? null;
    if (!account) {
      outcomes.push({
        accountId,
        platform: null,
        ok: false,
        error: `Account ${accountId} not found on this Blotato workspace. Reconnect the social account in Blotato Settings → Social Accounts, then re-copy its ID.`,
      });
      continue;
    }

    if (!SUPPORTED_TARGET_TYPES.has(account.platform)) {
      outcomes.push({
        accountId,
        platform: account.platform,
        ok: false,
        error: `Publishing to ${account.platform} needs extra required fields (e.g. TikTok privacy flags, Pinterest boardId, YouTube title/privacyStatus). Add per-platform target inputs in the publisher UI before enabling this account.`,
      });
      continue;
    }

    // Facebook Pages need target.pageId. Look it up per submission; the
    // subaccounts endpoint is per-account so we can't preload a global map.
    const target: PublishBodyPost["target"] = { targetType: account.platform };
    if (account.platform === "facebook") {
      try {
        const subs = await listBlotatoSubaccounts(accountId);
        const page = subs[0];
        if (!page) {
          outcomes.push({
            accountId,
            platform: account.platform,
            ok: false,
            error: "Facebook publishing requires a Page. Connect a Facebook Page to this account in Blotato Settings → Social Accounts.",
          });
          continue;
        }
        target.pageId = page.id;
      } catch (e) {
        outcomes.push({
          accountId,
          platform: account.platform,
          ok: false,
          error: `Failed to list Facebook Pages: ${(e as Error).message}`,
        });
        continue;
      }
    }
    // LinkedIn: pageId is optional. When the caller marks this creative as a
    // Business/Company Page post, look up the nested LinkedIn Page (same
    // subaccounts shape as Facebook Pages) and attach its id so the post
    // lands on the Company Page instead of the personal profile. Without the
    // flag we omit pageId → personal profile (LinkedIn API default).
    if (account.platform === "linkedin" && options?.linkedinAsPage) {
      try {
        const subs = await listBlotatoSubaccounts(accountId);
        const page = subs[0];
        if (!page) {
          outcomes.push({
            accountId,
            platform: account.platform,
            ok: false,
            error: "LinkedIn Company Page publishing requires a Page nested under this LinkedIn account in Blotato. Connect the Page in Blotato Settings → Social Accounts.",
          });
          continue;
        }
        target.pageId = page.id;
      } catch (e) {
        outcomes.push({
          accountId,
          platform: account.platform,
          ok: false,
          error: `Failed to list LinkedIn Pages: ${(e as Error).message}`,
        });
        continue;
      }
    }

    const perPlatformCaption =
      (captionsByPlatform[account.platform] ?? "").toString().trim();
    const text = perPlatformCaption || fallbackCaption;
    const body: PublishBody = {
      post: {
        accountId,
        content: {
          text,
          mediaUrls,
          platform: account.platform,
        },
        target,
      },
    };
    if (scheduledAt) body.scheduledTime = scheduledAt;

    try {
      const data = await blotatoFetch<{ postSubmissionId?: string }>("/posts", {
        method: "POST",
        body: JSON.stringify(body),
      });
      const submissionId = typeof data.postSubmissionId === "string" ? data.postSubmissionId : "";
      if (!submissionId) {
        outcomes.push({
          accountId,
          platform: account.platform,
          ok: false,
          error: "Blotato accepted the request but returned no postSubmissionId.",
        });
        continue;
      }
      outcomes.push({
        accountId,
        platform: account.platform,
        ok: true,
        postSubmissionId: submissionId,
      });
      if (!firstSubmissionId) firstSubmissionId = submissionId;
    } catch (e) {
      outcomes.push({
        accountId,
        platform: account.platform,
        ok: false,
        error: (e as Error).message,
        diagnostic: diagnosticForError(e),
      });
    }
  }

  const anyOk = outcomes.some((o) => o.ok);
  if (!anyOk) {
    // Surface the first error message so the caller can persist it into
    // studio_assets.publish_error and the toast is diagnostic, not generic.
    const firstErr = outcomes.find((o) => o.error)?.error ?? "Blotato rejected every target account.";
    throw new BlotatoPublishFailure(firstErr, outcomes, { mediaDiagnostics });
  }

  return {
    blotatoPostId: firstSubmissionId ?? "",
    scheduled: Boolean(scheduledAt),
    scheduledAt: scheduledAt ?? null,
    outcomes,
    raw: { mediaDiagnostics },
  };
}

/* --------------------------------------------------------------------------
 * Status reconciliation
 *
 * Verified live against the API on 2026-08-20:
 *   GET /v2/posts/{postSubmissionId}
 *     → 200 { postSubmissionId, status: "published" | "in-progress" | ...,
 *             publicUrl?: string, error?: string }
 *     Unknown ids also answer 200 with status "in-progress", so a missing
 *     submission is treated as "still pending", never as a failure.
 *   GET /v2/posts
 *     → 200 { items: [{ id, platform, text, mediaUrls, postTime,
 *                       state: { type, postUrl } }] }
 *     `postTime` is the REAL time the post went out — the single-submission
 *     endpoint does not carry it, so we join on `state.postUrl`.
 * ------------------------------------------------------------------------ */

export type BlotatoOutcome = "published" | "failed" | "pending";

export interface BlotatoPostStatus {
  postSubmissionId: string;
  /** Raw provider status string, kept verbatim for the audit log. */
  providerStatus: string;
  outcome: BlotatoOutcome;
  publicUrl: string | null;
  error: string | null;
  raw: Record<string, unknown>;
}

function classifyBlotatoStatus(status: string): BlotatoOutcome {
  const s = status.trim().toLowerCase();
  if (s === "published" || s === "posted" || s === "success" || s === "completed") return "published";
  if (s === "failed" || s === "error" || s === "rejected" || s === "cancelled" || s === "canceled") {
    return "failed";
  }
  return "pending";
}

/** GET /v2/posts/{postSubmissionId} — the confirmed outcome of one submission. */
export async function getBlotatoPostStatus(postSubmissionId: string): Promise<BlotatoPostStatus> {
  const data = await blotatoFetch<Record<string, unknown>>(
    `/posts/${encodeURIComponent(postSubmissionId)}`,
    { method: "GET" },
  );
  const providerStatus =
    (typeof data.status === "string" && data.status) ||
    (typeof data.state === "string" && data.state) ||
    "unknown";
  const publicUrl =
    (typeof data.publicUrl === "string" && data.publicUrl) ||
    (typeof data.postUrl === "string" && data.postUrl) ||
    null;
  const error =
    (typeof data.error === "string" && data.error) ||
    (typeof data.errorMessage === "string" && data.errorMessage) ||
    (typeof data.message === "string" && data.message) ||
    null;
  return {
    postSubmissionId,
    providerStatus,
    outcome: classifyBlotatoStatus(providerStatus),
    publicUrl,
    error,
    raw: data,
  };
}

/** GET /v2/posts — map of live post URL → real publish time (ISO). Fetched
 *  once per reconciliation run so we can record the true `published_at`
 *  instead of our own submission timestamp. Never throws: a missing map just
 *  means we fall back to the check time. */
export async function fetchBlotatoPostTimes(): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  try {
    const data = await blotatoFetch<{ items?: unknown }>("/posts", { method: "GET" });
    const items = Array.isArray(data.items) ? data.items : [];
    for (const raw of items) {
      const r = (raw ?? {}) as Record<string, unknown>;
      const state = (r.state ?? {}) as Record<string, unknown>;
      const url = typeof state.postUrl === "string" ? state.postUrl : null;
      const time = typeof r.postTime === "string" ? r.postTime : null;
      if (url && time && !map.has(url)) map.set(url, time);
    }
  } catch (e) {
    console.error("[blotato] fetchBlotatoPostTimes failed", (e as Error).message);
  }
  return map;
}
