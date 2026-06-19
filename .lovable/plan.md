# Credit Resolution & Funding Readiness — Full Build (with enhancements)

The page and backend don't exist yet (the earlier plan was interrupted), so this plan builds the complete `/credit-resolution-funding-readiness` page in the existing CredUnique design system **and** includes every enhancement you listed. URL, brand styling, navigation behavior, security model, and email/sheet workflows follow existing site conventions exactly.

## 1. Page route & content (`src/routes/credit-resolution-funding-readiness.tsx`)

Single `<h1>` via `PageHero`. Sections in order, all using existing components (`Header`, `Breadcrumbs`, `Footer`, cards, `Accordion`, `table.tsx`) and navy/white/gold tokens:

1. **Hero** — headline, provided subheadline, 4 trust-indicator badges, primary CTA "Get Free Credit Resolution Assessment" (scroll to form), secondary "Talk to an Advisor" (WhatsApp).
2. **Who This Service Is For** — 6 premium icon cards.
3. **Common Credit Challenges** — responsive 6-card grid.
4. **How Our Process Works** — 6-step numbered timeline.
5. **What Happens After Submission** — 6-step visual flow.
6. **Expected Process Timelines** — table + verbatim timeline disclaimer.
7. **Credit Resolution Assessment Form** — see section 3.
8. **Why Choose CredUnique** — 4 feature cards.
9. **Funding After Credit Resolution** *(NEW SEO section, placed before FAQ)* — title + the three provided advisory paragraphs, no guarantees.
10. **FAQ** — `Accordion` with the 9 provided questions, advisory answers.
11. **Important Disclaimer** — distinct compliance block, verbatim text.
12. **Related Funding Solutions** *(NEW, above Final CTA)* — 4 service cards (existing card design) linking internally to Business Loans (`/business-loan-consultant-hyderabad`), Loan Against Property (`/loan-against-property-hyderabad`), Working Capital Finance (`/working-capital-funding-hyderabad`), Business Banking Solutions (`/business-banking-solutions`).
13. **Final CTA** — headline/subheadline + primary (form) and secondary "Contact CredUnique".

## 2. Discoverability (no header nav item)

- Discreet link on `/services` (existing category-card link pattern).
- Footer Quick Links entry.
- `sitemap[.]xml.ts` entry (priority 0.8, monthly).
- `Header.tsx` untouched.

## 3. Assessment form (sections A–G + enhancements)

Client component reusing the contact form's validation stack (name/phone/email/MX, Turnstile, honeypot, +91 formatting). Fields:

- A Basic: Name, Mobile, Email, City
- B Professional: Occupation, Employment Type, Monthly Income Range
- C Funding Objective: dropdown (8 options incl. "Not Sure")
- **Preferred Contact Time** *(NEW, below Funding Objective, optional)*: Morning / Afternoon / Evening / Any Time
- D Credit: Approximate Credit Score (5 ranges), Existing Overdues Yes/No
- E Current Challenges: 6 checkboxes (multi-select)
- F Credit Report Upload (optional, PDF only, ~10 MB, CIBIL/Experian/CRIF/Equifax) + provided helper copy **plus the new line**: "Uploading your latest credit report helps us assess your profile faster and provide more accurate guidance."
- G Consent: required checkbox, verbatim text

**Marketing attribution** *(NEW)*: on mount, capture `utm_source/utm_medium/utm_campaign` from the URL query, plus `document.referrer` and the current landing-page path; submit them as hidden values.

Required to submit: Name, Mobile, Email, Consent, Turnstile. Everything else optional.

## 4. Backend

