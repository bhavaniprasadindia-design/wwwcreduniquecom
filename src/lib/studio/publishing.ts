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

/**
 * How a single platform target is routed by the engine:
 *  - "auto"   — published automatically through the official platform API
 *  - "manual" — prepared for one-click manual posting (copy + assets + open)
 */
export type TargetMode = "auto" | "manual";

/** Lifecycle status of a per-platform publish target (studio_publish_targets). */
export type TargetStatus =
  | "pending"
  | "publishing"
  | "published"
  | "failed"
  | "manual_ready"
  | "manual_done"
  | "skipped";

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
   * Whether this platform CAN be published automatically through an official
   * API at all. This is a permanent capability of the platform — independent
   * of whether credentials are connected yet. Manual-only platforms
   * (WhatsApp Status, blog articles, YouTube Community) are `false`.
   */
  autoCapable: boolean;
}

export const PLATFORMS: Record<string, PlatformMeta> = {
  facebook: {
    key: "facebook",
    label: "Facebook Page",
    icon: "Facebook",
    openUrl: "https://business.facebook.com/latest/composer",
    autoCapable: true,
  },
  instagram: {
    key: "instagram",
    label: "Instagram Business",
    icon: "Instagram",
    openUrl: "https://www.instagram.com/",
    autoCapable: true,
  },
  linkedin: {
    key: "linkedin",
    label: "LinkedIn Page",
    icon: "Linkedin",
    openUrl: "https://www.linkedin.com/feed/?shareActive=true",
    autoCapable: true,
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
    autoCapable: true,
  },
  youtube_shorts: {
    key: "youtube_shorts",
    label: "YouTube",
    icon: "Youtube",
    openUrl: "https://studio.youtube.com/",
    autoCapable: true,
  },
  whatsapp_status: {
    key: "whatsapp_status",
    label: "WhatsApp Status",
    icon: "MessageCircle",
    openUrl: "https://web.whatsapp.com/",
    autoCapable: false,
  },
  youtube_community: {
    key: "youtube_community",
    label: "YouTube Community",
    icon: "Youtube",
    openUrl: "https://studio.youtube.com/",
    autoCapable: false,
  },
  article: {
    key: "article",
    label: "Article / Blog",
    icon: "FileText",
    openUrl: "https://credunique.com/",
    autoCapable: false,
  },
};

export function platformMeta(key: string): PlatformMeta {
  return (
    PLATFORMS[key] ?? {
      key,
      label: key.replace(/_/g, " "),
      icon: "Globe",
      openUrl: "#",
      autoCapable: false,
    }
  );
}

/**
 * Live connection status for a platform, resolved on the server from whether
 * the required credentials are present. Sent to the client so the Publishing
 * and Settings UIs can show the routing the engine will use.
 */
export interface PlatformConnection {
  key: string;
  label: string;
  /** platform supports automatic publishing via an official API */
  autoCapable: boolean;
  /** required credentials are all present in the environment */
  configured: boolean;
  /** the mode the engine will use right now for this platform */
  mode: TargetMode;
  /** names of the secrets that must be set to enable automatic publishing */
  requiredSecrets: string[];
}

/** Decide the engine routing for a platform given its live connection state. */
export function effectiveMode(conn: Pick<PlatformConnection, "autoCapable" | "configured">): TargetMode {
  return conn.autoCapable && conn.configured ? "auto" : "manual";
}

/** Of the selected platforms, those that will publish automatically. */
export function autoPlatforms(
  platforms: string[],
  connections: Record<string, PlatformConnection>,
): string[] {
  return platforms.filter((p) => connections[p] && effectiveMode(connections[p]) === "auto");
}

/** Of the selected platforms, those that will require manual posting. */
export function manualPlatforms(
  platforms: string[],
  connections: Record<string, PlatformConnection>,
): string[] {
  return platforms.filter((p) => !connections[p] || effectiveMode(connections[p]) === "manual");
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
