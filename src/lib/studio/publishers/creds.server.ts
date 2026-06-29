/**
 * Credential resolver — the bridge between stored connections and the adapters.
 *
 * Adapters used to read `process.env.*` directly. They now read through
 * `getCred()`, which prefers the per-request credentials the engine loads from
 * the encrypted connections table (via AsyncLocalStorage) and falls back to
 * environment secrets when none are provided. This lets the guided wizard store
 * credentials in the database while keeping env-based setup working unchanged.
 *
 * Server-only (uses node:async_hooks).
 */
import { AsyncLocalStorage } from "node:async_hooks";

const store = new AsyncLocalStorage<Record<string, string>>();

/** Run `fn` with the given credentials available to getCred()/hasCreds(). */
export function runWithCreds<T>(creds: Record<string, string>, fn: () => Promise<T>): Promise<T> {
  return store.run(creds, fn);
}

/** Synchronous variant of runWithCreds for sync checks like isConfigured(). */
export function runWithCredsSync<T>(creds: Record<string, string>, fn: () => T): T {
  return store.run(creds, fn);
}

/** Resolve a single credential: request-scoped value first, then env. */
export function getCred(name: string): string | undefined {
  const scoped = store.getStore();
  const v = scoped?.[name];
  if (typeof v === "string" && v.trim().length > 0) return v;
  const env = process.env[name];
  return typeof env === "string" && env.trim().length > 0 ? env : undefined;
}

/** True only when every named credential resolves to a non-empty value. */
export function hasCreds(names: string[]): boolean {
  return names.every((n) => typeof getCred(n) === "string");
}
