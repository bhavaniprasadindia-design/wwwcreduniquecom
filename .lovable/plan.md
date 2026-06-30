No new architecture and no new tables. Two focused pieces of work on the existing Marketing Studio: (1) turn the placeholder **Leads** module into a real CRM screen backed by your Google Sheet, and (2) audit and fix the **missing links between Studio sections** so the funnel flows end to end.

## Part 1 — Leads CRM screen (Google Sheets as source of truth)

Today `/studio/leads` is just a placeholder card. Leads already land in your Google Sheet (columns: timestamp, name, contact, email, source, status) via the existing `/api/public/leads` pipeline. We build a real management screen on top of that Sheet — nothing about capture changes.

**What it will show**
- A live table of leads read directly from your Google Sheet (the primary record), newest first.
- Columns: date, name, contact number, email, source, status.
- Search box (name / phone / email) and filters by status and source.
- Top summary chips: total leads, new (last 7 days), and a count per status.
- Per-row quick actions: Call (`tel:`), Email (`mailto:`), WhatsApp (`wa.me`) — so the team can act in one click.
- A status dropdown per row (New → Contacted → Qualified → Consultation → Won / Lost) that writes the new status straight back into the Sheet's status column.
- An "Open Google Sheet" button to jump to the full sheet for anything deeper.

**How it reads/writes the Sheet**
- A new server function `src/lib/studio/leads.functions.ts` (auth-gated with `requireSupabaseAuth` + admin/moderator role check) that:
  - `listLeads`: reads the Sheet range via the existing Google Sheets connector gateway (same gateway and `CREDUNIQUE_LEADS_SHEET_ID` already used by `src/lib/leads/sheets.server.ts`).
  - `updateLeadStatus`: updates the status cell for a given row in the Sheet.
- Helper logic in `src/lib/studio/leads.server.ts` for the gateway calls (read + targeted cell update), reusing the existing sheet-name fallback logic.
- Sheets is treated as slow storage: the screen loads on demand and on manual refresh (no polling), with clear error handling if the connector or sheet is unavailable.

**Nav change**
- Flip the **Leads** item in `src/lib/studio/nav.ts` from `status: "soon"` to `"active"` and update its description.

```text
Google Sheet (primary)  ──read──>  /studio/leads CRM table
        ^                                  │
        └──────── status write-back ───────┘
```

## Part 2 — Fix missing interlinking between Studio sections

Audit of the studio modules shows most steps are dead ends — they finish a step but offer no way to move to the next one. Current cross-links found:
- Content → Creative ✓
- Creative → Brand, Settings ✓
- Publishing → Settings ✓

Everything else has no "next step" link. We add consistent **"Continue to → [next step]"** CTAs so the funnel (Research → Plan → Create → Reuse → Review → Publish → Leads → Learn) connects:

| Module | Add link to |
|---|---|
| Trend Research | → Content Studio (turn a recommendation into content) |
| Content Studio | → Review & Approve (already links to Creative; add Review) |
| Creative Studio | → Review & Approve |
| Review & Approve | → Publishing |
| Publishing | → Leads (see the enquiries this generates) |
| Drafts | → Review & Approve / Publishing per item |
| Marketing Intelligence (Learn) | → Trend Research (close the loop with insights) |

Implementation: a small shared `StudioNextStep` component (one consistent footer CTA pattern) dropped at the bottom of each module route, plus verifying the Director's end-to-end flow references the same steps. Dashboard funnel chips in `studio.index.tsx` will also become clickable links to each stage.

## Technical notes
- No database migration. The `leads` table keeps working as-is for capture; the CRM reads/writes the Sheet per your "Sheets primary" choice.
- The leads server functions require the `requireSupabaseAuth` bearer middleware that the Studio already uses; reuse it, don't re-add `attachSupabaseAuth`.
- All reads go through the Lovable connector gateway (`google_sheets/v4`) — never the Google API directly.
- Quick-action and status-write UI stays in the Studio shell and design system; no changes to public site or capture forms.

## Out of scope (per your direction)
- No email nurture sequences, no blog/SEO engine, no new landing pages, no DB-primary CRM.
