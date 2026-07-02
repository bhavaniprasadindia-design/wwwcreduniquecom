# Creative Studio: Simplify + Creative-Director Campaign Engine

Reuse everything that works (the hybrid render engine, Brand Lock, Director QA, publishing-package copy/hashtags/CTA, variant-from-one-photo, ZIP downloads). Nothing is deleted. We add a natural-language brief → editable AI plan → multi-concept campaign generation, and a professionally-organized download system.

## Phase 1 — Simplify the sidebar (no code removed)

`src/lib/studio/nav.ts`: add `group: "primary" | "archived"` to `StudioNavItem` and tag each existing item.
- **Primary:** Dashboard, Marketing Director, Trend Research, Content Studio, Creative Studio, Business Assets, Knowledge Base, Brand Assets, Drafts.
- **Archived (kept, hidden):** Publishing, Calendar, Settings, Review & Approve, Reuse & Repurpose, Leads, Marketing Intelligence.

`src/components/studio/StudioSidebar.tsx`: render Primary as today; render Archived under a collapsed **"Not in Active Use"** disclosure (chevron, closed by default) using a simple `useState`. All routes stay reachable; nothing is unregistered.

## Phase 2 — Creative Brief → editable AI plan

New concept catalogue `src/lib/studio/creative/concepts.ts` (client-safe): ~20 `CREATIVE_CONCEPTS`, each `{ value, label, photoStyle, mood }` covering Premium Corporate, Modern Banking Office, Dark Luxury, Clean Minimal White, Business Meeting, Customer Interaction, Success Story, Professional Infographic, Financial Charts, Entrepreneur Lifestyle, Startup Workspace, Family Home, Real Estate Premium, Executive Portrait, Loan Consultation, Growth Journey, etc. Each `photoStyle` is a distinct art-direction line so no two concepts look alike.

New server fn `planCampaign` in `src/lib/studio/creative/brief.functions.ts` (`requireSupabaseAuth` + admin): takes the free-text brief, uses `aiChatJson` (Gemini 3 Flash, same gateway as copy/package) to return an editable plan:
```
{ campaignName, objective, audience, businessGoal, marketingAngle,
  tone, visualDirection, colourMood, cta,
  concepts: [{ value, label }], platforms: [ ...PLATFORM_FORMATS values ] }
```
Objective snaps to an existing `BUSINESS_OBJECTIVES` value; concepts snap to `CREATIVE_CONCEPTS`; platforms snap to `PLATFORM_OUTPUTS`. Safe fallback plan on any AI failure (never hard-fails).

Creative Studio UI (`src/routes/studio.creative.tsx`) leads with a large **Creative Brief** textarea + example prompts and an **Analyze brief** button → renders an **editable AI Campaign Plan** card: campaign name, objective, audience, tone, visual direction, CTA (all editable), concept chips (toggle add/remove, pick 3–7), platform chips (pre-selected). A **Generate Campaign** button runs generation. The existing single/batch form is preserved lower down under an "Advanced (manual)" disclosure so no working code is lost.

## Phase 3 — Multi-concept campaign generation

Extend `generateCreative` inputs (`creative.functions.ts`) with optional `concept`, `concept_label`, `campaign_group` (uuid), `campaign_name`. Inject the concept's `photoStyle` into `buildPhotoBrief` (new `conceptStyle` option in `photo-brief.ts`) and pass the concept mood into `generateHeroCopy` so each concept differs visually and in wording. Stamp `campaign_group`, `campaign_name`, `concept` onto `CreativeVariantMeta` (jsonb — no schema change).

Client campaign loop (mirrors the existing batch loop): generate one `campaign_group` uuid, then for each selected concept call `generateCreative` once with `platforms: [selected]` — one AI photo per concept, all platform sizes rendered from it for zero extra cost. Progress toast "Concept 2 of 5…". No approval gate on the flow; Director QA still scores each (kept, non-blocking).

## Phase 4 — Professional downloads

Filenames — extend `creativeFilename` (`creative/formats.ts`) to read `metadata.campaign_name` + `metadata.concept` and produce:
```
credunique_<campaign>_<concept>_<platform>_<WxH>.<ext>
```
falling back cleanly when a segment is missing (no UUIDs, no `undefined`).

Three download tiers in the Asset Library:
- **Individual** — per-creative button (existing `onDownload`).
- **Concept ZIP** — all platform variants for one `variant_group` → `credunique_<campaign>_<concept>.zip`.
- **Campaign ZIP** — all concepts in a `campaign_group` → `<Campaign> Campaign.zip`, organized:
```text
Home Loan Campaign/
  Premium Corporate/
    Instagram Feed.png
    Facebook Post.png
    ...
    captions.txt
    hashtags.txt
    cta.txt
  Dark Luxury/
    ...
  campaign_summary.txt
```
Text files are built client-side from each asset's stored `metadata.publishing_package` (caption, per-platform hashtags, CTA, title). `campaign_summary.txt` lists objective, audience, tone, concepts, platforms, CTA. Library groups approved assets by `campaign_group` → concept, so each campaign shows one "Download campaign" button plus per-concept "Download set".

## Technical notes
- No DB migration: campaign/concept live in existing `studio_assets.metadata` jsonb; extend the `CreativeVariantMeta` TS type only.
- All AI calls route through the existing `ai-gateway.server.ts` (Gemini 3 Flash text, gpt-image-2 photo) — one image per concept.
- `jszip` already installed; folder structure uses `zip.folder()`.
- Publishing/scheduling/social code untouched — reactivatable by moving nav items back to `primary`.

## Out of scope
No rebuild, no deletions, no publishing/scheduling changes, no Canva runtime integration (plan stays Canva-compatible for later).
