// Translations. Add a language by adding a dictionary with the same keys.
// A missing key renders as ⟦key⟧ so tests can catch it.
const en = {
  skip: 'Skip to main content', banner_test: 'Test version: use fictional details only, not real ID numbers.', learn_more: 'Learn more',
  account_menu: 'Account menu', main_nav: 'Main navigation', menu: 'Menu', logout: 'Sign out',
  nav_overview: 'Dashboard', nav_new: 'New request', nav_requests: 'My appointments', nav_profile: 'Applicant profile',
  nav_activity: 'Activity', nav_notifications: 'Notifications', nav_settings: 'Settings', nav_demo: 'Demo simulator',
  show: 'Show', hide: 'Hide', unread: 'unread', unread_label: 'Unread', ext_code_ready: 'Code ready', privacy: 'Privacy notice', terms: 'Terms of use', demo: 'Demo', demo_suffix: ' (demo)',
  footer_independent: 'AutoCita is an independent tool. It is not part of, or endorsed by, the Spanish government.',

  st_awaiting_booking: 'Awaiting booking', st_booked: 'Booked', st_completed: 'Completed', st_cancelled: 'Cancelled',
  st_monitoring: 'Checking', st_paused: 'Paused', st_booking: 'Booking', st_action_required: 'Action required',
  st_confirmed: 'Confirmed', st_attended: 'Attended',

  login: 'Sign in', login_title: 'Welcome back', login_sub: 'Sign in to manage your appointment.', email: 'Email', password: 'Password',
  forgot_link: 'Forgot your password?', no_account: 'New to AutoCita?', register: 'Create account',
  register_title: 'Create your account', register_sub: 'Prepare once, then book faster on the official website.',
  err_fix_below: 'Please fix the highlighted fields.', password_hint: 'At least 10 characters.',
  terms_accept: 'I agree to the {terms} and have read the {privacy}.', have_account: 'Already have an account?',
  forgot_title: 'Reset your password', forgot_body: 'Password reset by email is not available in this test version yet. If you cannot sign in, create a new test account.',
  back_to_login: 'Back to sign in', go_home: 'Go to the start', legal_updated: 'Last updated: 13 December 2026',

  err_signed_out: 'You are signed out', err_signed_out_body: 'Please sign in again and repeat the action.',
  err_expired: 'This form has expired', err_expired_body: 'Go back, refresh the page and try again.',
  err_not_found: 'Page not found', err_not_found_body: 'The page does not exist or you do not have access to it.',
  err_generic: 'Something went wrong', err_generic_body: 'Please try again in a moment.',
  err_too_many: 'Too many attempts. Please wait 15 minutes and try again.', err_login: 'Email or password is incorrect.',
  err_email: 'Enter a valid email address, like name@example.com.', err_password_len: 'Use at least 10 characters.',
  err_terms: 'Please accept the terms to continue.', err_email_taken: 'An account with this email already exists. Try signing in.',
  err_full_name: 'Enter your full name as it appears on your document.', err_required: 'This field is required.',
  err_doc_number: 'Use 5 to 20 letters or numbers, with no spaces.', err_phone: 'Enter a phone number with 6 to 20 digits, for example +34 600 000 000.',
  err_choose_procedure: 'Choose the procedure you need.',
  err_prereq_fingerprints: 'You can only book fingerprints after your authorisation is approved. Tick the box when you have your approval letter.',
  err_prereq_tie_collection: 'You need the receipt from your fingerprint appointment first. Tick the box when you have it.',
  err_choose_province: 'Choose a province.', err_date_from: 'Choose today or a later date.', err_date_to: 'The latest date must be on or after the earliest date.',
  err_date_far: 'Choose a date within the next 12 months.', err_need_profile: 'Complete your applicant profile first.',
  err_consent: 'Please confirm you understand how assisted booking works.', err_active_exists: 'You already have an open request for this procedure.',
  err_booking_date: 'Enter the appointment date (today or later).', err_booking_time: 'Enter the appointment time, for example 09:30.',
  err_reference: 'Enter the reference from your confirmation (3 to 40 letters, numbers or dashes).', err_already_booked: 'This request already has an appointment.', err_current_password: 'Your current password is incorrect.',
  err_offices: 'Choose at least one demo office.', err_demo_limit: 'You can run up to 3 demo simulations at a time.',

  st_available: 'Appointments seen at {seen} ({ago}) by a verified partner. They may already be gone.', st_unavailable: 'No appointments seen at {seen} ({ago})', st_unknown: 'Unknown: no verified report yet',
  st_not_covered: 'Not covered yet. The pilot covers {province}, {procedure} only.', reports_24h: 'Verified reports (24 h)', last_observation: 'Last verified report',
  fb_title: 'Did you get an appointment?', fb_sub: 'Your answer helps us check that alerts are accurate.', fb_booked: 'Yes, I booked one', fb_gone: 'No, they were already gone', fb_not_tried: 'I didn’t try', fb_thanks: 'Thank you. Your answer was saved.',
  st_unknown_last: 'Unknown. Last verified report {ago}.', st_reserved: 'Professional-reserved appointments seen at {seen}. Only lawyers or gestorías can book these.',
  latest_observation: 'Latest verified observation',
  pt_title: 'Partner programme for lawyers and gestorías', pt_sub: 'Help your clients and others: tell AutoCita when you see free appointments on the official website. Pilot: {province}, {procedure}.',
  pt_how: 'How it works', pt_step1: 'Apply below. We check your registration with your Colegio’s public directory before approving.',
  pt_step2: 'You receive a private partner code. Paste it into the AutoCita Chrome extension.',
  pt_step3: 'When you use the official Cita Previa website as normal, click “Share availability” and choose what the page shows. The office and the exact time are sent with it.',
  pt_step4: 'Customers waiting for that appointment get an alert straight away. You can see how many were alerted.',
  pt_rules: 'Report only what you see yourself on the official website. Never use bots or automatic checking. Never share applicants’ personal data. Say if appointments are reserved for professionals. False reports lead to suspension.',
  pt_name: 'Name or firm', pt_kind: 'Profession', pt_lawyer: 'Lawyer (abogado/a)', pt_gestoria: 'Gestor/a administrativo/a',
  pt_registration: 'Registration number and Colegio', pt_registration_hint: 'For example: ICAM 12345, or Colegio de Gestores de Madrid 678.',
  pt_consent: 'I agree to the partner rules above and the {privacy}.', pt_apply: 'Apply to become a partner',
  pt_sent: 'Thank you. We will check your registration and email you within a few working days.',
  nav_alerts: 'Alerts', alerts_title: 'Availability alerts', alerts_sub: 'We tell you when appointments are reported, so you never have to keep checking.',
  how_alerts: 'How alerts work', how_alerts_1: 'Choose your province and procedure. No ID number is needed.',
  how_alerts_2: 'When a verified partner sees free appointments on the official website, they report the office and the time they saw them.',
  how_alerts_3: 'We message you straight away on Telegram, push or email, even when this site is closed.',
  how_alerts_4: 'Open the official website and book. The extension can fill in your details.',
  alerts_honest: 'Alerts come only from verified partners (immigration lawyers and gestorías) who report what they saw on the official website, with the office and exact time. AutoCita never checks the official website automatically. When there is no current report, we show “unknown”. Appointments go fast and are never guaranteed.',
  new_alert: 'New alert', create_alert: 'Create alert', office_optional: 'Office (optional)', office_hint: 'Leave empty to hear about any office in the province.', any_office: 'any office',
  alert_active: 'Active', alert_paused: 'Paused', pause: 'Pause', resume: 'Resume', delete_alert: 'Delete alert',
  monitoring_status: 'Monitoring', mon_active: 'Watching for reports', mon_paused: 'Paused: no alerts will be sent',
  last_report: 'Last report', no_reports: 'No reports yet',
  last_alert: 'Last alert sent', your_alerts: 'Your alerts', empty_alerts: 'No alerts yet. Create one and we will tell you when appointments are reported.',
  alert_history: 'Notification history', empty_history: 'No alerts sent yet.', channel_label: 'Channel', delivered: 'Sent', failed: 'Failed', when_label: 'When',
  connected_channels: 'Notification channels', manage_channels: 'Manage channels',
  channel_inapp: 'In the app', channel_telegram: 'Telegram', channel_email: 'Email', channel_push: 'Browser push', channel_sms: 'SMS',
  ch_on: 'On', ch_off: 'Off', ch_unavailable: 'Not set up yet', sms_later: 'Optional, coming later (each message costs money)',
  err_province: 'Choose a province.', err_procedure: 'Choose a procedure.', err_alert_limit: 'You can have up to {n} alerts.', err_alert_exists: 'You already have this alert.',
  ok_alert_created: 'Alert created. We will message you when appointments are reported.', ok_alert_active: 'Alert resumed.', ok_alert_paused: 'Alert paused.', ok_alert_deleted: 'Alert deleted.',
  n_slot_reported_s: 'Appointments seen: {province}, {procedure}',
  n_slot_reported_b: 'A verified partner saw free appointments at {office} at {seen} (local time). This report expires at {expires}. Appointments often go within minutes and are not guaranteed. Open the official website and book now. Did you get one? Tell us: {feedback}',
  tg_connected: 'Connected. AutoCita will message you here when appointments are reported. Send /stop to turn this off.',
  tg_link_invalid: 'This link has expired. Create a new one in AutoCita → Settings.',
  tg_stopped: 'Telegram alerts are off. You can connect again from AutoCita → Settings.',
  tg_hello: 'Hello! To get AutoCita alerts here, open AutoCita → Settings → Connect Telegram.',
  tg_connect: 'Connect Telegram', tg_open: 'Open Telegram to finish', tg_open_hint: 'Tap the button, then press Start in Telegram. The link works for 15 minutes.', tg_disconnect: 'Disconnect',
  tg_connected_label: 'Connected', err_telegram_setup: 'Telegram could not be reached. Try again in a minute.',
  push_enable: 'Turn on for this device', push_off: 'Turn off', push_hint: 'Alerts appear on this device even when AutoCita is closed.',
  push_unsupported: 'This browser does not support push notifications.', push_denied: 'Notifications are blocked for this site in your browser settings.', push_devices: 'On for {n} device(s)',
  push_failed: 'Could not turn on push. Try again.', email_to: 'Sent to {email}',
  next_alert: 'Create an availability alert so we can tell you when appointments appear.', next_alert_btn: 'Create alert',
  next_channel: 'Connect Telegram or another channel so alerts reach your phone.', next_channel_btn: 'Connect a channel',
  next_ready: 'You are all set. We will message you when appointments are reported.', next_ready_btn: 'View alerts',
  stat_alerts: 'Active alerts', stat_alerts_sub: 'Watching for reports', stat_channels: 'Alert channels',
  onb_alert: 'Create an availability alert', onb_alert_body: 'Choose your province and procedure. No ID number needed.', onb_alert_btn: 'Create alert',
  onb_channel: 'Connect Telegram or push', onb_channel_body: 'So alerts reach your phone even when AutoCita is closed.', onb_channel_btn: 'Connect',
  onb_profile_opt: 'Optional: save your details', onb_profile_opt_body: 'Only needed if you want the extension to fill the official form for you.',
  ev_alert_created: 'Alert created', ev_alert_active: 'Alert resumed', ev_alert_paused: 'Alert paused', ev_alert_deleted: 'Alert deleted',
  ev_shared_available: 'You shared: appointments available', ev_shared_none: 'You shared: no appointments',
  ok_saved: 'Saved.', ok_request_created: 'Request created. Follow the steps below to book.', ok_booking_recorded: 'Appointment saved. We will remind you before the date.',
  ok_password_changed: 'Password changed. Other devices were signed out.', ok_sessions_revoked: 'Other devices were signed out.',
  ok_ext_revoked: 'Extension disconnected.', ok_deleted: 'Your personal information was deleted.',

  welcome_title: 'Welcome to AutoCita', welcome_sub: 'Four short steps to get ready for your appointment.',
  setup_progress: 'Your progress', steps_done: '{n} of {total} steps done', setup_steps: 'Setup steps',
  onb_profile: 'Complete your applicant profile', onb_profile_body: 'Save your details once so they are ready when you book.', onb_profile_btn: 'Add details',
  onb_request: 'Set your appointment preferences', onb_request_body: 'Choose the procedure, province and dates that work for you.', onb_request_btn: 'Set preferences',
  onb_extension: 'Connect the Chrome extension', onb_extension_body: 'It fills your details into the official form when you click a button.', onb_extension_btn: 'Connect',
  onb_book: 'Book on the official website', onb_book_body: 'Open the official site, fill your details with one click, confirm, then save your appointment here.', onb_book_btn: 'Start booking',
  edit: 'Edit', view: 'View', manage: 'Manage', done: 'done', not_done: 'not done yet', do_previous_first: 'Do the step above first', go_dashboard: 'Go to your dashboard',

  next_profile: 'Start by adding your applicant details. It takes about two minutes.', next_profile_btn: 'Complete profile',
  next_request: 'Tell us which appointment you need and when.', next_request_btn: 'Create a request',
  next_extension: 'Connect the Chrome extension so your details fill in with one click.', next_extension_btn: 'Connect extension',
  next_book: 'Open the official website, book your appointment, then save the confirmation here.', next_book_btn: 'Continue booking',
  next_prepare: 'Your appointment is booked. Check your document list and add it to your calendar.', next_prepare_btn: 'Prepare documents',

  hello_name: 'Hello, {name}', dashboard_sub: 'Your immigration appointment, step by step.', next_action: 'Next step',
  stat_profile: 'Profile', complete: 'Complete', incomplete: 'Not started', stat_extension: 'Extension', connected: 'Connected', not_connected: 'Not connected',
  ext_last_used: 'Last used {when}', ext_code_waiting: 'Code created, not used yet', ext_connect_hint: 'Needed for one-click filling',
  stat_appointments: 'Appointments', confirmed_label: 'Confirmed', current_request: 'Your appointment request',
  empty_request: 'You have no open request.', booking_method: 'Booking method', browser_assisted: 'Browser-assisted (you confirm)',
  preferred_dates: 'Preferred dates', continue_booking: 'Continue booking', view_appointment: 'View appointment',
  upcoming_appointment: 'Upcoming appointment', empty_upcoming: 'No appointment booked yet.', checklist: 'Document checklist', add_calendar: 'Add to calendar',
  getting_started: 'Getting started', open_guide: 'Open the setup guide', recent_activity: 'Recent activity', see_all: 'See all',
  in_app: 'In the app', on: 'On', off: 'Off', telegram: 'Telegram',
  tz_madrid: 'Madrid time', tz_canary: 'Canary Islands time',

  profile_title: 'Applicant profile', profile_sub: 'These details fill the official form. Only you can see them.', back_to_guide: 'Back to the setup guide',
  profile_fictional: 'This is a test version. Please use fictional details, not your real ID number.',
  full_name: 'Full name', full_name_hint: 'As shown on your passport or NIE document.', doc_type: 'Document type',
  doc_NIE: 'NIE', doc_PASSPORT: 'Passport', doc_DNI: 'DNI (Spanish ID)', doc_number: 'Document number',
  doc_number_saved: 'Saved and encrypted as {masked}. Leave empty to keep it.', doc_number_hint: 'Letters and numbers only, for example X1234567T.',
  nationality: 'Nationality', nationality_hint: 'Country name in English or Spanish, for example Colombia.', contact_email: 'Contact email', phone: 'Mobile phone',
  phone_hint: 'The official site sends an SMS code to this number.', encrypted_note: 'Your ID number is encrypted.', save_profile: 'Save profile',

  new_request_title: 'New appointment request', new_request_sub: 'Answer a few questions. You can go back at any time.',
  wiz_step1: 'Procedure', wiz_step2: 'Location', wiz_step3: 'Dates', wiz_step4: 'Review', progress: 'Progress', step_of: 'Step {n} of {total}',
  which_procedure: 'Which appointment do you need?', prereq_question: 'Before you continue',
  prereq_hint: 'Fingerprints: your residence authorisation must be approved. TIE collection: you need the receipt from your fingerprint appointment.',
  prereq_yes: 'Yes, I have this', province: 'Province', choose: 'Choose…', province_hint: 'Where you will attend the appointment.',
  office_note: 'Preferred office', optional: 'optional', office_note_tie: 'Usually the office printed on your fingerprint receipt.',
  office_note_hint: 'If you know which office you want, add it here as a reminder.',
  dates_intro: 'Which dates work for you? This helps you choose a slot on the official site.', date_from: 'Earliest date', date_to: 'Latest date',
  time_pref: 'Time of day', tp_any: 'Any time', tp_any_hint: 'Most flexible', tp_morning: 'Morning', tp_morning_hint: 'Before 14:00', tp_afternoon: 'Afternoon', tp_afternoon_hint: 'After 14:00',
  tz_canary_note: 'Times in this province are Canary Islands time (one hour behind Madrid).', tz_madrid_note: 'Times are Spanish mainland time (Madrid).',
  review_title: 'Check your request', procedure: 'Procedure',
  how_it_works_short: 'AutoCita does not book for you. You book on the official website, the extension fills your details, and you enter the SMS code and confirm.',
  consent_assisted: 'I understand that I book the appointment myself on the official website.', back: 'Back', cancel: 'Cancel', continue: 'Continue', create_request: 'Create request',

  requests_sub: 'Your requests and booked appointments.', filter: 'Filter', tab_active: 'Open', tab_past: 'Past',
  empty_requests: 'No open requests.', empty_past: 'No past requests yet.', appt_on: 'Appointment {date}, {time}', created_ago: 'Created {when}',

  how_to_book: 'How to book', book_step1: 'Open the official booking website', book_step1_body: 'It opens in a new tab. Choose your province and procedure there.',
  open_official: 'Open official website', new_tab: 'opens in a new tab',
  book_step2: 'Click "AutoCita: fill my details"', book_step2_body: 'The extension fills your details. Check them, then continue yourself.',
  book_step3: 'Choose a slot, enter the SMS code and confirm', book_step3_body: 'Only you can do this. Keep the confirmation (justificante) the site gives you.',
  record_title: 'Save your confirmed appointment', record_sub: 'After booking, copy the details from your confirmation so we can remind you.',
  appt_date: 'Appointment date', appt_time: 'Time', office: 'Office', address: 'Office address',
  reference: 'Confirmation reference', reference_hint: 'The justificante number on your confirmation.',
  record_note: 'Only save an appointment you really booked.', save_appointment: 'Save appointment',
  your_appointment: 'Your appointment', appt_when: 'When', mark_attended: 'Mark as attended', mark_cancelled: 'Mark as cancelled',
  reminders_note: 'We will remind you 3 days and 1 day before. To cancel the real appointment, use the official website with your reference.',
  checklist_note: 'Common documents for this procedure. Requirements can differ by office and case, so always confirm on the official procedure page.',
  your_preferences: 'Your preferences', cancel_request: 'Cancel this request', history: 'History',
  ics_title: 'Appointment', ics_bring: 'Bring your documents and the appointment confirmation.',

  activity_sub: 'Everything that happened in your account.', empty_activity: 'No activity yet.',
  ev_activated: 'Demo simulation started', ev_no_slots: 'No appointments available', ev_slots_no_match: 'Appointments found, none matched',
  ev_detected: 'Appointment found', ev_booking_attempt: 'Booking attempted', ev_booked: 'Booking confirmed', ev_slot_taken: 'Appointment no longer available',
  ev_booking_failed: 'Booking unsuccessful', ev_verification: 'Verification required', ev_service_down: 'Service temporarily unavailable',
  ev_paused: 'Paused', ev_resumed: 'Resumed', ev_cancelled: 'Cancelled', ev_stopped: 'Checking stopped', ev_invalid_confirmation: 'Confirmation could not be validated',
  ev_recovered: 'Recovered after restart', ev_request_created: 'Request created', ev_booking_recorded: 'Appointment saved',
  ev_booking_attended: 'Appointment attended', ev_booking_cancelled: 'Appointment cancelled', ev_request_cancelled: 'Request cancelled',
  ev_reminder_sent: 'Reminder sent', ev_ext_connected: 'Extension connected', ev_ext_disconnected: 'Extension disconnected',
  ev_ext_code_created: 'Extension code created', ev_profile_saved: 'Profile saved', ev_password_changed: 'Password changed', ev_sessions_revoked: 'Other devices signed out',

  notifications_sub: 'Updates and reminders about your appointments.', mark_all_read: 'Mark all as read', empty_notifications: 'You have no notifications.',
  n_activated_s: 'Demo simulation started', n_activated_b: 'Simulating checks for {procedure} in {province}.',
  n_available_s: 'Appointment found', n_available_b: 'A matching appointment was found in the simulator.',
  n_booked_s: 'Appointment booked', n_booked_b: '{procedure} on {date} at {time}, {office}. Reference {reference}.',
  n_failed_s: 'Booking unsuccessful', n_failed_b: 'The simulated booking failed. The simulator will keep checking.',
  n_verification_s: 'Action required', n_verification_b: 'The simulated provider asked for verification. The simulation stopped.',
  n_paused_s: 'Simulation paused', n_paused_b: 'The simulation paused after repeated errors.',
  n_request_created_s: 'Request created', n_request_created_b: '{procedure} in {province}. Next: book on the official website.',
  n_booking_recorded_s: 'Appointment saved', n_booking_recorded_b: '{procedure} on {date} at {time}, {office}.',
  n_reminder_3d_s: 'Your appointment is in 3 days', n_reminder_3d_b: '{procedure} on {date} at {time}, {office}. Check your documents.',
  n_reminder_1d_s: 'Your appointment is tomorrow', n_reminder_1d_b: '{procedure} at {time}, {office}. Bring your documents and confirmation.',

  settings_sub: 'Language, notifications, extension and security.', preferences: 'Preferences', language: 'Language',
  notif_channels: 'Notifications', notif_inapp_always: 'In-app notifications are always on.', save: 'Save',
  ext_title: 'Chrome extension', ext_hint: 'The extension fills your saved details into the official Cita Previa form when you click its button. You still click through, enter the SMS code and confirm yourself.',
  ext_step1: 'Download and install', ext_step1_body: 'Unzip the file, open chrome://extensions, turn on Developer mode, click "Load unpacked" and choose the folder.',
  ext_download: 'Download extension', ext_step2: 'Open the extension', ext_step2_body: 'Click the puzzle icon in Chrome, pin AutoCita, then click it.',
  ext_step3: 'Connect with a code', ext_step3_body: 'Create a code here and paste it into the extension.',
  ext_new_code: 'Copy this code into the extension now. It is shown only once.', ext_code_label: 'Connection code',
  ext_new_code_btn: 'Create a new code', ext_create: 'Create connection code', ext_revoke: 'Disconnect',
  ext_code_rules: 'Codes expire after 90 days. A new code disconnects the old one.', ext_expires: 'Current code expires on {date}.',
  security: 'Security', current_password: 'Current password', new_password: 'New password', password_change_note: 'Changing your password signs out your other devices.',
  change_password: 'Change password', sessions: 'Signed-in devices', sessions_count: '{n} active session(s), including this one.', sign_out_others: 'Sign out other devices',
  privacy_data: 'Privacy and data', privacy_data_sub: 'You control your data.', delete_personal: 'Delete personal information',
  delete_personal_hint: 'Removes your profile, requests, appointments, activity, notifications and extension connection. Your login stays.',
  delete: 'Delete', delete_account: 'Delete account', delete_account_hint: 'Removes your account and all data permanently.',

  demo_title: 'Demo simulator', demo_sub: 'See how automatic checking and booking would work, using a fake provider.',
  demo_warning: 'Simulation only. Nothing here contacts the government website, and no real appointment is booked.',
  demo_new: 'Start a simulation', demo_offices: 'Demo offices (fictional)', time_from: 'Earliest time', time_to: 'Latest time',
  demo_scenario: 'Scenario', sc_random: 'Random', sc_available: 'Appointment available', sc_none: 'No appointments', sc_slot_taken: 'Slot taken at the last moment',
  sc_booking_fails: 'Booking fails', sc_verification: 'Verification required', sc_service_down: 'Service unavailable',
  demo_scenario_hint: 'Choose an outcome to see how the app handles it.', demo_start: 'Start simulation', demo_runs: 'Your simulations',
  empty_demo: 'No simulations yet.', demo_confirmation: 'Simulated confirmation (not real)', demo_controls: 'Controls',
  last_check: 'Last check', never: 'Never', demo_check_now: 'Check now', demo_pause: 'Pause', demo_resume: 'Resume', demo_cancel: 'Cancel', demo_finished: 'This simulation has finished.',

  privacy_body: `AutoCita is an independent tool that helps you prepare for and keep track of Spanish immigration appointments. This is a test version.

## What we store
Your account email and a scrambled (hashed) password. Your applicant profile: full name, document type, document number (encrypted), nationality, contact email and phone. Your appointment requests, the appointment details you save, activity history and notifications. Your availability alerts (province, procedure, optional office) and, if you connect them, your Telegram chat ID and browser push address. When you share what the official website shows, we store the province, procedure, office, what you saw and the time, linked to your account so we can stop abuse. It never includes your personal details. To check that alerts work, we record when each alert was sent, whether a push alert reached your device, when you opened it and your answer to “did you get an appointment?”. Alerts and these records are deleted after 180 days, reports after 90 days. Partners: we store your name, profession, registration number, email and province to verify you.

## Why
To fill the official booking form when you ask the extension to, to show your appointments and to send reminders. We do not sell your data, and we do not use it for advertising.

## Where
The app runs on Vercel and the database on Turso, cloud services that process data for us. Your document number is encrypted before it is stored.

## How long
Until you delete it. Settings lets you delete your personal information or your whole account at any time.

## The extension
The Chrome extension reads your profile from AutoCita only when you click its button or open it, and fills the official form on your screen. It does not send anything from the government website back to AutoCita.

## Test version
Please use fictional details. A full legal and data-protection review is pending, so we do not claim compliance with any regulation yet.`,

  terms_body: `## Independent service
AutoCita is not part of, connected to, or endorsed by the Spanish government or any public authority. Appointments are free on the official website.

## What AutoCita does
It stores your details, guides you, fills the official form when you click the extension's button, and reminds you about appointments you save. You choose the slot, enter the SMS code and confirm on the official website yourself.

## What AutoCita does not do
It does not book appointments for you, check the government website automatically, get past CAPTCHA or other security checks, or sell appointments. It cannot guarantee that an appointment will be available.

## Your responsibilities
Give accurate information, follow the official website's rules, and check document requirements on the official procedure page.

## Test version
This version is for testing with fictional data. It is provided as is, without any guarantee. These terms may change.`,
};

