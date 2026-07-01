# CredUnique Creative Engine → Prove One Template, Then Scale

Rebuild the Creative Studio so **AI generates only the idea** (one photo + short copy) and a **deterministic renderer owns all design** — logo, headline, CTA, website, phone, footer, disclaimer as crisp vectors. But **do not build 15 templates up front.** Build **one** template end-to-end, prove it reaches agency quality on 2–3 test creatives, and only then expand the registry to 10–15. Every condition set is baked into the architecture from the first template so scaling later is "add a module," not "re-architect."

## Non-negotiable rules (locked from template #1)

1. **Registry = library, not a queue.** Templates are a catalogue the Director *picks from*. No random rotation, no "generate one of each." One creative → one selected template.
2. **The Director chooses the template** (best fit for objective + audience + platform + intent) **before** any image is generated.
3. **One AI image per creative.** The default is one AI image per creative. A second AI image may be generated only if the Marketing Director explicitly rejects the first. Under normal operation, one published creative should consume one AI image (hard cap: 2).
4. **All platform variants are deterministic.** Instagram / Story / WhatsApp / Facebook / LinkedIn are re-rendered from that **same single image** by code (crop + re-layout to each format's safe zones) — **zero** extra AI generation for formats.
5. **Content separated from presentation.** AI outputs only `{ photo, headline, support }` (+ a CTA from the locked library). The renderer owns layout, type, grid, colour, logo.
6. **One central brand config.** Fonts, colours, CTA styles, footer, logo position, spacing, disclaimer, social links stay in the existing `studio_brand_profile` (surfaced via `brand.ts`). Templates *read* it; they never hardcode brand values.
7. **Backward compatible.** Existing campaigns, library assets, `director_report`, statuses, and the publish chain keep working untouched.

## Phase 0 — Prove ONE template (the gate)

Build the full pipeline behind a **single** template ("Hero" — one dominant photo, one headline, one CTA), then generate **2–3 test creatives** and judge them.

```text
Brief ─▶ Director SELECTS the template (Phase 0: only "Hero" available)
      ─▶ AI COPY  (Gemini flash JSON: 1 headline + 1 support line; CTA from locked library)
      ─▶ AI PHOTO (ONE image, gpt-image-2 HIGH quality; clean editorial photo with a
            reserved empty text zone — NO text / logo / graphics / UI)
      ─▶ RENDER   (SVG + real fonts → PNG: photo + logo in fixed brand zone + headline
            + support + CTA + footer + disclaimer) — for EACH requested format,
            reusing the SAME photo (deterministic crop/re-layout per safe zone)
      ─▶ Director REVIEW (agency rubric) ─▶ pass? ship : regenerate photo ONCE (cap 2)
```

**Phase 0 exit criteria (must all pass before Phase 1):**
- Text is razor-sharp; phone/website/disclaimer are the exact constants, never AI-drawn.
- Logo correctly aligned in its fixed brand zone.
- One headline + one line + one CTA; photo is the hero; real whitespace.
- The **same** single photo renders cleanly across Instagram square, Story/WhatsApp 1080×1920, and LinkedIn/Facebook landscape — safe zones respected, **no second AI call**.
- 2–3 test creatives look like agency work, not "AI posters." **If not, we iterate on the renderer/prompt — we do NOT proceed to Phase 1.**

## Phase 1 — Scale to the engine (only after Phase 0 passes)

- Expand the registry to 10–15 template modules, each implementing the same `CreativeTemplate` interface proven in Phase 0. Adding one = drop in a module, no other code changes (unlimited growth by design).
- Turn on the Director's intelligent **template selection** across the full library (scored by objective/audience/platform/intent; admin can pin one).
- Regression pass so existing flows still work.

## Files

**New (Phase 0)**
- `src/lib/studio/creative/formats.ts` — format catalogue (dimensions + per-platform safe zones).
- `src/lib/studio/creative/render.server.ts` — SVG assembly + `@resvg/resvg-wasm` rasterization; embeds the **one** photo + logo; renders every format from that photo. Per-isolate WASM + font caching.
- `src/lib/studio/creative/fonts.server.ts` — load & cache Poppins/Montserrat TTFs from the `studio-assets` bucket.
- `src/lib/studio/creative/copy.server.ts` — one Gemini-flash JSON call → compliant `{ headline, support }`.
- `src/lib/studio/creative/templates/hero.ts` + `templates/index.ts` — registry with just "Hero" in Phase 0; `selectTemplate()` returns Hero now, becomes real selection in Phase 1. Metadata client-safe; render fns server-safe. Each template declares supported formats + per-format layout.

**Modified (Phase 0)**
- `src/lib/studio/creative.functions.ts` — new orchestration (select → copy → **one** photo → render all formats → review); image `quality: "low"` → **`"high"`**; regenerate photo at most once on rejection.
- `src/lib/studio/brand.ts` — `buildCreativePrompt` becomes a **photo-only** brief (premium editorial photograph, reserved empty zone, NO text/logo/graphics/UI; keep compliance + Indian-business photography direction). `CREATIVE_TEMPLATES` superseded by the registry (kept as a shim for backward compatibility until Phase 1).
- `src/lib/studio/creative/overlay.server.ts` — logo compositing folded into the renderer's fixed, config-driven brand zone; safe fallback kept.
- `src/lib/studio/creative/review.server.ts` + `report.ts` — agency rubric (visual_impact, premium_feel, conversion_potential, brand_consistency, audience_fit, platform_suitability, mobile_readability, typography, composition, hierarchy, compliance), pass threshold **85** with hard minimums; "reject ordinary work."
- `src/routes/studio.creative.tsx` — show the selected template + a format multi-picker; existing single-image flow still works.

**Setup**
- Upload Poppins + Montserrat TTFs to the `studio-assets` bucket.
- Add dep: `@resvg/resvg-wasm` (SVG authored directly; `satori` not required).

## Technical risk

Only real risk: initializing `@resvg/resvg-wasm` in the Cloudflare Worker (WASM load + font buffers). I'll verify with a build **and** a live server-function call producing a real multi-format PNG set **before** wiring it into the UI. Fallbacks if Worker WASM init is problematic: `satori` (JSX→SVG) + resvg, or render the text/logo layer and composite over the photo with the existing `upng-js` compositor — same deterministic result. The central-config extension is additive (new optional fields default to today's values) so existing brand profiles render identically.

## Acceptance criteria (rollback, regression, freeze deps)

- ✅ Typecheck + build pass at both phases.
- ✅ **Phase 0:** 2–3 test creatives hit the exit criteria above, each consuming one AI image (a second only if the Director rejects the first).
- ✅ Same single photo → all formats, safe zones respected, no extra AI calls.
- ✅ **Phase 1:** three templates look distinctly different; a new template module registers with no other code changes; Director selects a sensible template per objective/platform and rejects a deliberately bland result.
- ✅ Changing one value in the central brand config updates all templates + formats.
- ✅ Existing Studio flows (upload, review, publish, campaigns) still work — no regressions.
- ✅ Dependency versions pinned; short stability note + rollback steps (revert new + modified files).

## After this

Once Phase 1 ships: **freeze the Creative Engine** and shift focus back to lead generation / business growth, returning later for the larger "Marketing Brain."