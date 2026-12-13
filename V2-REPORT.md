# AutoCita V2 report

Branch: `v2` (Vercel preview). Production (`main`) is unchanged until this is reviewed.
Before and after screenshots: `docs/screenshots/AutoCita-V2-before-after.jpg`. Full audit: `AUDIT.md`.

## 1. Problems found (summary)
- The main flow was **demo-only**: customers couldn't record or track real appointments, and simulated bookings sat on the main dashboard.
- The **encryption key depended on the database token**, so rotating that token would make stored ID numbers unreadable.
- **Login rate limits were kept in memory**, which does little on serverless.
- **Extension codes never expired**, and disconnecting only worked locally.
- No terms or privacy notice, no consent at sign-up, no password change and no "sign out everywhere".
- No reminders, calendar export, checklists, time zones (including the Canary Islands) or notifications page.
- A cramped mobile menu, no skip link, and form errors not linked to their fields.
- Settings offered email and Telegram notifications that were never delivered.
- Vercel previews share the production database.

## 2. Improvements made
**Product:** assisted booking is now the main flow. Steps: set preferences, book on the official site with the extension, save the confirmation, get reminders, export to calendar, use the checklist, mark it attended or cancelled. The simulator moved to a separate, clearly labelled **Demo** area. The engine only touches demo requests.

**UX/UI:** a new design system (Inter, #2563EB, #0F172A, #F8FAFC, #E2E8F0, #16A34A, icons, badges, alerts, empty states) and a responsive shell (sidebar on desktop, menu on mobile). Also: a guided 4-step setup with progress, a dashboard with next action, status cards, current request, upcoming appointment, activity and notification status, a 4-step request wizard with prerequisite checks and a review screen, and plain-language errors linked to their fields.

**Security:** session tokens stored hashed, a `__Host-` cookie in production, database-backed rate limits, password change, sign out other devices, versioned encryption (`APP_SECRET`-ready, old data still readable), extension codes that expire after 90 days with server-side disconnect, stricter CSP and extra headers, required terms acceptance, a test-version banner, a privacy notice and terms (EN and ES).

**Extension 0.2.0:** a redesigned popup with clear states (not connected, connecting, connected, expired, no profile, offline, too many requests), disconnect that revokes on the server, highlighting of filled fields, a status message for screen readers, sender checks in the background script, and minimal permissions.

**Engineering:** additive, idempotent migrations, reminders sent only once (atomic claim), Madrid and Canary time zones with .ics `VTIMEZONE`, unused code removed (`stop()`, `mask`, `ACTIVE`, the email preview code, the old views, `RESEARCH.md` folded into FEASIBILITY), and a generated icon module (no icon package needed at runtime).

## 3. Features added
Onboarding guide · new dashboard · request wizard · procedure info and document checklists · saving a confirmed appointment · reminders (3 days and 1 day before) · calendar export · request history (open and past) · notifications page with unread count · password change · sign out other devices · privacy and terms pages · forgot-password page (honest: not available yet) · extension code expiry and remote disconnect.

## 4. Test results
**45 tests, all passing** (`npm test`):
- Customer journeys: sign-up rules, the full assisted journey, next action, notifications, demo isolation, Spanish interface.
- Security: hashed sessions, headers, CSRF, database login throttling, password change, account isolation, extension code expiry and revoke, data deletion, cron protection.
- Units: time zones (including daylight saving and the Canary Islands), .ics, relative dates, encryption key migration, reminders, migrations, translation completeness.
- Browser: axe-core WCAG 2.2 AA rules on 11 pages in English and Spanish plus 4 public pages (no serious or critical issues), no horizontal overflow at 375px, no missing text.
- Extension: filler (Spanish and replica forms, never touches SMS or CAPTCHA, never submits), manifest permissions, popup states.
- V1 demo engine (13) and feasibility replica (5) still pass.

## 5. Remaining limitations
- **Password reset and email reminders** need an email provider.
- With the browser closed, **reminders run once a day** (Vercel free-plan cron). Use an external free scheduler for hourly runs.
- The **extension hasn't been tested on the real official form**. Field matching is based on labels; the copy buttons are the fallback.
- **Previews share the production database** until the integration's preview branching is turned on.
- **`APP_SECRET` is not set yet**, so encryption still uses the derived legacy key.
- Document checklists are "common documents", not official requirements.
- An automated accessibility scan isn't a full audit. Manual screen-reader testing is still recommended.

## 6. Production-readiness checklist
| Item | Status |
|---|---|
| All tests pass | ✅ |
| Demo isolated from real data | ✅ |
| Honest labels (test version, independence, no guarantees) | ✅ |
| Accessibility (automated) and mobile layout | ✅ |
| Set `APP_SECRET` in Vercel (owner) | ⬜ |
| Set `CRON_SECRET` in Vercel (owner) | ⬜ |
| Separate preview database | ⬜ |
| Review the V2 preview, then merge `v2` into `main` | ⬜ |
| Test the extension on the official form with fictional data | ⬜ |
| Email provider for reset and reminders | ⬜ |
| Legal review (criminal law and GDPR), DPIA, processor agreements | ⬜ before real ID data |
| Backup and restore test (Turso) | ⬜ |
| Manual screen-reader check | ⬜ |
| Invalidate the unused first Turso database token | ⬜ |
