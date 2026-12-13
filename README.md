# AutoCita (MVP)

Immigration appointment booking assistant. **Demo mode only:** it books against a simulated provider and never contacts the live government website. Read [FEASIBILITY.md](FEASIBILITY.md) for why.

## Run

Requires Node.js 20+.

```bash
npm install
npm run demo          # http://localhost:3000, checks every 5 seconds
# or: npm start       # checks every 30 seconds
```

1. Create an account. 2. Fill the applicant profile with **fictional** data. 3. New Appointment: choose a province, offices, dates, tick consent. 4. Watch the request page: it checks, finds a slot, books it, shows a **DEMONSTRATION** confirmation, notifies you and stops.

Use **Demo scenario** to force an outcome: `available`, `none`, `slot_taken`, `booking_fails`, `verification`, `service_down`, or `random`. "Check now (demo)" runs a check immediately.

## Tests

```bash
npm test
```
19 tests. They cover the full HTTP journey, booking, no availability, slot taken, failed booking, verification required, service down with backoff then pause, concurrent checks (no duplicates), invalid confirmations, restart recovery, pause/resume/cancel, encryption at rest, masking, access control, CSRF and data deletion. They also run Playwright against the local replica.

Replica tests need Chrome/Chromium. Set `CHROME_PATH`, or run `npx playwright install chromium` and remove `executablePath`.

## Browser extension (booking helper)

`extension/` is a Chrome extension that fills the applicant's saved details into the official Cita Previa form while the person books. It only types into fields. It never clicks, submits, or touches CAPTCHA or SMS code fields. The applicant does every step and the final confirmation.

Users download it from **Settings → Browser extension**, load it in `chrome://extensions` (Developer mode → Load unpacked), create a connection code in Settings and paste it into the extension. The code is shown once, stored only as a hash, and can be revoked. Rebuild the download with `npm run ext:zip`.

Field matching uses the field labels (Spanish and English). It is tested on sample forms but not against the live government page, so the popup also has copy buttons for each value.

## Local replica and browser automation (feasibility demo)

```bash
npm run replica                       # replica at http://127.0.0.1:4100
npm run replica:book                  # Playwright books on the replica; asks you for the SMS code
# unattended demo: node automation/book-replica.js --verification demo-inbox
# control the replica: curl "127.0.0.1:4100/admin/scenario?set=none|available|taken|down"
#                      curl "127.0.0.1:4100/admin/challenge?set=on"
```
The automation script refuses any host other than localhost.

## Deploy to Vercel

1. Create a free Turso database (turso.tech). Copy its `libsql://…` URL and an auth token.
2. Import this GitHub repo in Vercel.
3. Add these environment variables:
   - `DATABASE_URL`: the Turso URL
   - `DATABASE_AUTH_TOKEN`: the Turso token
   - Optional: `APP_SECRET` (32+ chars; otherwise the encryption key is derived from the database token) and `CRON_SECRET` (otherwise `/api/cron` only accepts Vercel Cron, once a minute)
4. Deploy.

How checks run on Vercel: there is no always-on worker. Due checks run when the user opens a page (pages auto-refresh every 10 seconds while a request is monitoring), when they press "Check now", and once a day from Vercel Cron (`/api/cron`; the Hobby plan allows daily only). For more frequent checks, call `/api/cron` from any free scheduler with the header `Authorization: Bearer <CRON_SECRET>`.

## Docker

```bash
docker build -t autocita .
docker run -p 3000:3000 -e APP_SECRET=$(openssl rand -hex 32) -v autocita-data:/app/data autocita
```

## Project layout

```
src/server.js            entry: web app + background worker
src/app.js               routes, auth, CSRF, pages
src/engine.js            monitoring, matching, booking, validation, retries, recovery
src/providers/demo.js    simulated provider (all appointment states)
src/providers/index.js   provider registry; authorised provider disabled
src/notify.js            in-app, email preview, Telegram
src/security.js          scrypt, AES-256-GCM, tokens, masking
src/i18n.js              English + Spanish
replica/ automation/     feasibility replica + Playwright script
views/ public/           EJS pages and CSS
```

## Decisions and assumptions
- Express + EJS + built-in SQLite instead of Next.js + Prisma: simpler, no build step, two runtime dependencies. Validation is hand-written instead of Zod for the same reason.
- Offices and addresses are fictional; procedures are simplified names.
- Email is preview-only (stored and shown in the app). Telegram sends for real if `TELEGRAM_BOT_TOKEN` and a chat ID are set.
- Node's SQLite module is marked experimental in Node 22. It works and is tested; swap in `better-sqlite3` if you prefer.

## Acceptance criteria
All met in demo mode: account, fictional profile, preferences, activation, worker detects a slot, automatic booking, validated demo confirmation, notification, monitoring stops, no duplicates, errors handled, no paid AI APIs, critical workflows tested.
