import { isDisposableEmail } from "./disposable-email-domains";

// Strict email syntax: at least one char, @, domain with a dot, TLD 2+ chars.
const EMAIL_REGEX = /^[A-Za-z0-9._%+\-]+@[A-Za-z0-9](?:[A-Za-z0-9\-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9\-]{0,61}[A-Za-z0-9])?)+$/;

export interface EmailSyntaxResult {
  ok: boolean;
  error?: string;
  normalized?: string;
  domain?: string;
}

export function validateEmailSyntax(input: string): EmailSyntaxResult {
  const trimmed = input.trim();
  if (!trimmed) return { ok: false, error: "Please enter your email" };
  if (trimmed.length > 255) return { ok: false, error: "Email is too long" };
  if (!EMAIL_REGEX.test(trimmed)) {
    return { ok: false, error: "Please enter a valid email address" };
  }
  const normalized = trimmed.toLowerCase();
  const domain = normalized.slice(normalized.lastIndexOf("@") + 1);

  // Catch obvious junk TLDs / single-letter TLDs (regex already requires 2+).
  // Reject domains where the last label is all numbers (e.g. foo@bar.123).
  const labels = domain.split(".");
  const tld = labels[labels.length - 1];
  if (!/^[a-z]{2,}$/.test(tld)) {
    return { ok: false, error: "Please enter a valid email address" };
  }

  if (isDisposableEmail(normalized)) {
    return {
      ok: false,
      error: "Disposable email addresses are not accepted. Please use a real email.",
    };
  }

  return { ok: true, normalized, domain };
}

/**
 * Server-side: verify the domain has MX (or A) records via Cloudflare
 * DNS-over-HTTPS. This catches fake domains like "@qqq.com" that have
 * valid syntax but no mail infrastructure.
 *
 * Returns { ok: true } if the domain can plausibly receive mail.
 * Returns { ok: false } if no MX/A records exist or DNS fails definitively.
 * On transient errors (timeout, network), returns ok: true to avoid
 * blocking legitimate users when DNS is flaky.
 */
export async function verifyEmailDomainMx(domain: string): Promise<{ ok: boolean; error?: string }> {
  const lookup = async (type: "MX" | "A"): Promise<boolean | null> => {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 3500);
      const res = await fetch(
        `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(domain)}&type=${type}`,
        {
          headers: { Accept: "application/dns-json" },
          signal: ctrl.signal,
        },
      );
      clearTimeout(timer);
      if (!res.ok) return null; // transient
      const data = (await res.json()) as { Status?: number; Answer?: unknown[] };
      // Status 0 = NOERROR, 3 = NXDOMAIN
      if (data.Status === 3) return false;
      if (data.Status !== 0) return null;
      return Array.isArray(data.Answer) && data.Answer.length > 0;
    } catch {
      return null; // transient
    }
  };

  const mx = await lookup("MX");
  if (mx === true) return { ok: true };
  if (mx === false) {
    // NXDOMAIN — domain literally does not exist. Try A as final sanity check.
    const a = await lookup("A");
    if (a === false || a === null) {
      return { ok: false, error: "This email domain does not exist. Please check the spelling." };
    }
  }
  // mx is null or empty answer — fall back to A record to confirm domain exists.
  const a = await lookup("A");
  if (a === false) {
    return { ok: false, error: "This email domain does not exist. Please check the spelling." };
  }
  if (a === null && mx === null) {
    // Both calls failed transiently. Don't block the user.
    return { ok: true };
  }
  if (a === true && mx !== true) {
    // Domain exists but no MX. RFC says A record is implicit MX, accept it.
    return { ok: true };
  }
  return { ok: true };
}
