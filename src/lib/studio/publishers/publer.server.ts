/**
 * Publer API client — the single cross-posting engine.
 *
 * Instead of talking to Meta / LinkedIn / X / YouTube directly (which requires
 * per-platform app review and long-lived tokens that keep breaking), we publish
 * through Publer. The business connects every social account once inside Publer;
 * this client then uploads media and publishes to any of those accounts through
 * one clean, stable API.
 *
 * Auth (shared for the whole studio):
 *  - PUBLER_API_KEY        Business-plan API key (scopes: posts, media, accounts)
 *  - PUBLER_WORKSPACE_ID   the Publer workspace that holds the connected accounts
 *
 * All calls are asynchronous jobs (submit -> job_id -> poll job_status) except
 * the direct media upload, which returns the media id synchronously.
 *
 * Server-only. Import inside server handlers only.
 */
import { getCred } from "./creds.server";

const BASE = "https://app.publer.com/api/v1";

/** Credentials every Publer-backed adapter requires. */
export const PUBLER_SECRETS = ["PUBLER_API_KEY", "PUBLER_WORKSPACE_ID"];

/** True only when both shared Publer credentials resolve. */
export function isPublerConfigured(): boolean {
  return !!getCred("PUBLER_API_KEY") && !!getCred("PUBLER_WORKSPACE_ID");
}

function apiKey(): string {
  const k = getCred("PUBLER_API_KEY");
  if (!k) throw new Error("Publer is not connected: PUBLER_API_KEY is missing.");
  return k;
}

function workspaceId(): string {
  const w = getCred("PUBLER_WORKSPACE_ID");
  if (!w) throw new Error("Publer is not connected: PUBLER_WORKSPACE_ID is missing.");
  return w;
}

function authHeaders(json: boolean): Record<string, string> {
  const h: Record<string, string> = {
    Authorization: `Bearer-API ${apiKey()}`,
    "Publer-Workspace-Id": workspaceId(),
    Accept: "application/json",
  };
  if (json) h["Content-Type"] = "application/json";
  return h;
}

async function ensureOk(res: Response, action: string): Promise<unknown> {
  const text = await res.text();
  let body: unknown = text;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    /* keep raw text */
  }
  if (!res.ok) {
    const snippet =
      typeof body === "string" ? body.slice(0, 500) : JSON.stringify(body).slice(0, 500);
    throw new Error(`Publer ${action} failed (${res.status}): ${snippet}`);
  }
  return body;
}

// ---------------------------------------------------------------------------
// Accounts (auto-discovery + short-lived cache)
// ---------------------------------------------------------------------------

export interface PublerAccount {
  id: string;
  provider: string;
  name?: string;
  type?: string;
  picture?: string;
}

let accountsCache: { at: number; workspace: string; data: PublerAccount[] } | null = null;
const ACCOUNTS_TTL_MS = 60_000;

/** All social accounts connected to the Publer workspace. */
export async function listAccounts(force = false): Promise<PublerAccount[]> {
  const ws = workspaceId();
  if (
    !force &&
    accountsCache &&
    accountsCache.workspace === ws &&
    Date.now() - accountsCache.at < ACCOUNTS_TTL_MS
  ) {
    return accountsCache.data;
  }
  const res = await fetch(`${BASE}/accounts`, { headers: authHeaders(false) });
  const body = (await ensureOk(res, "list accounts")) as PublerAccount[] | { accounts?: PublerAccount[] };
  const data = Array.isArray(body) ? body : body.accounts ?? [];
  accountsCache = { at: Date.now(), workspace: ws, data };
  return data;
}

/**
 * Resolve the Publer account id for a network provider. An optional
 * `PUBLER_ACCOUNT_<KEY>` env override pins a specific account when several of
 * the same provider are connected.
 */
export async function resolveAccountId(provider: string, overrideKey?: string): Promise<string> {
  if (overrideKey) {
    const pinned = getCred(`PUBLER_ACCOUNT_${overrideKey.toUpperCase()}`);
    if (pinned) return pinned;
  }
  const accounts = await listAccounts();
  const match = accounts.find((a) => a.provider === provider);
  if (!match) {
    throw new Error(
      `No ${provider} account is connected in Publer. Connect it inside Publer, then retry.`,
    );
  }
  return match.id;
}

// ---------------------------------------------------------------------------
// Jobs
// ---------------------------------------------------------------------------

interface JobState {
  status: string;
  failures: Array<{ provider?: string; account_name?: string; message?: string }>;
}

