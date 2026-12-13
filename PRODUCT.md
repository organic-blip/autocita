# Product

**AutoCita** is an appointment assistant for Spanish immigration procedures. Users enter their details once, set preferences, and get updates and confirmations.

## Users and problem
Foreign residents who need NIE/TIE/fingerprint appointments and keep seeing "No hay citas disponibles".

## MVP (this version)
- Account, applicant profile (fictional data), preferences (province, procedure, offices, date and time window).
- Explicit consent per request.
- Background worker checks a **simulated provider**, matches preferences, books automatically, validates the confirmation, notifies the user and stops.
- Pause, resume, cancel. Activity log. In-app, email (preview) and Telegram notifications.
- English and Spanish.

## Not in scope
- Any live government automation (see FEASIBILITY.md).
- Payments, multi-applicant agencies, mobile apps.

## Success criteria
See README "Acceptance criteria". All are covered by automated tests.
