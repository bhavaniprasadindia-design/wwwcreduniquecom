/**
 * Platform onboarding config — client-safe.
 *
 * The previous cross-posting engine integration was removed; a replacement is
 * planned. The wizard still lists the supported networks so the operator can
 * see what will be reconnected, but the guided steps just explain the current
 * state — no per-platform secrets are collected here.
 *
 * NOTE: never put secret VALUES here.
 */

export type WizardPlatform = "facebook" | "instagram" | "linkedin" | "x" | "youtube";

export interface WizardField {
  name: string;
  label: string;
  help: string;
  placeholder?: string;
  secret?: boolean;
}

export interface WizardStep {
  title: string;
  body: string;
  action?: { label: string; url: string };
}

export interface PlatformWizard {
  key: WizardPlatform;
  label: string;
  tagline: string;
  icon: string;
  accent: string;
  steps: WizardStep[];
  /** Always empty — no per-platform credentials are collected right now. */
  fields: WizardField[];
  capabilityNote: string;
}

/** Kept for API compatibility with test/connections helpers. */
export const PROVIDER_MAP: Record<WizardPlatform, string> = {
  facebook: "facebook",
  instagram: "instagram",
  linkedin: "linkedin",
  x: "twitter",
  youtube: "youtube",
};

const AWAITING_ENGINE: WizardStep = {
  title: "Publishing engine not connected",
  body: "The previous publishing engine was removed. Automatic publishing will return once a replacement is wired up. Until then, use the one-click manual handoff on each post.",
};

const CAPABILITY_NOTE =
  "Automatic publishing is currently disabled. You can still generate, review and download creatives — publish manually from the Publishing screen.";

function wizard(
  key: WizardPlatform,
  label: string,
  icon: string,
  accent: string,
  tagline: string,
): PlatformWizard {
  return {
    key,
    label,
    tagline,
    icon,
    accent,
    capabilityNote: CAPABILITY_NOTE,
    steps: [AWAITING_ENGINE],
    fields: [],
  };
}

export const PLATFORM_WIZARDS: Record<WizardPlatform, PlatformWizard> = {
  facebook: wizard(
    "facebook",
    "Facebook Page",
    "Facebook",
    "text-[#1877F2]",
    "Auto-publishing to your Facebook Page will return with the new engine.",
  ),
  instagram: wizard(
    "instagram",
    "Instagram Business",
    "Instagram",
    "text-[#E4405F]",
    "Auto-publishing to Instagram will return with the new engine.",
  ),
  linkedin: wizard(
    "linkedin",
    "LinkedIn Page",
    "Linkedin",
    "text-[#0A66C2]",
    "Auto-publishing to your LinkedIn Company Page will return with the new engine.",
  ),
  x: wizard(
    "x",
    "X (Twitter)",
    "Twitter",
    "text-foreground",
    "Auto-publishing to X will return with the new engine.",
  ),
  youtube: wizard(
    "youtube",
    "YouTube",
    "Youtube",
    "text-[#FF0000]",
    "Auto-uploading to your YouTube channel will return with the new engine.",
  ),
};

export const WIZARD_ORDER: WizardPlatform[] = ["facebook", "instagram", "linkedin", "x", "youtube"];

export const ENGINE_KEY: Record<WizardPlatform, string> = {
  facebook: "facebook",
  instagram: "instagram",
  linkedin: "linkedin",
  x: "x",
  youtube: "youtube_shorts",
};

export interface ConnectionStatus {
  platform: WizardPlatform;
  label: string;
  status: string;
  connected: boolean;
  autoPublish: boolean;
  identity: string | null;
  fieldsPresent: string[];
  lastTestedAt: string | null;
  tokenExpiresAt: string | null;
  lastError: string | null;
}

export function tokenExpiryState(iso: string | null): "ok" | "expiring" | "expired" | "none" {
  if (!iso) return "none";
  const ms = new Date(iso).getTime();
  if (Number.isNaN(ms)) return "none";
  const now = Date.now();
  if (ms <= now) return "expired";
  if (ms - now <= 7 * 24 * 60 * 60 * 1000) return "expiring";
  return "ok";
}
