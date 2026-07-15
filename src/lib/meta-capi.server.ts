// Meta Conversions API — server-side event sender.
// Runs ONLY in server functions / server routes. The access token is read
// from process.env.META_CONVERSIONS_API_TOKEN inside the handler and is
// never exposed to client code.

import { createHash } from "crypto";
import { META_PIXEL_ID } from "./meta-pixel";

const GRAPH_API_VERSION = "v21.0";
const CAPI_URL = `https://graph.facebook.com/${GRAPH_API_VERSION}/${META_PIXEL_ID}/events`;

export type CapiEventName =
  | "Lead"
  | "Contact"
  | "CompleteRegistration"
  | "SubmitApplication"
  | "PageView";

export interface CapiUserData {
  email?: string | null;
  phone?: string | null; // E.164 or digits
  firstName?: string | null;
  lastName?: string | null;
  externalId?: string | null;
  clientIpAddress?: string | null;
  clientUserAgent?: string | null;
  fbp?: string | null;
  fbc?: string | null;
}

export interface CapiEventInput {
  eventName: CapiEventName;
  eventId?: string | null;
  eventSourceUrl?: string | null;
  eventTime?: number; // seconds since epoch
  userData: CapiUserData;
  customData?: Record<string, unknown>;
  actionSource?: "website" | "email" | "app" | "phone_call" | "chat" | "physical_store" | "system_generated" | "other";
}

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function normalizePhone(phone: string): string {
  // Meta expects digits only, country code included, no leading + or spaces.
  return phone.replace(/[^\d]/g, "");
}

function normalizeName(name: string): string {
  return name.trim().toLowerCase();
}

function hashIfPresent(value: string | null | undefined, normalizer: (v: string) => string): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  return sha256(normalizer(trimmed));
}

function buildUserDataPayload(u: CapiUserData): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const em = hashIfPresent(u.email, normalizeEmail);
  const ph = hashIfPresent(u.phone, normalizePhone);
  const fn = hashIfPresent(u.firstName, normalizeName);
  const ln = hashIfPresent(u.lastName, normalizeName);
  const external = hashIfPresent(u.externalId, (v) => v.trim().toLowerCase());
  if (em) out.em = [em];
  if (ph) out.ph = [ph];
  if (fn) out.fn = [fn];
  if (ln) out.ln = [ln];
  if (external) out.external_id = [external];
  if (u.clientIpAddress) out.client_ip_address = u.clientIpAddress;
  if (u.clientUserAgent) out.client_user_agent = u.clientUserAgent;
  if (u.fbp) out.fbp = u.fbp;
  if (u.fbc) out.fbc = u.fbc;
  return out;
}

/**
 * Extract client IP, User-Agent, and fbp/fbc cookies from an incoming request.
 * Safe to call from any server route/function that has the Request object.
 */
export function extractClientSignals(request: Request): {
  clientIpAddress: string | null;
  clientUserAgent: string | null;
  fbp: string | null;
  fbc: string | null;
} {
  const h = request.headers;
  const ip =
    h.get("cf-connecting-ip") ??
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    h.get("x-real-ip") ??
    null;
  const ua = h.get("user-agent");
  const cookieHeader = h.get("cookie") ?? "";
  const cookies: Record<string, string> = {};
  cookieHeader.split(";").forEach((part) => {
    const idx = part.indexOf("=");
    if (idx === -1) return;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) cookies[k] = decodeURIComponent(v);
  });
  return {
    clientIpAddress: ip,
    clientUserAgent: ua,
    fbp: cookies._fbp ?? null,
    fbc: cookies._fbc ?? null,
  };
}

/**
 * Send a single Meta CAPI event. Returns { ok, status } — never throws.
 * Failures are logged but MUST NOT bubble up to user-facing flows.
 */
export async function sendCapiEvent(input: CapiEventInput): Promise<{ ok: boolean; status: number }> {
  const token = process.env.META_CONVERSIONS_API_TOKEN;
  if (!token) {
    console.warn("[meta-capi] META_CONVERSIONS_API_TOKEN not set — skipping event");
    return { ok: false, status: 0 };
  }

  const event = {
    event_name: input.eventName,
    event_time: input.eventTime ?? Math.floor(Date.now() / 1000),
    action_source: input.actionSource ?? "website",
    event_source_url: input.eventSourceUrl ?? undefined,
    event_id: input.eventId ?? undefined,
    user_data: buildUserDataPayload(input.userData),
    custom_data: input.customData && Object.keys(input.customData).length > 0 ? input.customData : undefined,
  };

  const body = JSON.stringify({ data: [event] });

  try {
    const res = await fetch(`${CAPI_URL}?access_token=${encodeURIComponent(token)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      console.error(`[meta-capi] ${input.eventName} failed: ${res.status} ${text.slice(0, 500)}`);
      return { ok: false, status: res.status };
    }
    return { ok: true, status: res.status };
  } catch (err) {
    console.error("[meta-capi] request threw", err);
    return { ok: false, status: 0 };
  }
}

/** Split a full name into { firstName, lastName } for CAPI user_data. */
export function splitFullName(fullName: string | null | undefined): { firstName: string | null; lastName: string | null } {
  if (!fullName) return { firstName: null, lastName: null };
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 0) return { firstName: null, lastName: null };
  if (parts.length === 1) return { firstName: parts[0], lastName: null };
  return { firstName: parts[0], lastName: parts.slice(1).join(" ") };
}
