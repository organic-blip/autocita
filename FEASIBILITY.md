# Technical feasibility report: Cita Previa Extranjería booking assistant

Date: 13 December 2026. Based on public sources only. No requests were made to the live booking system.

**Labels:** **[Verified]** = stated in an official source or a published guide from a university/government body. **[Reported]** = from news or law-firm sources. **[Assumption]** = not confirmed; needs checking before any live work.

---

## 1. Summary

| Question | Answer |
|---|---|
| Is there an official API? | No public API found. **[Verified: none listed on the official procedure page]** |
| Can the full journey be automated end to end? | **No, not without bypassing controls.** The journey ends with an SMS code sent to the applicant's phone **[Verified]**, and anti-abuse controls exist. |
| Is automatic booking on the live site legally safe? | **No.** Spanish police treat bot-based booking as crime (computer damage, criminal organisation), including the people who supply bot services **[Verified: Ministerio del Interior press releases]**. |
| What can safely be built now? | Profile storage, preference matching, user-initiated assistance, reminders and a full simulated/replica workflow (built in this repo). |
| What changes this? | Written permission or an official integration from the operator, or the new automatic appointment systems the government is rolling out (section 8). |

---

## 2. Public booking journey [Verified unless marked]

Sources: UAB and Universidad de Navarra step-by-step guides; official FAQ.

1. Open ICP Plus (`icp.administracionelectronica.gob.es/icpplus` or `sede.administracionespublicas.gob.es/icpplus`).
2. Select **province**, then **procedure** (trámite), then click Accept.
3. Information page, then click **Entrar**.
4. Choose an access method: **with Cl@ve / digital certificate**, or **"Presentación sin Cl@ve"** (enter details by hand).
5. Enter **personal details** (see section 3), then Accept.
6. **Check details** (full name + NIE shown), then click **"Solicitar Cita"**.
7. Select an **office**, then Next. (For some procedures the office is fixed.)
8. Enter **phone** and **email twice**. The justificante (proof of booking) is sent by email.
9. Choose an available date/time, or get the message *"No hay citas disponibles en este momento"*.
10. **An SMS code** is sent to the phone. The user sees a summary, enters the code, **accepts the terms**, then clicks **Confirm**.
11. **Justificante** (PDF/email) with a reference number.

**Cancellation:** re-enter the system with the same details, then "Anular cita", then enter the justificante number **[Verified: official FAQ]**.

## 3. Input fields

| Field | Status |
|---|---|
| Province, procedure, office | [Verified] |
| Document type (NIE / passport) and number | [Verified] |
| Full name | [Verified] (shown on the check screen) |
| Nationality | [Assumption]: asked for some procedures |
| Card expiry date (renewals) | [Verified for some procedures]: optional field |
| Phone (receives SMS code) | [Verified] |
| Email, entered twice | [Verified] |
| Year of birth or other fields | [Assumption]: varies by procedure; check per trámite |

Fields depend on the procedure. A live integration must read the form for each procedure and must not hard-code it.

## 4. Availability states

| State | Evidence |
|---|---|
| No availability: "No hay citas disponibles en este momento" | [Verified: official FAQ says all slots are taken; try later] |
| Slots shown for selection | [Verified: guides] |
| Slot no longer available at confirmation | [Assumption]: expected under contention |
| Office not in the list (not all offices use online booking) | [Verified: official FAQ] |
| Service error or maintenance | [Assumption] |

Availability is set per office **[Verified]**.

## 5. Authentication, verification, session

| Control | Status |
|---|---|
| No account needed: manual details, or Cl@ve / certificate | [Verified] |
| **SMS code to the applicant's phone before confirming** | [Verified: UNAV guide] |
| Accept the terms before confirming | [Verified] |
| CAPTCHA or bot detection | [Assumption]: widely reported, not confirmed from a primary source here. Treat it as present. |
| Session timeout | [Assumption]: unknown length. The replica uses 5 minutes. |
| Rate limiting or IP blocking | [Verified indirectly]: the 2023 bot network rotated IPs *to avoid the server blocking it for too many requests*. A related Spanish consular booking system blocks connections for 72 hours. |
| Who may book | [Verified]: the applicant, or the employer / reagrupante / guardian / **authorised representative**, depending on the procedure |

