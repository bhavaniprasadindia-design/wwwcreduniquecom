## Goal

The Settings page is confusing because it shows two "Not connected" states from the pre-Blotato UI that no longer reflect reality:

- The **Publishing engine** card is hard-coded to "Not connected".
- The **Platform connections** grid (Facebook / Instagram / LinkedIn / X / YouTube) uses `testConnection`, which is hard-coded to return `ok: false`.

Blotato is the real engine and it's connected. The page should say so — clearly and only once.

## Changes

### 1. `src/routes/studio.settings.tsx`
- Delete `EngineCard` and its render.
- Delete the entire **Platform connections** `<section>` (the grid built from `WIZARD_ORDER` / `PLATFORM_WIZARDS`, all `Connect` / `Manage` / `Disconnect` / auto-publish switch UI, and the `PlatformWizardDialog` + disconnect `AlertDialog`).
- Remove now-unused imports and state: `PlatformWizardDialog`, `PLATFORM_WIZARDS`, `WIZARD_ORDER`, `WizardPlatform`, `ConnectionStatus`, `StatusBadge`, `listPlatformConnections`, `setAutoPublish`, `disconnectPlatform`, the wizard/disconnect/pending state, `toggleAuto`, `confirmDisconnect`, and the `AlertDialog*` / `Switch` / `Settings2` / `KeyRound` / `Plug` icon imports.
- Update the page-header description to drop "temporarily off while the publishing engine is being replaced" — replace with a one-liner that Blotato handles publishing and social accounts are managed inside Blotato's dashboard.
- Keep the **Publishing log** section untouched.

### 2. New: `ConnectedAccountsCard` (inline in `studio.settings.tsx`)
Rendered right after `BlotatoCard`. Calls the existing `listBlotatoAccountsFn` server function on mount and renders one row per account:

- Platform icon (reuse `platformMeta` where names match; fall back to a generic dot)
- `fullname` (bold) + `@username` (muted)
- Small "Manage in Blotato" link → `https://my.blotato.com/social-accounts` (external)

States:
- Loading → spinner
- `configured: false` → hidden (BlotatoCard already covers this)
- Empty list → muted "No social accounts connected in Blotato yet. Connect them at my.blotato.com → Social Accounts."
- Error → muted error line with a Retry button

No subaccount fetching in this card — the Publisher already resolves Facebook Pages / LinkedIn Company Pages at publish time. Keeps this page a read-only mirror.

### 3. Do NOT touch
- `src/lib/studio/publishers/blotato.server.ts` / `blotato.functions.ts` — verified working.
- `src/lib/studio/connections/*` and `PlatformWizardDialog.tsx` — leave the files in place (other code may still import types); just stop rendering them from Settings. A follow-up cleanup can delete them once we're sure nothing else imports them.
- Image generation, publishing/scheduling logic, Creative Studio buttons — untouched.

## Result

Settings page after this change shows, in order:
1. Header (updated copy).
2. **Blotato** card — "Connected" badge (already correct).
3. **Connected social accounts** — live list from Blotato (Facebook, YouTube, 2× Instagram, LinkedIn, Pinterest, X — matching the verified list).
4. **Publishing log**.

No more contradictory "Not connected" cards.
