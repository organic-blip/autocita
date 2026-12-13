# Architecture

One Node.js app (Express 5 + EJS, server-rendered). Database: libSQL. Locally that's a SQLite file; on Vercel it's Turso. Three runtime dependencies: `express`, `ejs`, `@libsql/client`.

```
Browser ──> Express app (src/app.js) ── views/*.ejs + public/ (Inter font, CSS, icons)
               │
               ├─ src/db.js         schema + additive migrations
               ├─ src/security.js   scrypt, AES-256-GCM (versioned keys), hashed tokens, DB rate limits
               ├─ src/time.js       Madrid/Canary time zones, .ics files, relative dates
               ├─ src/reminders.js  3-day / 1-day reminders (sent once, atomic claim)
               ├─ src/notify.js     in-app (+ Telegram if configured)
               ├─ src/catalog.js    52 provinces with time zones, procedures, checklists
               ├─ src/i18n.js       English + Spanish
               └─ src/engine.js     DEMO simulator only (mode = 'demo')
Chrome extension (extension/) ──Bearer code──> /api/ext/profile, /api/ext/disconnect
```

## Two kinds of request
| `mode` | Who | Statuses |
|---|---|---|
| `assisted` (real) | Customer books on the official site | `awaiting_booking` → `booked` → `completed` / `cancelled` |
| `demo` | Simulator only | `monitoring`, `booking`, `booked`, `paused`, `action_required`, `cancelled` |

The engine only processes `mode = 'demo'`, and real pages only query `mode = 'assisted'`. Tests check this.

## Background work (Vercel has no always-on worker)
| Trigger | What runs |
|---|---|
| A signed-in user opens any page | Their due demo checks and their reminders |
| Vercel Cron, daily (free plan limit) | All reminders, demo recovery and checks, expired-session cleanup |
| Local server or Docker | Engine loop every 2 seconds + cron-equivalent behaviour on page views |

So, with the browser closed, reminders are guaranteed only once a day through cron. For hourly reminders, call `/api/cron` from any free scheduler with `Authorization: Bearer $CRON_SECRET`.

## Reliability
- One booking per request: an atomic `UPDATE … WHERE status = 'awaiting_booking'` plus `UNIQUE(request_id)`.
- Each reminder is sent once: the row is claimed with `UPDATE … WHERE reminder_x IS NULL` before notifying.
- Demo engine: atomic claims, idempotency keys and restart recovery (unchanged from V1).
- Migrations only add tables and columns, so V1 keeps working on the same database.

## Deployment
- `main` deploys to production (V1). Branch `v2` deploys to a Vercel **preview** URL.
- Note: the Turso integration is linked to both Production and Preview, so previews share the production database (that's why the migrations are additive). Enabling "database branch for Preview" in the integration settings would separate them.