**New table** `public.credit_resolution_requests` (migration with GRANTs + RLS mirroring `leads`: insert blocked for anon/authenticated via `WITH CHECK (false)`, select/update for admin/staff, all for service_role). Columns: standard id/created_at/updated_at + full_name, contact_number, email_address, city, occupation, employment_type, monthly_income_range, funding_objective, **preferred_contact_time**, credit_score_range, has_overdues, credit_challenges (text[]), report_path, consent, status, **lead_priority**, **case_reference (unique)**, **utm_source, utm_medium, utm_campaign, referrer, landing_page**, email_notified_at, ack_sent_at, sheet_synced_at. Updated-at trigger like `leads`. A mirror row is also written to `leads` (`source_page: "credit-resolution"`) to preserve existing CRM/sheet tooling.

**Case reference `CR-YYYY-XXXX**` *(NEW)*: generated DB-side via a `BEFORE INSERT` trigger + a per-year counter table (atomic upsert returning the next number), zero-padded to 4 digits, guaranteeing uniqueness without race conditions.

**Lead priority `HIGH/MEDIUM/LOW**` *(NEW)*: computed in the server route from your rules — HIGH = report uploaded AND objective in {Business Loan, LAP, Working Capital} AND score 650+; MEDIUM = report uploaded OR a real objective selected; LOW = no report AND objective is Credit Improvement Only / Not Sure. Stored on the row and sent to the sheet.

**Private storage bucket** `credit-reports` (storage tool, not public). File uploaded server-side with the admin client; path stored on the row. No public read policy.

**New server route** `src/routes/api/public/credit-resolution.ts` (multipart/form-data):

1. Zod-validate; run name/phone/email/MX + Turnstile + honeypot.
2. Verify PDF + size; upload via `supabaseAdmin` (imported inside handler).
3. Insert row (DB returns generated `case_reference`); compute & store `lead_priority`; insert mirror `leads` row.
4. Fire-and-forget (`Promise.allSettled`): admin email, customer acknowledgement email, Google Sheet append.
5. Return `{ ok, case_reference }` to the client.

**Emails** (new templates + registry entries, existing branded layout):

- `credit-resolution-internal` → [info@credunique.com](mailto:info@credunique.com) — all submitted fields **plus Case Reference, Lead Priority, Preferred Contact Time, Credit Report Uploaded: Yes/No**.
- `credit-resolution-acknowledgement` → customer — subject "Credit Resolution Assessment Request Received", provided body **plus Case Reference** and the next-step line: "Our team will review the information submitted and contact you regarding the next stages of assessment."

**Google Sheet** — extend `sheets.server.ts` with `appendCreditResolutionToSheet` appending to a "Credit Resolution" tab, including **case_reference, lead_priority, preferred_contact_time, and the UTM/referrer/landing_page** columns; graceful no-op if connector/sheet unset (same as current).

## 5. Success state *(enhanced)*

After submission, replace the form with: "Assessment Request Received", "Case Reference: {case_reference}", the provided thank-you + next-steps copy, and two buttons — **WhatsApp** and **Back to Services** (`/services`).

## 6. SEO

Route `head()`: meta title & description (verbatim from original spec), canonical + og:url `https://www.credunique.com/credit-resolution-funding-readiness`, og:title/description, Twitter card tags. JSON-LD: `FinancialService` (with local address/geo for Local SEO), `FAQPage`, `BreadcrumbList`. On-page `Breadcrumbs`.

## Technical notes / constraints

- PDF stays in a **private** bucket, uploaded server-side; no anon write policy exposed.
- Case reference generated atomically in the DB (trigger + counter table) so concurrent submissions never collide.
- Extended fields live in the dedicated table; a mirror `leads` row keeps existing automation intact.
- All copy (FAQ, new SEO section, disclaimer, emails) stays advisory-first — no guarantee/repair/instant/delete-history language.
- No changes to Header navigation, existing routes, or the existing security/email/sheet workflows beyond the additive extensions above.

## Verify

Build passes; load the page (desktop + mobile), confirm single H1, working internal links incl. the new Related Funding Solutions cards, card hover/lift, table, new SEO section placement, and a test submission (DB row + generated case reference + correct lead priority + stored PDF + emails enqueued with case ref/priority + sheet append attempt + success screen showing the case reference).