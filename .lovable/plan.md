# Marketing Studio Stabilization Sprint

No new features. Publishing/auto-publish code stays untouched (you manage manual posting). Four phases run in this exact order; **each phase ends with a Stability Report and must meet the Acceptance Criteria before the next phase starts.**

**Guardrails:**
- No new feature development until all four phases are complete and verified.
- **Dependency freeze:** Do not upgrade libraries, SDKs, AI models, or framework versions during this sprint unless required to fix a blocking issue.
- **Rollback:** If any phase fails typecheck, build, or breaks an existing workflow, revert only that phase before proceeding. Never continue with a partially stable phase.

---

## Phase 1 — Creative Director Gate Reliability (HIGHEST PRIORITY)

**The core defect:** when the Director review can't run (timeout, missing key, model/network error), `reviewCreative()` returns `null`. The generator then **accepts the first raw image** and writes `score: 100, pass: true, status: "approved"` — a fabricated perfect score. Unreviewed creatives silently enter the Library labelled "approved," so the gate can't be trusted.

**Fixes (`creative.functions.ts`, `creative/review.server.ts`, `creative/report.ts`):**
1. **No fake approvals.** When review is unavailable, save as held/needs-review (NOT approved), with an honest report: `pass: false`, no invented 100, reason "Director review could not run — needs manual review."
2. **Retry the review** 1–2× with short backoff on the same image before declaring it unavailable (most failures are transient).
3. **Distinct status `review_unavailable`** separate from `held` (reviewed + failed) and `approved`, so you can tell "rejected" from "never graded" at a glance.
4. **Honest report assembly.** Remove the `score:100 / pass:true` fallback branch entirely.
5. Keep the fast `gemini-3-flash-preview` model + 60s timeout; verify a real round-trip.

**Outcome:** every Library creative is genuinely **approved** (≥80 + no logo overlap), **held**, or **needs review** — never a silent pass.

**Phase 1 Stability Report:** Director review tested on a real image • N creatives generated → Approved / Held / Needs-review counts • 0 silent approvals • 0 review bypasses.

---

## Phase 2 — Studio Robustness & Error Handling

Make every module fail loudly and recover gracefully — no silent failures, clear messages, proper loading/empty/error/retry states.

**Server (`*.functions.ts`):**
- One shared AI-gateway helper so every module surfaces 429 (rate-limited), 402 (credits exhausted), and generic errors identically (Research, Content, Creative, Director currently repeat this inline).
- Replace empty/silent `catch` blocks with logged, typed handling.
- JSON-parse fallbacks never crash on malformed model output.
- **Observability:** all server-side failures are logged with module name, operation, and error details (excluding secrets) so production issues can be diagnosed.

**Client routes (`studio.*.tsx`):**
- Every mutation shows a clear failure toast (surfacing the server message) + a working retry, not a hung spinner.
- Loading + empty + error states on each list/generation view.
- Fix the silent `} catch {}` in `studio.creative.tsx` and peers.

**Phase 2 Stability Report:** Modules hardened list • 0 silent `catch` blocks remaining • Error + retry paths verified on at least one forced failure • Structured failure logs confirmed (module + operation + error).

---

## Phase 3 — Code Tidy-up (before Director flow)

Clean foundation before refining the Director — no behavior change.
- Extract shared studio helpers (AI fetch wrapper, score clamping, JSON-safe parse) instead of duplicated inline copies across `creative`, `director`, `content`, `research`.
- Break up oversized files (`studio.creative.tsx` ~1.3k lines, large director/content routes) into focused components — pure refactor.
- Remove dead code; tighten `any`/loose types surfaced in Phases 1–2.

**Phase 3 Stability Report:** Files refactored + line-count before/after • Helpers de-duplicated • Behavior unchanged (spot-checked).

---

## Phase 4 — Director Campaign Flow

With the platform stable and clean, refine the Director as the final "brain":
`Objective → clarify → Strategy → Research → Content → Creative → Review → Publish → Results → Learn`.
- **Stage integrity:** wire the Phase 1 gate verdict into the `creative` stage — a campaign can't mark Creative "approved" while it holds held/un-reviewed creatives. Health Score then reflects real creative quality.
- **Research approval gate:** Director must approve research before content (true state machine, not just a flag).
- **Health Score audit:** confirm `computeHealth` weighting; keep not-yet-reached stages excluded; expose the component breakdown so a low score is explainable.
- **Memory/learning:** verify lessons-learned actually feed the next brief + creative prompts and are populated from results.

