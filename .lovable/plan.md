# Fix 3 — Nithya's "customer journey" memory

Fixes 1 and 2 are already built (see chat). This plan covers only Fix 3, which needs your sign-off because of the latency trade-off.

## Feasibility

Buildable with data that already exists. Three sources, very different costs:

| Source | Cost per reply | Verdict |
| --- | --- | --- |
| Documents sent (`whatsapp_file_events`) | ~30-60ms, same DB the history already loads from | Safe, include always |
| Prior lead-capture notes (`leads` row for this session) | ~30-60ms, same DB round-trip | Safe, include always |
| Zoho CRM lead/deal stage | up to 1.8s per lookup, external API | Not safe per reply — must be cached |

The webhook is already timeout-sensitive: Zoho's Zobot throws `autopilot_failure` (1006) when we take too long, which is exactly why the CRM lookup was removed from the reply path earlier. Adding a live CRM call to every message would reintroduce that failure.

## Approach

**Phase 1 — free context (no added latency, no CRM)**

Extend the parallel load already happening at the top of the WhatsApp handler so it fetches, alongside chat history:
- count and latest timestamp from `whatsapp_file_events` for this session
- the `leads` row for this session (name, notes, status) if `captureLeadFromConversation` already wrote one

Build a short system block, capped at ~3 lines, injected immediately before the chat history:

```text
Context (internal, never quote this to the visitor):
- On file for this visitor: Ravi Kumar, enquiry status "contacted".
- They have already sent 3 documents, most recently on 29 Aug.
```

Omit any line with no data. Nothing here changes tone, compliance rules, the 2-3 line cap, or the handoff logic — it is additive context only, and the block explicitly forbids reading the data out loud.

**Phase 2 — CRM stage, cached**

Reuse the existing timeboxed lookup in `crm.server.ts`, but call it at most once per conversation and store the result so later replies read it from the database instead of Zoho:
- a small `whatsapp_journey_context` table keyed by `session_id`, holding the resolved CRM stage/owner text plus `refreshed_at`
- the lookup runs in the background (`runInBackground`) on the first message of a session, so it never blocks a reply
- replies read the cached row; on a cache miss the CRM line is simply omitted
- refresh at most once every 24h per session

Net effect: at most one CRM call per conversation per day, zero CRM latency on the reply path.

## Data-access notes

- Zoho CRM API has per-day call limits per org; the cached design keeps this to roughly one call per new WhatsApp conversation, versus one per message if uncached.
- The journey block is internal-only text; no CRM field values (bank, company, city, labels) are exposed to the visitor, matching the existing rule in `crm.server.ts`.
- Added reply latency in Phase 1: none measurable — the two extra queries run inside the existing `Promise.all`.

## Suggested scoping

Ship Phase 1 first and see whether the file-history + lead-note context is already enough. Phase 2 adds a table and a cache-refresh path, so it is worth keeping as a separate change.

## Technical detail

- `src/lib/chat/journey.server.ts` (new): `buildJourneyContext(sessionId)` returning `string | null`.
- `src/routes/api/public/hooks/whatsapp-chat.ts`: add to the existing parallel load, inject the block as a `system` message before `history`.
- Phase 2 only: migration for `whatsapp_journey_context` (service-role access only, RLS on, no policies — backend-only table, same as `whatsapp_file_events`).
