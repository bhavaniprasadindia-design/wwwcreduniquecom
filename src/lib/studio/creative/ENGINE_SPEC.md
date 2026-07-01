# Creative Studio — Hybrid Template Engine (Phase 0 spec)

Status: **APPROVED** — Phase 0 proof-of-concept.

## Core invariants (locked)

### 1. One AI image per creative (approved wording)

> The default is one AI image per creative. A second AI image may be generated
> only if the Marketing Director explicitly rejects the first. Under normal
> operation, one published creative should consume one AI image.

- Hard cap: **2** AI image generations per creative (attempt #1 + one retry).
- The retry is triggered *only* by an explicit Director rejection of attempt #1.
- All platform variants (square / story / landscape / WhatsApp) are rendered
  **deterministically from that single photo** — never via extra AI calls.

### 2. AI generates ONLY the hero photograph
- No AI-rendered text, logos, bullets, or contact info.
- Prompt = editorial photography brief with reserved negative space (safe zone)
  for the deterministic branding layer.

### 3. Deterministic branding layer (code-rendered, crisp vectors)
- Logo, headline, support line, CTA pill, footer, disclaimer.
- Fonts: **Poppins** (headline/CTA) + **Montserrat** (support/footer).
- Colors: Navy `#0B1B34`, Royal Blue `#2563EB`, White, Gold `#C8A96B`.
- Renderer: `opentype.js` (glyph outlines) + scanline AA rasterizer + `upng-js`
  (PNG encode). Pure-JS, edge-safe, no WASM.

### 4. Template registry = a library, not a queue
- The Marketing Director selects **one** optimal template before generation,
  based on campaign objective + audience + platform.
- Phase 0 ships a single proven `hero` template. Scale to 10–15 only after
  visual quality is signed off.

### 5. Creative Director rubric (agency standard, pass ≥ 85)
- visual_impact, premium_feel, conversion_potential,
  mobile_readability, brand_consistency.

## Rollout gate
Phase 0 → prove architecture with 2–3 test creatives → **owner visual sign-off**
→ expand registry to 10–15 templates.
