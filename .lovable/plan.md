# CredUnique Homepage Plan

Build the homepage only. Other pages (Services, About, Contact, Products, Blog) will be added later — nav links to them will be placeholders pointing to `/` for now so nothing breaks.

## Design Direction

- **Feel:** Professional financial consultancy — calm, structured, trustworthy. Not loan-pushy.
- **Palette:** Navy Trust (deep navy primary `#0f1b3d` / `#1e3a5f`, accent blue `#3b6fa0`, off-white surfaces `#f6f8fb`, WhatsApp green `#25D366` reserved only for WhatsApp CTAs).
- **Typography:** Inter for everything (system-safe, professional). Bold tracking-tight headings, comfortable body line-height.
- **Tokens:** Add the palette + a subtle `--shadow-soft` and `--gradient-trust` to `src/styles.css` using `oklch`. Components use semantic tokens only — no hardcoded colors.

## Page Structure (`src/routes/index.tsx`)

A single homepage route with these sections, top to bottom:

1. **Sticky Header / Nav**
   - Left: "CredUnique" wordmark + small "Strategic Loan Guidance" tagline
   - Right (desktop): Home, Services, About, Contact (placeholder links to `/`) + WhatsApp button
   - Mobile: hamburger → Sheet drawer with same links + WhatsApp button

2. **Hero**
   - Headline: "Structured Loan Guidance for Businesses & Professionals"
   - Subhead: short trust line about advisory-not-selling approach
   - Primary CTA: **Talk on WhatsApp** (green) → `https://wa.me/919949462001?text=...`
   - Secondary CTA: **Book Consultation** → scrolls to enquiry section (or `/` for now)
   - Trust strip below CTAs: "Transparent Process · Personal Advisor · Professional Support"

3. **Services Preview** — 5 clean cards (lucide icons: Building2, Home, Wallet, User, MessageSquare)
   - Business Loans, Loan Against Property, Working Capital, Personal Loans, Financial Consultation
   - Each: icon + title + 1-line description. Hover: subtle lift + border accent.

4. **Why Choose CredUnique** — 4-up grid
   - Practical Guidance · Structured Approach · Customer Support · Transparent Consultation

5. **Simple Process** — 5 numbered steps in horizontal timeline (stacks on mobile)
   - Understand Requirement → Profile Evaluation → Documentation Guidance → Lender Coordination → Support & Follow-up

6. **Founder / Trust Section**
   - Grounded copy about CredUnique's advisor-first approach (Powered by Gouranga Technologies LLP). Placeholder for founder name/photo — easy to edit later via Visual Edits.

7. **WhatsApp CTA Banner**
   - Full-width navy section with green WhatsApp button + phone number + "Reply within working hours" line.

8. **Footer**
   - Col 1: Brand + tagline + "Powered by Gouranga Technologies LLP"
   - Col 2: Quick Links (Home, Services, About, Contact — placeholders)
   - Col 3: Contact — Phone `9949462001`, WhatsApp, `info@credunique.com`, office location placeholder
   - Col 4: Social — Facebook + Instagram icons linking to provided URLs
   - Bottom bar: copyright

## Technical Details

- **Route:** edit `src/routes/index.tsx` only (replace the placeholder). Add `head()` with SEO title + meta description + og tags.
- **Components:** create small section components in `src/components/home/` (Hero, Services, WhyUs, Process, Founder, WhatsAppBanner) and shared `Header` / `Footer` in `src/components/layout/`. Keeps `index.tsx` clean.
- **WhatsApp link:** helper `getWhatsAppLink(message)` building `https://wa.me/919949462001?text=...`.
- **Email/form:** the enquiry form, database storage, and auto-emails are NOT in this scope — they will be wired when the Contact page is built. Notify/info emails are noted for that step.
- **No DB / no server functions** this round — pure frontend.
- **Icons:** lucide-react only, minimal stroke. No illustrations.
- **Responsive:** mobile-first, tested at 360px / 768px / 1280px. Sticky header collapses to hamburger.
- **Performance:** no hero image yet (text-led hero with subtle gradient backdrop); add real photography later.
- **SEO:** single H1 in hero, semantic `<section>`s, alt text on all icons via `aria-label`.

## Out of Scope (next rounds)

- Services / About / Contact / Products / Blog pages
- Enquiry form + Cloud database
- Auto-email to lead and owner
- Founder photo, real testimonials, real office address (placeholders until you provide)