/** Normalise the two documented job_status envelopes into one shape. */
function readJob(body: unknown): JobState {
  const b = (body ?? {}) as Record<string, unknown>;
  const data = (b.data ?? {}) as Record<string, unknown>;
  const result = (data.result ?? {}) as Record<string, unknown>;
  const status = String(
    (b.status as string) ?? (data.status as string) ?? (result.status as string) ?? "working",
  ).toLowerCase();
  const payload = (b.payload ?? result.payload ?? {}) as Record<string, unknown>;
  const rawFailures = payload.failures;
  const failures = Array.isArray(rawFailures) ? (rawFailures as JobState["failures"]) : [];
  return { status, failures };
}

async function pollJob(jobId: string, maxMs: number): Promise<JobState> {
  const deadline = Date.now() + maxMs;
  let last: JobState = { status: "working", failures: [] };
  while (Date.now() < deadline) {
    const res = await fetch(`${BASE}/job_status/${encodeURIComponent(jobId)}`, {
      headers: authHeaders(false),
    });
    last = readJob(await ensureOk(res, "job status"));
    if (last.status === "complete" || last.status === "completed") return last;
    if (last.status === "failed") return last;
    await new Promise((r) => setTimeout(r, 2500));
  }
  throw new Error(`Publer job ${jobId} timed out after ${Math.round(maxMs / 1000)}s.`);
}

// ---------------------------------------------------------------------------
// Media
// ---------------------------------------------------------------------------

/** Per-request cache so the same creative is uploaded once, not once per platform. */
const mediaCache = new Map<string, string>();

/**
 * Upload a creative to Publer and return its media id. Uses the synchronous
 * direct-upload endpoint (returns the id immediately) by streaming the signed
 * asset URL through the server.
 */
export async function uploadMediaFromUrl(url: string, name: string): Promise<string> {
  const cached = mediaCache.get(url);
  if (cached) return cached;

  const assetRes = await fetch(url);
  if (!assetRes.ok) {
    throw new Error(`Could not read creative asset for upload (${assetRes.status}).`);
  }
  const contentType = assetRes.headers.get("content-type") ?? "application/octet-stream";
  const blob = new Blob([await assetRes.arrayBuffer()], { type: contentType });

  const form = new FormData();
  form.append("file", blob, name);

  const res = await fetch(`${BASE}/media`, {
    method: "POST",
    headers: authHeaders(false), // let fetch set the multipart boundary
    body: form,
  });
  const body = (await ensureOk(res, "media upload")) as { id?: string };
  if (!body.id) throw new Error("Publer media upload did not return a media id.");
  mediaCache.set(url, body.id);
  return body.id;
}

// ---------------------------------------------------------------------------
// Publishing
// ---------------------------------------------------------------------------

export interface PublerMedia {
  id: string;
  /** "image" | "video" */
  type: string;
}

export interface PublerPublishInput {
  provider: string;
  accountId: string;
  /** status | photo | video | link | carousel */
  type: string;
  text: string;
  media?: PublerMedia[];
  /** For link posts. */
  url?: string | null;
}

export interface PublerPublishOutcome {
  jobId: string;
}

/** Publish (immediately) a single post to a single Publer account. */
export async function publishToAccount(input: PublerPublishInput): Promise<PublerPublishOutcome> {
  const network: Record<string, unknown> = { type: input.type, text: input.text };
  if (input.media && input.media.length) {
    network.media = input.media.map((m) => ({ id: m.id, type: m.type }));
  }
  if (input.type === "link" && input.url) network.url = input.url;

  const payload = {
    bulk: {
      state: "scheduled", // immediate publish = state "scheduled" with no scheduled_at
      posts: [
        {
          networks: { [input.provider]: network },
          accounts: [{ id: input.accountId }],
        },
      ],
    },
  };

  const res = await fetch(`${BASE}/posts/schedule/publish`, {
    method: "POST",
    headers: authHeaders(true),
    body: JSON.stringify(payload),
  });
  const body = (await ensureOk(res, "publish")) as { job_id?: string };
  const jobId = body.job_id;
  if (!jobId) throw new Error("Publer did not return a job id for the publish request.");

  const job = await pollJob(jobId, 90_000);
  if (job.status === "failed") {
    throw new Error(`Publer reported the ${input.provider} publish job failed.`);
  }
  if (job.failures.length) {
    const f = job.failures[0];
    throw new Error(
      `Publer could not publish to ${f.provider ?? input.provider}: ${f.message ?? "unknown error"}`,
    );
  }
  return { jobId };
}
