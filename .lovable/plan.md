## Phase 1 — Lead-capture foundation (build now)

Only Phase 1 is built this turn. **Every later phase (2–5) needs your explicit go-ahead before I build it** — I'll re-state this roadmap at the start of future sessions so we never lose the thread.

Two standing rules carried into the build:
1. Website and Studio stay separate — connected only by leads + analytics, never by direct editing.
2. The Marketing Director never edits the public website. It advises; you approve.

### 1. Floating WhatsApp + Call + Consultation bar (site-wide)
- New `src/components/layout/FloatingContactBar.tsx`: fixed bottom-right with three actions — **WhatsApp** (`waLink()`), **Call** (`tel:` → `PHONE`), **Consultation** (→ `/contact`).
- Replaces the current single `StickyWhatsApp`; mounted once in `__root.tsx`; hidden on `/studio/*` and `/login`.
- Existing design tokens (navy/gold, `--whatsapp`); mobile-first compact icons that expand on larger screens.
- Each tap fires tracking (Meta `Contact` + Google Ads conversion helper).

### 2. Google Ads landing pages (conversion-only, noindex)
Five focused pages — one offer, one CTA, one form each — under `/lp/`:

```text
/lp/business-loan-hyderabad   /lp/working-capital   /lp/lap-hyderabad
/lp/personal-loan             /lp/home-loan
```

- Each `noindex, follow` so it never competes with your ranking SEO pages (which are untouched).
- Shared `src/components/lp/LandingTemplate.tsx` + `src/components/lp/LpLeadForm.tsx` drive all five: headline, sub-head, 3–4 trust points, single focused form (name, phone, optional email), strong CTA, minimal chrome (logo + phone, no nav).
- Form posts to existing `/api/public/leads` (same DB → Google Sheet mirror), tagging `source` per page (e.g. `ads:business-loan-hyderabad`).
- On success: fire Meta Lead + Google Ads conversion + thank-you state.
- Template is parameterised so future city/industry variants can be added later with unique copy — no mass generation now.
- `/lp/*` excluded from `sitemap.xml` (paid-only, noindex).

### 3. Google Ads conversion tracking (wired, ready to switch on)
- Add the Google Ads global tag beside the existing GA4 tag in `__root.tsx`, gated by a config constant in `src/lib/ga4.ts`.
- Add `trackAdsConversion(label)`; call it on every lead submit (LP forms, contact form, floating-bar taps).
- Conversion ID + label sit in one clearly-marked `TODO: paste from Google Ads` block — no rebuild to go live.
- You have no Google Ads account yet; I'll give you the exact steps to create the account + conversion action, then you paste two values.

### Technical notes
- New files: `src/components/layout/FloatingContactBar.tsx`, `src/components/lp/*`, `src/routes/lp.*.tsx`; small edits to `__root.tsx` and `src/lib/ga4.ts`.
- Reuses `src/lib/contact.ts`, `src/lib/meta-pixel.ts`, `/api/public/leads` — no backend/schema changes.
- Saved to project memory: the phased roadmap, that Phases 2–5 require your permission, and the Website/Studio separation + Director-never-edits-website rules.

### Later phases (locked — need your permission to start)
- **Phase 2:** Lead magnet (eligibility/readiness reports) + Referral/partner page.
- **Phase 3:** Google Ads go-live (your account + budget).
- **Phase 4:** Blog / SEO content engine.
- **Phase 5:** Studio upgrades — Director business-memory, Marketing Assets media library, Campaign History view.
