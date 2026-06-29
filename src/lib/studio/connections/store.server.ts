/**
 * Connection store — server-only persistence for platform credentials.
 *
 * All access goes through the service-role admin client because the
 * `studio_platform_connections` table is a locked-down secrets table (RLS on,
 * no policies). Callers MUST verify the admin role before using these helpers.
 *
 * Credentials are encrypted at rest (see crypto.server.ts) and decrypted only
 * here, server-side, when the engine needs them to publish.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { decryptCredentials, encryptCredentials } from "./crypto.server";
import { ENGINE_KEY, type WizardPlatform } from "./platforms";

// The connections table is newer than the generated DB types; use a loose handle.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabaseAdmin as unknown as SupabaseClient<any, any, any>;
const TABLE = "studio_platform_connections";

export interface ConnectionRow {
  platform: string;
  status: string;
  credentials_encrypted: string | null;
  field_names: string[];
  identity: string | null;
  last_tested_at: string | null;
  last_error: string | null;
  token_expires_at: string | null;
  auto_publish: boolean;
}

/** Resolved per-platform context used by the publishing engine. */
export interface ConnectionContext {
  creds: Record<string, string>;
  autoPublish: boolean;
  connected: boolean;
}

export async function getRow(platform: string): Promise<ConnectionRow | null> {
  const { data, error } = await db
    .from(TABLE)
    .select(
      "platform, status, credentials_encrypted, field_names, identity, last_tested_at, last_error, token_expires_at, auto_publish",
    )
    .eq("platform", platform)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as ConnectionRow) ?? null;
}

export async function getAllRows(): Promise<ConnectionRow[]> {
  const { data, error } = await db
    .from(TABLE)
    .select(
      "platform, status, credentials_encrypted, field_names, identity, last_tested_at, last_error, token_expires_at, auto_publish",
    );
  if (error) throw new Error(error.message);
  return (data as ConnectionRow[]) ?? [];
}

export async function getCredentials(platform: string): Promise<Record<string, string>> {
  const row = await getRow(platform);
  if (!row?.credentials_encrypted) return {};
  return decryptCredentials(row.credentials_encrypted);
}

export async function upsertConnection(
  platform: string,
  patch: Partial<{
    status: string;
    credentials: Record<string, string>;
    field_names: string[];
    identity: string | null;
    last_tested_at: string | null;
    last_error: string | null;
    token_expires_at: string | null;
    auto_publish: boolean;
  }>,
): Promise<void> {
  const record: Record<string, unknown> = { platform };
  if (patch.status !== undefined) record.status = patch.status;
  if (patch.credentials !== undefined) {
    record.credentials_encrypted = encryptCredentials(patch.credentials);
    record.field_names = Object.keys(patch.credentials);
  }
  if (patch.field_names !== undefined) record.field_names = patch.field_names;
  if (patch.identity !== undefined) record.identity = patch.identity;
  if (patch.last_tested_at !== undefined) record.last_tested_at = patch.last_tested_at;
  if (patch.last_error !== undefined) record.last_error = patch.last_error;
  if (patch.token_expires_at !== undefined) record.token_expires_at = patch.token_expires_at;
  if (patch.auto_publish !== undefined) record.auto_publish = patch.auto_publish;

  const { error } = await db.from(TABLE).upsert(record, { onConflict: "platform" });
  if (error) throw new Error(error.message);
}

export async function clearConnection(platform: string): Promise<void> {
  const { error } = await db
    .from(TABLE)
    .upsert(
      {
        platform,
        status: "disconnected",
        credentials_encrypted: null,
        field_names: [],
        identity: null,
        last_error: null,
        token_expires_at: null,
        auto_publish: false,
      },
      { onConflict: "platform" },
    );
  if (error) throw new Error(error.message);
}

/**
 * Load the per-engine-key publishing context for every connected platform.
 * Keyed by the ENGINE key (e.g. "youtube_shorts"), which is what the engine
 * uses for variants/targets. Wizard keys are mapped via ENGINE_KEY.
 */
export async function loadConnectionContexts(): Promise<Map<string, ConnectionContext>> {
  const rows = await getAllRows();
  const map = new Map<string, ConnectionContext>();
  for (const row of rows) {
    const creds = row.credentials_encrypted ? decryptCredentials(row.credentials_encrypted) : {};
    const engineKey = ENGINE_KEY[row.platform as WizardPlatform] ?? row.platform;
    map.set(engineKey, {
      creds,
      autoPublish: row.auto_publish,
      connected: row.status === "connected",
    });
  }
  return map;
}
