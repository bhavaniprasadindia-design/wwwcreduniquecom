# Cross-Posting via Publer

Route all direct publishing through **Publer's API** (one account that already holds all your connected social profiles) instead of the per-platform Meta/LinkedIn/X/YouTube integrations that keep failing on permissions. Everything else — Creative Director approval, Creative QA, creative generation, scheduling, and the manual-publish fallback — stays exactly as it is.

## Why this works

Publer already solved the Meta/LinkedIn/X app-review pain. You connect your Facebook, Instagram, LinkedIn, X, and YouTube accounts **once inside Publer**, and our studio publishes to all of them through a single clean API — no per-platform tokens, no Graph API permission chase. "Post to all at once" is Publer's native model.

Requirement: Publer's API is **Business-plan only**. You'll create an API key in Publer (Settings → Access & Login → API Keys) with `posts, media, accounts` scopes, and copy your Workspace ID.

## What changes

### 1. Publer publishing client (new)
`src/lib/studio/publishers/publer.server.ts` — a shared, server-only client:
- Base `https://app.publer.com/api/v1`, headers `Authorization: Bearer-API <key>` + `Publer-Workspace-Id: <id>`.
- `listAccounts()` — `GET /accounts`, used to map each studio platform to its Publer account.
- `uploadMediaFromUrl(signedUrl)` — `POST /media/from-url` (feeds our Supabase signed creative URL to Publer), polls `/job_status/{id}` for the media id.
- `publishToAccount({provider, accountId, type, text, mediaIds, link})` — `POST /posts/schedule/publish`, polls the job, returns `{ platformPostId, permalink }`.
- Reads credentials through the existing `getCred()` resolver (env secrets, with per-request override support) so the current engine plumbing is untouched.

### 2. Publer adapters replace the 5 direct adapters (new + delete)
`src/lib/studio/publishers/publer-adapters.server.ts` builds one `PlatformAdapter` per platform from a mapping table:

```text
facebook        -> facebook
instagram       -> instagram   (requires an image/video, unchanged rule)
linkedin        -> linkedin
x               -> twitter
youtube_shorts  -> youtube
```

Each adapter: `requiredSecrets = [PUBLER_API_KEY, PUBLER_WORKSPACE_ID]`, `isConfigured()` = both present, `publish(ctx)` = resolve the Publer account for that provider → upload media (if any) → publish → return the post id + permalink. Content type is chosen automatically (`photo`/`video`/`link`/`status`).

- `registry.server.ts` now imports the Publer adapters.
- Delete `facebook.server.ts`, `instagram.server.ts`, `linkedin.server.ts`, `x.server.ts`, `youtube.server.ts` (the failing Graph/LinkedIn/X code) to keep the module clean.

The engine (`engine.server.ts`), per-platform target ledger, retry, manual fallback, and audit logging are **not modified** — adapters are the only moving part, so a platform with no matching Publer account simply falls back to manual, exactly as today.

### 3. Connection setup simplified to one "Connect Publer" flow
The five token-paste wizards (which now ask for dead Meta/LinkedIn/X tokens) are replaced by a single Publer setup card in Studio → Settings:
- Guided steps: create the Publer API key + copy the Workspace ID, and connect your socials inside Publer.
- A **"Discover accounts"** action (new `getPublerAccounts` server fn calling `GET /accounts`) that shows which platforms are live and will auto-publish.
- Per-platform **auto-publish / pause** toggles are kept (stored in the existing `studio_platform_connections.auto_publish`), so you can pause a single channel without touching code.

Affected UI: `src/routes/studio.settings.tsx`, `src/components/studio/PlatformWizardDialog.tsx`, and the wizard config in `src/lib/studio/connections/platforms.ts` / `connections.functions.ts`.

### 4. Secrets
Two workspace secrets, requested via the secure secret form:
- `PUBLER_API_KEY`
- `PUBLER_WORKSPACE_ID`

### 5. Verification
- Confirm a clean production build after the adapter swap.
- Use "Discover accounts" to verify all five platforms resolve to Publer accounts.
- Run one real approved post through **Publish now** and confirm it lands on every connected platform, with post ids/permalinks recorded in the publish log; a channel without a Publer account correctly falls back to manual.

## Out of scope (unchanged)
Creative Director / QA gates, creative generation, campaign dashboard, scheduling status transitions, manual-publish fallback, and the Leads pipeline. Direct scheduling still uses our existing schedule flow; Publer handles the actual posting at publish time.

## Technical notes
- Publer's create + media endpoints are asynchronous (submit → `job_id` → poll `/job_status`); the client encapsulates polling with a bounded timeout so a hung job surfaces as a normal per-platform failure (→ retry or manual), never a stuck UI.
- Adapters read creds via `getCred()`, so `PUBLER_API_KEY`/`PUBLER_WORKSPACE_ID` as env secrets flow to every platform with no store changes.
- All Publer calls stay server-only (`*.server.ts`), imported lazily inside handlers — no keys or adapter code reach the client bundle.
