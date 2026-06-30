/**
 * Connection tests — live credential validation per platform.
 *
 * Each test makes a lightweight, read-only call to the platform API using the
 * supplied credentials and returns a normalized result. The wizard runs this
 * immediately after the user saves credentials and via the "Test Connection"
 * button. A successful test returns the connected account identity and, where
 * available, the token expiry so the engine can warn before it lapses.
 *
 * Server-only.
 */
import { createHmac, randomBytes } from "node:crypto";
import type { WizardPlatform } from "./platforms";

export interface TestResult {
  ok: boolean;
  /** Connected account name/handle to display (Page name, @handle, channel). */
  identity?: string | null;
  /** Token expiry (ISO) when the platform reports one; null = no expiry. */
  expiresAt?: string | null;
  /** Human-readable error with a hint on how to fix it. */
  error?: string;
}

const GRAPH = "https://graph.facebook.com/v21.0";

async function readJson(res: Response): Promise<unknown> {
  const text = await res.text();
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    return text;
  }
}

function graphError(body: unknown): string | null {
  if (body && typeof body === "object" && "error" in body) {
    const e = (body as { error?: { message?: string } }).error;
    return e?.message ?? "Unknown error";
  }
  return null;
}

async function testFacebook(c: Record<string, string>): Promise<TestResult> {
  const pageId = c.META_PAGE_ID?.trim();
  const token = c.META_PAGE_ACCESS_TOKEN?.trim();
  if (!pageId || !token) return { ok: false, error: "Page ID and Page access token are required." };

  const res = await fetch(`${GRAPH}/${encodeURIComponent(pageId)}?fields=name&access_token=${encodeURIComponent(token)}`);
  const body = (await readJson(res)) as { name?: string };
  if (!res.ok) {
    return {
      ok: false,
      error: `Facebook rejected the credentials: ${graphError(body) ?? res.status}. Check the Page ID and that the token has pages_manage_posts.`,
    };
  }

  // Best-effort token expiry via debug_token.
  let expiresAt: string | null = null;
  try {
    const dbg = await fetch(
      `${GRAPH}/debug_token?input_token=${encodeURIComponent(token)}&access_token=${encodeURIComponent(token)}`,
    );
    const dbgBody = (await readJson(dbg)) as { data?: { expires_at?: number } };
    const exp = dbgBody.data?.expires_at;
    if (typeof exp === "number" && exp > 0) expiresAt = new Date(exp * 1000).toISOString();
  } catch {
    /* expiry is optional */
  }

  return { ok: true, identity: body.name ?? "Facebook Page", expiresAt };
}

async function testInstagram(c: Record<string, string>): Promise<TestResult> {
  const igId = c.META_IG_USER_ID?.trim();
  const token = c.META_PAGE_ACCESS_TOKEN?.trim();
  if (!igId || !token) return { ok: false, error: "Instagram account ID and Page access token are required." };

  const res = await fetch(
    `${GRAPH}/${encodeURIComponent(igId)}?fields=username,name&access_token=${encodeURIComponent(token)}`,
  );
  const body = (await readJson(res)) as { username?: string; name?: string };
  if (!res.ok) {
    return {
      ok: false,
      error: `Instagram rejected the credentials: ${graphError(body) ?? res.status}. Confirm the account ID is the instagram_business_account id and the token has instagram_content_publish.`,
    };
  }
  return { ok: true, identity: body.username ? `@${body.username}` : (body.name ?? "Instagram Business"), expiresAt: null };
}

async function testLinkedin(c: Record<string, string>): Promise<TestResult> {
  const orgId = c.LINKEDIN_ORG_ID?.trim();
  if (!orgId || !/^\d+$/.test(orgId)) {
    return { ok: false, error: "Organization ID must be the numeric value from your Company Page admin URL." };
  }
  const lovableKey = process.env.LOVABLE_API_KEY;
  const connKey = process.env.LINKEDIN_API_KEY;
  if (!connKey) {
    return {
      ok: false,
      error: "LinkedIn isn't connected yet. Ask in chat to 'connect LinkedIn' to link the managed connection, then test again.",
    };
  }
  if (!lovableKey) return { ok: false, error: "LinkedIn gateway is unavailable (missing LOVABLE_API_KEY)." };

  const res = await fetch("https://connector-gateway.lovable.dev/linkedin/v2/userinfo", {
    headers: { Authorization: `Bearer ${lovableKey}`, "X-Connection-Api-Key": connKey },
  });
  const body = (await readJson(res)) as { name?: string };
  if (!res.ok) {
    return {
      ok: false,
      error: `LinkedIn connection check failed (${res.status}). Reconnect LinkedIn and try again.`,
    };
  }
  const aclRes = await fetch(
    "https://connector-gateway.lovable.dev/linkedin/v2/organizationAcls?q=roleAssignee&role=ADMINISTRATOR&state=APPROVED",
    { headers: { Authorization: `Bearer ${lovableKey}`, "X-Connection-Api-Key": connKey } },
  );
  if (!aclRes.ok) {
    return {
      ok: false,
      identity: body.name ? `${body.name} · Org ${orgId}` : `Org ${orgId}`,
      error:
        "LinkedIn member login works, but Company Page publishing is not available on this connection. It will be kept in manual mode until organization posting permission is enabled.",
    };
  }

  return { ok: true, identity: body.name ? `${body.name} · Org ${orgId}` : `Org ${orgId}`, expiresAt: null };
}

