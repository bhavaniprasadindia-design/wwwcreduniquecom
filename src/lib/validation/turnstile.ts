/**
 * Cloudflare Turnstile — site key is public (safe to ship in client bundle).
 * Secret key lives in process.env.TURNSTILE_SECRET_KEY on the server only.
 */
export const TURNSTILE_SITE_KEY = "0x4AAAAAADS6769S7C1m3Su5";

const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export interface TurnstileVerifyResult {
  ok: boolean;
  error?: string;
  codes?: string[];
}

/**
 * Server-side: verify a Turnstile token with Cloudflare. Call before
 * accepting any form submission.
 */
export async function verifyTurnstileToken(
  token: string | undefined | null,
  remoteIp?: string | null,
): Promise<TurnstileVerifyResult> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) {
    console.error("[turnstile] TURNSTILE_SECRET_KEY is not configured");
    return { ok: false, error: "Bot check is misconfigured. Please try again later." };
  }
  if (!token || typeof token !== "string") {
    return { ok: false, error: "Please complete the security check and try again." };
  }

  const body = new URLSearchParams();
  body.set("secret", secret);
  body.set("response", token);
  if (remoteIp) body.set("remoteip", remoteIp);

  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    const res = await fetch(VERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      signal: ctrl.signal,
    });
    clearTimeout(timer);
    const data = (await res.json()) as {
      success?: boolean;
      "error-codes"?: string[];
    };
    if (data.success) return { ok: true };
    return {
      ok: false,
      codes: data["error-codes"],
      error: "Security check failed. Please refresh the page and try again.",
    };
  } catch (err) {
    console.error("[turnstile] verification request failed", err);
    return { ok: false, error: "Could not verify security check. Please try again." };
  }
}
