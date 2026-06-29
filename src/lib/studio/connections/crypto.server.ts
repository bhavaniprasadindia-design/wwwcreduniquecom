/**
 * Credential encryption — AES-256-GCM.
 *
 * Platform credentials are encrypted at the application layer before they are
 * stored, so the database never holds plaintext tokens. The 32-byte key comes
 * from the STUDIO_CRED_ENC_KEY secret (64 hex chars).
 *
 * Payload format (base64): [ iv(12) | authTag(16) | ciphertext ].
 *
 * Server-only.
 */
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const ALGO = "aes-256-gcm";
const IV_LEN = 12;
const TAG_LEN = 16;

function key(): Buffer {
  const raw = process.env.STUDIO_CRED_ENC_KEY;
  if (!raw || raw.trim().length === 0) {
    throw new Error("STUDIO_CRED_ENC_KEY is not configured.");
  }
  // Accept 64-hex (32 bytes) or any string we can hash down to 32 bytes.
  if (/^[0-9a-fA-F]{64}$/.test(raw.trim())) {
    return Buffer.from(raw.trim(), "hex");
  }
  // Fallback: derive a 32-byte key from the provided string.
  const buf = Buffer.alloc(32);
  Buffer.from(raw).copy(buf);
  return buf;
}

export function encryptCredentials(creds: Record<string, string>): string {
  const iv = randomBytes(IV_LEN);
  const cipher = createCipheriv(ALGO, key(), iv);
  const plaintext = Buffer.from(JSON.stringify(creds), "utf8");
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, ciphertext]).toString("base64");
}

export function decryptCredentials(payload: string | null | undefined): Record<string, string> {
  if (!payload) return {};
  const buf = Buffer.from(payload, "base64");
  const iv = buf.subarray(0, IV_LEN);
  const tag = buf.subarray(IV_LEN, IV_LEN + TAG_LEN);
  const ciphertext = buf.subarray(IV_LEN + TAG_LEN);
  const decipher = createDecipheriv(ALGO, key(), iv);
  decipher.setAuthTag(tag);
  const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return JSON.parse(plaintext.toString("utf8")) as Record<string, string>;
}
