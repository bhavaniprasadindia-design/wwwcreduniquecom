/**
 * Instagram Business adapter — Meta Graph API content publishing.
 *
 * Two-step flow: create a media container from a public image/video URL, then
 * publish the container. Active as soon as the IG Business credentials are set.
 *
 * Required secrets:
 *  - META_IG_USER_ID          the Instagram Business account ID
 *  - META_PAGE_ACCESS_TOKEN   Page token with instagram_content_publish
 *
 * Instagram requires at least one image or video; text-only is not supported,
 * so the engine routes captionless posts to Manual Mode automatically.
 */
import {
  type PlatformAdapter,
  type PublishContext,
  type PublishResult,
  ensureOk,
} from "./types";
import { getCred, hasCreds } from "./creds.server";

const GRAPH = "https://graph.facebook.com/v21.0";
const REQUIRED = ["META_IG_USER_ID", "META_PAGE_ACCESS_TOKEN"];

function caption(ctx: PublishContext): string {
  const tags = ctx.hashtags.length ? `\n\n${ctx.hashtags.join(" ")}` : "";
  const link = ctx.trackedUrl ? `\n\n${ctx.trackedUrl}` : "";
  return `${ctx.text}${tags}${link}`.trim();
}

async function poll(igUser: string, token: string, containerId: string): Promise<void> {
  // Videos need processing before they can be published.
  for (let i = 0; i < 20; i++) {
    const res = await fetch(
      `${GRAPH}/${containerId}?fields=status_code&access_token=${encodeURIComponent(token)}`,
    );
    const body = (await ensureOk(res, "Instagram")) as { status_code?: string };
    if (body.status_code === "FINISHED") return;
    if (body.status_code === "ERROR") throw new Error("Instagram media processing failed.");
    await new Promise((r) => setTimeout(r, 3000));
  }
  throw new Error("Instagram media processing timed out.");
}

export const instagramAdapter: PlatformAdapter = {
  id: "instagram",
  label: "Instagram Business",
  studioKeys: ["instagram"],
  requiredSecrets: REQUIRED,
  isConfigured: () => hasCreds(REQUIRED),
  async publish(ctx: PublishContext): Promise<PublishResult> {
    const igUser = getCred("META_IG_USER_ID")!;
    const token = getCred("META_PAGE_ACCESS_TOKEN")!;
    const media = ctx.assets[0];
    if (!media) throw new Error("Instagram requires an image or video asset.");
    const isVideo = media.type === "video";

    // Step 1 — create container.
    const createParams: Record<string, string> = {
      caption: caption(ctx),
      access_token: token,
    };
    if (isVideo) {
      createParams.media_type = "REELS";
      createParams.video_url = media.url;
    } else {
      createParams.image_url = media.url;
    }
    const createRes = await fetch(`${GRAPH}/${igUser}/media`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(createParams),
    });
    const created = (await ensureOk(createRes, "Instagram")) as { id?: string };
    const containerId = created.id;
    if (!containerId) throw new Error("Instagram did not return a media container id.");

    if (isVideo) await poll(igUser, token, containerId);

    // Step 2 — publish container.
    const pubRes = await fetch(`${GRAPH}/${igUser}/media_publish`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ creation_id: containerId, access_token: token }),
    });
    const published = (await ensureOk(pubRes, "Instagram")) as { id?: string };
    const id = published.id ?? "";

    // Resolve permalink (best-effort).
    let permalink: string | null = null;
    if (id) {
      try {
        const pl = await fetch(
          `${GRAPH}/${id}?fields=permalink&access_token=${encodeURIComponent(token)}`,
        );
        const plBody = (await pl.json()) as { permalink?: string };
        permalink = plBody.permalink ?? null;
      } catch {
        /* permalink is optional */
      }
    }

    return { platformPostId: id, permalink, raw: published as Record<string, unknown> };
  },
};
