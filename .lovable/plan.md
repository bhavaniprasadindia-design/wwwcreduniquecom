# Live Per-Account Credit Readout

Add an at-a-glance credit estimate beside every account checkbox and a running batch total, so the pricey Gemini-route accounts are obvious before you hit Generate — and you can uncheck just those.

## How the estimate is derived

Cost is driven by the **concept assigned to each account**, not the account itself:
- Concept medium `photo` → `openai/gpt-image-2` → **cheap** (~0.06 credits/account incl. text calls)
- Concept medium `illustration` / `abstract` → `google/gemini-3-pro-image` → **expensive** (~0.60 credits/account, ~10× more)

Assignments already exist in `accountConceptPreview` (checked accounts are index-mapped to `plan.concepts`). We reuse that same mapping so the readout matches exactly what will generate. Numbers are labelled **"est."** because the Art Director can occasionally re-route a medium at generation time.

## Changes (all in `src/routes/studio.creative.tsx`, presentation only)

1. **Cost constants + helper** (near the top of the component or a small local const):
   - `CREDIT_PER_PHOTO = 0.06`, `CREDIT_PER_GEMINI = 0.60`.
   - `routeForMedium(medium)` → `{ label: "Gemini" | "Standard", credits, isPremium }` using `conceptMedium`.

2. **Per-account estimate map** (new `useMemo`, `accountCreditMap`):
   - Build `Map<accountKey, { credits, isPremium, mediumLabel }>` from `accountConceptPreview` (so only checked accounts have an assigned concept/estimate).

3. **Badge next to each checkbox** (in the `accts.map` block, ~line 1877):
   - For a **checked** account: show `~0.60 ⚡` in a warning/premium color when `isPremium`, else `~0.06` in muted color, next to the existing `w×h` size.
   - For an **unchecked** account: keep just the size (no concept assigned yet), optionally a faint dash so the column aligns.

4. **Batch total** (footer, ~line 1911):
   - New `useMemo` `batchCreditEstimate` summing `accountCreditMap` → `{ total, premiumCount, premiumCredits }`.
   - Replace/extend the "N account(s) — N AI image credits" line with: `~X.XX credits est. — includes N Gemini-route account(s) (~Y.YY)`, with the Gemini portion highlighted so the expensive share is visible.

5. **Concept preview rows** (~line 1897): append the same per-row estimate + a small "Gemini" tag on premium rows, so the preview list and the checkboxes agree.

## Visual treatment
- Use existing semantic tokens only (e.g. `text-muted-foreground` for standard, a warning/`text-primary`-style accent for Gemini/premium) — no hardcoded colors, dark-mode safe.
- A tiny lightning/zap glyph (already have `lucide-react`) marks premium rows; keep it subtle.

## Explicitly unchanged
Selection logic, concept assignment, `runCampaign`, generation/routing, packaging (zip/Excel/summary), captions, Director gate. This is a read-only cost display layered on existing state.

## Verify
- Check 3 accounts (mixed mediums) → each shows its estimate, premium ones flagged, footer total = sum, Gemini subtotal correct.
- Check all 13 → total updates live; unchecking a flagged account drops the total by ~0.60 and the standard ones by ~0.06.
