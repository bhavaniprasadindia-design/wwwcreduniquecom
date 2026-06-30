## Goal

Expand and properly separate the Director page's targeting lists, keeping **Loans**, **Audiences**, and **Industries** as three distinct asset categories. Today the Director's "Audience" dropdown wrongly reads from the `industry` category and no `audience` category exists. This plan introduces a real `audience` category, expands Loans and Cities, and leaves Industries untouched.

## Part 1 — New `audience` asset category (schema + code)

The `studio_assets_library.category` column has a CHECK constraint allowing only: loan, industry, city, language, offer, campaign_type. A migration will extend it to also allow `audience`.

Code changes to register the new category everywhere it's used:
- `src/lib/studio/assets.ts`: add `"audience"` to the `AssetCategory` type and an entry in `ASSET_CATEGORIES` (label "Audiences", icon `Users`, helper "Broad borrower types — used for campaign audience targeting."). This makes it manageable on the Business Assets page automatically.
- `src/routes/studio.director.tsx`: change the `opts()` helper type to include `"audience"` and repoint the **Audience** dropdown from `opts("industry")` to `opts("audience")`. Industries stay in the library for Research/other modules.

## Part 2 — Data inserts (all `is_active = true`, appended via `sort_order`, deduped by the existing unique (category, name) constraint)

### Loans / products (added on top of existing 7)
Term Loan, MSME / SME Loan, MUDRA Loan, Unsecured Business Loan, Machinery / Equipment Loan, Invoice / Bill Discounting, Overdraft Facility, Cash Credit (CC), Working Capital OD, Dropline Overdraft, Letter of Credit (LC), Bank Guarantee (BG), Trade / Import-Export Finance, Channel / Supply Chain Finance, Project Finance, Startup Loan, Business Expansion Loan, Warehouse Finance, MSME Government Scheme Finance, Lease Rental Discounting, Construction Finance, Plot / Land Loan, Home Improvement Loan, Home Loan Balance Transfer, Professional Loan (Doctors / CAs), Two-Wheeler Loan, Used Car Loan, Commercial Vehicle Loan, Gold Loan, Loan Against Securities (Shares / Mutual Funds), Loan Against Fixed Deposit, Education Loan, Agriculture Loan, Balance Transfer / Top-up

### Audiences (new `audience` category — broad borrower types, NOT industries)
Business Owner, Salaried Individual, Self-Employed Professional, Self-Employed Non-Professional, MSME / Small Business, Startup / New Business, Women Entrepreneurs, First-Time Home Buyers, Existing Borrowers (Balance Transfer)

### Industries
Unchanged — existing 8 stay active.

### Cities (added on top of existing 4)
Nizamabad, Mahbubnagar, Nalgonda, Suryapet, Siddipet, Sangareddy, Secunderabad, Adilabad, Vijayawada, Bengaluru, Visakhapatnam, Tirupati, Kurnool, Rajahmundry, Kakinada, Guntur, Nellore

## Technical detail / order of operations

1. Migration: drop and recreate `studio_assets_library_category_check` to include `'audience'`.
2. After it runs, code edits to `assets.ts` and `studio.director.tsx` register and surface the new category.
3. Data insert into `public.studio_assets_library (category, name, sort_order, is_active)` for the new loans, audiences, and cities. The unique (category, name) constraint prevents duplicates.
4. All entries remain editable/removable at `/studio/assets`.

No other Studio module breaks: those still read `industry` independently.
