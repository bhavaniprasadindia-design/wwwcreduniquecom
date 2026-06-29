/**
 * Platform onboarding config — client-safe.
 *
 * Drives BOTH the guided Connect wizard UI and the server-side validation.
 * Each platform declares the credential fields the business owner must paste,
 * the step-by-step instructions to obtain them (with "open portal" links), and
 * whether it depends on the managed LinkedIn connector.
 *
 * NOTE: never put secret VALUES here — only the field NAMES the wizard collects.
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
  /** When true, requires the managed LinkedIn connector to be linked first. */
  requiresConnector?: boolean;
  /** Guided steps shown before the credential fields. */
  steps: WizardStep[];
  /** Credential fields collected on the final step. */
  fields: WizardField[];
  /** What the engine can/can't do for this platform (shown as a note). */
  capabilityNote: string;
}

export const PLATFORM_WIZARDS: Record<WizardPlatform, PlatformWizard> = {
  facebook: {
    key: "facebook",
    label: "Facebook Page",
    tagline: "Auto-publish photos & posts to your Facebook Page.",
    icon: "Facebook",
    accent: "text-[#1877F2]",
    capabilityNote:
      "Publishes posts and photos to your Page automatically. A Page access token is required.",
    steps: [
      {
        title: "Open Meta for Developers",
        body: "Sign in with the Facebook account that manages your Page, then create an app. Choose the type 'Business'. This one-time setup is required by Meta — after this, you'll rarely touch it again.",
        action: { label: "Open Meta for Developers", url: "https://developers.facebook.com/apps/" },
      },
      {
        title: "Add the Facebook Login & Pages products",
        body: "Inside your app, add the 'Facebook Login for Business' product. This unlocks Page publishing permissions (pages_manage_posts, pages_read_engagement).",
      },
      {
        title: "Generate a Page access token",
        body: "Open the Graph API Explorer, select your app, choose 'Get Page Access Token', select your Page, and grant the pages_manage_posts permission. Then click the blue token to extend it to a long-lived token. Copy the token — it goes in the field below.",
        action: { label: "Open Graph API Explorer", url: "https://developers.facebook.com/tools/explorer/" },
      },
      {
        title: "Find your Page ID",
        body: "Go to your Facebook Page → About → scroll to the bottom. The numeric Page ID is listed there. Copy it into the field below.",
      },
    ],
    fields: [
      {
        name: "META_PAGE_ID",
        label: "Facebook Page ID",
        help: "The numeric ID from your Page → About → Page ID.",
        placeholder: "1234567890",
      },
      {
        name: "META_PAGE_ACCESS_TOKEN",
        label: "Page access token",
        help: "The long-lived Page token from the Graph API Explorer.",
        secret: true,
      },
    ],
  },

  instagram: {
    key: "instagram",
    label: "Instagram Business",
    tagline: "Auto-publish images & reels to your Instagram Business account.",
    icon: "Instagram",
    accent: "text-[#E4405F]",
    capabilityNote:
      "Publishes images and reels. Your Instagram account must be a Business/Creator account linked to your Facebook Page, and every Instagram post needs an image or video.",
    steps: [
      {
        title: "Link Instagram to your Facebook Page",
        body: "Instagram publishing runs through the same Meta app as Facebook. Make sure your Instagram is a Business or Creator account and is connected to your Facebook Page (Page Settings → Linked accounts).",
        action: { label: "Open Meta for Developers", url: "https://developers.facebook.com/apps/" },
      },
      {
        title: "Use your Page access token",
        body: "Instagram uses the SAME long-lived Page access token you created for Facebook, with the instagram_content_publish permission added. Re-generate the token in Graph API Explorer with that permission ticked if needed.",
        action: { label: "Open Graph API Explorer", url: "https://developers.facebook.com/tools/explorer/" },
      },
      {
        title: "Find your Instagram Business account ID",
        body: "In the Graph API Explorer, call: me/accounts?fields=instagram_business_account. The 'id' inside instagram_business_account is the value you need. Copy it below.",
      },
    ],
    fields: [
      {
        name: "META_IG_USER_ID",
        label: "Instagram Business account ID",
        help: "The instagram_business_account id from me/accounts.",
        placeholder: "17841400000000000",
      },
      {
        name: "META_PAGE_ACCESS_TOKEN",
        label: "Page access token",
        help: "Same long-lived Page token (with instagram_content_publish).",
        secret: true,
      },
    ],
  },

  linkedin: {
    key: "linkedin",
    label: "LinkedIn Page",
    tagline: "Auto-publish updates to your LinkedIn Company Page.",
    icon: "Linkedin",
    accent: "text-[#0A66C2]",
    requiresConnector: true,
    capabilityNote:
      "Publishes text and link updates to your Company Page. LinkedIn uses a managed secure connection so its login refreshes automatically — you only provide your Organization ID.",
    steps: [
      {
        title: "Connect LinkedIn (managed & automatic)",
        body: "LinkedIn is the easiest one: it uses a managed secure connection that refreshes its own login, so there are no tokens to copy or renew. If it isn't connected yet, ask in chat to 'connect LinkedIn' and it will be linked for you.",
      },
      {
        title: "Find your Company Page Organization ID",
        body: "Open your LinkedIn Company Page as an admin. The URL looks like linkedin.com/company/1234567/admin — the number is your Organization ID. Copy just the number into the field below.",
        action: { label: "Open LinkedIn", url: "https://www.linkedin.com/company/" },
      },
    ],
    fields: [
      {
        name: "LINKEDIN_ORG_ID",
        label: "Organization ID",
        help: "The numeric ID from your Company Page admin URL.",
        placeholder: "1234567",
      },
    ],
  },

  x: {
    key: "x",
    label: "X (Twitter)",
    tagline: "Auto-publish tweets to your X account.",
    icon: "Twitter",
    accent: "text-foreground",
    capabilityNote:
      "Publishes text tweets automatically. Posting requires user access keys (the read-only key cannot post), so four values are needed.",
    steps: [
      {
        title: "Open the X Developer Portal",
        body: "Sign in with the X account you want to post from and create a Project + App. The free tier supports posting tweets.",
        action: { label: "Open X Developer Portal", url: "https://developer.x.com/en/portal/dashboard" },
      },
      {
        title: "Set the app to Read and Write",
        body: "In your app's User authentication settings, set App permissions to 'Read and Write'. This is required before generating tokens, otherwise posting will fail.",
      },
      {
        title: "Copy the Consumer Keys",
        body: "Under 'Keys and tokens', copy the API Key and API Secret (these are your Consumer Key and Secret). Paste them below.",
      },
      {
        title: "Generate Access Token & Secret",
        body: "On the same page, click 'Generate' under Access Token and Secret. IMPORTANT: generate these AFTER setting Read and Write permission, or they won't be able to post. Copy both into the fields below.",
      },
    ],
    fields: [
      { name: "X_CONSUMER_KEY", label: "API Key (Consumer Key)", help: "From Keys and tokens → API Key." },
      { name: "X_CONSUMER_SECRET", label: "API Secret (Consumer Secret)", help: "From Keys and tokens → API Secret.", secret: true },
      { name: "X_ACCESS_TOKEN", label: "Access Token", help: "From Keys and tokens → Access Token (Read+Write)." },
      { name: "X_ACCESS_SECRET", label: "Access Token Secret", help: "From Keys and tokens → Access Token Secret.", secret: true },
    ],
  },

  youtube: {
    key: "youtube",
    label: "YouTube",
    tagline: "Auto-upload videos & Shorts to your channel.",
    icon: "Youtube",
    accent: "text-[#FF0000]",
    capabilityNote:
      "Uploads video posts (Shorts-eligible) to your channel automatically. Text- or image-only posts stay manual. A Google OAuth client and a refresh token are required.",
    steps: [
      {
        title: "Open Google Cloud Console",
        body: "Create (or pick) a project, then enable the 'YouTube Data API v3' for it. This lets the engine upload to your channel.",
        action: { label: "Enable YouTube Data API v3", url: "https://console.cloud.google.com/apis/library/youtube.googleapis.com" },
      },
      {
        title: "Create an OAuth client",
        body: "Go to APIs & Services → Credentials → Create credentials → OAuth client ID (type: Web application). Copy the Client ID and Client Secret. Add https://developers.google.com/oauthplayground as an authorized redirect URI.",
        action: { label: "Open Credentials", url: "https://console.cloud.google.com/apis/credentials" },
      },
      {
        title: "Generate a refresh token",
        body: "Open the OAuth 2.0 Playground, click the gear icon → 'Use your own OAuth credentials' and paste your Client ID/Secret. In step 1, authorize the scope https://www.googleapis.com/auth/youtube.upload, then exchange for tokens. Copy the 'Refresh token' into the field below.",
        action: { label: "Open OAuth Playground", url: "https://developers.google.com/oauthplayground/" },
      },
    ],
    fields: [
      { name: "YOUTUBE_CLIENT_ID", label: "OAuth Client ID", help: "From Google Cloud → Credentials." },
      { name: "YOUTUBE_CLIENT_SECRET", label: "OAuth Client Secret", help: "From Google Cloud → Credentials.", secret: true },
      { name: "YOUTUBE_REFRESH_TOKEN", label: "Refresh token", help: "From the OAuth Playground (youtube.upload scope).", secret: true },
    ],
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
  /** Whether the last test/save succeeded. */
  connected: boolean;
  /** Whether automatic publishing is enabled for this platform. */
  autoPublish: boolean;
  /** Connected account name/handle (e.g. Page name, @handle, channel title). */
  identity: string | null;
  /** Field names currently stored (presence only, never values). */
  fieldsPresent: string[];
  lastTestedAt: string | null;
  tokenExpiresAt: string | null;
  lastError: string | null;
  /** LinkedIn only: is the managed connector linked & usable. */
  connectorReady?: boolean;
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
