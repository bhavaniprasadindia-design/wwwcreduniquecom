// Maps a lead row's source_page + notes to a human-readable loan product
// label used in customer + internal notification emails.

export const KNOWN_PRODUCTS = [
  "Personal Loan",
  "Business Loan",
  "Home Loan",
  "Professional Loan",
  "Loan Against Property",
  "Working Capital",
  "Balance Transfer & Top-Up",
  "Business Banking Solutions",
  "Credit Resolution",
  "Loan Restructuring",
  "Mortgage Loan",
] as const;

const FALLBACK = "General Enquiry";

// slug/keyword → canonical product label
const SLUG_MAP: Array<{ match: RegExp; label: string }> = [
  { match: /\b(personal[-_ ]?loan)s?\b/i, label: "Personal Loan" },
  { match: /\b(msme|business[-_ ]?loan)s?\b/i, label: "Business Loan" },
  { match: /\b(home[-_ ]?loan)s?\b/i, label: "Home Loan" },
  { match: /\b(professional[-_ ]?loan)s?\b/i, label: "Professional Loan" },
  { match: /\b(lap|loan[-_ ]?against[-_ ]?property)\b/i, label: "Loan Against Property" },
  { match: /\b(working[-_ ]?capital)\b/i, label: "Working Capital" },
  { match: /\b(balance[-_ ]?transfer|top[-_ ]?up|bt[-_ ]?topup)\b/i, label: "Balance Transfer & Top-Up" },
  { match: /\b(business[-_ ]?banking)\b/i, label: "Business Banking Solutions" },
  { match: /\b(credit[-_ ]?resolution|credit[-_ ]?advisory|funding[-_ ]?readiness)\b/i, label: "Credit Resolution" },
];

function matchKeyword(text: string): string | null {
  for (const { match, label } of SLUG_MAP) {
    if (match.test(text)) return label;
  }
  return null;
}

export function resolveProductLabel(lead: {
  source_page?: string | null;
  notes?: string | null;
}): string {
  const source = (lead.source_page ?? "").trim();
  const notes = (lead.notes ?? "").trim();

  // Direct Meta Lead Ads sources.
  if (source === "meta_msme") return "MSME / Business Loan";
  if (source === "meta_personal_loan") return "Personal Loan";
  if (source === "meta_restructuring") return "Loan Restructuring";
  if (source === "meta_doctors_unsecured") return "Doctors Unsecured Business Loan";
  if (source === "meta_business_owners_unsecured") return "Business Owners Unsecured Loan";
  if (source === "meta_partners_referral") return "Partner Referral";
  if (source === "meta_home_loan") return "Home Loan";
  if (source === "meta_mortgage_loan") return "Mortgage Loan";

  // Prefixed sources: contact:<slug>, ads:<slug>, credit-resolution:<ref>, etc.
  const colonIdx = source.indexOf(":");
  if (colonIdx >= 0) {
    const prefix = source.slice(0, colonIdx);
    const suffix = source.slice(colonIdx + 1);

    if (prefix === "credit-resolution") return "Credit Resolution";

    const fromSuffix = matchKeyword(suffix);
    if (fromSuffix) return fromSuffix;
  }

  // Chat advisor and other flat sources — infer from notes.
  if (notes) {
    const fromNotes = matchKeyword(notes);
    if (fromNotes) return fromNotes;
  }

  // Bare source without colon — try keyword matching on the source itself.
  if (source) {
    const fromSource = matchKeyword(source);
    if (fromSource) return fromSource;
  }

  return FALLBACK;
}
