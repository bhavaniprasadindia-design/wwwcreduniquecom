/**
 * Platform onboarding config — client-safe.
 *
 * Publishing now runs through a SINGLE cross-posting engine (Publer) instead of
 * per-platform apps and tokens. The business connects each social account once
 * inside Publer; the studio then publishes to all of them through one stable
 * API. So these wizards no longer collect per-platform secrets — they simply
 * guide the owner to connect the account inside Publer and then verify it.
 *
 * NOTE: never put secret VALUES here.
 */

export type WizardPlatform = "facebook" | "instagram" | "linkedin" | "x" | "youtube";

export interface WizardField {
  /** Environment / credential key the engine reads (matches the adapter). */
  name: string;
  label: string;
  /** Short hint shown under the field about exactly where to find this value. */
  help: string;
  placeholder?: string;
  /** Long secrets render as password inputs (hidden). */
  secret?: boolean;
}

export interface WizardStep {
  title: string;
  /** Plain-language explanation for a non-developer. */
  body: string;
  /** Optional "open the exact portal page" button. */
  action?: { label: string; url: string };
}

export interface PlatformWizard {
  key: WizardPlatform;
  label: string;
  /** One-line description of what gets connected. */
  tagline: string;
  /** lucide-react icon name. */
  icon: string;
  /** Brand accent (Tailwind text color class) for the card header. */
  accent: string;
  /** The Publer network provider this platform maps to. */
  publerProvider: string;
  /** Guided steps shown before the verify step. */
  steps: WizardStep[];
  /**
   * Kept for backward compatibility with the wizard shell. Always empty now —
   * Publer holds the credentials, so nothing is collected here.
   */
  fields: WizardField[];
  /** What the engine can/can't do for this platform (shown as a note). */
  capabilityNote: string;
}

/** Map a wizard platform key to its Publer network provider. */
export const PROVIDER_MAP: Record<WizardPlatform, string> = {
  facebook: "facebook",
  instagram: "instagram",
  linkedin: "linkedin",
  x: "twitter",
  youtube: "youtube",
};

const PUBLER_ACCOUNTS_URL = "https://app.publer.com/#/accounts";

function connectStep(network: string): WizardStep {
  return {
    title: `Connect ${network} inside Publer`,
    body: `Open Publer → Accounts and connect your ${network} account (log in and approve access). This is the ONLY place a login is needed — Publer keeps the token healthy for you, so you never re-authenticate here.`,
    action: { label: "Open Publer accounts", url: PUBLER_ACCOUNTS_URL },
  };
}

const VERIFY_NOTE =
  "Publishing routes through Publer. Once the account shows in your Publer workspace, click Verify and automatic publishing turns on. No tokens to paste or renew.";

export const PLATFORM_WIZARDS: Record<WizardPlatform, PlatformWizard> = {
  facebook: {
    key: "facebook",
    label: "Facebook Page",
    tagline: "Auto-publish photos & posts to your Facebook Page — via Publer.",
    icon: "Facebook",
    accent: "text-[#1877F2]",
    publerProvider: "facebook",
    capabilityNote: VERIFY_NOTE,
    steps: [
      {
        title: "Add your Publer keys once",
        body: "Publer is the single engine that posts to every network. If you haven't already, add your Business-plan PUBLER_API_KEY and PUBLER_WORKSPACE_ID in Settings → Publer. That one setup powers all platforms.",
      },
      connectStep("Facebook Page"),
    ],
    fields: [],
  },

  instagram: {
    key: "instagram",
    label: "Instagram Business",
    tagline: "Auto-publish images & reels to Instagram — via Publer.",
    icon: "Instagram",
    accent: "text-[#E4405F]",
    publerProvider: "instagram",
    capabilityNote:
      "Instagram posts always need an image or video. Connect your Instagram Business/Creator account in Publer, then verify here.",
    steps: [
      {
        title: "Add your Publer keys once",
        body: "All networks post through Publer. Make sure PUBLER_API_KEY and PUBLER_WORKSPACE_ID are set in Settings → Publer before verifying.",
      },
      connectStep("Instagram Business"),
    ],
    fields: [],
  },

  linkedin: {
    key: "linkedin",
    label: "LinkedIn Page",
    tagline: "Auto-publish updates to your LinkedIn Company Page — via Publer.",
    icon: "Linkedin",
    accent: "text-[#0A66C2]",
    publerProvider: "linkedin",
    capabilityNote: VERIFY_NOTE,
    steps: [
      {
        title: "Add your Publer keys once",
        body: "Publer posts to LinkedIn for you. Ensure PUBLER_API_KEY and PUBLER_WORKSPACE_ID are set in Settings → Publer.",
      },
      connectStep("LinkedIn Page"),
    ],
    fields: [],
  },

  x: {
    key: "x",
    label: "X (Twitter)",
    tagline: "Auto-publish posts to your X account — via Publer.",
    icon: "Twitter",
    accent: "text-foreground",
    publerProvider: "twitter",
    capabilityNote: VERIFY_NOTE,
    steps: [
      {
        title: "Add your Publer keys once",
        body: "Publer handles X posting — no developer app or four-key setup needed. Ensure PUBLER_API_KEY and PUBLER_WORKSPACE_ID are set in Settings → Publer.",
      },
      connectStep("X (Twitter)"),
    ],
    fields: [],
  },

  youtube: {
    key: "youtube",
    label: "YouTube",
    tagline: "Auto-upload videos & Shorts to your channel — via Publer.",
    icon: "Youtube",
    accent: "text-[#FF0000]",
    publerProvider: "youtube",
    capabilityNote:
      "YouTube publishes video only (Shorts-eligible). Connect your channel in Publer, then verify here.",
    steps: [
      {
        title: "Add your Publer keys once",
        body: "Publer uploads to YouTube for you — no Google Cloud OAuth setup. Ensure PUBLER_API_KEY and PUBLER_WORKSPACE_ID are set in Settings → Publer.",
      },
      connectStep("YouTube channel"),
    ],
    fields: [],
  },
};

export const WIZARD_ORDER: WizardPlatform[] = ["facebook", "instagram", "linkedin", "x", "youtube"];

/** Map a wizard platform key to the engine's studio platform key (variants/targets). */
export const ENGINE_KEY: Record<WizardPlatform, string> = {
  facebook: "facebook",
  instagram: "instagram",
  linkedin: "linkedin",
  x: "x",
  youtube: "youtube_shorts",
};

/** Connection status sent to the client (NEVER includes credential values). */
export interface ConnectionStatus {
  platform: WizardPlatform;
  label: string;
  /** "connected" | "error" | "disconnected" */
  status: string;
  /** Whether the account is connected in Publer and ready to publish. */
  connected: boolean;
  /** Whether automatic publishing is enabled for this platform. */
  autoPublish: boolean;
  /** Connected account name/handle (from Publer). */
  identity: string | null;
  /** Field names currently stored (presence only, never values). */
  fieldsPresent: string[];
  lastTestedAt: string | null;
  tokenExpiresAt: string | null;
  lastError: string | null;
}

/** Whether a stored token is expired or expiring within 7 days. */
export function tokenExpiryState(iso: string | null): "ok" | "expiring" | "expired" | "none" {
  if (!iso) return "none";
  const ms = new Date(iso).getTime();
  if (Number.isNaN(ms)) return "none";
  const now = Date.now();
  if (ms <= now) return "expired";
  if (ms - now <= 7 * 24 * 60 * 60 * 1000) return "expiring";
  return "ok";
}
