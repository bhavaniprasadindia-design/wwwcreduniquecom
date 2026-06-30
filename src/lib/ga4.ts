// Google Analytics 4 (GA4) + Google Ads — frontend only.
// The base gtag.js loader is injected in src/routes/__root.tsx; this module
// provides typed, SSR-safe helpers for page_view, generate_lead, and Google
// Ads conversion events.
//
// Independent from the Meta Pixel implementation (src/lib/meta-pixel.ts) —
// the two tracking systems do not share state.

export const GA4_MEASUREMENT_ID = "G-JQRYBZLCTB";

// GA4 base snippet. Initialises gtag with automatic page_view DISABLED
// (`send_page_view: false`) so SPA route changes are tracked manually by the
// in-app tracker without double-counting the initial load.
export const GA4_BASE_SNIPPET = `window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${GA4_MEASUREMENT_ID}', { send_page_view: false });`;

// ---------------------------------------------------------------------------
// Google Ads conversion tracking
// ---------------------------------------------------------------------------
// Ready to switch on once you create a Google Ads account + a conversion
// action. No rebuild needed — just paste the two values below:
//
//   1. GOOGLE_ADS_CONVERSION_ID  — the "AW-XXXXXXXXXX" tag id.
//   2. The conversion label(s)   — the short string after the "/" that Google
//      Ads gives you per conversion action.
//
// While GOOGLE_ADS_CONVERSION_ID is empty, every Ads helper is a no-op and no
// Google Ads tag is loaded, so nothing breaks before the account exists.
//
// TODO: paste from Google Ads ↓↓↓
export const GOOGLE_ADS_CONVERSION_ID = ""; // e.g. "AW-1234567890"

// Friendly key -> conversion label. Add one row per conversion action.
export const GOOGLE_ADS_CONVERSION_LABELS: Record<string, string> = {
  lead: "", // e.g. "AbC-D_efGh12IjkLmn"
};
// TODO: paste from Google Ads ↑↑↑

/** True only once a real Google Ads tag id has been pasted in above. */
export const googleAdsEnabled = GOOGLE_ADS_CONVERSION_ID.trim().length > 0;

/** Inline snippet that registers the Google Ads tag. Empty when disabled. */
export const GOOGLE_ADS_CONFIG_SNIPPET = googleAdsEnabled
  ? `gtag('config', '${GOOGLE_ADS_CONVERSION_ID}');`
  : "";

type GtagFn = (
  command: string,
  targetOrEvent?: string,
  params?: Record<string, unknown>,
) => void;

declare global {
  interface Window {
    gtag?: GtagFn;
    dataLayer?: unknown[];
  }
}

function getGtag(): GtagFn | null {
  if (typeof window === "undefined") return null;
  return typeof window.gtag === "function" ? window.gtag : null;
}

/** Fire a GA4 page_view event. Safe to call on every route change. */
export function trackPageView(path?: string): void {
  const gtag = getGtag();
  if (!gtag) return;
  gtag("event", "page_view", {
    page_path: path ?? (typeof window !== "undefined" ? window.location.pathname : undefined),
    page_location: typeof window !== "undefined" ? window.location.href : undefined,
    page_title: typeof document !== "undefined" ? document.title : undefined,
  });
}

/** Fire a GA4 generate_lead event for a successful form submission. */
export function trackGenerateLead(params: Record<string, unknown> = {}): void {
  const gtag = getGtag();
  if (!gtag) return;
  gtag("event", "generate_lead", params);
}

/**
 * Fire a Google Ads conversion. No-op until GOOGLE_ADS_CONVERSION_ID and the
 * matching label are set. `conversionKey` indexes GOOGLE_ADS_CONVERSION_LABELS.
 */
export function trackAdsConversion(
  conversionKey = "lead",
  params: Record<string, unknown> = {},
): void {
  const gtag = getGtag();
  if (!gtag || !googleAdsEnabled) return;
  const label = GOOGLE_ADS_CONVERSION_LABELS[conversionKey];
  if (!label) return;
  gtag("event", "conversion", {
    send_to: `${GOOGLE_ADS_CONVERSION_ID}/${label}`,
    ...params,
  });
}
