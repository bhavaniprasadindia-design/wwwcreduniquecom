## Goal

Turn the "Free Consultation" / "Book a consultation" buttons into a real booking flow using your Calendly link:

`https://calendly.com/credunique/new-meeting`

Visitor taps **Free Consultation** → Calendly opens in a **popup over your site** → they pick a convenient time → **Calendly automatically emails both you and the visitor** a confirmation + calendar invite → popup closes back to your page. No backend, no API keys needed for this.

## Why a popup (not a redirect)

- The visitor never fully leaves credunique.com — the calendar floats on top and closes back to the same page. This is the smoothest version of the "go to Calendly, then come back" flow you described.
- Calendly handles all confirmation emails, reminders and Google Calendar invites natively, for free. We don't build any email logic.

## What gets built

```text
1. Load Calendly's official popup widget (script + stylesheet) once, site-wide.
2. A small helper that opens your booking link in the Calendly popup.
3. Repoint the consultation buttons to use it.
```

### 1. Load the Calendly widget
- Add Calendly's official widget script + CSS to the root route head (`src/routes/__root.tsx`), loaded lazily so it never slows the first paint.
- Store your booking URL in one place — `src/lib/contact.ts` (new `CALENDLY_URL` constant = `https://calendly.com/credunique/new-meeting`) — so it's easy to change later.

### 2. Consultation helper
- New tiny helper `openCalendly()` in `src/lib/contact.ts` that calls Calendly's popup API, with a safe fallback: if the script hasn't loaded yet (or JS is blocked), it opens the booking link in a new tab instead. Nothing ever breaks.
- Each open fires your existing tracking — Meta Pixel `Contact` + the Google Ads conversion helper `trackAdsConversion("lead")` — exactly like the Call / WhatsApp buttons already do. So once your Google Ads conversion ID is pasted in, booking taps count as conversions automatically.

### 3. Repoint the buttons
- **Floating bar** (`src/components/layout/FloatingContactBar.tsx`): the "Free Consultation" button changes from a link to `/contact` into a button that opens the Calendly popup. The calendar icon and styling stay exactly the same.
- **Contact page** (`src/routes/contact.tsx`): the primary "Book a consultation" CTA also opens Calendly. The contact form stays as-is (a second option for people who prefer to message instead of book a slot).

Other CTAs across the site keep going to the Contact page / form as they do now — only the explicit "consultation" buttons become live booking buttons.

## Notes / decisions

- **No design changes** — same buttons, same navy/gold styling, same icons.
- **Confirmation emails**: handled entirely by Calendly. Make sure email notifications + reminders are switched on inside your Calendly event settings.
- **Lead capture into your Google Sheet/CRM**: left for *later*. Calendly bookings will email you but won't auto-appear in your leads Sheet yet. When you want that, it's a Phase-2 add-on (Calendly API + webhook to mirror each booking into the same Sheet). Just say the word.

## Technical summary
- Edit `src/lib/contact.ts`: add `CALENDLY_URL` + `openCalendly()` helper (popup with new-tab fallback + tracking calls).
- Edit `src/routes/__root.tsx`: lazy-load Calendly widget script + CSS.
- Edit `src/components/layout/FloatingContactBar.tsx`: consultation button opens Calendly.
- Edit `src/routes/contact.tsx`: primary consultation CTA opens Calendly.
- No database, no secrets, no new dependencies.
