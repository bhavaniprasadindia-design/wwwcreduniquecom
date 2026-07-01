## Where you are (quick recap)

- **Google Ads** — external, under verification
- **Landing Pages** — ✅ built (5 ad LPs + 3 SEO city pages)
- **Google Business Profile** — ✅ active
- **SEO Blog Engine** — ❌ not built
- **Referral Partner Network** — ❌ not built ← building now
- **Retargeting** — ⚠️ Pixel + GA4 already firing; activate after Ads go live
- **CRM** — later (`studio/leads` already captures leads)

Order: **Referral Partner Network first, then SEO Blog Engine, then Retargeting.**

---

## Phase 1 — Referral Partner Network page (build now)

**Route:** `/partners` · **Title used on-page:** "Partner Program" / "Referral Partner Network" (no "Refer & Earn").

**Audience:** CAs, GST practitioners, real estate agents, builders, insurance advisors, and existing clients.

### Page sections (existing CredUnique design system)
1. **Hero** — "Referral Partner Network — Partner with CredUnique." Subhead on turning your network/clients into rewarded referrals. Primary CTA scrolls to form; secondary CTA = WhatsApp.
2. **Who should partner** — icon cards per partner type.
3. **How it works** — 3 steps: Refer a contact → We handle the loan guidance & process → You earn on successful disbursals.
4. **Why partner with us** — transparent process, dedicated partner support, fast turnaround, wide lender network, guidance-only compliance.
5. **Rewards** — generic wording only: **"Attractive rewards on successful disbursals, as per our partner policy."** No commissions, no percentages.
6. **Referral form + WhatsApp** (see below).
7. **FAQ** — 6–8 Q&As with FAQ JSON-LD.
8. **Final CTA** band.

### Referral capture (form + WhatsApp)
- Form fields: **Your name**, **Your email**, **Your mobile**, **Partner type** (dropdown), **Referred person's name**, **Referred person's mobile**, optional **Loan type / notes**.
- The submitting partner is stored as the primary lead contact (name/email/mobile); the referred person's name, mobile, partner type and any notes are packed into the existing `notes` field.
- Reuses the hardened `LpLeadForm` stack: validation, Cloudflare Turnstile, honeypot.
- **WhatsApp button** pre-fills a partner-referral message via `waLink()`.
- On success: fires Meta Lead + GA4 `generate_lead` + Google Ads conversion, tagged `source_page = "referral:<partner-type>"`.

### Backend (no schema change)
- **No new database columns.** The `leads` table already has a nullable `notes` field — referral details go there.
- Extend `leadSchema` in `src/routes/api/public/leads.ts` with an optional `notes` string; persist it into the existing column. Existing website/LP lead capture is untouched.
- Update the Google Sheet mirror (`sheets.server.ts`) and lead email (`email.server.ts`) to surface the `notes`/referral details.

### Wiring & SEO
- Add "Partners" to `Header.tsx` nav (desktop + mobile) and `Footer.tsx`.
- Contextual links from Home, Services, and About → `/partners`.
- Add `/partners` to `sitemap[.]xml.ts`.
- Full `head()`: title, description, og:*, Service + FAQ + Breadcrumb JSON-LD.

---

## Phase 2 — SEO Blog Engine (build immediately after Phase 1)

Outline only; detailed plan/build to follow once the partner page is verified:
- `blog.tsx` (listing) + `blog.$slug.tsx` (article) routes.
- Article store in Lovable Cloud (title, slug, excerpt, body, cover, published, date) with public read policy.
- Article + BlogPosting JSON-LD, per-article og:image, sitemap auto-includes published posts.
- Optionally wire the Studio Content module to draft posts (draft → review → publish).
- Seed 3–5 launch articles on Hyderabad loan/finance keywords.

---

## Technical notes
- New: `src/routes/partners.tsx` + `src/components/PartnerReferralForm.tsx` (adapted from `LpLeadForm.tsx`).
- No migration. Only additive code changes to the leads endpoint (optional `notes`).
- No changes to landing pages, studio, or publishing logic.
- Verify with a build + a Playwright end-to-end form submission.

Approving this builds **Phase 1 (Referral Partner Network page)**. After you confirm it works, I'll build Phase 2 (Blog Engine).