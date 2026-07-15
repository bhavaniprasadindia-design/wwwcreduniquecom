/**
 * Shared place-name list used to strip location leaks from ALL generated
 * marketing content (on-image headlines/support, captions, hashtags, SEO
 * keywords, alt text, titles, Pinterest fields, etc.).
 *
 * Policy: no city / neighborhood / locality / district / state names anywhere
 * in generated marketing content. The single locked exception is the address
 * field in the contact stack, which is rendered separately — not via any of
 * the sanitizers below.
 */

/** All Hyderabad-area + Telangana/AP region place names to strip on output. */
export const PLACE_NAMES: string[] = [
  // Cities / metros
  "Hyderabad",
  "Secunderabad",
  // Neighborhoods / localities
  "Jubilee Hills",
  "Banjara Hills",
  "HITEC City",
  "Hitech City",
  "Gachibowli",
  "Madhapur",
  "Kondapur",
  "Ameerpet",
  "Kukatpally",
  "Begumpet",
  "Somajiguda",
  "Punjagutta",
  "Himayatnagar",
  "Abids",
  "Charminar",
  "Uppal",
  "LB Nagar",
  "Miyapur",
  "Financial District",
  "Nanakramguda",
  "Kokapet",
  "Manikonda",
  "Nizampet",
  "Dilsukhnagar",
  "Malakpet",
  "Tolichowki",
  "Shamshabad",
  // Districts / surrounding areas
  "Sangareddy",
  "Ranga Reddy",
  "Rangareddy",
  "Medchal",
  // States
  "Telangana",
  "Andhra Pradesh",
  // Other Telangana cities
  "Warangal",
  "Karimnagar",
  "Nizamabad",
  "Khammam",
  "Nalgonda",
  "Adilabad",
  "Suryapet",
  "Siddipet",
  "Vikarabad",
  "Mahbubnagar",
  "Nagarkurnool",
];

/** Escape regex metacharacters in a literal string. */
function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Word-boundary /gi regex matching any PLACE_NAMES token. Use for prose
 * (headlines, captions, alt text, titles, descriptions) where word
 * boundaries matter. Do NOT use this for hashtags or compound tokens — use
 * {@link containsPlaceSubstring} instead.
 */
export const PLACE_RE = new RegExp(
  `\\b(?:${PLACE_NAMES.map(escapeRegex).join("|")})\\b`,
  "gi",
);

/** Case-insensitive lowercase list for cheap substring checks. */
const PLACE_NAMES_LC = PLACE_NAMES.map((n) => n.toLowerCase());

/**
 * Case-insensitive SUBSTRING match — catches compound tokens like
 * "HyderabadRealEstate", "#Madhapur", "TelanganaBusiness" where word
 * boundaries would miss. Use this for hashtags, SEO keywords, and any
 * concatenated identifier.
 */
export function containsPlaceSubstring(text: string): boolean {
  const t = text.toLowerCase();
  return PLACE_NAMES_LC.some((p) => t.includes(p.toLowerCase()));
}

/** True when the text contains any known place name (word-boundary match). */
export function isLocationText(text: string): boolean {
  if (typeof text !== "string" || !text) return false;
  PLACE_RE.lastIndex = 0;
  const hit = PLACE_RE.test(text);
  PLACE_RE.lastIndex = 0;
  return hit;
}

/**
 * Strip all place-name occurrences from prose. Collapses stray punctuation
 * left behind by the removal. Returns undefined when the result is too
 * short, empty, or ends with a dangling preposition — callers should then
 * fall back to their safe brand-derived default rather than shipping a
 * broken sentence.
 */
const DANGLING_TAIL_RE =
  /\b(?:in|at|for|from|near|around|of|to|the|our|your|serving)\s*[,–—-]?\s*$/i;

export function stripPlaceNames(
  text: unknown,
  opts: { minLen?: number } = {},
): string | undefined {
  if (typeof text !== "string") return undefined;
  const minLen = opts.minLen ?? 8;
  if (!isLocationText(text)) return text;
  const stripped = text
    .replace(PLACE_RE, "")
    .replace(/\s*,\s*,+/g, ", ")
    .replace(/\s+[,–—-]\s*(?=[,.!?]|$)/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^[,\s–—-]+|[,\s–—-]+$/g, "")
    .trim();
  if (stripped.length < minLen) return undefined;
  if (DANGLING_TAIL_RE.test(stripped)) return undefined;
  return stripped;
}
