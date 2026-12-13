# Roadmap

## Done
- **V1:** simulated booking engine, feasibility study, local replica plus Playwright, Vercel and Turso deploy.
- **Booking helper:** Chrome extension with connection codes.
- **V2:** assisted booking as the main flow, guided onboarding, a new dashboard, a guided request wizard with checklists, recorded confirmations, reminders, calendar export, Madrid and Canary time zones, a notifications page, a redesigned UI (Inter, brand tokens, accessible and responsive), extension popup V2, security hardening, privacy notice and terms, and 45+ tests.

## Next (no permission needed)
1. Set `APP_SECRET` and `CRON_SECRET`, and separate the preview database (see SECURITY.md).
2. Test the extension on the real official form with fictional data, and adjust the field matching.
3. Email delivery for reminders and password reset (pick a free-tier provider).
4. Publish the extension on the Chrome Web Store (needs a $5 developer account) so customers don't need Developer mode.
5. Document checklists: tick items off and keep them per request.

## Needs permission or review
- Legal review before real identity data and before charging customers.
- Any automated availability checking, or an integration with the official system: only with written permission from the operator.

## Watch
Automatic appointment assignment (L'Hospitalet, Cantabria, Barcelona pilots) and the planned personal codes. They may remove the booking step for some procedures, so add "Check if your appointment was assigned automatically" guidance when it rolls out.
