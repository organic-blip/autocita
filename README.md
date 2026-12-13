# AutoCita

AutoCita helps you prepare for and track Spanish immigration appointments (Cita Previa Extranjería). Customers book on the official website themselves. AutoCita gives them a guided setup, a Chrome extension that fills the official form in one click, appointment tracking, reminders, calendar export and document checklists, in English and Spanish.

It does **not** book automatically or check the government site by itself. See [FEASIBILITY.md](FEASIBILITY.md) for why.

## Run locally

Requires Node.js 20+.

```bash
npm install
npm start            # http://localhost:3000 (data in ./data)
npm test             # 45+ tests; browser tests need Chrome (set CHROME_PATH if needed)
```

## Environment variables

| Name | Needed | Purpose |
|---|---|---|
| `DATABASE_URL` / `TURSO_DATABASE_URL` | Production | libSQL URL. Defaults to `file:./data/autocita.db` locally. Vercel's Turso integration sets `TURSO_*`. |
| `DATABASE_AUTH_TOKEN` / `TURSO_AUTH_TOKEN` | Production | Database token. |
| `APP_SECRET` | **Recommended** | 32+ random characters, used to encrypt ID numbers. Without it, a key is derived from the database token (legacy). |
| `CRON_SECRET` | Recommended | Protects `/api/cron`. |
| `TELEGRAM_BOT_TOKEN` | Optional | Turns on Telegram notifications. |
| `DEMO_ENABLED` | Optional | Set to `false` to hide the demo simulator. |
| `CHECK_INTERVAL_SEC` | Optional | Demo simulator check interval. |

## Deploy (Vercel + Turso)

1. Import the GitHub repo in Vercel and use the preset **Other**. `vercel.json` routes everything to `api/index.js`.
2. Add the **Turso** integration from Vercel's Storage tab. It sets `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`.
3. Add `APP_SECRET` and `CRON_SECRET`.
4. Push to `main` for production. Other branches get preview URLs.

The tables are created and migrated automatically on first request, and migrations only ever add tables and columns.

## Chrome extension

The source is in `extension/`. The download (`public/autocita-extension.zip`) is offered in **Settings → Chrome extension**. Rebuild it with `npm run ext:zip`. If you change the icon list, regenerate it with `npm run icons`.

## Project layout

```
api/index.js          Vercel entry          src/app.js         routes, sessions, CSRF
src/server.js         local entry           src/db.js          schema + additive migrations
src/vercel.js         lazy app for Vercel   src/security.js    passwords, encryption, rate limits
src/catalog.js        provinces, procedures src/time.js        time zones, .ics
src/reminders.js      reminders             src/notify.js      notifications
src/engine.js         demo simulator        src/providers/     demo provider (authorised = disabled)
src/i18n.js           EN/ES text            src/icons.js       generated icon set (lucide, ISC)
views/                EJS pages             public/            CSS, Inter font (OFL), demo.js, extension zip
extension/            Chrome extension      replica/ automation/  feasibility study tools (local only)
tests/                node:test suites
```

## Docs

[AUDIT.md](AUDIT.md) (V1 audit and V2 plan) · [V2-REPORT.md](V2-REPORT.md) · [FEASIBILITY.md](FEASIBILITY.md) · [PRODUCT.md](PRODUCT.md) · [ARCHITECTURE.md](ARCHITECTURE.md) · [SECURITY.md](SECURITY.md) · [ROADMAP.md](ROADMAP.md)

## Licences

The Inter font is under the SIL Open Font License (`public/fonts/Inter-LICENSE.txt`). The icons come from lucide (ISC).
