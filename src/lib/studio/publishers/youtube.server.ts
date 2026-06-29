/**
 * YouTube adapter — Data API v3 resumable video upload.
 *
 * Uploads a video asset as a (Shorts-eligible) public video. Uses an OAuth
 * refresh token to mint a short-lived access token on each run. Active once
 * the OAuth client + refresh token are set. Requires a video asset; text-only
 * or image-only posts are routed to Manual Mode by the engine.
 *
 * Required secrets:
 *  - YOUTUBE_CLIENT_ID
 *  - YOUTUBE_CLIENT_SECRET
 *  - YOUTUBE_REFRESH_TOKEN   (offline access, youtube.upload scope)
 */
import {
  type PlatformAdapter,
  type PublishContext,
  type PublishResult,
  ensureOk,
} from "./types";
import { getCred, hasCreds } from "./creds.server";

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const UPLOAD_URL =
  "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status";
const REQUIRED = ["YOUTUBE_CLIENT_ID", "YOUTUBE_CLIENT_SECRET", "YOUTUBE_REFRESH_TOKEN"];

async function accessToken(): Promise<string> {
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: getCred("YOUTUBE_CLIENT_ID")!,
      client_secret: getCred("YOUTUBE_CLIENT_SECRET")!,
      refresh_token: getCred("YOUTUBE_REFRESH_TOKEN")!,
      grant_type: "refresh_token",
    }),
  });
  const body = (await ensureOk(res, "YouTube auth")) as { access_token?: string };
  if (!body.access_token) throw new Error("YouTube did not return an access token.");
  return body.access_token;
}

function description(ctx: PublishContext): string {
  const tags = ctx.hashtags.length ? `\n\n${ctx.hashtags.join(" ")}` : "";
  const link = ctx.trackedUrl ? `\n\n${ctx.trackedUrl}` : "";
  return `${ctx.text}${tags}${link}`.trim();
}

export const youtubeAdapter: PlatformAdapter = {
  id: "youtube",
  label: "YouTube",
  studioKeys: ["youtube_shorts"],
  requiredSecrets: REQUIRED,
  isConfigured: () => hasCreds(REQUIRED),
  async publish(ctx: PublishContext): Promise<PublishResult> {
    const video = ctx.assets.find((a) => a.type === "video");
    if (!video) throw new Error("YouTube requires a video asset.");

    const token = await accessToken();

    // Step 1 — start resumable session with metadata.
    const metadata = {
      snippet: {
        title: (ctx.title || ctx.text).slice(0, 95) || "CredUnique",
        description: description(ctx),
        tags: ctx.hashtags.map((t) => t.replace(/^#/, "")).slice(0, 15),
      },
      status: { privacyStatus: "public", selfDeclaredMadeForKids: false },
    };
    const initRes = await fetch(UPLOAD_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json; charset=UTF-8",
        "X-Upload-Content-Type": video.mimeType ?? "video/mp4",
      },
      body: JSON.stringify(metadata),
    });
    if (!initRes.ok) {
      await ensureOk(initRes, "YouTube upload init");
    }
    const location = initRes.headers.get("location");
    if (!location) throw new Error("YouTube did not return a resumable upload URL.");

    // Step 2 — fetch the asset bytes and upload them.
    const assetRes = await fetch(video.url);
    if (!assetRes.ok) throw new Error(`Could not read video asset (${assetRes.status}).`);
    const bytes = await assetRes.arrayBuffer();

    const uploadRes = await fetch(location, {
      method: "PUT",
      headers: {
        "Content-Type": video.mimeType ?? "video/mp4",
        "Content-Length": String(bytes.byteLength),
      },
      body: bytes,
    });
    const out = (await ensureOk(uploadRes, "YouTube")) as { id?: string };
    const id = out.id ?? "";
    return {
      platformPostId: id,
      permalink: id ? `https://www.youtube.com/watch?v=${id}` : null,
      raw: out as Record<string, unknown>,
    };
  },
};
