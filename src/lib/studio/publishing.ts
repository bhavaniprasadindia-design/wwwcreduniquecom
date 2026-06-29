/**
 * Publishing — shared, client-safe config for the Publishing module.
 *
 * The Publishing module supports TWO modes that share ONE workflow
 * (Review → Schedule/Publish), so the operator never has to learn a second
 * interface when direct publishing is switched on later:
 *
 *  - "manual"  (current default): the engine prepares everything — copy text,
 *    downloadable creatives/videos, and a one-click "Open <platform>" handoff
 *    so the operator posts in seconds. This is the default until platform APIs
 *    and credentials are connected.
 *  - "direct"  (future): once Meta / LinkedIn / X / YouTube credentials are
 *    connected, the same approved package publishes automatically through the
 *    official platform APIs. Per-platform `directConnected` flags below flip to
 *    `true` as each integration goes live.
 *
 * Nothing here calls an AI model or a paid API — it is pure config + helpers,
 * keeping the Marketing Engine credit-light.
 */

export type PublishMode = "manual" | "direct";

export interface PlatformMeta {
  /** channel key as stored in studio_posts.platforms / variant.channel */
  key: string;
  label: string;
  /** lucide-react icon name */
  icon: string;
  /** Quick-post composer URL for Manual Mode ("Open <platform>"). */
  openUrl: string;
  /**
   * If the platform supports pre-filling post text via a share intent URL,
   * this builds it (used in Manual Mode to save copy/paste).
   */
  intent?: (text: string, url?: string) => string;
  /**
   * Direct Publish (Future): whether an official API integration + credentials
   * are connected for this platform. All `false` today — manual stays default.
   */
  directConnected: boolean;
}

export const PLATFORMS: Record<string, PlatformMeta> = {
  facebook: {
    key: "facebook",
    label: "Facebook",
    icon: "Facebook",
    openUrl: "https://business.facebook.com/latest/composer",
    directConnected: false,
  },
  instagram: {
    key: "instagram",
    label: "Instagram",
    icon: "Instagram",
    openUrl: "https://www.instagram.com/",
    directConnected: false,
  },
  linkedin: {
    key: "linkedin",
    label: "LinkedIn",
    icon: "Linkedin",
    openUrl: "https://www.linkedin.com/feed/?shareActive=true",
    directConnected: false,
  },
  x: {
    key: "x",
    label: "X (Twitter)",
    icon: "Twitter",
    openUrl: "https://twitter.com/compose/tweet",
    intent: (text, url) =>
      `https://twitter.com/intent/tweet?text=${encodeURIComponent(
        [text, url].filter(Boolean).join("\n\n"),
      )}`,
    directConnected: false,
  },
  whatsapp_status: {
    key: "whatsapp_status",
    label: "WhatsApp Status",
    icon: "MessageCircle",
    openUrl: "https://web.whatsapp.com/",
    directConnected: false,
  },
  youtube_community: {
    key: "youtube_community",
    label: "YouTube Community",
    icon: "Youtube",
    openUrl: "https://studio.youtube.com/",
    directConnected: false,
  },
  youtube_shorts: {
    key: "youtube_shorts",
    label: "YouTube Shorts",
    icon: "Youtube",
    openUrl: "https://studio.youtube.com/",
    directConnected: false,
  },
  article: {
    key: "article",
    label: "Article / Blog",
    icon: "FileText",
    openUrl: "https://credunique.com/",
    directConnected: false,
  },
};

export function platformMeta(key: string): PlatformMeta {
  return (
    PLATFORMS[key] ?? {
      key,
      label: key.replace(/_/g, " "),
      icon: "Globe",
      openUrl: "#",
      directConnected: false,
    }
  );
}

/** True only when EVERY selected platform has a live direct integration. */
export function canDirectPublish(platforms: string[]): boolean {
  if (!platforms.length) return false;
  return platforms.every((p) => platformMeta(p).directConnected);
}

/** Platforms (of those selected) still waiting on an API connection. */
export function pendingDirectPlatforms(platforms: string[]): string[] {
  return platforms.filter((p) => !platformMeta(p).directConnected);
}

export interface UtmParts {
  destination_url?: string | null;
  utm_source?: string | null;
  utm_medium?: string | null;
  utm_campaign?: string | null;
  utm_content?: string | null;
}

/** Build the final destination URL with any UTM parameters appended. */
export function buildTrackedUrl(parts: UtmParts): string | null {
  const base = (parts.destination_url ?? "").trim();
  if (!base) return null;
  try {
    const url = new URL(base);
    const map: Record<string, string | null | undefined> = {
      utm_source: parts.utm_source,
      utm_medium: parts.utm_medium,
      utm_campaign: parts.utm_campaign,
      utm_content: parts.utm_content,
    };
    for (const [k, v] of Object.entries(map)) {
      if (v && v.trim()) url.searchParams.set(k, v.trim());
    }
    return url.toString();
  } catch {
    return base;
  }
}

/** Non-empty UTM entries for display on the review screen. */
export function utmEntries(parts: UtmParts): { label: string; value: string }[] {
  const out: { label: string; value: string }[] = [];
  const push = (label: string, v?: string | null) => {
    if (v && v.trim()) out.push({ label, value: v.trim() });
  };
  push("utm_source", parts.utm_source);
  push("utm_medium", parts.utm_medium);
  push("utm_campaign", parts.utm_campaign);
  push("utm_content", parts.utm_content);
  return out;
}
