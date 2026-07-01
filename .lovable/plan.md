# Hero Template Refinement — Director's Notes + Config Object

All changes are deterministic and live almost entirely in `src/lib/studio/creative/render.server.ts` (the one AI-generated photo is untouched). The CTA color is already exactly `#2563EB`, so no color change is needed.

## 0. Centralize tuning into a config object (foundation)

Before touching layout logic, extract every hardcoded magic number in the Hero renderer into a single `HERO_CONFIG` object at the top of `render.server.ts` (typed, documented). This is the base all other changes build on, so future tuning never requires rewriting rendering logic.

Config groups (values are relative-to-`base` ratios where the current code uses them, plus absolute knobs where relevant):
- **margins**: `marginRatio` (side margins, land vs portrait), `bottomSafeInsetRatio` (new — platform-safe bottom zone).
- **overlay**: `topScrimMaxA` + `topScrimExp`, `bottomScrimMaxA` + `bottomScrimExp`, `contentScrimMaxA` + `contentScrimExp`, `footPlateHeightRatio` + `footPlateAlpha`.
- **type sizes** (as ratios of `base`): `headlineRatio` (land/portrait), `headlineLineH`, `supportRatio`, `supportLineH`, `ctaRatio`, `disclaimerRatio`, `disclaimerLineH`, `footerRatio`.
- **type limits**: `headlineMaxLines`, `supportMaxLines`, `disclaimerMaxLines`, and `minFontRatio` floors used by auto-fit.
- **cta**: `ctaPadXRatio`, `ctaPadYRatio`, arrow gap/length ratios.
- **gaps**: the inter-block spacing ratios (`gHead`, `gSup`, `gCta`, `gFoot`, etc.).
- **colors**: existing brand tokens (`NAVY_DEEP`, `ROYAL`, `GOLD_BRIGHT`, `WHITE`, support/disclaimer greys) moved into the config for one source of truth.

`renderHero` reads exclusively from `HERO_CONFIG` — no inline literals left in layout math. This makes items 1–4 below simple value/logic changes rather than scattered edits.

## 1. Never clip text again (auto-fit + copy limits)

**Problem:** the renderer hard-clips with `wrap(...).slice(0, 2)` / `.slice(0, 3)`, so any overflow line silently disappears mid-word (the "…robust business…" cutoff).

**Fix — auto-fit helper.** Add `fitText(font, text, startSize, maxWidth, maxLines, minSize)` that steps the size down until the wrapped text fits within `maxLines` at `maxWidth`, returning final size + wrapped lines. Driven by the config floors. Applied to:
- **Headline** — `headlineMaxLines`, fit to `contentW`.
- **Support / subhead** — `supportMaxLines`, fit to `contentW`.
- **Disclaimer** — `disclaimerMaxLines`, fit to `contentW`.
- **CTA pill** — shrink label size until the full pill (label + gap + arrow + padding) fits within `contentW`.

Edge-case ellipsis on the last allowed line only if text still won't fit at the floor size (copy limits below should prevent this).

**Fix — enforce copy limits** in `src/lib/studio/creative/copy.server.ts`: tighten the `clamp` maximums and model instructions so generated copy stays within what auto-fit renders cleanly at premium sizes. Belt-and-suspenders with auto-fit.

Result: headline, subhead, CTA, and disclaimer are guaranteed never to clip or overflow on square (1080×1080), story (1080×1920), or landscape (1200×628).

## 2. Remove the gold eyebrow

Delete the gold "STRATEGIC FINANCIAL GUIDANCE" eyebrow and its short gold rule from the Hero layout. Remove its height from the block-height calculation so the **headline moves up**, giving a cleaner, more premium hierarchy carried by logo + headline alone.

## 3. Darker overlay for readability

Raise `contentScrimMaxA` (currently `236`) toward near-opaque and steepen `contentScrimExp` in `HERO_CONFIG` so white type reads crisply over busy photography, while the top third stays light enough for the photo to breathe.

## 4. Platform-safe margins (footer/disclaimer)

Add `bottomSafeInsetRatio` (~8–10% of height) to `HERO_CONFIG` and lift the whole bottom-anchored content block by it, so footer contact + disclaimer sit inside the zone Instagram, Facebook, LinkedIn, and WhatsApp feed UI never overlaps. Left margin unchanged, as requested.

## Out of scope
- No left-margin increase.
- No change to the AI photo step, formats, publishing, or the Creative Director scoring loop.

## Technical notes
- `src/lib/studio/creative/render.server.ts` — add `HERO_CONFIG`, refactor `renderHero` to read only from it, add `fitText`, apply auto-fit, drop eyebrow block, bump content scrim, add bottom safe inset.
- `src/lib/studio/creative/copy.server.ts` — tighten clamp limits + prompt guidance.
- Verify with a production build and a rendered test creative across all three formats to confirm no clipping and correct safe margins.
