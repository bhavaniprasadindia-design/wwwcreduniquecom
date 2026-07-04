# Balance Transfer + Top-Up Landing Page

A new standalone ad-destination page at `/balance-transfer-topup`, built to match the existing `/lp/*` design system and conversion patterns. Nothing on the homepage, services page, or site navigation is modified.

## Key decisions (from your answers)
- **Minimal LP chrome** — logo + WhatsApp button only, no site nav (same shell style as existing `/lp/*` pages).
- **WhatsApp number:** every CTA, button, and pre-filled link on this page uses **+91 9949462001** (`wa.me/919949462001`) — not the homepage number. This is scoped to this page only; the shared contact number and homepage links are untouched.
- **Calculator CTA** just opens WhatsApp (pre-filled with the visitor's inputs) — no silent DB writes. Only the lead form writes to the database/Sheet.

## Page structure (`/balance-transfer-topup`)
1. **Hero** — headline "Still Paying Your Old Home Loan Rate? Hyderabad Techies Are Saving ₹8,000–15,000/Month by Switching.", subheadline, primary CTA "Check My Savings in 60 Seconds" (smooth-scrolls to calculator), secondary "Talk on WhatsApp" (wa.me/919949462001), and a trust strip (8+ years advising Hyderabad professionals · Multi-bank network · No spam calls, advisor-led only).
2. **"Are You Overpaying?"** — two-column visual comparison (now vs BT+Top-Up), illustrative, with "indicative, not an offer" disclaimer.
3. **BT + Top-Up Calculator** — new dedicated component (see technical notes). Inputs: current outstanding, current rate, current EMI, remaining tenure, top-up needed. Outputs: estimated new EMI, estimated monthly savings, estimated top-up eligible amount. CTA "Discuss My Exact Savings" opens WhatsApp pre-filled with their inputs. Required disclaimer shown directly under it.
4. **"Who this is for"** — 4 cards (salaried IT/software professional; existing home loan/LAP running 2+ years; CIBIL 750+; wants to reduce EMI or unlock funds).
5. **"How it works"** — reuses the homepage 5-step Process component, with step 1 reframed to mention BT+Top-Up.
6. **Lender network** — reuses the existing `LenderLogos` strip as-is.
7. **FAQ** — accordion with the 5 questions (CIBIL impact, documents, timeline, processing fee, top-up without transfer).
8. **Final CTA** — WhatsApp CTA block plus a campaign-tagged lead form (name/phone/email) so visitors who prefer a callback are captured.

## Technical notes
- **Route:** `src/routes/balance-transfer-topup.tsx` → `createFileRoute("/balance-transfer-topup")`, `head()` with page-specific title/description + `robots: noindex, follow` + canonical (matching the `/lp/*` convention). No og:image (none meaningful).
- **New component `src/components/lp/BtTopUpCalculator.tsx`** — a fresh calculator (EMI math adapted from `EligibilityCalculator`) so the homepage calculator is not modified. Computes new EMI at an indicative lower rate, monthly savings vs current EMI, and indicative top-up amount. WhatsApp CTA builds a `wa.me/919949462001` link pre-filled with all inputs (same pre-fill style as the homepage).
- **Lead form:** reuse `LpLeadForm`, posting to the existing `/api/public/leads` pipeline (DB → Google Sheet mirror). Campaign tagging uses the existing `source_page` mechanism — the form is passed a source that stores `ads:meta_bt_topup_hyderabad`, so these leads appear separately in both the database and the Google Sheet with no schema or API changes. `LpLeadForm` gets one small, backward-compatible optional prop to point its WhatsApp success button at 9949462001 (default behavior for all other pages unchanged).
- **Process reuse:** add an optional `steps` override prop to the shared `Process` component (defaulting to the current homepage steps), so this page can reframe step 1 without changing the homepage.
- **Meta Pixel / GA4 wiring** (matches existing pattern):
  - Page view — fired automatically by the root route tracker.
  - Calculator use — `trackContact` + `trackAdsConversion("lead")` on the calculator's WhatsApp CTA.
  - WhatsApp CTA clicks (hero, final CTA) — `trackContact` + `trackAdsConversion("lead")` with distinct `content_name` labels.
  - Lead form submit — already fires `trackLead` + `trackGenerateLead` + `trackAdsConversion` inside `LpLeadForm`.
- **Performance / mobile:** no new raster images (icons via existing lucide set, lender logos already lazy-loaded), mobile-first layout, all sections responsive — suited to majority-mobile paid traffic.
- **Compliance:** the required disclaimer ("This is an indicative estimate only, not a loan offer or approval. Final eligibility, rate and top-up amount are determined by the lender. CredUnique is an independent advisory and does not extend credit directly.") is placed at the calculator, and the standard advisory footer note is included.

## Out of scope / untouched
- Homepage, services page, and main navigation — no edits.
- Shared `contact.ts` WhatsApp number — unchanged; the new number is used inline on this page only.
- No database migration or leads-API change.