## 6. Published automation restrictions and legal limits

- **Terms of the site:** no published terms on automated access were found on the procedure page **[Verified: absent from the page I checked]**. A law firm states that automated programs are prohibited by the sede **[Reported, not confirmed at source]**.
- **Criminal enforcement [Verified]:**
  - May 2023: 69 arrested and 25 investigated. A bot captured nearly all appointments nationwide and rotated IPs to avoid blocks. Charges: criminal organisation and **computer damage**. **Commercial contracts for "bot services" were part of the evidence.**
  - Sept 2024 (Valencia) and Nov 2024 (Alicante, Murcia, Valencia: 21 arrested). Charges included computer damage and illegal access to the government server. Charging even €15 to €30 per booking was treated as breaking the rule that appointments are free.
- **Relevant law:** Criminal Code arts. **264 bis** (obstructing a computer system) and **197 bis** (unauthorised access) **[Verified: academic sources]**. Whether a given tool falls under these is a question for a Spanish lawyer.
- **Data protection:** applicants' ID numbers, phones and emails are personal data under GDPR. A commercial service needs a lawful basis, a DPA/processor setup and a DPIA. Not reviewed here.

**Conclusion:** a service that automatically books on the live site for paying customers matches the pattern police have prosecuted, even if it books one slot per customer. **Do not build this without written permission.**

## 7. Playwright vs Selenium

| | Playwright | Selenium |
|---|---|---|
| Licence / cost | Apache-2.0, free | Apache-2.0, free |
| Setup | One npm/pip package; installs browsers | WebDriver + browser drivers (Selenium Manager helps) |
| Waiting / flakiness | Auto-waits on elements; fewer flaky tests | Explicit waits needed |
| Locators | Role/label locators (`getByLabel`), fits accessible forms | CSS/XPath; more brittle |
| Debugging | Trace viewer, video, screenshots built in | Screenshots; tracing via add-ons |
| Languages | JS/TS, Python, Java, .NET | Most languages |
| Grid / scale | Not needed here | Selenium Grid (not needed) |

**Choice: Playwright.** It is simpler, more reliable for multi-step forms and has better debugging. Used in `automation/book-replica.js`.
Neither tool changes the legal position. The technology was never the blocker.

## 8. Government changes that matter [Verified/Reported]

- **Automatic appointment assignment** for fingerprints/TIE after a favourable decision: pilot in **L'Hospitalet** (Jan 2026), a project from **8 Oct** (ICAB notice), and **Cantabria** (Aug 2026). The decision letter comes with a date and time already set, so no booking is needed.
- **Personal codes** to block bots were announced for 2026 **[Reported: no national date confirmed]**.

These may remove the need for a booking assistant for some procedures. Any product should track them.

## 9. What can operate with the live website

| Feature | Live status |
|---|---|
| Store the applicant's profile and preferences (encrypted) | ✅ Safe (it's our own system) |
| Guide the user step by step, pre-checking their data | ✅ Safe |
| Remind users to check at sensible times; deep link to the official page | ✅ Safe |
| Help the user fill fields **while they drive their own browser session** (e.g. a copy-to-clipboard panel) | ✅ Likely safe; the user does every step. Get legal review before charging for it. |
| Track the user's booked appointment from the details they enter | ✅ Safe |
| Automated availability checking (scheduled requests from our server) | ⚠️ **Needs permission.** Unclear terms; high-volume checking is part of what police describe. Low-frequency polling is still unauthorised automated access. |
| Automatic form filling and submitting on the live site | ⛔ **Needs written permission** from the operator (SGAD / Ministerio de Política Territorial) |
| SMS code entry | 🧑 **Manual only.** The code goes to the applicant's phone, and the applicant must enter it. |
| CAPTCHA / human checks | 🧑 Manual only. Never bypassed. |
| Booking for paying third parties at scale | ⛔ Not acceptable without official authorisation (matches prosecuted conduct) |
| IP rotation, multi-session, hoarding, resale | ⛔ Never |

## 10. What was built and demonstrated (local only)

