/**
 * Background task helper for the edge (Cloudflare Worker) runtime.
 *
 * On the Worker runtime the isolate is torn down as soon as the response is
 * returned, which abandons any trailing async work. `ctx.waitUntil()` is the
 * only supported way to keep such work alive after the response has been sent.
 *
 * `src/server.ts` (the SSR entry) receives the ExecutionContext per request and
 * registers it here; route handlers deep in the stack have no access to it, so
 * we keep the most recent one in a module-scoped slot. Extending a slightly
 * different request's lifetime is harmless — the work still completes.
 */

type ExecutionContextLike = { waitUntil?: (p: Promise<unknown>) => void };

let currentCtx: ExecutionContextLike | undefined;

export function registerExecutionContext(ctx: unknown): void {
  if (ctx && typeof (ctx as ExecutionContextLike).waitUntil === "function") {
    currentCtx = ctx as ExecutionContextLike;
  }
}

/**
 * Run `work` without blocking the response. Uses ctx.waitUntil when available
 * (production edge runtime); otherwise falls back to a detached promise, which
 * is fine in dev/node where the process keeps running.
 */
export function runInBackground(work: () => Promise<unknown>, label = "background"): void {
  let promise: Promise<unknown>;
  try {
    promise = Promise.resolve(work());
  } catch (err) {
    console.error(`[${label}] threw synchronously`, err);
    return;
  }
  const guarded = promise.catch((err) => {
    console.error(`[${label}] failed`, err);
  });
  try {
    currentCtx?.waitUntil?.(guarded);
  } catch {
    /* ctx no longer valid — the detached promise still runs best-effort */
  }
}
