import {
  parsePhoneNumberFromString,
  AsYouType,
  type CountryCode,
} from "libphonenumber-js";

export const DEFAULT_COUNTRY: CountryCode = "IN";

/**
 * Strip everything except digits.
 */
export function digitsOnly(input: string): string {
  return input.replace(/\D/g, "");
}

/**
 * Format the raw national input as the user types, e.g. "9949462001" -> "99494 62001".
 * Only allows up to 10 national digits for India.
 */
export function formatNationalAsYouType(raw: string): string {
  const digits = digitsOnly(raw).slice(0, 10);
  if (!digits) return "";
  const formatter = new AsYouType(DEFAULT_COUNTRY);
  // AsYouType for "IN" produces "99494 62001" national format.
  return formatter.input(digits) || digits;
}

/**
 * Detect obviously fake patterns that libphonenumber can't reject on its own:
 *  - all-same digit (9999999999)
 *  - simple sequential ascending/descending (1234567890, 9876543210)
 *  - 7+ consecutive same digit anywhere (6666666669, 9888888888)
 *  - fewer than 4 unique digits (low entropy, e.g. 6969696969, 7878787878)
 */
function isFakePattern(digits: string): boolean {
  if (/^(\d)\1+$/.test(digits)) return true;
  const ascending = "01234567890123456789";
  const descending = "98765432109876543210";
  if (ascending.includes(digits) || descending.includes(digits)) return true;
  if (/(\d)\1{6,}/.test(digits)) return true; // 7+ same digit in a row
  const unique = new Set(digits.split("")).size;
  if (unique < 4) return true;
  return false;
}

export interface PhoneValidationResult {
  ok: boolean;
  /** E.164 format, e.g. +919949462001 */
  e164?: string;
  /** National pretty format, e.g. "99494 62001" */
  national?: string;
  error?: string;
}

/**
 * Validate an India-locked mobile number. Input is the national portion
 * (with or without spaces). Country code is always +91.
 */
export function validateIndianMobile(input: string): PhoneValidationResult {
  const trimmed = input.trim();
  if (!trimmed) {
    return { ok: false, error: "Please enter your contact number" };
  }
  const digits = digitsOnly(trimmed);
  if (digits.length === 0) {
    return { ok: false, error: "Please enter your contact number" };
  }
  if (digits.length < 10) {
    return { ok: false, error: "Mobile number must be 10 digits" };
  }
  if (digits.length > 10) {
    return { ok: false, error: "Mobile number must be exactly 10 digits" };
  }
  if (!/^[6-9]/.test(digits)) {
    return { ok: false, error: "Indian mobile numbers start with 6, 7, 8, or 9" };
  }
  if (isFakePattern(digits)) {
    return { ok: false, error: "Please enter a real mobile number" };
  }

  const parsed = parsePhoneNumberFromString(digits, DEFAULT_COUNTRY);
  if (!parsed || !parsed.isValid()) {
    return { ok: false, error: "Please enter a valid Indian mobile number" };
  }
  if (parsed.getType() && parsed.getType() !== "MOBILE" && parsed.getType() !== "FIXED_LINE_OR_MOBILE") {
    return { ok: false, error: "Please enter a mobile number (not a landline)" };
  }

  return {
    ok: true,
    e164: parsed.number, // +919949462001
    national: parsed.formatNational(), // "99494 62001"
  };
}

/**
 * Server-side: accept any of these and normalize to E.164:
 *  - "9949462001"
 *  - "+91 99494 62001"
 *  - "919949462001"
 */
export function validateIndianMobileServer(input: string): PhoneValidationResult {
  const trimmed = input.trim();
  if (!trimmed) return { ok: false, error: "Contact number required" };
  let digits = digitsOnly(trimmed);
  if (digits.length === 12 && digits.startsWith("91")) {
    digits = digits.slice(2);
  } else if (digits.length === 13 && digits.startsWith("091")) {
    digits = digits.slice(3);
  }
  return validateIndianMobile(digits);
}
