# Security and privacy

## In place (V2)
| Area | Control |
|---|---|
| Passwords | scrypt with a random salt, at least 10 characters. Unknown emails take the same time as wrong passwords. |
| Sessions | 256-bit random token in an HttpOnly, SameSite=Lax cookie (`__Host-` prefix and Secure in production). **Only the SHA-256 hash is stored.** Expires after 7 days. "Sign out other devices", and a password change signs out every other device. |
| CSRF | A per-session token on every form POST. |
| Rate limits | **Stored in the database** (works across serverless instances): login per IP and per email, registration per IP, password change, and the extension API. |
| Encryption | ID numbers use AES-256-GCM. Versioned: `s1:` values use `APP_SECRET`. Legacy values (key derived from the DB token) can still be read and are re-encrypted when the profile is saved or read by the extension, once `APP_SECRET` is set. |
| Extension | Connection codes are shown once, stored hashed, expire after 90 days and can be revoked in Settings **or from the extension** (server-side). Minimal permissions (`storage`, one API host). It only runs on the official ICP Plus pages, only fills after a click, and never submits or touches SMS or CAPTCHA fields. |
| Headers | Strict CSP (no inline scripts or styles), X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy, HSTS in production. |
| Access control | Every request, booking and calendar file is checked against its owner (tested). |
| Data rights | Delete personal information, or delete the account (everything, including sessions). |
| Logging | Errors log the method, path and message only. Never request bodies, tokens or ID numbers. Notifications never include ID numbers (tested). |
| Honesty | A test-version banner, an independence statement, and no claims of government affiliation, guaranteed appointments or GDPR compliance. |

## Actions needed (owner)
1. **Set `APP_SECRET`** (32+ random characters) in Vercel → Settings → Environment Variables. After that, encryption no longer depends on the database token, so rotating that token can't lock you out of stored data.
2. **Set `CRON_SECRET`** so `/api/cron` doesn't rely on the user-agent check.
3. **Separate the preview database** (Turso integration → database branch for Preview).
4. **Before real ID data:** legal review (criminal law and GDPR), a DPIA, processor agreements with Vercel and Turso, a breach procedure, and a backup and restore test (check Turso's plan).
5. **Password reset** needs an email provider (free tiers exist; it needs an account and API key).
6. Invalidate the unused token on the first Turso database (`autocita` in the organic-blip org).
