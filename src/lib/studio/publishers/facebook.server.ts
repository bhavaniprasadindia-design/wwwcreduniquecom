/**
 * Facebook Page adapter — Meta Graph API.
 *
 * Publishes to a Facebook Page feed. With an image asset it posts a photo,
 * otherwise a link/text post. Active as soon as the Page credentials are set.
 *
 * Required secrets:
 *  - META_PAGE_ID            the numeric Page ID
 *  - META_PAGE_ACCESS_TOKEN  a long-lived Page access token (pages_manage_posts)
 */
import {
  type PlatformAdapter,
  type PublishContext,
  type PublishResult,
  ensureOk,
} from "./types";
import { getCred, hasCreds } from "./creds.server";

const GRAPH = "https://graph.facebook.com/v21.0";
const REQUIRED = ["META_PAGE_ID", "META_PAGE_ACCESS_TOKEN"];

function caption(ctx: PublishContext): string {
  const tags = ctx.hashtags.length ? `\n\n${ctx.hashtags.join(" ")}` : "";
  const link = ctx.trackedUrl ? `\n\n${ctx.trackedUrl}` : "";
  return `${ctx.text}${tags}${link}`.trim();
}

export const facebookAdapter: PlatformAdapter = {
  id: "facebook",
  label: "Facebook Page",
  studioKeys: ["facebook"],
  requiredSecrets: REQUIRED,
  isConfigured: () => hasCreds(REQUIRED),
  async publish(ctx: PublishContext): Promise<PublishResult> {
    const pageId = getCred("META_PAGE_ID")!;
    const token = getCred("META_PAGE_ACCESS_TOKEN")!;
    const message = caption(ctx);
    const image = ctx.assets.find((a) => a.type !== "video");

    if (image) {
      // Photo post.
      const res = await fetch(`${GRAPH}/${pageId}/photos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: image.url, caption: message, access_token: token }),
      });
      const body = (await ensureOk(res, "Facebook")) as { id?: string; post_id?: string };
      const id = body.post_id ?? body.id ?? "";
      return {
        platformPostId: id,
        permalink: id ? `https://www.facebook.com/${id}` : null,
        raw: body as Record<string, unknown>,
      };
    }

    // Plain feed post (with link if provided).
    const payload: Record<string, string> = { message, access_token: token };
    if (ctx.trackedUrl) payload.link = ctx.trackedUrl;
    const res = await fetch(`${GRAPH}/${pageId}/feed`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const body = (await ensureOk(res, "Facebook")) as { id?: string };
    const id = body.id ?? "";
    return {
      platformPostId: id,
      permalink: id ? `https://www.facebook.com/${id}` : null,
      raw: body as Record<string, unknown>,
    };
  },
};
