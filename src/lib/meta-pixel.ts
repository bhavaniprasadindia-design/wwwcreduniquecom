// Meta (Facebook) Pixel — frontend only.
// No Conversions API, no access tokens, no server-side integration here.
// The base pixel is initialised in src/routes/__root.tsx; this module
// provides typed, SSR-safe helpers for PageView and Lead events.

export const META_PIXEL_ID = "1538090254454846";

// Standard Meta Pixel base snippet. Initialises the pixel WITHOUT firing the
// first PageView — PageView is fired by the route-change tracker so that SPA
// navigations are counted and the initial load is not double-counted.
export const META_PIXEL_BASE_SNIPPET = `!function(f,b,e,v,n,t,s)
{if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};
if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];
s.parentNode.insertBefore(t,s)}(window, document,'script',
'https://connect.facebook.net/en_US/fbevents.js');
fbq('init', '${META_PIXEL_ID}');`;

type FbqFn = (
  command: string,
  eventName?: string,
  params?: Record<string, unknown>,
  options?: { eventID?: string },
) => void;

declare global {
  interface Window {
    fbq?: FbqFn;
  }
}

function getFbq(): FbqFn | null {
  if (typeof window === "undefined") return null;
  return typeof window.fbq === "function" ? window.fbq : null;
}

/** Generate a unique event_id for deduplication / future Conversions API. */
export function generateEventId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `evt_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
}

/** Fire a standard PageView event. Safe to call on every route change. */
export function trackPageView(): void {
  const fbq = getFbq();
  if (!fbq) return;
  fbq("track", "PageView");
}

/**
 * Fire a standard Lead event with a unique event_id.
 * The same event_id should be stored with the submission record so a future
 * Conversions API implementation can deduplicate browser + server events.
 */
export function trackLead(
  eventId: string,
  params: Record<string, unknown> = {},
): void {
  const fbq = getFbq();
  if (!fbq) return;
  fbq("track", "Lead", params, { eventID: eventId });
}

/**
 * Fire a standard Contact event — used when a visitor taps a call / WhatsApp
 * action (a high-intent, phone-first signal that isn't a form submission).
 */
export function trackContact(params: Record<string, unknown> = {}): void {
  const fbq = getFbq();
  if (!fbq) return;
  fbq("track", "Contact", params);
}
