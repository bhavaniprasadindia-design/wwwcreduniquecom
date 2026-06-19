// Google Analytics 4 (GA4) — frontend only.
// The base gtag.js loader is injected in src/routes/__root.tsx; this module
// provides typed, SSR-safe helpers for page_view and generate_lead events.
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
