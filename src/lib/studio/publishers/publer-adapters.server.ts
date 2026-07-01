/**
 * Publer-backed platform adapters — one per studio platform key.
 *
 * These replace the direct Meta / LinkedIn / X / YouTube publishers. Each
 * adapter maps a studio platform key to a Publer network provider and publishes
 * through the shared Publer client. Because they all read the same two shared
 * credentials, connecting Publer once lights up every platform at once.
 *
 * Server-only.
 */
import {
  type PlatformAdapter,
  type PublishContext,
  type PublishResult,
} from "./types";
import {
  PUBLER_SECRETS,
  isPublerConfigured,
  resolveAccountId,
  uploadMediaFromUrl,
  publishToAccount,
  type PublerMedia,
} from "./publer.server";

interface PublerMapping {
  studioKey: string;
  /** Publer network provider key. */
  provider: string;
  label: string;
  /** Instagram/YouTube must have media; text-only routes to manual. */
  requiresMedia?: boolean;
  /** YouTube publishes video only. */
  videoOnly?: boolean;
}

const MAPPINGS: PublerMapping[] = [
  { studioKey: "facebook", provider: "facebook", label: "Facebook (via Publer)" },
  { studioKey: "instagram", provider: "instagram", label: "Instagram (via Publer)", requiresMedia: true },
  { studioKey: "linkedin", provider: "linkedin", label: "LinkedIn (via Publer)" },
  { studioKey: "x", provider: "twitter", label: "X / Twitter (via Publer)" },
  {
    studioKey: "youtube_shorts",
    provider: "youtube",
    label: "YouTube (via Publer)",
    requiresMedia: true,
    videoOnly: true,
  },
];

function caption(ctx: PublishContext): string {
  const tags = ctx.hashtags.length ? `\n\n${ctx.hashtags.join(" ")}` : "";
  const link = ctx.trackedUrl ? `\n\n${ctx.trackedUrl}` : "";
  return `${ctx.text}${tags}${link}`.trim();
}

/** Choose Publer content type + media list from the post's assets. */
function resolveContent(
  ctx: PublishContext,
  map: PublerMapping,
): { type: string; media: PublerMedia[] } {
  const videos = ctx.assets.filter((a) => a.type === "video");
  const images = ctx.assets.filter((a) => a.type !== "video");

  if (map.videoOnly) {
    if (!videos.length) throw new Error(`${map.label} requires a video asset.`);
    return { type: "video", media: videos.map((a) => mediaRef(a, "video")) };
  }
  if (videos.length) {
    return { type: "video", media: videos.map((a) => mediaRef(a, "video")) };
  }
  if (images.length > 1) {
    return { type: "carousel", media: images.map((a) => mediaRef(a, "image")) };
  }
  if (images.length === 1) {
    return { type: "photo", media: [mediaRef(images[0], "image")] };
  }
  if (map.requiresMedia) {
    throw new Error(`${map.label} requires an image or video asset.`);
  }
  return { type: ctx.trackedUrl ? "link" : "status", media: [] };
}

// Placeholder media ref carrying the source url/name so we can upload lazily.
interface PendingMedia extends PublerMedia {
  _url: string;
  _name: string;
}
function mediaRef(asset: PublishContext["assets"][number], type: string): PublerMedia {
  return { id: "", type, _url: asset.url, _name: `${asset.id}` } as PendingMedia;
}

function makeAdapter(map: PublerMapping): PlatformAdapter {
  return {
    id: `publer:${map.studioKey}`,
    label: map.label,
    studioKeys: [map.studioKey],
    requiredSecrets: PUBLER_SECRETS,
    isConfigured: () => isPublerConfigured(),
    async publish(ctx: PublishContext): Promise<PublishResult> {
      const accountId = await resolveAccountId(map.provider, map.studioKey);
      const { type, media } = resolveContent(ctx, map);

      // Upload any pending media to Publer, resolving real media ids.
      const resolvedMedia: PublerMedia[] = [];
      for (const m of media as PendingMedia[]) {
        const id = await uploadMediaFromUrl(m._url, m._name);
        resolvedMedia.push({ id, type: m.type });
      }

      const { jobId, permalink } = await publishToAccount({
        provider: map.provider,
        accountId,
        type,
        text: caption(ctx),
        media: resolvedMedia,
        url: type === "link" ? ctx.trackedUrl : null,
      });

      return {
        platformPostId: `publer:${jobId}`,
        permalink,
        raw: { jobId, provider: map.provider, accountId, permalink },
      };
    },
  };
}

export const publerAdapters: PlatformAdapter[] = MAPPINGS.map(makeAdapter);