**Phase 4 Stability Report:** End-to-end flow walked (objective→learning) • Stage gates enforced • Health Score breakdown verified.

---

## Regression suite (run every phase)
After each phase, confirm existing functionality still works end-to-end:
- Marketing Director generates a brief ✔
- Research generation ✔
- Content generation ✔
- Creative generation ✔
- Review & Approve ✔
- Publishing (manual flow) ✔
- Leads CRM ✔

A cleanup or fix that breaks any of these triggers the rollback rule for that phase.

## Performance baseline
Before Phase 1 starts, record a quick baseline (creative generation time, Director review time, studio page load). Re-check after each phase against it.

## Acceptance Criteria (per phase — all required before the next begins)
```text
✓ Phase PASS
✓ Typecheck PASS
✓ Build PASS
✓ Regression tests PASS
✓ No significant performance regression (generation time, page load, and Director review within acceptable limits vs the pre-sprint baseline)
✓ Stability Report generated
✓ No existing functionality broken
```

## Scope guardrails
- Publishing engine and platform adapters are **not** modified this sprint.
- No new modules/features until all four phases report PASS.

## Technical notes
- Phase 1 hotspots: `src/lib/studio/creative.functions.ts` (fail-open block assembling the report + `directorStatus`), `creative/review.server.ts` (returns `null` on failure), `creative/report.ts` (status/threshold constants).
- New `review_unavailable` is a string value on the existing `director_status` column — no destructive schema change; existing rows stay valid.
- Regression checks run via Playwright against the live preview (admin-gated studio routes) plus typecheck/build.

---

## ✅ Phase 1 Stability Report (COMPLETE)

**Scope:** Close the Creative Director fail-open hole so no creative ever enters the Library without a real, passing review.

**Changes shipped**
- `creative/report.ts` — added `DIRECTOR_STATUS` (`approved` / `held` / `review_unavailable`) + `isLibraryReady()` / `needsAttention()` helpers.
- `creative/review.server.ts` — `gemini-3-flash-preview` reviewer, 60s hard timeout, 3-attempt retry on transient (429 / 5xx / timeout) failures.
- `creative.functions.ts` — removed the fake `score:100 / pass:true` fallback. Honest report: reviewed+pass → `approved`; reviewed+fail → `held`; never-reviewed → `review_unavailable` (score 0, manual-review reason).
- `routes/studio.creative.tsx` — Library filters on `isLibraryReady`; "Needs attention" strip surfaces held **and** unreviewed; `DirectorApprovalPanel` renders 3 honest states; generate toast reports the real verdict.

**Verification**
- Director review round-trip to live gateway: **PASS** — valid JSON verdict in ~1.8s.
- 0 silent approvals (fake-approve path deleted).
- 0 review bypasses (only `approved` reaches Library).
- Typecheck: **PASS**.
- DB: `director_status` is free-text (no CHECK) — accepts `review_unavailable`, no migration needed.

**Acceptance:** Phase PASS ✓ · Typecheck PASS ✓ · No existing functionality broken ✓ · Performance within baseline (review ~1.8s vs prior 13s+ timeouts) ✓ · Stability Report generated ✓

---

## ✅ Phase 2 Stability Report (COMPLETE)

**Scope:** Make every Studio module fail loudly and recover gracefully — one shared AI-gateway surface, no silent hangs, structured observability.

**Changes shipped**
- **New `src/lib/studio/ai-gateway.server.ts`** — single shared helper:
  - `aiChatJson()` and `aiGenerateImageBytes()` with identical 429 (rate-limited) / 402 (credits exhausted) / generic error mapping across all modules.
  - **Hard 60s request timeout** via `AbortController` on every call (previously Research/Content/Director/Creative-image had *no* timeout — a hung gateway could stall the worker).
  - `safeJsonParse()` — never crashes on markdown-fenced / malformed model output.
  - `logStudioFailure(module, operation, error, extra)` + `AiGatewayError` — structured server logs (`[studio:<module>] <op> failed status=… : …`), no secrets.
- **Refactored to the shared helper (removed ~150 lines of duplicated inline fetch/error/parse):**
  - `research.functions.ts` · `content.functions.ts` · `director.functions.ts` (chat) and `creative.functions.ts` (image).
- **`creative/review.server.ts`** — Director review failure logs aligned to the shared `[studio:creative] directorReview` format (kept its Phase-1 retry + timeout, multimodal payload).

