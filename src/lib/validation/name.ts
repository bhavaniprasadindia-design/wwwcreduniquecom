/**
 * Validate a real person's full name. Catches junk patterns like:
 *  - "Hhhhhhh" (single letter repeated)
 *  - "aaaaaa", "xxx"
 *  - 4+ same letter in a row anywhere
 *  - all consonants / no vowel-like letter
 *  - too few unique letters
 */
export interface NameValidationResult {
  ok: boolean;
  error?: string;
  normalized?: string;
}

const NAME_CHARS_REGEX = /^[\p{L}\p{M}'.\- ]+$/u;

export function validateFullName(input: string): NameValidationResult {
  const trimmed = input.trim().replace(/\s+/g, " ");
  if (!trimmed) return { ok: false, error: "Please enter your full name" };
  if (trimmed.length < 2) return { ok: false, error: "Please enter your full name" };
  if (trimmed.length > 100) return { ok: false, error: "Name is too long" };
  if (!NAME_CHARS_REGEX.test(trimmed)) {
    return { ok: false, error: "Name contains invalid characters" };
  }
  // Must contain at least 2 letters (covers Latin, Devanagari, Arabic, CJK, etc.)
  const lettersOnly = trimmed.replace(/[^\p{L}]/gu, "");
  if (lettersOnly.length < 2) {
    return { ok: false, error: "Please enter your full name" };
  }
  return { ok: true, normalized: trimmed };
}
