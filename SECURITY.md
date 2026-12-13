# Security and privacy

Implemented:
- Passwords hashed with scrypt (random salt).
- Sessions: random 256-bit tokens in the DB, HttpOnly + SameSite=Lax cookies (Secure in production), 7-day expiry, cleanup job.
- CSRF token on every POST form.
- Identification numbers encrypted with AES-256-GCM (`APP_SECRET`), shown only masked (`••••567T`), never rendered or sent in full.
- Notifications never include ID numbers (tested).
- Access control: users can only see their own requests (tested).
- Input validation on every form; request size limit.
- Security headers: CSP (no inline scripts), X-Frame-Options, nosniff, Referrer-Policy.
- Login rate limiting (10 attempts / 15 min per IP, in memory).
- Logs contain only event types and error messages, never form bodies.
- "Delete personal information" and "Delete account" (cascading deletes).
- Explicit consent recorded per request (`consent_at`).

Rules for development:
- Fictional data only. No real NIE/passport numbers, credentials or government session tokens.
- No CAPTCHA bypass, proxy rotation, rate-limit evasion, hoarding or resale features.

Before production:
- Set a strong `APP_SECRET` (32+ chars) and keep it out of git. Plan key rotation.
- HTTPS only. Back up the SQLite file encrypted.
- GDPR review: lawful basis, privacy notice, retention periods, DPIA, processor agreements.
- **This project does not claim GDPR compliance.**
- Move login rate limiting to a shared store if running more than one instance.
