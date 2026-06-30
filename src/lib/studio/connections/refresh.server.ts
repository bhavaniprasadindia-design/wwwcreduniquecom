/**
 * Token auto-refresh — server-only.
 *
 * Keeps Meta (Facebook Page + Instagram Business) credentials alive without the
 * owner ever disconnecting/reconnecting. Both platforms share ONE long-lived
 * Page access token (META_PAGE_ACCESS_TOKEN).
 *
 * Strategy (requires META_APP_ID + META_APP_SECRET secrets):
 *   1. Inspect the current token with debug_token.
 *      - If it never expires (expires_at = 0) there is nothing to do.
 *      - If it still has plenty of life left and we're not forcing, skip.
 *   2. Otherwise exchange it for a fresh long-lived token via fb_exchange_token.
 *   3. If the exchanged token is a USER token, derive the matching Page token
 *      from /me/accounts — a Page token minted from a long-lived user token
 *      never expires, which is the permanent fix.
 *   4. Persist the new token (+ expiry) onto BOTH the facebook and instagram
 *      connection rows and mark them connected.
 *
 * This runs from the publish-due cron (so it self-heals on a schedule) and from
 * a manual "Refresh token" button in Settings.
 */
import { getRow, upsertConnection } from "./store.server";

const GRAPH = "https://graph.facebook.com/v21.0";

/** Refresh when the token has fewer than this many days of life remaining. */
const REFRESH_WINDOW_MS = 20 * 24 * 60 * 60 * 1000;

export interface RefreshResult {
  ok: boolean;
  /** Human-readable outcome for logs / toasts. */
  message: string;
  /** Whether the stored token was actually replaced. */
  refreshed: boolean;
  /** New expiry (ISO) or null when the token is permanent. */
  expiresAt?: string | null;
  /** True when no action was needed (already healthy/permanent). */
  skipped?: boolean;
}

async function readJson(res: Response): Promise<unknown> {
  const text = await res.text();
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    return text;
  }
}

interface DebugInfo {
  type: string | null;
  /** Unix seconds; 0 means never expires. */
  expiresAt: number | null;
  valid: boolean;
  error: string | null;
}

async function debugToken(token: string, appToken: string): Promise<DebugInfo> {
  const res = await fetch(
    `${GRAPH}/debug_token?input_token=${encodeURIComponent(token)}&access_token=${encodeURIComponent(appToken)}`,
  );
  const body = (await readJson(res)) as {
    data?: { type?: string; expires_at?: number; is_valid?: boolean };
    error?: { message?: string };
  };
  if (!res.ok || !body?.data) {
    return { type: null, expiresAt: null, valid: false, error: body?.error?.message ?? `HTTP ${res.status}` };
  }
  return {
    type: body.data.type ?? null,
    expiresAt: typeof body.data.expires_at === "number" ? body.data.expires_at : null,
    valid: !!body.data.is_valid,
    error: null,
  };
}

function expiresIso(unixSeconds: number | null): string | null {
  if (!unixSeconds || unixSeconds <= 0) return null;
  return new Date(unixSeconds * 1000).toISOString();
}

/**
 * Refresh the shared Meta Page token. `force` ignores the time-remaining check
 * (used by the manual button); the cron passes force=false so it only acts when
 * the token is nearing expiry.
 */
