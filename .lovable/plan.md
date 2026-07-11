Four changes, in order. Nothing else in the pipeline is touched.

## 1) Content Studio — Pain → Fix structure + plain English

In `src/lib/studio/content.functions.ts`, `generateContent`'s `system` array (lines 150–158): keep every existing line, insert these three new strings before `"Return ONLY valid JSON."`:
- The Pain→Fix→next-step structure line.
- The plain, simple Indian English line.
- The Facebook/Instagram/LinkedIn 8-part structure line (hook → definition → ✅ checklist → 📌 numbers → fix → 📞/🌐 CTA → engagement ask → 12–15 hashtags).

No schema/validator/normalizer changes.

## 2) Creative Studio — natural "real life happening" feel

**a.** `src/lib/studio/creative/photo-brief.ts`, the photo branch (the final `return`, lines 129–152): add the "must feel like a real, natural moment happening — authentic Indian setting, genuine unposed expression, believable lighting… premium and real at the same time" line into the PHOTOGRAPHY STYLE block. Illustration/abstract branch untouched.

**b.** `src/lib/studio/creative/concepts.ts`: add 3 new concepts to `CREATIVE_CONCEPTS`, each with distinct family/photoStyle/mood/camera/lighting/composition per the existing No-Repeat Rule:
- `loan_approved_relief` (family `success`) — the moment someone hears genuinely good news: real relief/happiness, hand-to-heart or spontaneous smile, NOT staring at a laptop.
- `family_new_home_keys` (family `family_home`) — family holding new-home keys, warm, unposed, everyday, NOT a glossy staged real-estate ad.
- `documents_sorted_confidence` (family `consultation`) — owner + advisor reviewing neatly organized paperwork, calm and in-control, NOT stressed/cluttered.

## 3) Trend Research — live search grounding  ✅ CONFIRMED AVAILABLE, will wire in

I tested the Lovable AI Gateway directly with your key. Findings:
- Adding `plugins: [{ id: "web" }]` to a `google/gemini-3-flash-preview` chat request triggers **real Google Search grounding**. Responses come back with `annotations[].url_citation` pointing at live `vertexaisearch.cloud.google.com/grounding-api-redirect/...` sources (thehindu.com, economictimes.com, rbi.org.in, bankingfinance.in, etc.), and it correctly returned today's date and fresh RBI items.
- The native `google_search` tool and OpenAI-style `web_search` tool shapes are **silently ignored** (HTTP 200, no citations, inconsistent/hallucinated answers) — so only the `plugins:[{id:"web"}]` shape actually grounds.
- Grounding works alongside `response_format:{type:"json_object"}`; the model appends citation text after the JSON, which the existing `safeJsonParse` fallback already recovers.

Implementation:
- `src/lib/studio/ai-gateway.server.ts`: add an optional `webSearch?: boolean` to `aiChatJson`; when true, include `plugins: [{ id: "web" }]` in the request body. Default off, so every other caller is unchanged.
- `src/lib/studio/research.functions.ts`: after the existing combined call, make one **additional grounded** `aiChatJson` call (`webSearch:true`) that returns ONLY `banking_regulatory_updates`, `seasonal_opportunities`, `search_trends`, `competitor_observations` from live results, then overwrite just those four fields in the normalized report. If the grounded call fails or returns empty, keep the original memory-based values so Research never breaks. This adds one on-demand grounded call per run (a small extra AI cost, admin-triggered only).

## 4) Marketing Intelligence — reactivate  ✅ nav move; report on real capability

- `src/lib/studio/nav.ts`: move the "Marketing Intelligence" item from `group: "archived"` to `group: "primary"`.
- No new feedback-injection mechanism is built.

**Capability report (from reading `learning.ts` + querying live data):**
- What it tracks: it's pure deterministic aggregation over `studio_posts` + `studio_post_metrics` (no AI, no cost). It ranks leads and engagement **by topic** (post theme/title), **by platform**, **by format**, **by CTA label**, **by weekday**, **by hour bucket**, and lists **top posts** — i.e. it already answers "which topics / CTAs / formats / platforms / times correlate with actual leads." It keys "topic" off `theme`/`title` and "CTA" off `cta_label`; it does not track the specific creative-concept value or exact headline text unless those live in those fields.
- Whether it has signal **today: no.** Live DB shows 24 draft posts but **0 published/scheduled, 0 recorded metric rows, 0 recorded leads, 0 themes, 0 CTA labels**. The code is correct and ready, but it will render an empty state until real usage data accumulates — posts must actually be published and their results (reach/engagement/leads) recorded via the Record Results flow. So reactivation is safe and correct, but meaningful output needs real metrics to be logged first.

## Testing
- #1 & #2: generate one batch, confirm Pain→Fix + plain English in copy and at least one new concept's natural feel.
- #3: run one Trend Research and confirm the four fields now carry grounded/current items (I'll report exactly what came back + that citations were present).
- #4: confirm the item appears in the primary sidebar and report the empty-state reality above.
