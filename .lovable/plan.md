# CredUnique Marketing Engine — Phase 1

A login-gated **Studio** built inside the existing site. The public website, navigation, forms, SEO, and routing stay completely unchanged. Everything is organized around one funnel and nothing beyond it:

```text
Research → Plan (Calendar) → Create → Reuse/Repurpose → Review/Approve → Schedule → Publish → Generate Leads → Store Leads → Learn
```

The architecture is modular: AI providers, creative generators, and platform publishers are adapters behind a common interface so new models/platforms slot in later without touching the rest.

## Three governing principles

1. **CredUnique Knowledge Base** — all AI content is grounded in CredUnique's own services, branding, tone, business knowledge, and past high-performing content, in addition to trend research.
2. **Human-in-the-loop** — nothing schedules or publishes without your explicit approval. Every post passes through a manual Review & Approve gate.
3. **Continuous learning loop** — the engine records engagement and lead outcomes on its own published content, and future trend recommendations weigh **both** external market trends **and** CredUnique's historical performance.

## 0. Foundation (auth + shell)

- **Login**: `/auth` page (email/password + Google). Role-gated via existing `user_roles` table (`admin`). No public sign-ups.
- **Studio layout**: `src/routes/_authenticated/studio/*` (integration-managed gate, `ssr:false`). Left-nav reflects the funnel. CredUnique branding (navy / white / subtle gold); lightweight workspace — no dashboards, CRM, or ops widgets.
- Public site files untouched.

## 1. CredUnique Knowledge Base

- Editable store of: services & offers, brand voice/tone rules, do/don't compliance language (advisory-first, no guarantees), key destination URLs, FAQs, and a library of past high-performing posts.
- Every content/creative generation request is grounded in this Knowledge Base so output sounds like CredUnique, not generic AI.
- Stored in `studio_knowledge_base` (typed entries). Simple CRUD UI.

## 2. Trend Research (highest priority)

India-first research producing **lead-opportunity recommendations**, not just trends.

- **Data sources** (server-side, combined):
  - **Firecrawl** (connector) — finance news, RBI, MSME/Startup India/government schemes/GST/banking updates, home/business loan & CIBIL topics, festival/seasonal angles, and publicly visible content/campaign patterns of leading Indian loan consultants, advisory firms, banks & fintechs.
  - **SEMrush** (connector) — keyword volume/difficulty/CPC, related & question keywords (India database `in`), competitor keyword gaps.
  - **Lovable AI Gateway** — synthesizes signals into ranked recommendations (no competitor copying; surfaces formats, gaps, better educational angles).
  - **Own historical performance** (from the learning loop, Module 9) biases recommendations toward what has actually generated CredUnique enquiries.
- **Each recommendation includes**: topic, *why it matters*, **Estimated Lead Opportunity**, recommended platform, recommended content format, suggested CTA, suggested destination page, suggested keywords, suggested hashtags.
- **Calendar-aware**: recommendations are mapped to open Editorial Calendar slots and respect the weekly theme map (e.g. Mon = Business Loans, Wed = Credit/CIBIL, Sat = Case Studies).
- Saved to `studio_trend_reports`; "Generate content" hands a recommendation to Module 3.

## 3. AI Content Generation

- One composer generating per-channel variants: Facebook, Instagram, LinkedIn, X, WhatsApp Status, YouTube Community, YouTube Shorts script, Educational Article.
- **Languages**: English + Telugu now; data-driven list so more Indian languages add later with no code change.
- Grounded in the Knowledge Base; trust-building, educational, lead-focused; fully editable; saved onto a draft post.
- **Provider abstraction**: `ContentProvider` interface (default = Lovable AI Gateway) for future providers.

## 4. Creative Generation

- **AI**: images, infographics, carousels, festival/promotional/educational creatives (Lovable AI image models); short marketing videos (video generator). Platform-correct aspect ratios.
- **Upload**: Canva/external assets — JPG, PNG, WebP, MP4, MOV.
- Private **`studio-assets` bucket**. Every asset **previewable** and **downloadable**.

## 5. Reuse & Repurpose Engine (new)

One of the most important productivity features. Turn any existing piece into many formats with one action.

- **Source → targets** (you choose which formats to generate):
  - *Educational Article* → LinkedIn post, Facebook post, Instagram carousel, Instagram caption, WhatsApp Status, YouTube Community post, YouTube Shorts script, X post.
  - *Video* → short clips (via video generator/trims), thumbnail, caption, status update, carousel summary.
  - *Infographic* → LinkedIn carousel, Instagram carousel, Facebook album, WhatsApp Status, blog illustration.
- A `RepurposeRecipe` map defines allowed source→target transforms; checkbox UI to pick targets.
- Text targets use the Knowledge-Base-grounded `ContentProvider`; visual targets use the creative generators with correct aspect ratios.
- Each generated variant becomes an editable draft post; nothing skips the Review & Approve gate.
- Goal: maximize the value of every asset while minimizing manual work. Lightweight, integrated — no new content pipeline.

## 6. Editorial Calendar (new)

Lightweight content-planning view only — not project management.