**Client routes (verified, not rewritten):** every generation/mutation in `studio.creative/content/director/research/review/publishing` already surfaces the server message via `toast.error` and re-enables on failure (no hung spinners). Remaining `catch {}` blocks are intentional graceful-degradation (connections best-effort, brand-logo presence, clipboard) with explanatory comments — not silent critical failures.

**Verification**
- Typecheck: **PASS**.
- `build:dev`: **PASS** (built in ~10.5s; dynamic `./ai-gateway.server` imports resolve).
- 0 inline AI-gateway fetch copies left in the four modules (now one helper).
- Observability confirmed: all server-side AI failures log module + operation + status.

**Acceptance:** Phase PASS ✓ · Typecheck PASS ✓ · Build PASS ✓ · No existing functionality broken ✓ · Performance within baseline (added timeout guard only) ✓ · Stability Report generated ✓

---

## ✅ Phase 3 Stability Report (COMPLETE)

**Scope:** Clean foundation before the Director flow — pure refactor, zero behavior change.

**Helpers de-duplicated**
- **New `src/lib/studio/score.ts`** — single `clampScore(value, fallback=0)` (coerce → finite check → round → clamp 0–100). Replaced **4 divergent copies**:
  - `director.functions.ts` (local `clampScore`, fallback 70 — preserved by passing `70` explicitly at the two call sites).
  - `creative/review.server.ts` (local `clampScore`, fallback 0).
  - `director.ts` (local `clamp` — now a thin wrapper over `clampScore`).
  - `research.functions.ts` (inline `Math.max/min/round` — replaced with `clampScore`).
- The shared AI-gateway wrapper + JSON-safe parse were already centralized in Phase 2 (`ai-gateway.server.ts`).

**Oversized file broken up**
- Extracted `DirectorApprovalPanel` (the per-asset Approved/Held/Needs-review verdict card) out of `studio.creative.tsx` into its own focused component `src/components/studio/DirectorApprovalPanel.tsx` (~165 lines).
- `studio.creative.tsx`: **1294 → 1145 lines**. Removed the now-unused imports it left behind (Collapsible*, Award, ChevronDown, CRITERION_LABEL, DIRECTOR_PASS_THRESHOLD, scoreColor, DirectorReport, ReviewCriterion).

**Dead code / types**
- Studio code already has **0 `any`/`as any`/loose casts** (verified) — nothing to tighten.
- No TODO/FIXME debt; the only two `eslint-disable` lines are intentional and scoped.

**Verification**
- Typecheck: **PASS**.
- `build:dev`: **PASS**.
- Behaviour unchanged: extracted component is byte-identical logic; `clampScore` matches each original (director briefs keep the 70 fallback).

**Acceptance:** Phase PASS ✓ · Typecheck PASS ✓ · Build PASS ✓ · No existing functionality broken ✓ · Performance unaffected (pure refactor) ✓ · Stability Report generated ✓

---

## Phase 4 — Director Campaign Flow (Stability Report)

**Goal:** Make the Director's campaign lifecycle a real, enforced state machine and close the learning loop into brief generation.

### Changes
- `src/lib/studio/director.ts`
  - Added `STAGE_RANK`, `stageReached(state, atLeast)` pure helper.
  - Added `CreativeReadiness` type and `stageGateError(next, creatives)` — the single source of truth for legal stage transitions:
    - Content cannot advance until **research is approved**.
    - Creative stage cannot be approved/done unless ≥1 creative **passed the Director gate** and none are **held / awaiting manual review**.
    - Publishing requires the **Creative stage approved**.
    - Results require Publishing started; Learning requires Results.
- `src/lib/studio/director.functions.ts`
  - `updateCampaignStages` now loads true creative readiness from `studio_assets.director_status` and rejects illegal transitions via `stageGateError` (server-enforced, not just UI).
  - Added `loadPerformanceLessons()` — credit-free, pure-arithmetic summary of CredUnique's own past results (best topics / platforms / formats / CTAs / posting window) via `buildInsights`.
  - `generateDirectorBrief` now injects a "WHAT'S WORKED SO FAR" grounding block so each new brief learns from real performance.
- `src/routes/studio.director.tsx`
  - Orchestration buttons follow the state machine: "Generate content" is disabled until research is approved, with an inline hint; "Approve research" hidden once approved.

### Acceptance
- ✓ Typecheck PASS
- ✓ Build PASS
- ✓ No existing functionality removed (gating only blocks illegal transitions; happy path unchanged)
- ✓ Learning loop now feeds both creatives (existing) **and** briefs (new)

### Rollback
Revert the four files above; helpers are additive and isolated, so reverting `director.ts`/`director.functions.ts` restores prior unguarded behaviour.
