# Fix: Chat replies & leads not being saved (no admin/customer emails)

## What's actually happening

Live data proves the bug:

- Today's real chat sessions: **24 visitor messages saved, 0 assistant replies saved, 0 leads captured** — so no admin notification and no customer acknowledgement email.
- The one chat lead that worked (Jul 4, "Rahul Sharma") came from a scripted/seed session where 7 replies were written within 12 seconds — not a live streamed conversation.

The reply-saving and lead-capture code currently runs *inside the streaming response*, in the `finally` block right before the stream closes. On the production (Cloudflare) runtime, once the reply has finished streaming to the browser, the worker is torn down and that trailing work is abandoned — even though the code `await`s it before closing. That is why:

1. The assistant reply is never stored.
2. The silent "note‑taker" that extracts the lead never runs.
3. No emails go to the admin (`info@credunique.com`) or the customer.

The visitor's own messages save fine because that happens in the normal request body, before streaming starts.

## The fix

Move persistence and lead capture out of the fragile streaming lifecycle and into a normal follow‑up request the browser makes right after the reply finishes streaming. A plain request/response always completes on the server, so saving and email dispatch become reliable.

```text
Browser                         Server
  │  POST /api/chat  ───────────▶  save visitor msg, stream Meera's reply
  │  ◀── streamed reply text ────
  │  (reply finished, full text in hand)
  │  POST /api/chat/finalize ───▶  save assistant reply
  │                                run silent lead note-taker
  │                                → insert lead + admin & customer emails
  │  ◀────────── ok ─────────────
  │  poll /api/chat/lead-status (fires ad tracking once)
```

## Changes

### 1. Shared persistence helpers — `src/lib/chat/persist.server.ts` (new)
Move `loadHistory`, `saveMessage`, and `captureLeadFromConversation` out of `src/routes/api/chat.ts` into this server‑only module so both the chat route and the new finalize route use the exact same logic (same validators, same dedupe, same email + Google Sheet flow). No behavior change to the capture logic itself.

### 2. New route — `src/routes/api/chat/finalize.ts` (new)
`POST` handler accepting `{ sessionId, surface, userId, content }`:
- Saves the assistant reply (`content`) for the session.
- Runs `captureLeadFromConversation`, which loads the now‑complete transcript, extracts the lead, validates it, and (on success) inserts the lead and triggers the admin + customer emails and the Sheet append — identical to the existing flow.
- Runs in a normal request, so it completes reliably on Cloudflare.
- Best‑effort/idempotent: lead capture already skips if a lead exists for the session, so retries never duplicate.

### 3. `src/routes/api/chat.ts`
- Import the shared helpers from `persist.server.ts`.
- Keep streaming the reply exactly as today, but drop the unreliable in‑stream `saveMessage` + `captureLeadFromConversation` from the `finally` block (it never runs in production anyway).

### 4. `src/components/chat/AdvisorChat.tsx`
- After the stream read loop finishes (the full reply text is already accumulated in `acc`), POST it to `/api/chat/finalize` with `keepalive: true` (so it still completes if the visitor navigates away).
- Call `pollLeadStatus()` after finalize resolves, so the "lead just captured" signal (and ad‑tracking fire) reflects the freshly captured lead.

## Verification

1. In the live preview, open Meera and complete a conversation giving name, phone, and email.
2. Confirm the assistant replies now appear as `role = assistant` rows for that session, and a row appears in `leads` with `source_page = chat_advisor`.
3. Confirm `email_send_log` shows `lead-internal-notification` (to `info@credunique.com`) and `lead-customer-acknowledgement` (to the visitor) both reaching `sent`.
4. Re-send another message in the same session and confirm no duplicate lead is created.

## Notes / trade-offs

- `/api/chat` is already a public, unauthenticated endpoint (visitors chat without logging in). The new `/api/chat/finalize` follows the same model; the strict contact‑detail validation and per‑session dedupe in the existing capture logic remain the safeguard. No new class of exposure is introduced.
- This does not touch the contact‑form lead path, email templates, or the Google Sheet integration — only how chat replies and chat leads get persisted.