- **Views**: monthly and weekly.
- **Shows**: scheduled, draft, and published posts.
- **Drag-and-drop rescheduling** (updates `schedule_at`; respects the approval rule — dragging a non-approved post sets a planned date but it still can't publish until approved).
- **Indicators**: platform badges + campaign indicator per entry.
- **Weekly theme map** (editable), default:
  ```text
  Mon – Business Loans     Tue – Home Loans       Wed – Credit Score / CIBIL
  Thu – MSME & Banking     Fri – Customer Education
  Sat – Case Studies       Sun – Founder Insights
  ```
- Trend Research reads open slots + themes to recommend topics that fit. Focus stays on publishing consistency.
- Built with the existing shadcn Calendar + a lightweight DnD interaction; stored on `studio_posts` (no separate calendar table).

## 7. Review & Approval gate (mandatory)

- Post statuses: `draft → pending_review → approved → scheduled/published` (or `manual`).
- A post can only be scheduled or published **after you approve it**. The scheduling runner and publish adapters refuse anything not in `approved`.
- Approve / request-changes / reject actions, with an audit trail in `studio_publish_log`.

## 8. Publishing

- Post carries content variants, selected platforms, attached creatives, status, schedule time, campaign fields.
- Features: drafts, scheduling, platform selection, preview, download.
- **Publisher adapter layer** (`PlatformPublisher`):
  - *API-publish* adapters (Facebook Page, Instagram Business, LinkedIn, X, YouTube) activate per platform as approved credentials arrive; otherwise return "manual".
  - *Manual* adapters (WhatsApp Status, Story-style flows where APIs forbid posting) always produce correctly formatted, downloadable assets + copy for quick manual posting.
- **Scheduling runner**: secured `/api/public/studio/run-scheduled` (pg_cron, `apikey` header) publishes due **approved** posts or flips manual posts to "ready to post". Never auto-publishes unapproved content.

## 9. Campaigns + Lead Collection + Learning

- **Campaigns (per post)**: optional Campaign Name, Destination URL (CredUnique home/landing/service/contact), UTM parameters auto-appended to links.
- **Lead Collection (no new forms)**: reuse native capture. Sync all enquiries into the **existing `leads` table** and **existing Google Sheet**, each tagged with **source** (Website, Facebook, Instagram, LinkedIn, X, YouTube). Website source tagging goes live now; native webhooks (`/api/public/leads/meta`, `/.../linkedin`) are built with signature verification and activate when apps are approved — same destination.
- **Learning loop**: `studio_post_metrics` records engagement (reach/likes/clicks where the platform API returns it; manual entry otherwise) and **lead outcomes** attributed by campaign/UTM/source. This feeds Module 2's recommendations so the engine improves lead generation over time.

## Data model (new tables, RLS admin-only)

- `studio_knowledge_base` — services, brand voice, compliance, FAQs, top past posts.
- `studio_trend_reports` — research run + JSON recommendations.
- `studio_posts` — content variants, platforms, status (incl. review states), schedule_at, theme/day, campaign_name, destination_url, utm_*, asset ids, source_post_id (for repurposed items).
- `studio_assets` — type, storage path, dimensions, source (ai/upload).
- `studio_publish_log` — approval + per-platform publish attempts/results.
- `studio_post_metrics` — engagement + lead outcomes per post/campaign.
- `studio_calendar_themes` — editable weekly theme map.
- `leads` — add `lead_source` column (additive; existing flows unchanged).

## Connectors & credentials

- **Firecrawl** and **SEMrush** connectors: connect flow triggered during build.
- Platform publishing/lead-webhook credentials (Meta app + Page token, LinkedIn approval, X tier, YouTube OAuth): requested via secrets as obtained; adapters stay manual until then.
- AI via Lovable AI Gateway (no key needed).

## Guardrails

- Public website, SEO, forms, navigation, routing untouched.
- No CRM/ERP/ops/workflow-automation/employee features.
- Nothing publishes without approval.
- Calendar and Repurpose stay lightweight and content-focused.
- Provider/publisher/language pieces are adapters → long-term, India-focused, multi-provider ready.

## Suggested build order

1. Auth + Studio shell + DB tables + storage bucket.
2. Knowledge Base module.
3. Trend Research (Firecrawl + SEMrush + AI + historical blend, calendar-aware).
4. AI Content Generation (multi-channel, EN/TE).
5. Creative Generation (AI + upload, preview/download).
6. Reuse & Repurpose Engine.
7. Editorial Calendar (month/week, DnD, indicators, theme map).
8. Review & Approval gate.
9. Publishing (adapters + cron, approved-only).
10. Campaigns + Lead source tagging + webhook scaffolding + learning loop.

## Verify

Build passes; public routes unchanged; Studio reachable only after login; Knowledge Base grounds generated content; a research run returns India-first, calendar-fitting lead recommendations; content + creatives generate, preview, download; the Repurpose Engine fans one source into selected formats as editable drafts; the Editorial Calendar shows month/week with platform + campaign indicators and supports drag-to-reschedule; a post cannot schedule/publish until approved; a manual asset downloads correctly; a test website lead lands in DB + Sheet tagged with source; metrics/outcomes record and feed back into recommendations.
