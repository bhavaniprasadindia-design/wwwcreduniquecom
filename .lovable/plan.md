# Koshalaya redesign + Reuse & Repurpose engine

## What I checked first (and what needs a schema change)

- `source_photo_path` today lives **only inside `studio_assets.metadata`** of master creatives. There is no table of bare photos, so there is nowhere to store "times repurposed", a manual delete, or a photo bumped out of Darpana whose creative may later be deleted. **Schema change required: a new `studio_source_photos` table**, backfilled from existing metadata in the same migration.
- `studio_publish_log` is already append-only and reconciliation already writes the true outcome (`published` / `failed` / `still_pending` / `check_error`). Deleting the image file on confirmed publish is safe: the log row keeps the full history. But the asset row would then point at a missing file, so **`studio_assets` needs a `file_deleted_at` column** so the UI shows "file removed after publish" instead of a broken image.
- `studio_website_gallery` (Darpana) has no cap today. Adding the cap needs no schema change — eviction reads the evicted asset's `metadata.source_photo_path`. Flag: gallery items created from **uploads** have no source photo; for those the eviction records the asset's own `storage_path` (marked `origin: 'gallery_evicted_upload'`) so nothing silently vanishes.
- One conflict with the current product: Koshalaya today is the **archive** (`metadata.archived === true`) with Archive/Restore/bulk-restore actions. Per the brief, Restore is removed everywhere and Archive stops being a destination. Legacy archived creatives still exist in the DB, so they get a small collapsed "Legacy archive" list with **delete only** (no restore), and the Archive buttons on cards are removed.

## Part A — Koshalaya restructured

### A1 Repurpose shelf (bare photos)
- Migration: `studio_source_photos` — `id`, `storage_path` (unique), `origin` (`creative` | `gallery_evicted` | `gallery_evicted_upload`), `origin_asset_id`, `created_at`, `repurpose_count` (default 0), `last_repurposed_at`, `created_by`. GRANTs + RLS (admin-only via `has_role`), plus a backfill `INSERT ... SELECT DISTINCT metadata->>'source_photo_path' FROM studio_assets`.
- `generateCreative` (and `retryPlatformVariants`' master path) registers the source photo row right after it uploads the bare photo.
- New `src/lib/studio/repurpose.functions.ts`: `listSourcePhotos` (signed thumbnail URLs + counts), `deleteSourcePhoto` (removes the storage object and the row).
- UI: shelf grid in the Koshalaya tab — thumbnail, generated date, "Repurposed N times", **Delete**, **Repurpose** button.

### A2 Scheduled / Pending (branded creatives awaiting outcome)
- Extend `reconcile.functions.ts` with `getPendingPublishAssets` returning the **full** unconfirmed set (reusing `listUnconfirmedSubmissions`, not a new query) with asset title, thumbnail, platform, submitted/scheduled time, last checked, and a `stuck` flag.
- In `reconcile.server.ts`, on a **confirmed `published`** outcome only: delete the storage object and set `file_deleted_at`, keeping `publish_status`, `published_at`, `publish_public_url`. `failed`, `still_pending`, and `check_error` never delete anything (guarded explicitly, with the existing "never downgrade an already-published asset" check kept).
- UI section lists these permanently in Koshalaya, with Failed rows kept visible for retry/investigation.

## Part B — Reuse & Repurpose flow

New server function `repurposeSourcePhoto` in `src/lib/studio/repurpose.functions.ts`:
- Input: `source_photo_path`, `platforms[]` (existing `PLATFORM_OUTPUTS` keys), optional `destination_kind` (`home_page` | `landing_page`), brief/headline text, optional "suggest copy for me".
- Downloads the existing bare photo — **no AI image call, no `reviewRawPhoto`** (it already passed once).
- New on-image copy via the existing `generateHeroCopy` / `composeHeroCopy`; renders with `renderHeroCreative` + `applyBrandLogo` exactly as today. Old copy is never carried over.
- Master render goes through the **full `reviewCreative` Director pipeline** (same threshold, same held/pass handling). Approved master's variants use the existing sequential zero-extra-cost multi-size render path copied from `retryPlatformVariants`' loop.
- Deliberately excluded: campaign creation, sibling no-repeat logic, account-matrix planning, research/trend step.
- Increments `repurpose_count` / `last_repurposed_at` on success.

### B3
Results are ordinary `studio_assets` rows (`metadata.repurposed_from = source_photo_path`), so they appear in Paripalana with the standard Approve / Publish / Schedule / Download actions — no special-casing.

## Part C — Darpana 10-slot cap
- In `gallery.functions.ts`, the "Post to website" add path becomes: insert, then if the gallery exceeds 10 live entries, remove the **oldest** by `added_at` and register its bare photo into `studio_source_photos` (never deleting the file). Cap enforced server-side so it holds regardless of UI.
- UI shows "N / 10 live" and a note that the 11th bumps the oldest into the Repurpose shelf.

## Technical notes
- One migration: `studio_source_photos` (+ GRANTs, RLS, backfill) and `studio_assets.file_deleted_at`.
- All new server functions are admin-gated with `requireSupabaseAuth` + `has_role`, following the existing Studio pattern; heavy work stays in `.server.ts` modules imported inside handlers.
- Renders stay sequential and null out buffers, matching the current memory-safe pattern in `creative.functions.ts`.
