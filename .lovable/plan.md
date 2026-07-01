# CredUnique Ecosystem Backlinks Plan

Goal: build natural, contextual authority links from credunique.com to the two live sites in the business ecosystem, without link-stuffing. The parent company gets a clean sitewide + legal presence; the founder stays an editorial mention on About + structured data only (not a sitewide footer link).

Two destinations:
- Parent company: `https://gourangatechnologies.com`
- Founder: `https://bhavaniprasad.in`
- Founder name/title used on About: **Bhavani Prasad — Founder & Strategic Financial Consultant**

Final link distribution:
- Footer → Gouranga Technologies LLP (sitewide)
- About → Gouranga Technologies LLP + Bhavani Prasad
- Contact → Gouranga Technologies LLP
- Terms → Gouranga Technologies LLP
- Privacy → Gouranga Technologies LLP
- Organization & Person schema → parent company + founder

## 1. Central URL constants (`src/lib/contact.ts`)
Add one source of truth:
```
export const PARENT_COMPANY_URL = "https://gourangatechnologies.com";
export const PARENT_COMPANY_NAME = "Gouranga Technologies LLP";
export const FOUNDER_URL = "https://bhavaniprasad.in";
export const FOUNDER_NAME = "Bhavani Prasad";
```

## 2. Footer (sitewide) `src/components/layout/Footer.tsx`
Convert the existing plain-text "Powered by Gouranga Technologies LLP" line into a single subtle link → gourangatechnologies.com. **No founder link in the footer.** Keep styling muted and unchanged otherwise; one link only.

## 3. About page (most valuable) `src/routes/about.tsx`
Two targeted in-content editorial links — the strongest signal, and the only place the founder is linked:
- **Leadership section**: replace the generic "Team CredUnique" framing. Name the founder in the heading/intro — "Bhavani Prasad — Founder & Strategic Financial Consultant" — and add: "CredUnique is an initiative of Gouranga Technologies LLP. Learn more about the founder's journey and expertise." Founder name → bhavaniprasad.in; company name → gourangatechnologies.com. Update the founder photo `alt` to "Bhavani Prasad, Founder of CredUnique".
- **Brand Introduction paragraph**: link the existing "Gouranga Technologies LLP" mention to the parent site (single occurrence; the Office Presence mention stays plain text to avoid duplicate anchors on one page).

## 4. Structured data / JSON-LD
Reinforce the entity graph so search engines understand the relationships, not just the hyperlinks:
- **`src/routes/index.tsx`** Organization schema: add `parentOrganization` (Gouranga Technologies LLP + url) and `founder` (Person: Bhavani Prasad, url, `sameAs: [bhavaniprasad.in]`).
- **`src/routes/about.tsx`**: add a `Person` + `Organization` JSON-LD block via `head().scripts`, with `founder.sameAs → bhavaniprasad.in` and `parentOrganization.url → gourangatechnologies.com`.

## 5. Contact page `src/routes/contact.tsx`
Convert the existing intro mention (~line 318) into a link: "CredUnique is operated by **Gouranga Technologies LLP**." The footer-style repeat (~823) stays plain to avoid two identical anchors on the page.

## 6. Legal pages
- **Terms** `src/routes/terms.tsx`: link the "Gouranga Technologies LLP" legal-entity mention (~line 100).
- **Privacy** `src/routes/privacy.tsx`: link the intro mention (~line 49).
One link per page.

## Link hygiene (applied everywhere)
- External links: `target="_blank"`, `rel="noopener noreferrer"`. **No `nofollow`** — genuine editorial ecosystem links that should pass relevance.
- Anchor text = real entity name (brand/person), never "click here", never keyword-stuffed.
- One link per destination per page; subtle styling consistent with existing muted text.

## Not included now (future)
- A dedicated `/founder` story page linking to bhavaniprasad.in — a follow-up once founder bio/copy is ready.

## Verification
- Typecheck + build.
- Confirm links render/point correctly on Home footer, About, Contact, Terms, Privacy; founder linked only on About.
- Validate JSON-LD parses (Organization/Person relationships present).

## Note on Calendly slowness
Leaving Calendly load behaviour as-is per your instruction — the remaining delay is Calendly fetching its own booking page from their servers; the preconnect warm-ups already applied are the practical ceiling on our side.
