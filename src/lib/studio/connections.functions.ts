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
  credentials: z.record(z.string(), z.string().trim().min(1).max(5000)),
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
    const rows = await getAllRows();
    const byPlatform = new Map(rows.map((r) => [r.platform, r]));
    const connectorReady = !!process.env.LINKEDIN_API_KEY;

    return WIZARD_ORDER.map((platform) => {
      const cfg = PLATFORM_WIZARDS[platform];
      const row = byPlatform.get(platform);
      return {
        platform,
        label: cfg.label,
        status: row?.status ?? "disconnected",
        connected: row?.status === "connected",
        autoPublish: row?.auto_publish ?? false,
        identity: row?.identity ?? null,
        fieldsPresent: row?.field_names ?? [],
        lastTestedAt: row?.last_tested_at ?? null,
        tokenExpiresAt: row?.token_expires_at ?? null,
        lastError: row?.last_error ?? null,
        ...(cfg.requiresConnector ? { connectorReady } : {}),
      } satisfies ConnectionStatus;
    });
  });

/** Save credentials, validate them live, and (on success) enable auto-publish. */
export const saveAndTestConnection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => SaveInput.parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);

    const platform = data.platform as WizardPlatform;
    const cfg = PLATFORM_WIZARDS[platform];

    // Ensure every required field is present.
    const creds: Record<string, string> = {};
    for (const field of cfg.fields) {
      const value = data.credentials[field.name]?.trim();
      if (!value) throw new Error(`${field.label} is required.`);
      creds[field.name] = value;
    }

    const { testConnection } = await import("@/lib/studio/connections/test.server");
    const { upsertConnection } = await import("@/lib/studio/connections/store.server");

    const result = await testConnection(platform, creds);
    const now = new Date().toISOString();

    if (!result.ok) {
      // Store the credentials but mark the connection as errored so the owner
      // can fix and retry without re-entering everything.
      await upsertConnection(platform, {
        credentials: creds,
        status: "error",
        last_tested_at: now,
        last_error: result.error ?? "Validation failed.",
        token_expires_at: null,
      });
      return { ok: false as const, error: result.error ?? "Validation failed." };
    }

    await upsertConnection(platform, {
      credentials: creds,
      status: "connected",
      identity: result.identity ?? null,
      last_tested_at: now,
      last_error: null,
      token_expires_at: result.expiresAt ?? null,
      auto_publish: true, // auto-enable automatic publishing on first success
    });

    return {
      ok: true as const,
      identity: result.identity ?? null,
      expiresAt: result.expiresAt ?? null,
    };
  });

/** Re-test an already-stored connection (Test Connection button). */
export const testStoredConnection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => PlatformInput.parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const platform = data.platform as WizardPlatform;

    const { getCredentials, upsertConnection } = await import("@/lib/studio/connections/store.server");
    const { testConnection } = await import("@/lib/studio/connections/test.server");

    const creds = await getCredentials(platform);
    if (Object.keys(creds).length === 0) {
      return { ok: false as const, error: "No saved credentials. Connect this platform first." };
    }

    const result = await testConnection(platform, creds);
    const now = new Date().toISOString();
    await upsertConnection(platform, {
      status: result.ok ? "connected" : "error",
      identity: result.ok ? (result.identity ?? null) : undefined,
      last_tested_at: now,
      last_error: result.ok ? null : (result.error ?? "Validation failed."),
      token_expires_at: result.ok ? (result.expiresAt ?? null) : undefined,
    });

    return result.ok
      ? { ok: true as const, identity: result.identity ?? null, expiresAt: result.expiresAt ?? null }
      : { ok: false as const, error: result.error ?? "Validation failed." };
  });

/** Toggle automatic publishing for a connected platform. */
export const setAutoPublish = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => AutoInput.parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const platform = data.platform as WizardPlatform;

    const { getRow, upsertConnection } = await import("@/lib/studio/connections/store.server");
    const row = await getRow(platform);
    if (data.enabled && row?.status !== "connected") {
      throw new Error("Connect and pass the test before enabling automatic publishing.");
    }
    await upsertConnection(platform, { auto_publish: data.enabled });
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

/**
 * Manually refresh the shared Meta (Facebook + Instagram) token.
 * Forces an exchange even when the token still has time left, so the owner can
 * clear the "expires soon" warning on demand. Auto-refresh also runs from cron.
 */
export const refreshMetaToken = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { refreshMetaToken: run } = await import("@/lib/studio/connections/refresh.server");
    return run(true);
  });
