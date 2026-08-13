/**
 * Zoho CRM "who is this?" lookup for the WhatsApp advisor (server-only).
 *
 * Before Nithya's FIRST reply in a brand-new conversation we try to recognise
 * the visitor by phone number: Contacts first (long-standing relationships),
 * then Leads (ad / earlier enquiry). The result is turned into an INTERNAL
 * system note — the model is told how to pick a real first name out of the very
 * messy stored name fields, and is explicitly forbidden from speaking any
 * label / bank / company / city out loud.
 *
 * Reliability rules (this runs under WhatsApp campaign volume):
 * - Hard timeout (default 1.8s) per lookup; on timeout/error we return null and
 *   the conversation proceeds exactly as for an unknown visitor.
 * - No retries, no caching, no module-scoped mutable state — every request is
 *   fully independent, so one slow/failing lookup can never affect or delay
 *   another visitor's conversation.
 *
 * `.server.ts` filename → stripped from the client bundle by import protection.
 */

const CRM_GATEWAY = "https://connector-gateway.lovable.dev/zoho_crm";
const DEFAULT_TIMEOUT_MS = 1800;

export interface CrmMatch {
  kind: "contact" | "lead";
  /** Raw stored name text — messy on purpose; the model extracts the real first name. */
  rawName: string;
  contactType: string | null;
  email: string | null;
  /** Anything already on file about what they want (Leads only, best-effort). */
  interest: string | null;
}

interface ZohoRecord {
  Full_Name?: string | null;
  Last_Name?: string | null;
  First_Name?: string | null;
  Contact_Type?: string | null;
  Email?: string | null;
  Mobile?: string | null;
  Phone?: string | null;
  Lead_Source?: string | null;
  Description?: string | null;
  Designation?: string | null;
  Loan_Type?: string | null;
  Requirement?: string | null;
}

/** Last 10 digits of an Indian mobile number, or null if it doesn't look like one. */
export function normalizeIndianPhone(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const digits = raw.replace(/\D+/g, "");
  if (digits.length < 10) return null;
  const last10 = digits.slice(-10);
  if (!/^[6-9]\d{9}$/.test(last10)) return null;
  return last10;
}

async function searchModule(
  module: "Contacts" | "Leads",
  phone10: string,
  signal: AbortSignal,
): Promise<ZohoRecord | null> {
  const apiKey = process.env["LOVABLE_API_KEY"];
  const connectionApiKey = process.env["ZOHO_CRM_API_KEY"];
  if (!apiKey || !connectionApiKey) return null;

  const url = `${CRM_GATEWAY}/${module}/search?phone=${encodeURIComponent(phone10)}`;
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "X-Connection-Api-Key": connectionApiKey,
    },
    signal,
  });
  if (!res.ok) return null;
  const json = (await res.json()) as { data?: ZohoRecord[] };
  const rows = Array.isArray(json.data) ? json.data : [];
  // Prefer a record whose stored mobile/phone really ends with these 10 digits.
  const match =
    rows.find(
      (r) =>
        normalizeIndianPhone(r.Mobile ?? null) === phone10 ||
        normalizeIndianPhone(r.Phone ?? null) === phone10,
    ) ?? rows[0];
  return match ?? null;
}

function toMatch(kind: "contact" | "lead", rec: ZohoRecord): CrmMatch | null {
  const rawName = (rec.Full_Name || rec.Last_Name || rec.First_Name || "").trim();
  if (!rawName) return null;
  const interest =
    (rec.Loan_Type || rec.Requirement || rec.Description || rec.Lead_Source || "")?.trim() || null;
  return {
    kind,
    rawName,
    contactType: (rec.Contact_Type || null)?.trim() || null,
    email: (rec.Email || null)?.trim() || null,
    interest,
  };
}

/**
 * Look the visitor up by phone: Contacts, then Leads. Never throws; returns
 * null on no match, a timeout, or any error.
 */
export async function lookupCrmByPhone(
  phone: string | null | undefined,
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<CrmMatch | null> {
  const phone10 = normalizeIndianPhone(phone);
  if (!phone10) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const contact = await searchModule("Contacts", phone10, controller.signal);
    if (contact) return toMatch("contact", contact);
    const lead = await searchModule("Leads", phone10, controller.signal);
    if (lead) return toMatch("lead", lead);
    return null;
  } catch (err) {
    if ((err as Error)?.name !== "AbortError") {
      console.error("[chat/crm] lookup failed", err);
    }
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Turn a CRM match into an internal system note for the model. Nothing here is
 * ever spoken verbatim — the greeting stays "Hi [first name] sir/madam" or
 * "Hi dear [first name]" for ambiguous names.
 */
export function buildCrmContextNote(match: CrmMatch): string {
  const lines: string[] = [
    "INTERNAL CONTEXT — never quote or read any of this out loud, and never mention that you looked anything up.",
    match.kind === "contact"
      ? "This person is an EXISTING CredUnique contact (a long-standing relationship)."
      : "This person is an existing enquiry already on file (came in earlier, e.g. from an ad).",
    `Stored name text: "${match.rawName}".`,
    'This stored name text is messy and inconsistently formatted — it can mix a bank or company name, a label, a designation and a city together with the real person\'s name, and the real name is sometimes at the END (e.g. "Aditya Birl BIL Hyd SM Hareesh" → the person is "Hareesh"; "Akhil Reddy Cholamandalam SM Karimnagar" → the person is "Akhil"). Work out the real personal FIRST NAME using judgement — do not naively take the first word. If you cannot identify a real personal name with confidence, do NOT guess: greet warmly with NO name and NO "sir"/"madam" at all.',
    'When you are confident of the first name: if the name clearly signals gender (e.g. "Arun", "Priya"), greet with exactly "Hi [first name] sir" or "Hi [first name] madam". If the name is ambiguous or gives no clear gender signal (e.g. "Test", "Alex", "Riley"), do NOT guess sir/madam — use "Hi dear [first name]" instead. Nothing appended: no company, bank, label, designation or city, ever. Never use a bare "sir" or "madam" without the name attached.',
  ];

  if (match.contactType) {
    lines.push(
      `Internal contact type (NEVER say it out loud): "${match.contactType}". Use it only to shape your tone.`,
    );
    if (/bank|\bsm\b/i.test(match.contactType)) {
      lines.push(
        "This is a bank-relationship contact, not a loan applicant. Greet familiarly; if it fits naturally you may ask whether they are still with the same bank or have moved. If they mention a new bank, product or policy detail, treat it as useful business information rather than a loan enquiry.",
      );
    } else {
      lines.push(
        "Treat them as a warm, known person: greet familiarly, don't re-ask anything already known, and get straight to how you can help today.",
      );
    }
  }

  if (match.email) {
    lines.push(`Email already on file: ${match.email} — do NOT ask for their email again.`);
  }
  if (match.interest) {
    lines.push(`Already on file about their interest: ${match.interest} — don't re-ask it.`);
  }
  lines.push(
    "Their phone number is already known — never ask for it. Their name is known too, so don't ask for it.",
  );

  return lines.join("\n");
}
