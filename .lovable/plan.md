## Step 1 — Ground Creative Studio in the Trend Report

Goal: when you carry a working package from Research → Content → Creative, the Creative Brief auto-fills with the research behind it and shows a "Grounded in Trend Report" badge — **without ever overwriting text you've typed**, and without breaking independent creative work.

Good news from the code: the data plumbing already exists. `studio_posts` stores `trend_report_id`, Content already writes it when generating from a recommendation, and the "Add creatives" link already carries `post_id` into Creative. The one real gap is that Creative Studio never reads it back. So this step is mostly a read-back plus a badge.

### Non-destructive auto-fill (hard rule)
The auto-fill is strictly additive. It seeds the Creative Brief **only when the box is empty** (`brief.trim() === ""`). If the box contains any user-entered text, it is never touched — not on first load, not when switching packages, not on re-render. Your typing always wins.

### What changes

**1. Read the trend report back in Creative Studio** (`studio.creative.tsx`)
- Extend the posts query from `id, title` to also fetch `trend_report_id`.
- When a package is opened (via the `post_id` in the URL or by selecting one), look up that post's `trend_report_id`, and if present fetch the matching row from the Research Library (`title` + `report`).

**2. Auto-fill the Creative Brief — only if empty**
- Build a short, labeled brief from the report (objective, audience, key message, SEO keywords, tone, CTA) — the same concise format Research already produces for the campaign notes.
- Seed it into the Creative Brief box **only when the box is empty**. Guarded by `brief.trim() === ""` so nothing you typed is ever clobbered.

**3. "Grounded in Trend Report: {title}" badge**
- A small, purely visual badge shown above the Creative Brief when the open package is linked to a report. Clears when you're working independently.

**4. Keep the handoff data flowing (Research → Content → Creative)**
- Confirm the footer "next step" links and the "Add creatives" link carry the working-package data (`post_id`, and through it `trend_report_id`). The Generate Campaign path already builds `topic`, `cta`, `notes`, `destination_url`, `trend_report_id`; this just makes sure nothing is dropped on the way to Creative.

**5. Independent Creative Studio stays fully working**
- No package / no report → empty brief, no badge, plus a soft one-line nudge ("Tip: start from Trend Research to auto-fill this brief"). Nothing is disabled.

### Explicitly out of scope (deferred to a later step)
- Marketing Director → Research handoff (strategy brief flowing into research). Not touched now.
- No schema changes, no new tables, no publishing work.
- Director / No-Repeat / art-director / image-generation engines stay exactly as-is.

### Technical notes
- Files touched: `src/routes/studio.creative.tsx` (read-back + seed + badge + nudge), light checks in `src/routes/studio.research.tsx` and `src/routes/studio.content.tsx` to confirm the handoff params are carried. `trend_report_id` already exists on `studio_posts`, so no migration.
- Seeding guard: only fill `brief` when `brief.trim() === ""`, so user typing is never clobbered — this is enforced in code, not just intent.
- Report fetch reads `title, report` from `studio_trend_reports` by the post's `trend_report_id` (existing RLS already scopes it to the user).