- `replica/server.js`: a **local replica** of the documented journey. It has province/procedure, access method, details, check, office, contact (email twice), availability, an SMS code with up to 3 tries plus terms, and confirmation with a reference. It also simulates session expiry, a rate limit (HTTP 429), service down (503), slot taken, and an optional human-check step. It is a generic page structure written for this project, not a copy of the official markup, and it binds to 127.0.0.1.
- `automation/book-replica.js`: Playwright assistant. **It refuses to run against any host other than localhost.** It checks availability on an interval, fills fictional data, picks a slot, takes the SMS code (from a person by default, or from the replica's demo inbox for unattended local demos) and validates the confirmation. It also stops and asks for a person if a human check appears, and stops on rate limits.
- Tests (`tests/replica.test.js`) show: a full automatic booking, waiting through "no appointments", stopping at a human check, and no false confirmation when the slot is taken.
- The main AutoCita app uses the same workflow against a simulated provider (`src/providers/demo.js`).

## 11. Recommendation

1. Launch as an **assistant**: profiles, preferences, guidance and reminders, with the user booking on the official site.
2. In parallel, **ask the operator in writing** (060 / technical contact form / SGAD) whether an authorised integration or representative channel exists. Keep the `AuthorisedProvider` disabled until then.
3. Get **Spanish legal advice** (criminal and GDPR) before any paid launch.
4. Watch the automatic-assignment rollout; it may make booking unnecessary for TIE fingerprints.

## Sources

- Official procedure page: https://mptmd.sede.gob.es/pagina?id=Extranjeria-cita-previa-extranjeria
- Official FAQ: https://sede.administracionespublicas.gob.es/ayuda/faq/extranjeria
- UAB guides: https://www.uab.cat/doc/instrucciones-cita-policia_TIE · https://uab.cat/doc/instrucciones-cita-policia · https://www-balan.uab.cat/doc/instruccions_cita_policia_iss_ca
- UNAV guides: https://www.unav.edu/documents/10162/34395125/05+Cita+Previa+Extranjer%C3%ADa+%28toma+de+huellas+y+autorizaci%C3%B3n+de+regreso%29+ES.pdf · https://ncid.unav.es/documents/10162/173233656/5-huellas-sp.pdf
- Interior ministry (2023 operation): https://www.interior.gob.es/opencms/es/detalle/articulo/La-Policia-Nacional-desmantela-un-entramado-que-bloqueaba-el-sistema-de-citas-online-de-extranjeria-mediante-un-bot-informatico/
- Interior ministry (Nov 2024): https://www.interior.gob.es/opencms/es/detalle/articulo/La-Policia-Nacional-desarticula-un-grupo-criminal-dedicado-a-la-venta-fraudulenta-de-citas-de-extranjeria-mediante-bots/
- Interior ministry (Sept 2024): https://www.interior.gob.es/opencms/es/detalle/articulo/La-Policia-Nacional-desarticula-un-grupo-criminal-dedicado-a-estafar-con-la-venta-de-citas-falsas-para-tramites-de-extranjeria/
- Consular booking block (72 h): https://www.exteriores.gob.es/DocumentosAuxiliaresSC/Estados%20Unidos/MIAMI%20(C)/SOLUCION%20ERRORES%20CON%20EL%20ENLACE%20DE%20CITAS.pdf
- Criminal Code arts. 197 bis / 264 bis (academic): https://core.ac.uk/download/347567375.pdf
- ICAB automatic assignment notice: https://www.icab.es/export/sites/icab/.galleries/documents-noticies/2026-INICIO-PROYECTO-PILOTO-ASIGNACION-AUTOMATICA-DE-CITA-PARA-TOMA-DE-HUELLA.pdf
- L'Hospitalet pilot: https://es.ara.cat/sociedad/sucesos/l-hospitalet-banco-pruebas-acabar-negocio-reventa-citas-previas-extranjeria_1_5633620.html
- Cantabria: https://www.eldiario.es/1_cce1a8
- Personal codes (reported): https://euroweeklynews.com/2026/04/03/spanish-residency-appointments-chaos-con-artists-call-into-question-government-preparedness-ahead-of-500000
- Law firm statement on automation: https://cohenyaguirre.es/cita-previa-extranjeria-abogados-especialistas
