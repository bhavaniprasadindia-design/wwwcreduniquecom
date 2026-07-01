/**
 * Platform connection server functions — the secure backend for the guided
 * onboarding wizard.
 *
 * All functions are admin-only. Credentials are validated, encrypted, stored,
 * and live-tested entirely on the server; the browser only ever sees safe
 * status metadata (never the credential values).
 *
 * The heavy server-only modules (store/test/crypto, which import the service
 * role client) are imported lazily inside handlers so they never leak into the
 * client bundle.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  PLATFORM_WIZARDS,
  WIZARD_ORDER,
  type ConnectionStatus,
  type WizardPlatform,
} from "@/lib/studio/connections/platforms";

const PlatformInput = z.object({
  platform: z.enum(WIZARD_ORDER as [WizardPlatform, ...WizardPlatform[]]),
});

const SaveInput = z.object({
  platform: z.enum(WIZARD_ORDER as [WizardPlatform, ...WizardPlatform[]]),
  // Publer holds all platform credentials, so nothing is collected here anymore.
  credentials: z.record(z.string(), z.string()).optional().default({}),
});

const AutoInput = z.object({
  platform: z.enum(WIZARD_ORDER as [WizardPlatform, ...WizardPlatform[]]),
  enabled: z.boolean(),
});

async function assertAdmin(
  supabase: typeof import("@/integrations/supabase/client").supabase,
  userId: string,
) {
  const { data: isAdmin, error } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (error) throw new Error(error.message);
  if (!isAdmin) throw new Error("Forbidden: admin role required.");
}

/** Status of every platform connection (safe metadata only — no secrets). */
export const listPlatformConnections = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<ConnectionStatus[]> => {
    await assertAdmin(context.supabase, context.userId);
    const { getAllRows } = await import("@/lib/studio/connections/store.server");
    const { PROVIDER_MAP } = await import("@/lib/studio/connections/platforms");
    const { isPublerConfigured, listAccounts } = await import(
      "@/lib/studio/publishers/publer.server"
    );

    const rows = await getAllRows();
    const byPlatform = new Map(rows.map((r) => [r.platform, r]));

    // Publishing goes through Publer — a platform is "connected" when its
    // account exists in the Publer workspace, regardless of any stored row.
    const publerReady = isPublerConfigured();
    let accountsByProvider = new Map<string, { name?: string }>();
    if (publerReady) {
      try {
        const accounts = await listAccounts(true);
        accountsByProvider = new Map(accounts.map((a) => [a.provider, a]));
      } catch {
        /* discovery failure is surfaced per-platform below */
      }
    }

    return WIZARD_ORDER.map((platform) => {
      const cfg = PLATFORM_WIZARDS[platform];
      const row = byPlatform.get(platform);
      const provider = PROVIDER_MAP[platform];
      const account = accountsByProvider.get(provider);
      const connected = publerReady && !!account;

      // Default auto-publish ON once connected, unless the owner paused it.
      const autoPublish = row ? row.auto_publish : connected;

      let status: string;
      let lastError: string | null = row?.last_error ?? null;
      if (connected) {
        status = "connected";
        lastError = null;
      } else if (!publerReady) {
        status = "disconnected";
      } else {
        status = "error";
        lastError = `No ${provider} account connected in Publer yet.`;
      }

      return {
        platform,
        label: cfg.label,
        status,
        connected,
        autoPublish,
        identity: account?.name ?? row?.identity ?? null,
        fieldsPresent: row?.field_names ?? [],
        lastTestedAt: row?.last_tested_at ?? null,
        tokenExpiresAt: null,
        lastError,
      } satisfies ConnectionStatus;
    });
  });

/** Verify the platform is connected in Publer and (on success) enable auto-publish. */
export const saveAndTestConnection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => SaveInput.parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);

    const platform = data.platform as WizardPlatform;

    const { testConnection } = await import("@/lib/studio/connections/test.server");
    const { upsertConnection } = await import("@/lib/studio/connections/store.server");

    // Publer holds the credentials — verification just checks the account exists.
    const result = await testConnection(platform);
    const now = new Date().toISOString();

    if (!result.ok) {
      await upsertConnection(platform, {
        status: "error",
        last_tested_at: now,
        last_error: result.error ?? "Verification failed.",
        token_expires_at: null,
      });
      return { ok: false as const, error: result.error ?? "Verification failed." };
    }

    await upsertConnection(platform, {
      status: "connected",
      identity: result.identity ?? null,
      last_tested_at: now,
      last_error: null,
      token_expires_at: null,
      auto_publish: true, // auto-enable automatic publishing on first success
    });

    return {
      ok: true as const,
      identity: result.identity ?? null,
      expiresAt: null,
    };
  });

/** Re-verify a platform against the Publer workspace (Test Connection button). */
export const testStoredConnection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => PlatformInput.parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const platform = data.platform as WizardPlatform;

    const { upsertConnection } = await import("@/lib/studio/connections/store.server");
    const { testConnection } = await import("@/lib/studio/connections/test.server");

    const result = await testConnection(platform);
    const now = new Date().toISOString();
    await upsertConnection(platform, {
      status: result.ok ? "connected" : "error",
      identity: result.ok ? (result.identity ?? null) : undefined,
      last_tested_at: now,
      last_error: result.ok ? null : (result.error ?? "Verification failed."),
      token_expires_at: null,
    });

    return result.ok
      ? { ok: true as const, identity: result.identity ?? null, expiresAt: null }
      : { ok: false as const, error: result.error ?? "Verification failed." };
  });

/** Toggle automatic publishing for a platform. */
export const setAutoPublish = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => AutoInput.parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const platform = data.platform as WizardPlatform;

    const { upsertConnection } = await import("@/lib/studio/connections/store.server");
    // Persist the toggle. We keep status "connected" so the engine honours the
    // preference; actual connectivity is validated against Publer at publish time.
    await upsertConnection(platform, {
      status: "connected",
      auto_publish: data.enabled,
    });
    return { ok: true as const, autoPublish: data.enabled };
  });

/** Remove stored credentials and disconnect the platform. */
export const disconnectPlatform = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => PlatformInput.parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { clearConnection } = await import("@/lib/studio/connections/store.server");
    await clearConnection(data.platform);
    return { ok: true as const };
  });

