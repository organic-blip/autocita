# Architecture

One Node.js process, one SQLite file, two dependencies (Express, EJS). Chosen for simplicity over the suggested Next.js/Prisma stack: fewer moving parts, no build step, same features.

```
Browser ──> Express (src/app.js, server-rendered EJS views)
                │
                ├── SQLite (src/db.js, Node built-in node:sqlite)
                │
                └── Engine (src/engine.js) ── tick every 2s ──> Provider interface
                                                               ├── DemoProvider (default, no network)
                                                               └── AuthorisedProvider (disabled)
                        └── notify.js ──> in-app / email preview / Telegram
```

## Request lifecycle
`monitoring → booking → booked` (monitoring stops)
`monitoring → booking → monitoring` (slot taken / booking failed)
`booking → action_required` (verification needed)
`monitoring ⇄ paused` (user, or 5 service errors with exponential backoff)
`* → cancelled`

## Key guarantees
- **No duplicate bookings:** atomic `UPDATE … WHERE status='monitoring'` claim, `UNIQUE(request_id)` on bookings, and an idempotency key per booking attempt sent to the provider.
- **No false confirmations:** a booking is recorded only after `provider.getBooking(reference)` returns matching details that fit the user's preferences.
- **Restart safety:** on startup, requests stuck in `booking` are reconciled with the provider using the idempotency key.
- **One active request per user per procedure.**

## Provider interface
```
checkAvailability({province, procedure, offices, dateFrom, dateTo}) -> {slots:[{officeId,date,time}]}  (throws on service down)
book({slot, applicant, idempotencyKey}) -> {status: confirmed|slot_taken|failed|verification_required, reference?, slot?}
getBooking(reference) -> booking | null
findByIdempotencyKey(key) -> booking | null
```
Add a real provider by implementing this interface. It stays behind `AUTHORISED_PROVIDER_ENABLED=true` and documented permission.

## Local replica + browser automation
`replica/server.js` (a replica of the documented journey) and `automation/book-replica.js` (Playwright, localhost-only) back the feasibility study. They are separate from the app.
