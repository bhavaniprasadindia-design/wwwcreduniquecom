# Creative Director Intelligence — Minimal Layer

Goal: stop two concepts from collapsing into the same shot (e.g. "suited man by a window"), without touching the working engine, ZIP, captions, filenames, or the Studio UI flow. The fix is one backend stage inserted between concept-picking and image generation, plus a config-driven 2-way model split. No new tables. No wizard.

## What's actually broken

Today `runCampaign` loops over concepts and calls `generateCreative` once per concept. Each call builds its photo prompt from the concept's *static* `photoStyle` text and a soft "No-Repeat" hint. Nothing compares one concept's brief against another before spending an image credit, and every concept renders on the same model (`openai/gpt-image-2`, hardcoded). So overlapping `photoStyle` wording + one model's visual prior = the same picture twice.

## The fix (3 pieces)

### 1. Art Director stage — divergence-checked visual briefs (before generation)
New server function `directCampaignBriefs` (`src/lib/studio/creative/art-director.functions.ts`). Input: the brief + the full list of chosen concepts. In ONE structured AI text call it writes a shot brief per concept — `subject, setting, composition, camera, lighting, palette, medium` — seeded from each concept's existing `buildConceptDirection` / `conceptMedium`, but written together so the model can actively differ each from its siblings.

Then a deterministic collision check runs in code: compare every pair on `(medium, composition-archetype)`. Archetype is derived from the composition text (e.g. `window-office`, `desk-interaction`, `outdoor-lifestyle`, `abstract-data`, `flat-lay`, `macro-detail`). If two collide, the later brief is re-written with an explicit `differ from: <sibling composition/medium>` instruction (a cheap targeted text re-call), falling back to reassigning it to an unused archetype. Output: one finalized `visual_brief` per concept — pure text, zero image credits spent.

### 2. Feed the brief into the existing engine
`generateCreative` gains an optional `visual_brief` input. When present, `buildPhotoBrief` uses its concrete fields (subject/setting/composition/camera/lighting/palette) instead of leaning on the static concept text. The rest of the engine (Director review, hybrid render, platform variants, ZIP, captions) is untouched. The finalized `visual_brief` is persisted on the asset row.

`runCampaign` (client) changes only in wiring: call `directCampaignBriefs` once before the loop, then pass each concept's `visual_brief` into its `genFn` call. No new screens.

### 3. 2-way model routing (config map)
A `MEDIUM_MODEL_ROUTES` config: `photo` → `openai/gpt-image-2` (strongest at multi-subject/interaction), `illustration` + `abstract` → a Gemini image model (genuinely different visual prior). The hardcoded model at the image call is replaced with a lookup on the brief's `medium`. Kept as a one-object config so adding Flux/Ideogram later via paid keys is a one-line change.

## Data (one column, no tables)
Add `visual_brief jsonb` to `studio_assets` (the table already holding concept/campaign metadata). Persist the finalized brief there for audit/debug and future display. No parallel `concepts` / `visual_briefs` / `generated_assets` tables, no migration risk to the engine. (Optional later: `visual_brief_history jsonb[]` if we want to keep pre-diversify drafts.)

## UI
Nothing new to click through. The diversity check runs silently server-side — that's the whole point of moving it off a soft prompt hint. Optional phase-2 (not in this pass): a small collapsible "creative brief" panel per concept in the existing results view for debugging.

## Out of scope (per your call)
- No editable Strategy/Matrix/Brief wizard screens.
- No new tables.
- No external image providers (Flux/Ideogram/Recraft) — routing table is ready for them, but this ships on gateway models only.

## Verification
Run one live 3-concept campaign, then compare the raw hero photos with the same pHash + colour-histogram check used last time. Target: no two concepts above ~30% structural similarity, and at least one concept rendered on the Gemini route (so it's visibly a different medium, not just a re-prompt). Report the diversity table before/after.

---

## Technical notes

- **Files touched**: new `src/lib/studio/creative/art-director.functions.ts`; edit `photo-brief.ts` (accept structured brief fields), `creative.functions.ts` (accept + persist `visual_brief`, route model), `studio.creative.tsx` (`runCampaign` wiring only); one migration adding `visual_brief jsonb` to `studio_assets`.
- **Model routing endpoint caveat (important)**: `aiGenerateImageBytes` currently POSTs to `/v1/images/generations`, which is the OpenAI image path — correct for `gpt-image-2`. Gemini image models (`google/gemini-3-pro-image` / `gemini-3.1-flash-image`) generate images via the **chat/completions image-output path**, not `/images/generations`. The routing helper must dispatch by model family and decode the Gemini image from the chat response, or the Gemini route silently 400s. This is the one real implementation risk and will be built + tested explicitly.
- **Structured output**: the Art Director call returns strict JSON; on Gemini keep `structuredOutputs` off, keep the schema flat (no min/max/enums) and state limits in the prompt, wrapping the parse so malformed output degrades to the concept's static direction rather than crashing the campaign.
- **Cost**: adds one (occasionally two) text calls per campaign; image-credit spend is unchanged. Diversity is enforced before any image credit is spent.
- **Backward compatible**: `generateCreative` with no `visual_brief` behaves exactly as today, so single-creative generation and older flows keep working.