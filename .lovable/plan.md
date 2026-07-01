## Goal

After Publer publishes a post, save the **real social-media permalink** for each platform (Facebook, Instagram, LinkedIn, X, YouTube) — never the Publer job/post ID as a stand-in, and **never a fabricated URL**. Surface a **"View Live Post"** link per platform in the Marketing Studio. When no genuine permalink can be resolved, store `null`.

Existing infrastructure (no migration needed):
- `studio_publish_targets.permalink` column already exists.
- `engine.server.ts` already persists `result.permalink ?? null` to that column + audit log.
- The adapter contract (`PublishResult`) already carries an optional `permalink`.

## How Publer actually exposes the permalink (verified against Publer API docs)

- The immediate-publish call returns only `{ job_id }`.
- `GET /job_status/{job_id}` returns `{ status, payload: { failures } }` — **no post IDs, no URLs.** So the permalink can't come from the job payload.
- The permalink lives on the posts resource: `GET /posts` returns each post with **`post_link`** = "Link to the published post on the social network".
  - **Critical:** use `post_link` (the live permalink), **not** `url` — `url` is a link-post's outbound destination, not the permalink.
  - `post_link` is `null` until the network finishes processing, and it populates at different speeds per platform.

## Permalink resolution strategy (strict, per account)

For each account we publish to, after the publish job completes:
1. Query the posts resource for that account's most recent published post (e.g. `GET /posts?state=published&account_id=<id>`), matching the one we just created (newest for that account, corroborated by matching text when possible).
2. Read **`post_link`**. If it's a real URL, that's the permalink.
3. If `post_link` is still `null`, do a short, time-boxed retry (a couple of polls) to allow the network to finish.
4. If still unavailable → store `null`. Never derive a URL from IDs, never fall back to `url`, never fabricate.

## What changes

### 1. `src/lib/studio/publishers/publer.server.ts`
- Keep `publishToAccount()` submitting the job and confirming completion/failures as today.
- Add `resolvePermalink({ provider, accountId, text })` that queries the posts resource, finds the matching just-published post, and returns its `post_link` or `null` (fully guarded; `null` on any error/missing field; short bounded retry for late-populating links).
- `publishToAccount()` returns `{ jobId, permalink }` where `permalink` is the resolved `post_link` or `null`.
- During rollout, log the raw matched post object (server-side only) so we can confirm each platform's exact shape and adjust matching if a provider differs; remove the verbose log once verified.

### 2. `src/lib/studio/publishers/publer-adapters.server.ts`
- Set `PublishResult.permalink` to the resolved value from `publishToAccount()` (instead of the current hardcoded `null`).
- Keep `platformPostId` as `publer:<jobId>` — separate from `permalink`.

No change to `engine.server.ts` — it already writes `result.permalink` to the DB and audit log.

### 3. `src/routes/studio.publishing.tsx`
- Add `permalink` to the `TargetRow` type and to the `studio_publish_targets` select.
- In the per-platform "Publishing targets" list, when a target is `published` **and** has a non-null `permalink`, render a small **"View Live Post"** link (new tab) next to the platform badge. No link when `permalink` is `null`.

## Verification — real test posts on Facebook, Instagram, LinkedIn

Because each platform returns `post_link` differently (and at different speeds), verify end-to-end with a real publish per platform, not just a typecheck:
1. Publish a low-stakes test post to a connected **Facebook** account → confirm `studio_publish_targets.permalink` is a real Facebook URL and "View Live Post" opens the correct post.
2. Repeat for **Instagram** — confirm `post_link` resolves (IG often populates slightly later; confirm the retry catches it, or that it correctly stores `null` and shows no link if the network is slow).
3. Repeat for **LinkedIn** — confirm the LinkedIn permalink resolves.
4. For each, inspect the temporary raw-post log to confirm the field used is `post_link` and that no `url`/ID value ever leaks into `permalink`.
5. Confirm the `null` path is clean: a platform with no resolvable link shows no "View Live Post" and stores `null` (never a fabricated URL).
6. Remove the temporary verbose logging after all three platforms are confirmed.

## Notes
- Manual posts keep their existing "Mark posted" permalink flow; this change auto-populates the permalink specifically for Publer auto-publishes.
- No schema/migration changes, no new secrets.
