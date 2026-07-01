# Proper Download Filenames + Download-All ZIP

Two things: (1) every downloaded creative gets a clear name including its pixel size, and (2) a "Download all" button that bundles creatives into one ZIP for offline posting and record-keeping — with the same clear names inside.

## 1. Naming format

```text
credunique_instagram_story_1080x1920.png
credunique_facebook_post_1200x630.png
credunique_youtube_thumbnail_1280x720.png
```

Rule: `credunique_` + platform (from `metadata.platform`, fallback `creative_type` then `aspect`) + `_` + `WIDTHxHEIGHT` + correct extension (from `mime_type`). Lowercased, symbols sanitised to underscores. Uploaded (non-AI) files keep their original name plus the size suffix when known. If dimensions are missing, the size segment is dropped cleanly (no `undefinedxundefined`).

Add a client-safe helper `creativeFilename(asset)` in `src/lib/studio/creative/formats.ts` and use it in:
- `onDownload` in `src/routes/studio.creative.tsx`
- the asset download link in `src/routes/studio.publishing.tsx`

## 2. Download all (ZIP)

Add `jszip` (browser-only, used inside download handlers).

In the `src/routes/studio.creative.tsx` Asset Library:
- **Download all (N)** button in the Library header — zips every currently visible approved creative (respects the "Only this package" filter) into `credunique_creatives.zip`.
- **Download set** button per `variant_group` (one campaign's platform pack: Instagram + Facebook + LinkedIn + Story + …) → `credunique_<campaign>_creatives.zip`.

Each file inside the ZIP uses the same `creativeFilename` naming from step 1. Files are fetched client-side from the existing signed URLs, added to the ZIP, and saved in one click. A short progress toast covers larger sets; individual fetch failures are skipped so one bad file never aborts the whole ZIP.

## Technical notes

- No backend or schema changes — everything uses data already stored per asset (`metadata.platform`, `creative_type`, `aspect`, `width`, `height`, `mime_type`).
- `jszip` runs only in the browser download handlers, never in server functions — no Worker-runtime concerns.
- Files affected: `src/lib/studio/creative/formats.ts` (helper), `src/routes/studio.creative.tsx` (filenames + ZIP buttons), `src/routes/studio.publishing.tsx` (filenames), plus `bun add jszip`.