function rfc3986(s: string): string {
  return encodeURIComponent(s).replace(/[!*'()]/g, (ch) => "%" + ch.charCodeAt(0).toString(16).toUpperCase());
}

async function testX(c: Record<string, string>): Promise<TestResult> {
  const ck = c.X_CONSUMER_KEY?.trim();
  const cs = c.X_CONSUMER_SECRET?.trim();
  const at = c.X_ACCESS_TOKEN?.trim();
  const as = c.X_ACCESS_SECRET?.trim();
  if (!ck || !cs || !at || !as) return { ok: false, error: "All four X keys are required." };

  const url = "https://api.twitter.com/2/users/me";
  const oauth: Record<string, string> = {
    oauth_consumer_key: ck,
    oauth_nonce: randomBytes(16).toString("hex"),
    oauth_signature_method: "HMAC-SHA1",
    oauth_timestamp: Math.floor(Date.now() / 1000).toString(),
    oauth_token: at,
    oauth_version: "1.0",
  };
  const paramString = Object.keys(oauth)
    .sort()
    .map((k) => `${rfc3986(k)}=${rfc3986(oauth[k])}`)
    .join("&");
  const base = ["GET", rfc3986(url), rfc3986(paramString)].join("&");
  const signingKey = `${rfc3986(cs)}&${rfc3986(as)}`;
  const signature = createHmac("sha1", signingKey).update(base).digest("base64");
  const header = { ...oauth, oauth_signature: signature };
  const authHeader =
    "OAuth " +
    Object.keys(header)
      .sort()
      .map((k) => `${rfc3986(k)}="${rfc3986((header as Record<string, string>)[k])}"`)
      .join(", ");

  const res = await fetch(`${url}?user.fields=username`, { headers: { Authorization: authHeader } });
  const body = (await readJson(res)) as { data?: { username?: string; name?: string }; title?: string; detail?: string };
  if (!res.ok) {
    const msg = body?.detail || body?.title || `HTTP ${res.status}`;
    return {
      ok: false,
      error: `X rejected the credentials: ${msg}. Ensure your app permission is Read and Write and the access token was generated AFTER setting it.`,
    };
  }
  const u = body.data?.username;
  return { ok: true, identity: u ? `@${u}` : (body.data?.name ?? "X account"), expiresAt: null };
}

async function testYoutube(c: Record<string, string>): Promise<TestResult> {
  const clientId = c.YOUTUBE_CLIENT_ID?.trim();
  const clientSecret = c.YOUTUBE_CLIENT_SECRET?.trim();
  const refresh = c.YOUTUBE_REFRESH_TOKEN?.trim();
  if (!clientId || !clientSecret || !refresh) return { ok: false, error: "Client ID, Client Secret and Refresh token are required." };

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refresh,
      grant_type: "refresh_token",
    }),
  });
  const tokenBody = (await readJson(tokenRes)) as { access_token?: string; error_description?: string; error?: string };
  if (!tokenRes.ok || !tokenBody.access_token) {
    return {
      ok: false,
      error: `Google rejected the credentials: ${tokenBody.error_description ?? tokenBody.error ?? tokenRes.status}. Check the Client ID/Secret and that the refresh token uses the youtube.upload scope.`,
    };
  }

  const chRes = await fetch("https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true", {
    headers: { Authorization: `Bearer ${tokenBody.access_token}` },
  });
  const chBody = (await readJson(chRes)) as { items?: Array<{ snippet?: { title?: string } }> };
  if (!chRes.ok) {
    return { ok: false, error: `Could not read your YouTube channel (${chRes.status}). Ensure the YouTube Data API v3 is enabled.` };
  }
  const title = chBody.items?.[0]?.snippet?.title;
  return { ok: true, identity: title ?? "YouTube channel", expiresAt: null };
}

const TESTS: Record<WizardPlatform, (c: Record<string, string>) => Promise<TestResult>> = {
  facebook: testFacebook,
  instagram: testInstagram,
  linkedin: testLinkedin,
  x: testX,
  youtube: testYoutube,
};

/** Run the live validation for a platform with the supplied credentials. */
export async function testConnection(
  platform: WizardPlatform,
  creds: Record<string, string>,
): Promise<TestResult> {
  const fn = TESTS[platform];
  if (!fn) return { ok: false, error: "Unknown platform." };
  try {
    return await fn(creds);
  } catch (e) {
    return { ok: false, error: (e as Error).message || "The connection test failed unexpectedly." };
  }
}
