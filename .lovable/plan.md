# Marketing Director as the final Creative Director gate

Today the Director only does strategy. The Creative Studio already generates an
image, runs a hidden QA pass, and then **discards** the verdict. This plan makes
the Director the senior agency Creative Director that reviews, scores, corrects,
and approves every creative — and nothing enters the Library without passing.

```text
Generate → DIRECTOR REVIEW (strategy, copy, brand, layout, composition,
            typography, logo, whitespace, CTA, hierarchy, platform fit)
         → score 0–100 + pass/fail + issues + improvements + reasons
         → fail? regenerate with specific corrections (up to retry limit)
         → PASS → save to Library WITH approval report attached
         → FAIL after retries → held as "Needs attention" (NOT in Library)
You → final human approval before publishing.
```

## 1. Store the approval report (DB migration)

Add columns to `studio_assets` so every asset carries its Director verdict:
- `director_score` (int 0–100), `director_pass` (bool)
- `director_status` (text: `approved` / `held`)
- `director_report` (jsonb: issues, improvements_made, reasons, per-criterion
  scores, attempts, brief/audience/platform match flags)
- `director_reviewed_at` (timestamptz)

Includes GRANTs (admin-only, matching the existing `studio_assets` policy).

## 2. Upgrade the Director's review brain (`review.server.ts`)

Expand the reviewer from a narrow logo/colour check into a full Creative
Director rubric. New `CreativeReview` shape returns:
- `score` (0–100) and `pass` (threshold-based)
- per-criterion scores: strategy/brief match, copy, branding, layout,
  composition, typography, logo placement, whitespace, CTA visibility, visual
  hierarchy, platform suitability, audience fit, compliance
- `issues[]`, `improvements_made` (filled on later attempts), `reasons[]`
  (why approved/rejected), `corrections` (fed back into regeneration)

It will receive the **full campaign context** — original brief, target audience,
platform, loan product, offer, and CredUnique brand guidelines — and explicitly
verify the creative matches them. Still fails safe (returns null) if the model
is unavailable, so generation never hard-crashes.

## 3. Make the generation loop a real approval gate (`creative.functions.ts`)

- Raise the loop to a configurable **retry limit (default 3)** and **pass
  threshold (default 80)**; track the best attempt and accumulate corrections.
- When the asset's `post_id` links to a campaign, load the campaign brief /
  audience / platform and pass it into the review for true brief-matching.
- On **pass**: save the asset with `director_status='approved'` and the full
  `director_report`.
- On **fail after retries**: save with `director_status='held'` (kept for your
  inspection and one-click regenerate) — it will **not** show in the Library.
- Apply the **same gate to batch generation** so every platform variant is
  reviewed and scored.
- Carry the verdict through `replace`/regenerate paths too.

## 4. Surface the approval report in the UI (`studio.creative.tsx`)

- Filter the Library to `director_status='approved'` only (held items live in a
  separate "Needs attention" strip with score + reason + Regenerate).
- Beside every approved creative, show a **Director Approval** panel: score
  badge (0–100, colour-coded), pass stamp, criteria breakdown, issues found,
  improvements made, and reasons for approval — so you can see *why* it passed.
- Show live status while generating ("Director reviewing… attempt 2 of 3").

## 5. Learning loop (continuous improvement)

Before each generation, load a compact summary of recent **approved vs held**
reports (common failure reasons + what high-scoring creatives did well) and
inject it into the prompt as "lessons from the Director's past reviews", so
future generations avoid repeat mistakes. This reuses the existing assets table
(no new learning table needed) and stays credit-light (one extra lightweight
read, no extra AI call).

## Defaults chosen (tell me to change any)
- Pass threshold: **80/100**. Retry limit: **3 attempts**.
- Creatives that never pass are **held out of the Library**, not deleted.
- You remain the final human approver before publishing.

## Technical notes
- Files: migration (new `studio_assets` columns + GRANTs),
  `src/lib/studio/creative/review.server.ts`,
  `src/lib/studio/creative.functions.ts`, `src/routes/studio.creative.tsx`,
  small additions to `src/lib/studio/brand.ts` (lessons-learned prompt slot).
- Cost: same one-AI-image-per-attempt model; the review uses the existing
  multimodal QA call. Worst case 3 image calls + 3 reviews per creative; typical
  case 1–2. The confirm-cost dialog already in place still applies.
- No change to publishing/human-approval flow; this gate sits before save.
