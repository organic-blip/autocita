# Product

**AutoCita** helps people prepare for and keep track of Spanish immigration appointments (Cita Previa Extranjería). The customer books on the official website. AutoCita makes that faster and less stressful.

## Customer journey (V2)
1. **Create an account.** This needs a 10+ character password and acceptance of the terms and privacy notice.
2. **Guided setup** (`/welcome`): four steps with a progress bar.
   1. Applicant profile. Saved once, ID number encrypted.
   2. Appointment preferences: a 4-step wizard covering procedure, location, dates and review.
   3. Connect the Chrome extension with a one-time code.
   4. Book on the official website. The extension fills the form, and the customer picks the slot, types the SMS code and confirms.
3. **Save the confirmed appointment** (date, time, office, reference).
4. **Before the appointment:** reminders 3 days and 1 day before, a document checklist, and calendar export (.ics) in the correct timezone (Madrid or Canary Islands).
5. **After:** mark it attended or cancelled. History is kept under "Past".

## Pages
Dashboard, Guide, New request (wizard), My appointments (open and past), Appointment detail, Applicant profile, Activity, Notifications, Settings (language, notifications, extension, password, devices, data deletion), Demo simulator, Privacy notice, Terms, Forgot password.

## Procedures supported
Fingerprints for TIE, NIE assignment, EU registration certificate, TIE collection. Each has a short explanation, a prerequisite check where needed, and a "common documents" checklist, always marked "confirm on the official page".

## Principles
- The customer stays in control. No automatic booking, no CAPTCHA or SMS handling, no automated checking of the government site.
- Honest labels: test version banner, independence from the government, "not available yet" for email notifications, and a separate, clearly marked demo simulator.
- Simple English and Spanish, accessible (WCAG 2.2 AA target), mobile first.

## Out of scope (for now)
Payments, AI chat, analytics, live government integration (needs written permission), email delivery (needs a provider).
