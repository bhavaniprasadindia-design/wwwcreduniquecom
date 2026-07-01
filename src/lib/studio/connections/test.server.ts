/**
 * Connection tests — Publer-backed verification.
 *
 * Publishing runs through Publer, so a "test" no longer validates per-platform
 * secrets. Instead it confirms that (1) the shared Publer credentials resolve
 * and (2) the requested network's account is actually connected inside the
 * Publer workspace. On success it returns the connected account name.
 *
 * Server-only.
 */
import { PROVIDER_MAP, type WizardPlatform } from "./platforms";

export interface TestResult {
  ok: boolean;
  /** Connected account name/handle to display (from Publer). */
  identity?: string | null;
  /** Kept for API compatibility; Publer manages tokens so this is always null. */
  expiresAt?: string | null;
  /** Human-readable error with a hint on how to fix it. */
  error?: string;
}

/**
 * Verify a platform is connected in Publer. `creds` is ignored (kept for the
 * existing call signature) because Publer holds all platform credentials.
 */
export async function testConnection(
  platform: WizardPlatform,
  _creds?: Record<string, string>,
): Promise<TestResult> {
  const provider = PROVIDER_MAP[platform];
  if (!provider) return { ok: false, error: "Unknown platform." };

  try {
    const { isPublerConfigured, listAccounts } = await import(
      "@/lib/studio/publishers/publer.server"
    );

    if (!isPublerConfigured()) {
      return {
        ok: false,
        error:
          "Publer isn't set up yet. Add PUBLER_API_KEY and PUBLER_WORKSPACE_ID in Settings → Publer, then verify again.",
      };
    }

    const accounts = await listAccounts(true);
    const match = accounts.find((a) => a.provider === provider);
    if (!match) {
      return {
        ok: false,
        error: `No ${provider} account is connected in Publer yet. Connect it inside Publer → Accounts, then click Verify.`,
      };
    }

    return { ok: true, identity: match.name ?? provider, expiresAt: null };
  } catch (e) {
    return {
      ok: false,
      error: (e as Error).message || "The connection check failed unexpectedly.",
    };
  }
}
