# AutoCita V1 audit and V2 plan

Date: 13 December 2026. Scope: source code, database, Chrome extension, docs, tests, and the live deployment (autocita-ecru.vercel.app).

**Verified** = confirmed by reading the code, running it, or checking the live site. **Assumption** = not confirmed; needs checking.

## 1. Findings

### P0: Fix before real customers use it

| # | Finding | Status |
|---|---|---|
| 1 | **The main product flow is demo-only.** The only way to get a "booking" is the simulated provider. A real customer cannot record, track or get reminders for a real appointment. Demo confirmations appear on the main dashboard next to real features, which can mislead people. | Verified |
| 2 | **The encryption key depends on the database token.** `APP_SECRET` is not set in production, so the key that protects ID numbers is derived from `TURSO_AUTH_TOKEN`. Rotating that token makes every stored ID number unreadable, and anyone holding the token has both the data and the key. | Verified |
| 3 | **Real ID data is accepted with no terms, privacy notice or consent at registration.** The only warning is one line on the profile page. | Verified |
| 4 | **Login and API rate limits are kept in memory.** On Vercel each function instance has its own memory, and it resets on cold start, so the limits barely work. | Verified |
| 5 | **Extension connection codes never expire, and "Disconnect" in the popup only forgets the code locally.** The code still works on the server afterwards. | Verified |

### P1: Important

| # | Finding | Status |
|---|---|---|
| 6 | There's no password change, no "sign out everywhere" and no password recovery. | Verified |
| 7 | **Background jobs don't run when the browser is closed,** apart from one daily Vercel Cron run (free plan limit). Checks run on page views. Reminders don't exist. | Verified |
| 8 | **Email notifications are preview only** (never sent). Telegram needs a bot token that isn't set. Settings offers both without saying they won't arrive. | Verified |
| 9 | No timezone handling. Activity shows raw UTC times, appointments have no timezone, and the Canary Islands (one hour behind Madrid) aren't handled. | Verified |
| 10 | The request form is one long page with **fictional offices** and no review step. Procedure info is a bare name, with no documents and no notes. | Verified |
| 11 | No calendar export, document checklist, reminders, appointment history states (attended or cancelled) or notifications page. | Verified |
| 12 | **Vercel preview deployments use the production database.** The Turso integration is linked to both Production and Preview. | Verified |
| 13 | Mobile navigation wraps into a cramped block. There's no skip link, flash messages aren't announced to screen readers, and form errors aren't linked to their fields. | Verified (screenshots) |
| 14 | Branding isn't consistent: system fonts instead of Inter, and the blue (#1f4fd8) doesn't match the brand (#2563EB). | Verified |

### P2: Polish and later

| # | Finding | Status |
|---|---|---|
| 15 | The extension's API address is hard-coded (fine for now). The fill gives no on-page highlight, and the popup's error states are minimal. | Verified |
| 16 | `/api/cron` without `CRON_SECRET` trusts Vercel's user agent, which can be faked. The impact is low: it only runs due demo checks, at most once a minute. | Verified |
| 17 | There's no data export (GDPR access requests would be handled by hand). | Verified |
| 18 | Already fixed in V1: sign-up was blocked by the form-forgery (CSRF) check when an old login cookie existed. | Verified |

### Assumptions (not verified)

- The labels on the official form match the extension's patterns. It's tested only on sample forms.
- Document requirements differ by office and case. The V2 checklists are "common documents" taken from university and official guides, not an official list.
- Turso free-plan backup and restore guarantees. Check in the Turso dashboard before launch.
- Vercel adds HSTS on *.vercel.app domains by default.

## 2. V2 plan (what this branch does)

| Area | Change |
|---|---|
| Product | Make **assisted booking** the main flow: set preferences, book on the official site with the extension, record the confirmation in AutoCita, get reminders, export to calendar, get a checklist. Move the simulator to a separate, clearly labelled **Demo** area. |
| Design | Inter font, brand tokens (#2563EB, #0F172A, #F8FAFC, #E2E8F0, #16A34A), icons, responsive shell with mobile menu, loading, empty, error and success states, WCAG 2.2 AA basics. |
| Onboarding | A 4-step guide: profile, preferences, extension, start booking, with a progress bar. |
| Dashboard | Profile status, extension status, current request, booking status, next action, confirmed appointments, recent activity, unread notifications. |
| Requests | A guided wizard (procedure, province, dates, review) with verified procedure notes, conditional hints and checklists. Europe/Madrid or Atlantic/Canary by province. History tabs. |
| Notifications | A notifications page with unread state. Reminders 3 days and 1 day before an appointment, run by the daily cron and on page views. Honest labels for email and Telegram. |
| Security | Database-based login throttling, password change, sign out everywhere, `__Host-` cookie, extra headers, versioned encryption key (uses `APP_SECRET` when set, still reads old data), extension codes expire after 90 days and disconnecting revokes them on the server, terms and privacy acceptance at sign-up, a test-version banner discouraging real ID data. |
| Extension | Redesigned popup with clear states (not connected, connected, expired, no profile, offline), server-side disconnect, on-page highlight of filled fields. |
| Tests | Journeys, mobile overflow, axe accessibility, bilingual completeness, security and extension. |

## 3. Deferred, and why

- **Password reset by email:** needs an email provider (Resend, Postmark and others have free tiers, but they need an account and an API key you set). The page says so honestly instead of pretending.
- **`APP_SECRET` in production:** it's a secret, so you need to add it in Vercel yourself. V2 is ready for it and moves existing data across safely: profiles are re-encrypted on the next save.
- **Separate preview database:** enable "Create Database Branch For Deployment → Preview" in the Turso integration settings. Until then, V2's database changes are **additive only**, so V1 production keeps working.
- **Legal review (criminal law and GDPR) before collecting real identity data.** Nothing in V2 claims government affiliation, guaranteed appointments or GDPR compliance.
