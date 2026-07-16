/**
 * Connection tests.
 *
 * The previous cross-posting engine integration was removed; a replacement is
 * planned. Until then every platform verification returns a friendly
 * "publishing engine not connected" result so the UI stays coherent.
 *
 * Server-only.
 */
import { PROVIDER_MAP, type WizardPlatform } from "./platforms";

export interface TestResult {
  ok: boolean;
  identity?: string | null;
  expiresAt?: string | null;
  error?: string;
}

export async function testConnection(
  platform: WizardPlatform,
  _creds?: Record<string, string>,
): Promise<TestResult> {
  if (!PROVIDER_MAP[platform]) return { ok: false, error: "Unknown platform." };
  return {
    ok: false,
    error:
      "No publishing engine is connected yet. Automatic publishing will return once a new engine is wired up.",
  };
}
