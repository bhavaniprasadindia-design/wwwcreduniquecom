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

  const lettersOnly = trimmed.replace(/[^\p{L}]/gu, "").toLowerCase();
  if (lettersOnly.length < 2) {
    return { ok: false, error: "Please enter your full name" };
  }

  // Reject 4+ same letter in a row (e.g. "Hhhhhhh", "Aaaaa Bbbb")
  if (/(\p{L})\1{3,}/u.test(lettersOnly)) {
    return { ok: false, error: "Please enter your real name" };
  }

  // Reject all-same-letter
  if (/^(\p{L})\1+$/u.test(lettersOnly)) {
    return { ok: false, error: "Please enter your real name" };
  }

  // Require at least 2 unique letters
  const uniqueLetters = new Set(lettersOnly.split("")).size;
  if (uniqueLetters < 2) {
    return { ok: false, error: "Please enter your real name" };
  }

  // Require at least one vowel-like character (covers most languages)
  if (!/[aeiouyаеиоуыэюяäëïöüáéíóúàèìòùâêîôûãõñ]/i.test(lettersOnly)) {
    return { ok: false, error: "Please enter your real name" };
  }

  return { ok: true, normalized: trimmed };
}