export async function refreshMetaToken(force = false): Promise<RefreshResult> {
  const appId = process.env.META_APP_ID?.trim();
  const appSecret = process.env.META_APP_SECRET?.trim();
  if (!appId || !appSecret) {
    return {
      ok: false,
      refreshed: false,
      message: "Meta App ID / App Secret are not configured, so automatic refresh is unavailable.",
    };
  }
  const appToken = `${appId}|${appSecret}`;

  // The token lives on the facebook row (instagram shares it).
  const fbRow = await getRow("facebook");
  const igRow = await getRow("instagram");
  const sourceRow = fbRow?.credentials_encrypted ? fbRow : igRow;
  if (!sourceRow?.credentials_encrypted) {
    return { ok: false, refreshed: false, message: "No stored Facebook/Instagram token to refresh." };
  }

  const { getCredentials } = await import("./store.server");
  const platformWithCreds = sourceRow === fbRow ? "facebook" : "instagram";
  const creds = await getCredentials(platformWithCreds);
  const current = creds.META_PAGE_ACCESS_TOKEN?.trim();
  if (!current) {
    return { ok: false, refreshed: false, message: "Stored token is empty — reconnect once to seed it." };
  }

  // 1. Inspect the current token.
  const info = await debugToken(current, appToken);
  if (info.valid && (info.expiresAt === 0 || info.expiresAt === null)) {
    // Already a never-expiring token — nothing to do.
    await touchExpiry(fbRow, igRow, null);
    return { ok: true, refreshed: false, skipped: true, expiresAt: null, message: "Token already permanent — no refresh needed." };
  }
  if (info.valid && info.expiresAt && !force) {
    const remaining = info.expiresAt * 1000 - Date.now();
    if (remaining > REFRESH_WINDOW_MS) {
      return {
        ok: true,
        refreshed: false,
        skipped: true,
        expiresAt: expiresIso(info.expiresAt),
        message: `Token healthy (${Math.round(remaining / 86_400_000)} days left).`,
      };
    }
  }

  // 2. Exchange for a fresh long-lived token.
  const exRes = await fetch(
    `${GRAPH}/oauth/access_token?grant_type=fb_exchange_token&client_id=${encodeURIComponent(appId)}` +
      `&client_secret=${encodeURIComponent(appSecret)}&fb_exchange_token=${encodeURIComponent(current)}`,
  );
  const exBody = (await readJson(exRes)) as { access_token?: string; error?: { message?: string } };
  if (!exRes.ok || !exBody.access_token) {
    return {
      ok: false,
      refreshed: false,
      message: `Could not refresh the token: ${exBody?.error?.message ?? `HTTP ${exRes.status}`}. Reconnect once to re-seed it.`,
    };
  }
  let newToken = exBody.access_token;

  // 3. If we now hold a USER token, derive the (permanent) Page token.
  const exInfo = await debugToken(newToken, appToken);
  if (exInfo.type && exInfo.type.toUpperCase() === "USER") {
    const pageId = creds.META_PAGE_ID?.trim();
    const accRes = await fetch(
      `${GRAPH}/me/accounts?fields=id,access_token&access_token=${encodeURIComponent(newToken)}`,
    );
    const accBody = (await readJson(accRes)) as {
      data?: Array<{ id?: string; access_token?: string }>;
    };
    const match =
      accBody.data?.find((p) => p.id === pageId) ?? (accBody.data?.length === 1 ? accBody.data[0] : undefined);
    if (match?.access_token) newToken = match.access_token;
  }

  // 4. Determine the new expiry and persist onto both rows.
  const finalInfo = await debugToken(newToken, appToken);
  const newExpiry = expiresIso(finalInfo.expiresAt);
  const now = new Date().toISOString();

  const patch = {
    credentials: { ...creds, META_PAGE_ACCESS_TOKEN: newToken },
    status: "connected" as const,
    last_tested_at: now,
    last_error: null,
    token_expires_at: newExpiry,
  };
  if (fbRow?.credentials_encrypted || sourceRow === fbRow) await upsertConnection("facebook", patch);
  if (igRow?.credentials_encrypted || sourceRow === igRow) {
    // Instagram needs its own META_IG_USER_ID preserved.
    const igCreds = await getCredentials("instagram");
    await upsertConnection("instagram", {
      ...patch,
      credentials: { ...igCreds, META_PAGE_ACCESS_TOKEN: newToken },
    });
  }

  return {
    ok: true,
    refreshed: true,
    expiresAt: newExpiry,
    message: newExpiry
      ? `Token refreshed — valid until ${new Date(newExpiry).toLocaleDateString()}.`
      : "Token refreshed and is now permanent (never expires).",
  };
}

/** Keep token_expires_at in sync without changing the token itself. */
async function touchExpiry(
  fbRow: Awaited<ReturnType<typeof getRow>>,
  igRow: Awaited<ReturnType<typeof getRow>>,
  expiry: string | null,
): Promise<void> {
  const now = new Date().toISOString();
  if (fbRow?.credentials_encrypted) {
    await upsertConnection("facebook", { token_expires_at: expiry, last_tested_at: now, last_error: null });
  }
  if (igRow?.credentials_encrypted) {
    await upsertConnection("instagram", { token_expires_at: expiry, last_tested_at: now, last_error: null });
  }
}
