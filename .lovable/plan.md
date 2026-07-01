## Goal

Turn the `/partners` page into a two-form flow that matches how a referral network really grows: people **apply to become a partner** first, then **refer clients**. Both forms use the same hardened lead pipeline (`/api/public/leads` → database → Google Sheet → email) — no new backend, no schema change.

## UX

A single card with a **tabbed switch** (using the existing `Tabs` component):

```text
┌───────────────────────────────────────┐
│  [ Become a Partner ] [ Refer a Client ]│
├───────────────────────────────────────┤
│  (selected form renders here)          │
└───────────────────────────────────────┘
```

- **Tab 1 — Become a Partner** (new): the onboarding application.
- **Tab 2 — Refer a Client** (existing form, unchanged behaviour).

The current "Rewards + Form" section keeps its left-hand rewards copy; the right column becomes the tabbed card. The page hero's "Become a partner" button and the final CTA scroll to `#refer` and default the card to the **Become a Partner** tab.

## The two forms

### Become a Partner (new)
Fields:
- Your full name *(required)*
- Your email *(required)*
- Your mobile *(required, +91, same phone UX)*
- Partner type *(required dropdown — reuse `PARTNER_TYPES`)*
- Company / firm name *(optional)*
- City / location *(optional)*
- Message / why you'd like to partner *(optional textarea)*

On submit → `source_page = "partner-signup:<type>"`, and company, city, message packed into the existing `notes` field, e.g.
`Partner application | Type: Chartered Accountant | Company: ABC & Co | City: Hyderabad | Message: ...`

Success state: "Application received — our partner team will reach out to get you onboarded." plus a WhatsApp button.

### Refer a Client (existing)
Unchanged. Still tags `source_page = "referral:<type>"` and packs the referred person into `notes`.

## Reward / analytics tagging
- Become a Partner submit fires Meta `Lead` + GA4 `generate_lead` + Ads conversion with `content_name: "Partner Signup"`.
- Refer a Client keeps `content_name: "Partner Referral"`.

This lets you distinguish new partners from referrals in the sheet (`source_page`), in email subject, and in analytics.

## Copy touch-ups
- Intro/hero already say "Become a partner" — keep.
- Add a short line under the tabbed card heading explaining the two paths ("New here? Apply to become a partner. Already a partner? Refer a client.").
- One FAQ added: "How do I become a partner?" pointing to the application tab.

## Technical details

- **New component** `src/components/partners/PartnerJoinForm.tsx` — adapted from `PartnerReferralForm.tsx`: same validation helpers (`validateFullName`, `validateIndianMobile`, `validateEmailSyntax`, email-suggest), Turnstile, honeypot, and `/api/public/leads` POST. Builds its own `notes` string and uses `content_name: "Partner Signup"`.
- **New wrapper** in `src/routes/partners.tsx` (or a small `PartnerForms.tsx`) using `Tabs`, `TabsList`, `TabsTrigger`, `TabsContent` from `@/components/ui/tabs`, with `defaultValue="join"`. The wrapper carries the `id="refer"` anchor so existing scroll links land on it.
- **No backend change** — `leadSchema` already accepts optional `notes` (max 2000); company/city/message fit comfortably. Google Sheet mirror and lead email already surface `notes`.
- `PartnerReferralForm.tsx` stays as-is; its inner `id="refer"` is removed and the anchor moves to the tab wrapper so both tabs share the same scroll target.
- No new dependencies; reuses the existing design system (surfaces, gold CTA, card styling).

## Verification
- `tsgo` typecheck on the changed files.
- Build stays green.
- Playwright: load `/partners#refer`, confirm both tabs render, switch tabs, submit the Become-a-Partner form through a mocked/real pipeline and confirm success state + correct `source_page` tag.
