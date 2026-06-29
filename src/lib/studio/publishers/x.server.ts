/**
 * X (Twitter) adapter — API v2 POST /2/tweets with OAuth 1.0a user context.
 *
 * Writing posts requires OAuth 1.0a user credentials (the read-only app/Bearer
 * token cannot create tweets), so this adapter uses its own dedicated secrets
 * rather than the read-only X connector key. Active once all four are set.
 *
 * Required secrets:
 *  - X_CONSUMER_KEY      app API key
 *  - X_CONSUMER_SECRET   app API secret
 *  - X_ACCESS_TOKEN      user access token (with write permission)
 *  - X_ACCESS_SECRET     user access token secret
 */
import { createHmac, randomBytes } from "node:crypto";
import {
  type PlatformAdapter,
  type PublishContext,
  type PublishResult,
  ensureOk,
} from "./types";
import { getCred, hasCreds } from "./creds.server";

const ENDPOINT = "https://api.twitter.com/2/tweets";
const REQUIRED = ["X_CONSUMER_KEY", "X_CONSUMER_SECRET", "X_ACCESS_TOKEN", "X_ACCESS_SECRET"];

function rfc3986(str: string): string {
  return encodeURIComponent(str).replace(
    /[!*'()]/g,
    (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase(),
  );
}

function oauthHeader(method: string, url: string): string {
  const consumerKey = getCred("X_CONSUMER_KEY")!;
  const consumerSecret = getCred("X_CONSUMER_SECRET")!;
  const token = getCred("X_ACCESS_TOKEN")!;
  const tokenSecret = getCred("X_ACCESS_SECRET")!;

  const oauth: Record<string, string> = {
    oauth_consumer_key: consumerKey,
    oauth_nonce: randomBytes(16).toString("hex"),
    oauth_signature_method: "HMAC-SHA1",
    oauth_timestamp: Math.floor(Date.now() / 1000).toString(),
    oauth_token: token,
    oauth_version: "1.0",
  };

  // Signature base string (body is JSON for v2, so it is NOT included).
  const paramString = Object.keys(oauth)
    .sort()
    .map((k) => `${rfc3986(k)}=${rfc3986(oauth[k])}`)
    .join("&");
  const base = [method.toUpperCase(), rfc3986(url), rfc3986(paramString)].join("&");
  const signingKey = `${rfc3986(consumerSecret)}&${rfc3986(tokenSecret)}`;
  const signature = createHmac("sha1", signingKey).update(base).digest("base64");

  const header: Record<string, string> = { ...oauth, oauth_signature: signature };
  return (
    "OAuth " +
    Object.keys(header)
      .sort()
      .map((k) => `${rfc3986(k)}="${rfc3986(header[k])}"`)
      .join(", ")
  );
}

function tweetText(ctx: PublishContext): string {
  const tags = ctx.hashtags.length ? `\n\n${ctx.hashtags.join(" ")}` : "";
  const link = ctx.trackedUrl ? `\n\n${ctx.trackedUrl}` : "";
  const full = `${ctx.text}${tags}${link}`.trim();
  return full.length > 280 ? full.slice(0, 277) + "…" : full;
}

export const xAdapter: PlatformAdapter = {
  id: "x",
  label: "X (Twitter)",
  studioKeys: ["x"],
  requiredSecrets: REQUIRED,
  isConfigured: () => hasCreds(REQUIRED),
  async publish(ctx: PublishContext): Promise<PublishResult> {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: oauthHeader("POST", ENDPOINT),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ text: tweetText(ctx) }),
    });
    const out = (await ensureOk(res, "X")) as { data?: { id?: string } };
    const id = out.data?.id ?? "";
    return {
      platformPostId: id,
      permalink: id ? `https://twitter.com/i/web/status/${id}` : null,
      raw: out as Record<string, unknown>,
    };
  },
};