const es = {
  skip: 'Saltar al contenido principal', banner_test: 'Versión de prueba: usa solo datos ficticios, no números de identidad reales.', learn_more: 'Más información',
  account_menu: 'Menú de la cuenta', main_nav: 'Navegación principal', menu: 'Menú', logout: 'Cerrar sesión',
  nav_overview: 'Panel', nav_new: 'Nueva solicitud', nav_requests: 'Mis citas', nav_profile: 'Perfil del solicitante',
  nav_activity: 'Actividad', nav_notifications: 'Notificaciones', nav_settings: 'Ajustes', nav_demo: 'Simulador demo',
  show: 'Mostrar', hide: 'Ocultar', unread: 'sin leer', unread_label: 'Sin leer', ext_code_ready: 'Código listo', privacy: 'Aviso de privacidad', terms: 'Condiciones de uso', demo: 'Demo', demo_suffix: ' (demo)',
  footer_independent: 'AutoCita es una herramienta independiente. No forma parte del Gobierno de España ni está avalada por él.',

  st_awaiting_booking: 'Pendiente de reservar', st_booked: 'Reservada', st_completed: 'Completada', st_cancelled: 'Cancelada',
  st_monitoring: 'Comprobando', st_paused: 'En pausa', st_booking: 'Reservando', st_action_required: 'Acción necesaria',
  st_confirmed: 'Confirmada', st_attended: 'Asistida',

  login: 'Iniciar sesión', login_title: 'Hola de nuevo', login_sub: 'Inicia sesión para gestionar tu cita.', email: 'Correo electrónico', password: 'Contraseña',
  forgot_link: '¿Has olvidado tu contraseña?', no_account: '¿Eres nuevo en AutoCita?', register: 'Crear cuenta',
  register_title: 'Crea tu cuenta', register_sub: 'Prepárate una vez y reserva más rápido en la web oficial.',
  err_fix_below: 'Corrige los campos marcados.', password_hint: 'Al menos 10 caracteres.',
  terms_accept: 'Acepto las {terms} y he leído el {privacy}.', have_account: '¿Ya tienes cuenta?',
  forgot_title: 'Restablecer contraseña', forgot_body: 'El restablecimiento por correo aún no está disponible en esta versión de prueba. Si no puedes entrar, crea una cuenta de prueba nueva.',
  back_to_login: 'Volver a iniciar sesión', go_home: 'Ir al inicio', legal_updated: 'Última actualización: 13 de diciembre de 2026',

  err_signed_out: 'Has cerrado sesión', err_signed_out_body: 'Inicia sesión de nuevo y repite la acción.',
  err_expired: 'Este formulario ha caducado', err_expired_body: 'Vuelve atrás, recarga la página e inténtalo de nuevo.',
  err_not_found: 'Página no encontrada', err_not_found_body: 'La página no existe o no tienes acceso.',
  err_generic: 'Algo ha fallado', err_generic_body: 'Inténtalo de nuevo en un momento.',
  err_too_many: 'Demasiados intentos. Espera 15 minutos e inténtalo de nuevo.', err_login: 'El correo o la contraseña no son correctos.',
  err_email: 'Introduce un correo válido, como nombre@ejemplo.com.', err_password_len: 'Usa al menos 10 caracteres.',
  err_terms: 'Acepta las condiciones para continuar.', err_email_taken: 'Ya existe una cuenta con este correo. Prueba a iniciar sesión.',
  err_full_name: 'Escribe tu nombre completo como aparece en tu documento.', err_required: 'Este campo es obligatorio.',
  err_doc_number: 'Usa de 5 a 20 letras o números, sin espacios.', err_phone: 'Introduce un teléfono de 6 a 20 dígitos, por ejemplo +34 600 000 000.',
  err_choose_procedure: 'Elige el trámite que necesitas.',
  err_prereq_fingerprints: 'Solo puedes pedir la toma de huellas cuando tu autorización esté aprobada. Marca la casilla cuando tengas la resolución.',
  err_prereq_tie_collection: 'Primero necesitas el resguardo de la cita de huellas. Marca la casilla cuando lo tengas.',
  err_choose_province: 'Elige una provincia.', err_date_from: 'Elige hoy o una fecha posterior.', err_date_to: 'La fecha más tardía debe ser igual o posterior a la más temprana.',
  err_date_far: 'Elige una fecha dentro de los próximos 12 meses.', err_need_profile: 'Completa primero tu perfil de solicitante.',
  err_consent: 'Confirma que entiendes cómo funciona la reserva asistida.', err_active_exists: 'Ya tienes una solicitud abierta para este trámite.',
  err_booking_date: 'Introduce la fecha de la cita (hoy o posterior).', err_booking_time: 'Introduce la hora de la cita, por ejemplo 09:30.',
  err_reference: 'Introduce la referencia de tu justificante (de 3 a 40 letras, números o guiones).', err_already_booked: 'Esta solicitud ya tiene una cita.', err_current_password: 'Tu contraseña actual no es correcta.',
  err_offices: 'Elige al menos una oficina demo.', err_demo_limit: 'Puedes tener hasta 3 simulaciones a la vez.',

  st_available: 'Citas vistas a las {seen} ({ago}) por un colaborador verificado. Puede que ya no queden.', st_unavailable: 'Sin citas a las {seen} ({ago})', st_unknown: 'Desconocido: aún no hay avisos verificados',
  st_not_covered: 'Aún no cubierta. El piloto solo cubre {province}, {procedure}.', reports_24h: 'Avisos verificados (24 h)', last_observation: 'Último aviso verificado',
  fb_title: '¿Conseguiste una cita?', fb_sub: 'Tu respuesta nos ayuda a comprobar que las alertas son correctas.', fb_booked: 'Sí, reservé una', fb_gone: 'No, ya no quedaban', fb_not_tried: 'No lo intenté', fb_thanks: 'Gracias. Hemos guardado tu respuesta.',
  st_unknown_last: 'Desconocido. Último aviso verificado {ago}.', st_reserved: 'Citas reservadas a profesionales vistas a las {seen}. Solo abogados o gestorías pueden reservarlas.',
  latest_observation: 'Última observación verificada',
  pt_title: 'Programa de colaboradores para abogados y gestorías', pt_sub: 'Ayuda a tus clientes y a otras personas: avisa a AutoCita cuando veas citas libres en la web oficial. Piloto: {province}, {procedure}.',
  pt_how: 'Cómo funciona', pt_step1: 'Solicítalo abajo. Comprobamos tu número de colegiado en el directorio público de tu Colegio antes de aprobarlo.',
  pt_step2: 'Recibes un código privado de colaborador. Pégalo en la extensión de Chrome de AutoCita.',
  pt_step3: 'Cuando uses la web oficial de Cita Previa como siempre, pulsa «Compartir disponibilidad» e indica lo que muestra la página. Se envían la oficina y la hora exacta.',
  pt_step4: 'Las personas que esperan esa cita reciben una alerta al momento. Verás a cuántas se avisó.',
  pt_rules: 'Informa solo de lo que veas tú en la web oficial. Nunca uses bots ni consultas automáticas. Nunca compartas datos personales de solicitantes. Indica si las citas están reservadas a profesionales. Los avisos falsos suponen la suspensión.',
  pt_name: 'Nombre o despacho', pt_kind: 'Profesión', pt_lawyer: 'Abogado/a', pt_gestoria: 'Gestor/a administrativo/a',
  pt_registration: 'Número de colegiado y Colegio', pt_registration_hint: 'Por ejemplo: ICAM 12345, o Colegio de Gestores de Madrid 678.',
  pt_consent: 'Acepto las normas para colaboradores y la {privacy}.', pt_apply: 'Solicitar ser colaborador',
  pt_sent: 'Gracias. Comprobaremos tu colegiación y te escribiremos en unos días laborables.',
  nav_alerts: 'Alertas', alerts_title: 'Alertas de disponibilidad', alerts_sub: 'Te avisamos cuando se informa de citas, para que no tengas que mirar una y otra vez.',
  how_alerts: 'Cómo funcionan las alertas', how_alerts_1: 'Elige tu provincia y tu trámite. No hace falta ningún número de documento.',
  how_alerts_2: 'Cuando un colaborador verificado ve citas libres en la web oficial, informa de la oficina y la hora en que las vio.',
  how_alerts_3: 'Te escribimos al momento por Telegram, notificación push o correo, aunque esta web esté cerrada.',
  how_alerts_4: 'Abre la web oficial y reserva. La extensión puede rellenar tus datos.',
  alerts_honest: 'Las alertas solo vienen de colaboradores verificados (abogados de extranjería y gestorías) que informan de lo que vieron en la web oficial, con la oficina y la hora exacta. AutoCita nunca consulta la web oficial de forma automática. Si no hay un aviso vigente, mostramos «desconocido». Las citas vuelan y nunca están garantizadas.',
  new_alert: 'Nueva alerta', create_alert: 'Crear alerta', office_optional: 'Oficina (opcional)', office_hint: 'Déjalo vacío para recibir avisos de cualquier oficina de la provincia.', any_office: 'cualquier oficina',
  alert_active: 'Activa', alert_paused: 'En pausa', pause: 'Pausar', resume: 'Reanudar', delete_alert: 'Eliminar alerta',
  monitoring_status: 'Seguimiento', mon_active: 'Atenta a nuevos avisos', mon_paused: 'En pausa: no se enviarán alertas',
  last_report: 'Último aviso', no_reports: 'Aún no hay avisos',
  last_alert: 'Última alerta enviada', your_alerts: 'Tus alertas', empty_alerts: 'Aún no tienes alertas. Crea una y te avisaremos cuando haya citas.',
  alert_history: 'Historial de notificaciones', empty_history: 'Aún no se ha enviado ninguna alerta.', channel_label: 'Canal', delivered: 'Enviada', failed: 'Fallida', when_label: 'Cuándo',
  connected_channels: 'Canales de notificación', manage_channels: 'Gestionar canales',
  channel_inapp: 'En la app', channel_telegram: 'Telegram', channel_email: 'Correo', channel_push: 'Notificación push', channel_sms: 'SMS',
  ch_on: 'Activado', ch_off: 'Desactivado', ch_unavailable: 'Aún no configurado', sms_later: 'Opcional, llegará más adelante (cada mensaje tiene coste)',
  err_province: 'Elige una provincia.', err_procedure: 'Elige un trámite.', err_alert_limit: 'Puedes tener hasta {n} alertas.', err_alert_exists: 'Ya tienes esta alerta.',
  ok_alert_created: 'Alerta creada. Te escribiremos cuando se informe de citas.', ok_alert_active: 'Alerta reanudada.', ok_alert_paused: 'Alerta en pausa.', ok_alert_deleted: 'Alerta eliminada.',
  n_slot_reported_s: 'Citas vistas: {province}, {procedure}',
  n_slot_reported_b: 'Un colaborador verificado vio citas libres en {office} a las {seen} (hora local). Este aviso caduca a las {expires}. Suelen agotarse en minutos y no están garantizadas. Abre la web oficial y reserva ya. ¿Conseguiste una? Cuéntanoslo: {feedback}',
  tg_connected: 'Conectado. AutoCita te escribirá aquí cuando haya citas. Envía /stop para desactivarlo.',
  tg_link_invalid: 'Este enlace ha caducado. Crea uno nuevo en AutoCita → Ajustes.',
  tg_stopped: 'Las alertas de Telegram están desactivadas. Puedes volver a conectar desde AutoCita → Ajustes.',
  tg_hello: '¡Hola! Para recibir alertas de AutoCita aquí, abre AutoCita → Ajustes → Conectar Telegram.',
  tg_connect: 'Conectar Telegram', tg_open: 'Abrir Telegram para terminar', tg_open_hint: 'Pulsa el botón y después «Iniciar» en Telegram. El enlace sirve durante 15 minutos.', tg_disconnect: 'Desconectar',
  tg_connected_label: 'Conectado', err_telegram_setup: 'No se pudo contactar con Telegram. Inténtalo de nuevo en un minuto.',
  push_enable: 'Activar en este dispositivo', push_off: 'Desactivar', push_hint: 'Las alertas aparecen en este dispositivo aunque AutoCita esté cerrada.',
  push_unsupported: 'Este navegador no admite notificaciones push.', push_denied: 'Las notificaciones de esta web están bloqueadas en los ajustes del navegador.', push_devices: 'Activadas en {n} dispositivo(s)',
  push_failed: 'No se pudieron activar. Inténtalo de nuevo.', email_to: 'Se envían a {email}',
  next_alert: 'Crea una alerta de disponibilidad para que te avisemos cuando salgan citas.', next_alert_btn: 'Crear alerta',
  next_channel: 'Conecta Telegram u otro canal para recibir las alertas en el móvil.', next_channel_btn: 'Conectar un canal',
  next_ready: 'Todo listo. Te escribiremos cuando se informe de citas.', next_ready_btn: 'Ver alertas',
  stat_alerts: 'Alertas activas', stat_alerts_sub: 'Atentas a nuevos avisos', stat_channels: 'Canales de alerta',
  onb_alert: 'Crea una alerta de disponibilidad', onb_alert_body: 'Elige tu provincia y tu trámite. Sin número de documento.', onb_alert_btn: 'Crear alerta',
  onb_channel: 'Conecta Telegram o push', onb_channel_body: 'Para que las alertas lleguen al móvil aunque AutoCita esté cerrada.', onb_channel_btn: 'Conectar',
  onb_profile_opt: 'Opcional: guarda tus datos', onb_profile_opt_body: 'Solo hace falta si quieres que la extensión rellene el formulario oficial.',
  ev_alert_created: 'Alerta creada', ev_alert_active: 'Alerta reanudada', ev_alert_paused: 'Alerta en pausa', ev_alert_deleted: 'Alerta eliminada',
  ev_shared_available: 'Compartiste: hay citas', ev_shared_none: 'Compartiste: no hay citas',
  ok_saved: 'Guardado.', ok_request_created: 'Solicitud creada. Sigue los pasos de abajo para reservar.', ok_booking_recorded: 'Cita guardada. Te avisaremos antes de la fecha.',
  ok_password_changed: 'Contraseña cambiada. Se cerró la sesión en tus otros dispositivos.', ok_sessions_revoked: 'Se cerró la sesión en tus otros dispositivos.',
  ok_ext_revoked: 'Extensión desconectada.', ok_deleted: 'Se han eliminado tus datos personales.',

  welcome_title: 'Te damos la bienvenida a AutoCita', welcome_sub: 'Cuatro pasos cortos para preparar tu cita.',
  setup_progress: 'Tu progreso', steps_done: '{n} de {total} pasos hechos', setup_steps: 'Pasos de configuración',
  onb_profile: 'Completa tu perfil de solicitante', onb_profile_body: 'Guarda tus datos una vez para tenerlos listos al reservar.', onb_profile_btn: 'Añadir datos',
  onb_request: 'Indica tus preferencias de cita', onb_request_body: 'Elige el trámite, la provincia y las fechas que te vienen bien.', onb_request_btn: 'Indicar preferencias',
  onb_extension: 'Conecta la extensión de Chrome', onb_extension_body: 'Rellena tus datos en el formulario oficial cuando pulsas un botón.', onb_extension_btn: 'Conectar',
  onb_book: 'Reserva en la web oficial', onb_book_body: 'Abre la web oficial, rellena tus datos con un clic, confirma y guarda aquí tu cita.', onb_book_btn: 'Empezar a reservar',
  edit: 'Editar', view: 'Ver', manage: 'Gestionar', done: 'hecho', not_done: 'pendiente', do_previous_first: 'Haz antes el paso anterior', go_dashboard: 'Ir a tu panel',

  next_profile: 'Empieza añadiendo tus datos de solicitante. Se tarda unos dos minutos.', next_profile_btn: 'Completar perfil',
  next_request: 'Indica qué cita necesitas y cuándo.', next_request_btn: 'Crear una solicitud',
  next_extension: 'Conecta la extensión de Chrome para rellenar tus datos con un clic.', next_extension_btn: 'Conectar extensión',
  next_book: 'Abre la web oficial, reserva tu cita y guarda aquí el justificante.', next_book_btn: 'Continuar la reserva',
  next_prepare: 'Tu cita está reservada. Revisa tu lista de documentos y añádela a tu calendario.', next_prepare_btn: 'Preparar documentos',

  hello_name: 'Hola, {name}', dashboard_sub: 'Tu cita de extranjería, paso a paso.', next_action: 'Siguiente paso',
  stat_profile: 'Perfil', complete: 'Completo', incomplete: 'Sin empezar', stat_extension: 'Extensión', connected: 'Conectada', not_connected: 'No conectada',
  ext_last_used: 'Último uso {when}', ext_code_waiting: 'Código creado, sin usar', ext_connect_hint: 'Necesaria para rellenar con un clic',
  stat_appointments: 'Citas', confirmed_label: 'Confirmadas', current_request: 'Tu solicitud de cita',
  empty_request: 'No tienes ninguna solicitud abierta.', booking_method: 'Método de reserva', browser_assisted: 'Asistida en el navegador (tú confirmas)',
  preferred_dates: 'Fechas preferidas', continue_booking: 'Continuar la reserva', view_appointment: 'Ver la cita',
  upcoming_appointment: 'Próxima cita', empty_upcoming: 'Aún no tienes ninguna cita reservada.', checklist: 'Lista de documentos', add_calendar: 'Añadir al calendario',
  getting_started: 'Primeros pasos', open_guide: 'Abrir la guía', recent_activity: 'Actividad reciente', see_all: 'Ver todo',
  in_app: 'En la app', on: 'Activadas', off: 'Desactivadas', telegram: 'Telegram',
  tz_madrid: 'hora de Madrid', tz_canary: 'hora de Canarias',

  profile_title: 'Perfil del solicitante', profile_sub: 'Estos datos rellenan el formulario oficial. Solo tú puedes verlos.', back_to_guide: 'Volver a la guía',
  profile_fictional: 'Esta es una versión de prueba. Usa datos ficticios, no tu número de identidad real.',
  full_name: 'Nombre completo', full_name_hint: 'Como aparece en tu pasaporte o documento NIE.', doc_type: 'Tipo de documento',
  doc_NIE: 'NIE', doc_PASSPORT: 'Pasaporte', doc_DNI: 'DNI', doc_number: 'Número de documento',
  doc_number_saved: 'Guardado y cifrado como {masked}. Déjalo vacío para mantenerlo.', doc_number_hint: 'Solo letras y números, por ejemplo X1234567T.',
  nationality: 'Nacionalidad', nationality_hint: 'Nombre del país en español o inglés, por ejemplo Colombia.', contact_email: 'Correo de contacto', phone: 'Teléfono móvil',
  phone_hint: 'La web oficial envía un código SMS a este número.', encrypted_note: 'Tu número de documento está cifrado.', save_profile: 'Guardar perfil',

  new_request_title: 'Nueva solicitud de cita', new_request_sub: 'Responde unas preguntas. Puedes volver atrás cuando quieras.',
  wiz_step1: 'Trámite', wiz_step2: 'Lugar', wiz_step3: 'Fechas', wiz_step4: 'Revisión', progress: 'Progreso', step_of: 'Paso {n} de {total}',
  which_procedure: '¿Qué cita necesitas?', prereq_question: 'Antes de continuar',
  prereq_hint: 'Toma de huellas: tu autorización de residencia debe estar aprobada. Recogida de TIE: necesitas el resguardo de la cita de huellas.',
  prereq_yes: 'Sí, lo tengo', province: 'Provincia', choose: 'Elige…', province_hint: 'Donde acudirás a la cita.',
  office_note: 'Oficina preferida', optional: 'opcional', office_note_tie: 'Normalmente la oficina que aparece en tu resguardo de huellas.',
  office_note_hint: 'Si sabes qué oficina quieres, añádela aquí como recordatorio.',
  dates_intro: '¿Qué fechas te vienen bien? Te ayudará a elegir hueco en la web oficial.', date_from: 'Fecha más temprana', date_to: 'Fecha más tardía',
  time_pref: 'Momento del día', tp_any: 'Cualquier hora', tp_any_hint: 'Lo más flexible', tp_morning: 'Mañana', tp_morning_hint: 'Antes de las 14:00', tp_afternoon: 'Tarde', tp_afternoon_hint: 'Después de las 14:00',
  tz_canary_note: 'En esta provincia las horas son de Canarias (una hora menos que en Madrid).', tz_madrid_note: 'Las horas son de la península (Madrid).',
  review_title: 'Revisa tu solicitud', procedure: 'Trámite',
  how_it_works_short: 'AutoCita no reserva por ti. Tú reservas en la web oficial, la extensión rellena tus datos y tú introduces el código SMS y confirmas.',
  consent_assisted: 'Entiendo que soy yo quien reserva la cita en la web oficial.', back: 'Atrás', cancel: 'Cancelar', continue: 'Continuar', create_request: 'Crear solicitud',

  requests_sub: 'Tus solicitudes y citas reservadas.', filter: 'Filtro', tab_active: 'Abiertas', tab_past: 'Anteriores',
  empty_requests: 'No tienes solicitudes abiertas.', empty_past: 'Aún no hay solicitudes anteriores.', appt_on: 'Cita el {date}, {time}', created_ago: 'Creada {when}',

  how_to_book: 'Cómo reservar', book_step1: 'Abre la web oficial de cita previa', book_step1_body: 'Se abre en una pestaña nueva. Elige allí tu provincia y trámite.',
  open_official: 'Abrir la web oficial', new_tab: 'se abre en una pestaña nueva',
  book_step2: 'Pulsa "AutoCita: fill my details"', book_step2_body: 'La extensión rellena tus datos. Revísalos y continúa tú.',
  book_step3: 'Elige hueco, introduce el código SMS y confirma', book_step3_body: 'Solo tú puedes hacerlo. Guarda el justificante que te da la web.',
  record_title: 'Guarda tu cita confirmada', record_sub: 'Después de reservar, copia los datos del justificante para que podamos avisarte.',
  appt_date: 'Fecha de la cita', appt_time: 'Hora', office: 'Oficina', address: 'Dirección de la oficina',
  reference: 'Referencia del justificante', reference_hint: 'El número de justificante de tu confirmación.',
  record_note: 'Guarda solo citas que hayas reservado de verdad.', save_appointment: 'Guardar cita',
  your_appointment: 'Tu cita', appt_when: 'Cuándo', mark_attended: 'Marcar como asistida', mark_cancelled: 'Marcar como cancelada',
  reminders_note: 'Te avisaremos 3 días y 1 día antes. Para anular la cita real, usa la web oficial con tu referencia.',
  checklist_note: 'Documentos habituales para este trámite. Los requisitos pueden variar según la oficina y el caso, así que confírmalos siempre en la página oficial del trámite.',
  your_preferences: 'Tus preferencias', cancel_request: 'Cancelar esta solicitud', history: 'Historial',
  ics_title: 'Cita', ics_bring: 'Lleva tus documentos y el justificante de la cita.',

  activity_sub: 'Todo lo que ha pasado en tu cuenta.', empty_activity: 'Aún no hay actividad.',
  ev_activated: 'Simulación iniciada', ev_no_slots: 'No hay citas disponibles', ev_slots_no_match: 'Hay citas, pero ninguna encaja',
  ev_detected: 'Cita encontrada', ev_booking_attempt: 'Intento de reserva', ev_booked: 'Reserva confirmada', ev_slot_taken: 'La cita ya no está disponible',
  ev_booking_failed: 'Reserva fallida', ev_verification: 'Verificación necesaria', ev_service_down: 'Servicio no disponible temporalmente',
  ev_paused: 'En pausa', ev_resumed: 'Reanudada', ev_cancelled: 'Cancelada', ev_stopped: 'Comprobación detenida', ev_invalid_confirmation: 'No se pudo validar la confirmación',
  ev_recovered: 'Recuperada tras reinicio', ev_request_created: 'Solicitud creada', ev_booking_recorded: 'Cita guardada',
  ev_booking_attended: 'Cita asistida', ev_booking_cancelled: 'Cita cancelada', ev_request_cancelled: 'Solicitud cancelada',
  ev_reminder_sent: 'Recordatorio enviado', ev_ext_connected: 'Extensión conectada', ev_ext_disconnected: 'Extensión desconectada',
  ev_ext_code_created: 'Código de extensión creado', ev_profile_saved: 'Perfil guardado', ev_password_changed: 'Contraseña cambiada', ev_sessions_revoked: 'Sesión cerrada en otros dispositivos',

  notifications_sub: 'Novedades y recordatorios de tus citas.', mark_all_read: 'Marcar todo como leído', empty_notifications: 'No tienes notificaciones.',
  n_activated_s: 'Simulación iniciada', n_activated_b: 'Simulando comprobaciones de {procedure} en {province}.',
  n_available_s: 'Cita encontrada', n_available_b: 'El simulador ha encontrado una cita que encaja.',
  n_booked_s: 'Cita reservada', n_booked_b: '{procedure} el {date} a las {time}, {office}. Referencia {reference}.',
  n_failed_s: 'Reserva fallida', n_failed_b: 'La reserva simulada falló. El simulador seguirá comprobando.',
  n_verification_s: 'Acción necesaria', n_verification_b: 'El proveedor simulado pidió verificación. La simulación se detuvo.',
  n_paused_s: 'Simulación en pausa', n_paused_b: 'La simulación se pausó tras varios errores.',
  n_request_created_s: 'Solicitud creada', n_request_created_b: '{procedure} en {province}. Siguiente: reserva en la web oficial.',
  n_booking_recorded_s: 'Cita guardada', n_booking_recorded_b: '{procedure} el {date} a las {time}, {office}.',
  n_reminder_3d_s: 'Tu cita es dentro de 3 días', n_reminder_3d_b: '{procedure} el {date} a las {time}, {office}. Revisa tus documentos.',
  n_reminder_1d_s: 'Tu cita es mañana', n_reminder_1d_b: '{procedure} a las {time}, {office}. Lleva tus documentos y el justificante.',

  settings_sub: 'Idioma, notificaciones, extensión y seguridad.', preferences: 'Preferencias', language: 'Idioma',
  notif_channels: 'Notificaciones', notif_inapp_always: 'Las notificaciones en la app están siempre activadas.', save: 'Guardar',
  ext_title: 'Extensión de Chrome', ext_hint: 'La extensión rellena tus datos guardados en el formulario oficial de Cita Previa cuando pulsas su botón. Tú sigues los pasos, introduces el código SMS y confirmas.',
  ext_step1: 'Descarga e instala', ext_step1_body: 'Descomprime el archivo, abre chrome://extensions, activa el modo desarrollador, pulsa "Cargar descomprimida" y elige la carpeta.',
  ext_download: 'Descargar extensión', ext_step2: 'Abre la extensión', ext_step2_body: 'Pulsa el icono del puzle en Chrome, fija AutoCita y haz clic en ella.',
  ext_step3: 'Conecta con un código', ext_step3_body: 'Crea aquí un código y pégalo en la extensión.',
  ext_new_code: 'Copia ahora este código en la extensión. Solo se muestra una vez.', ext_code_label: 'Código de conexión',
  ext_new_code_btn: 'Crear un código nuevo', ext_create: 'Crear código de conexión', ext_revoke: 'Desconectar',
  ext_code_rules: 'Los códigos caducan a los 90 días. Un código nuevo desconecta el anterior.', ext_expires: 'El código actual caduca el {date}.',
  security: 'Seguridad', current_password: 'Contraseña actual', new_password: 'Contraseña nueva', password_change_note: 'Cambiar la contraseña cierra la sesión en tus otros dispositivos.',
  change_password: 'Cambiar contraseña', sessions: 'Dispositivos con sesión iniciada', sessions_count: '{n} sesión(es) activa(s), incluida esta.', sign_out_others: 'Cerrar sesión en otros dispositivos',
  privacy_data: 'Privacidad y datos', privacy_data_sub: 'Tú controlas tus datos.', delete_personal: 'Eliminar datos personales',
  delete_personal_hint: 'Elimina tu perfil, solicitudes, citas, actividad, notificaciones y la conexión de la extensión. Tu acceso se mantiene.',
  delete: 'Eliminar', delete_account: 'Eliminar cuenta', delete_account_hint: 'Elimina tu cuenta y todos los datos de forma permanente.',

  demo_title: 'Simulador demo', demo_sub: 'Mira cómo funcionarían la comprobación y la reserva automáticas, con un proveedor ficticio.',
  demo_warning: 'Solo es una simulación. Nada de aquí contacta con la web del Gobierno ni reserva citas reales.',
  demo_new: 'Iniciar una simulación', demo_offices: 'Oficinas demo (ficticias)', time_from: 'Hora más temprana', time_to: 'Hora más tardía',
  demo_scenario: 'Escenario', sc_random: 'Aleatorio', sc_available: 'Cita disponible', sc_none: 'Sin citas', sc_slot_taken: 'Hueco ocupado en el último momento',
  sc_booking_fails: 'La reserva falla', sc_verification: 'Verificación necesaria', sc_service_down: 'Servicio no disponible',
  demo_scenario_hint: 'Elige un resultado para ver cómo lo gestiona la app.', demo_start: 'Iniciar simulación', demo_runs: 'Tus simulaciones',
  empty_demo: 'Aún no hay simulaciones.', demo_confirmation: 'Confirmación simulada (no real)', demo_controls: 'Controles',
  last_check: 'Última comprobación', never: 'Nunca', demo_check_now: 'Comprobar ahora', demo_pause: 'Pausar', demo_resume: 'Reanudar', demo_cancel: 'Cancelar', demo_finished: 'Esta simulación ha terminado.',

  privacy_body: `AutoCita es una herramienta independiente que te ayuda a preparar y seguir tus citas de extranjería en España. Esta es una versión de prueba.

## Qué guardamos
El correo de tu cuenta y tu contraseña en forma cifrada no reversible (hash). Tu perfil de solicitante: nombre completo, tipo y número de documento (cifrado), nacionalidad, correo de contacto y teléfono. Tus solicitudes, los datos de las citas que guardes, el historial de actividad y las notificaciones. Tus alertas de disponibilidad (provincia, trámite y oficina opcional) y, si los conectas, tu ID de chat de Telegram y la dirección push de tu navegador. Cuando compartes lo que muestra la web oficial, guardamos la provincia, el trámite, la oficina, lo que viste y la hora, vinculados a tu cuenta para evitar abusos. Nunca incluye tus datos personales. Para comprobar que las alertas funcionan, registramos cuándo se envió cada alerta, si una alerta push llegó a tu dispositivo, cuándo la abriste y tu respuesta a «¿conseguiste una cita?». Las alertas y estos registros se borran a los 180 días, y los avisos a los 90 días. Colaboradores: guardamos tu nombre, profesión, número de colegiado, correo y provincia para verificarte.

## Para qué
Para rellenar el formulario oficial cuando se lo pides a la extensión, mostrar tus citas y enviarte recordatorios. No vendemos tus datos ni los usamos para publicidad.

## Dónde
La app funciona en Vercel y la base de datos en Turso, servicios en la nube que tratan los datos por nuestra cuenta. Tu número de documento se cifra antes de guardarse.

## Cuánto tiempo
Hasta que los elimines. En Ajustes puedes eliminar tus datos personales o toda tu cuenta cuando quieras.

## La extensión
La extensión de Chrome lee tu perfil de AutoCita solo cuando pulsas su botón o la abres, y rellena el formulario oficial en tu pantalla. No envía nada de la web del Gobierno a AutoCita.

## Versión de prueba
Usa datos ficticios. Está pendiente una revisión legal y de protección de datos completa, así que aún no afirmamos cumplir ninguna normativa.`,

  terms_body: `## Servicio independiente
AutoCita no forma parte del Gobierno de España ni de ninguna administración pública, ni está vinculada a ellos ni avalada por ellos. Las citas son gratuitas en la web oficial.

## Qué hace AutoCita
Guarda tus datos, te guía, rellena el formulario oficial cuando pulsas el botón de la extensión y te recuerda las citas que guardes. Tú eliges el hueco, introduces el código SMS y confirmas en la web oficial.

## Qué no hace AutoCita
No reserva citas por ti, no revisa automáticamente la web del Gobierno, no evita el CAPTCHA ni otros controles de seguridad y no vende citas. No puede garantizar que haya citas disponibles.

## Tus responsabilidades
Dar información correcta, seguir las normas de la web oficial y comprobar los requisitos de documentos en la página oficial del trámite.

## Versión de prueba
Esta versión es para pruebas con datos ficticios. Se ofrece tal cual, sin ninguna garantía. Estas condiciones pueden cambiar.`,
};

const DICTS = { en, es };
const LANGS = Object.keys(DICTS);

function t(lang, key, vars = {}) {
  const s = (DICTS[lang] || en)[key] ?? en[key];
  if (s === undefined) return `⟦${key}⟧`;
  return s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
}

module.exports = { t, LANGS, DICTS };
