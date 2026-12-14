// AutoCita web application (Express 5 + EJS, server-rendered).
const path = require('node:path');
const express = require('express');
const { t, LANGS } = require('./i18n');
const { icon } = require('./icons');
const sec = require('./security');
const { zonedToUtc, formatDate, relative, ics } = require('./time');
const { runReminders } = require('./reminders');
const { notify, channels, vapidKeys } = require('./notify');
const alerts = require('./alerts');
const tg = require('./telegram');
const C = require('./catalog');
const { SCENARIOS } = require('./providers/demo');

const PROD = process.env.NODE_ENV === 'production';
const COOKIE = PROD ? '__Host-sid' : 'sid';
const SESSION_DAYS = 7;
const EXT_CODE_DAYS = 90;
const DOC_TYPES = ['NIE', 'PASSPORT', 'DNI'];
const DEMO_ENABLED = process.env.DEMO_ENABLED !== 'false';
const ACTIVE_ASSISTED = "('awaiting_booking','booked')";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const TIME_PREFS = { any: ['08:00', '20:00'], morning: ['08:00', '14:00'], afternoon: ['14:00', '20:00'] };
const PREREQ = ['fingerprints', 'tie_collection'];

const str = (v, max = 200) => String(v ?? '').trim().slice(0, max);
const baseUrl = (req) => process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
const todayIn = (tz) => new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date());
const addDays = (date, n) => new Date(Date.parse(date + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);

function parseCookies(header = '') {
  const out = {};
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

// Display helpers used by templates
const view = {
  provinceName: (id) => C.findProvince(id)?.name || id,
  tzLabel: (id, T) => (C.findProvince(id)?.tz === 'Atlantic/Canary' ? T('tz_canary') : T('tz_madrid')),
  procName: (id, lang) => { const p = C.findProcedure(id); return p ? p[lang] || p.en : id; },
  demoOfficeName: (id) => C.findDemoOffice(id)?.name || id,
  demoOfficeAddress: (id) => C.findDemoOffice(id)?.address || '',
  date: formatDate,
  ago: relative,
  ts: (ms) => (ms ? new Date(ms).toISOString().replace('T', ' ').slice(0, 16) + ' UTC' : null),
};

function createApp({ db, engine }) {
  const app = express();
  app.set('view engine', 'ejs');
  app.set('views', path.join(__dirname, '..', 'views'));
  app.disable('x-powered-by');
  if (process.env.VERCEL) app.set('trust proxy', 1);
  app.use(express.urlencoded({ extended: false, limit: '20kb' }));
  app.use('/api', express.json({ limit: '8kb' }));

  app.use((req, res, next) => {
    res.set({
      'Content-Security-Policy': "default-src 'self'; style-src 'self'; script-src 'self'; img-src 'self' data:; font-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'",
      'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'X-Frame-Options': 'DENY',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
      ...(PROD ? { 'Strict-Transport-Security': 'max-age=31536000; includeSubDomains' } : {}),
    });
    next();
  });
  // Cache-busting: asset URLs carry a hash of the public files, so new deploys are never served stale CSS/JS.
  const ASSET_V = (() => { const h = require('node:crypto').createHash('sha256'); const dir = path.join(__dirname, '..', 'public'); for (const f of require('node:fs').readdirSync(dir).filter((n) => /\.(css|js)$/.test(n)).sort()) h.update(require('node:fs').readFileSync(path.join(dir, f))); return h.digest('hex').slice(0, 10); })();
  app.use('/static', express.static(path.join(__dirname, '..', 'public'), { maxAge: PROD ? '1h' : 0 }));

  // ---------- Session, CSRF, locals ----------
  const setCookie = (res, value, maxAge) =>
    res.append('Set-Cookie', `${COOKIE}=${value}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${PROD ? '; Secure' : ''}`);

  app.use(async (req, res, next) => {
    const sid = parseCookies(req.headers.cookie)[COOKIE];
    req.user = null;
    if (sid) {
      const s = await db.prepare('SELECT * FROM sessions WHERE token = ? AND expires_at > ?').get(sec.sha256(sid), Date.now());
      if (s) { req.session = s; req.user = await db.prepare('SELECT * FROM users WHERE id = ?').get(s.user_id); }
    }
    const lang = req.user?.language || (LANGS.includes(req.query.lang) ? req.query.lang : (/^es\b/i.test(req.headers['accept-language'] || '') ? 'es' : 'en'));
    const T = (k, v) => t(lang, k, v);
    Object.assign(res.locals, {
      lang, LANGS, user: req.user, csrf: req.session?.csrf || '', path: req.path, icon, view, T, t: T,
      flash: /^[a-z_]{1,40}$/.test(req.query.ok || '') ? T(`ok_${req.query.ok}`) : null,
      unread: 0, demoEnabled: DEMO_ENABLED, asset: (p) => `/static/${p}?v=${ASSET_V}`,
    });
    if (req.method === 'POST' && !['/login', '/register', '/partners/apply'].includes(req.path) && !req.path.startsWith('/api/')) {
      if (!req.session) return res.status(403).render('error', { title: T('err_signed_out'), message: T('err_signed_out_body') });
      if (req.body?._csrf !== req.session.csrf) return res.status(403).render('error', { title: T('err_expired'), message: T('err_expired_body') });
    }
    if (req.user && req.method === 'GET' && !req.path.startsWith('/api/')) {
      // Serverless-friendly background work for this user (demo checks, reminders).
      if (DEMO_ENABLED) await engine.tick({ userId: req.user.id, limit: 5 });
      await runReminders(db, { userId: req.user.id });
      res.locals.unread = (await db.prepare("SELECT COUNT(*) AS c FROM notifications WHERE user_id = ? AND channel = 'inapp' AND read = 0").get(req.user.id)).c;
    }
    next();
  });

  const auth = (req, res, next) => (req.user ? next() : res.redirect('/login'));
  const log = (userId, requestId, type, detail = null) =>
    db.prepare('INSERT INTO events (user_id, request_id, type, detail) VALUES (?,?,?,?)').run(userId, requestId, type, detail);
  const notFound = (res) => res.status(404).render('error', { title: res.locals.T('err_not_found'), message: res.locals.T('err_not_found_body') });

  async function startSession(res, userId) {
    const sid = sec.token();
    await db.prepare('INSERT INTO sessions (token, user_id, csrf, expires_at) VALUES (?,?,?,?)')
      .run(sec.sha256(sid), userId, sec.token(16), Date.now() + SESSION_DAYS * 86400000);
    setCookie(res, sid, SESSION_DAYS * 86400);
  }

  // ---------- Shared data ----------
  async function state(userId) {
    const [profile, ext, active, confirmed, upcoming, user, alertCount, pushCount] = await Promise.all([
      db.prepare('SELECT * FROM profiles WHERE user_id = ?').get(userId),
      db.prepare('SELECT * FROM extension_tokens WHERE user_id = ? AND (expires_at IS NULL OR expires_at > ?)').get(userId, Date.now()),
      db.prepare(`SELECT * FROM requests WHERE user_id = ? AND mode = 'assisted' AND status IN ${ACTIVE_ASSISTED} ORDER BY id DESC LIMIT 1`).get(userId),
      db.prepare("SELECT COUNT(*) AS c FROM bookings b JOIN requests r ON r.id = b.request_id WHERE r.user_id = ? AND r.mode = 'assisted' AND b.status IN ('confirmed','attended')").get(userId),
      db.prepare("SELECT b.*, r.procedure, r.province FROM bookings b JOIN requests r ON r.id = b.request_id WHERE r.user_id = ? AND r.mode = 'assisted' AND b.status = 'confirmed' ORDER BY b.date, b.time").all(userId),
      db.prepare('SELECT * FROM users WHERE id = ?').get(userId),
      db.prepare("SELECT COUNT(*) AS c FROM alerts WHERE user_id = ? AND status = 'active'").get(userId),
      db.prepare('SELECT COUNT(*) AS c FROM push_subscriptions WHERE user_id = ?').get(userId),
    ]);
    const ch = channels();
    const channelOn = { telegram: ch.telegram && !!user.notify_telegram && !!user.telegram_chat_id, email: ch.email && !!user.notify_email, push: ch.push && !!user.notify_push && pushCount.c > 0 };
    const nextUp = upcoming.find((b) => zonedToUtc(b.date, b.time, b.timezone) > Date.now()) || null;
    const steps = { alert: alertCount.c > 0, channel: channelOn.telegram || channelOn.email || channelOn.push, profile: !!profile, extension: !!ext };
    let next;
    if (!steps.alert) next = { key: 'next_alert', href: '/alerts#new', label: 'next_alert_btn' };
    else if (!steps.channel) next = { key: 'next_channel', href: '/settings#channels', label: 'next_channel_btn' };
    else if (active?.status === 'awaiting_booking') next = { key: 'next_book', href: `/requests/${active.id}`, label: 'next_book_btn' };
    else if (nextUp) next = { key: 'next_prepare', href: `/requests/${nextUp.request_id}`, label: 'next_prepare_btn' };
    else if (!steps.profile) next = { key: 'next_profile', href: '/profile?from=welcome', label: 'next_profile_btn' };
    else if (!steps.extension) next = { key: 'next_extension', href: '/settings#extension', label: 'next_extension_btn' };
    else next = { key: 'next_ready', href: '/alerts', label: 'next_ready_btn' };
    return { profile, ext, active, confirmedCount: confirmed.c, nextUp, steps, next, alertCount: alertCount.c, channelOn };
  }

  const eventsFor = (userId, limit) => db.prepare(`SELECT e.*, r.mode FROM events e LEFT JOIN requests r ON r.id = e.request_id
    WHERE e.user_id = ? ORDER BY e.id DESC LIMIT ?`).all(userId, limit);

  // ---------- Public pages ----------
  app.get('/', (req, res) => res.redirect(req.user ? '/overview' : '/login'));
  app.get('/privacy', (req, res) => res.render('legal', { page: 'privacy' }));
  app.get('/terms', (req, res) => res.render('legal', { page: 'terms' }));
  app.get('/forgot', (req, res) => res.render('forgot'));

  // Partner programme: professionals apply; the operator checks their registration before approving.
  const renderPartners = (res, extra = {}, code = 200) => res.status(code).render('partners', { errors: {}, values: {}, sent: false, PROVINCES: C.PROVINCES, pilot: alerts.PILOT, ...extra });
  app.get('/partners', (req, res) => renderPartners(res));
  app.post('/partners/apply', async (req, res) => {
    const T = res.locals.T;
    const v = { name: str(req.body.name, 120), kind: str(req.body.kind, 20), registration: str(req.body.registration, 120), email: str(req.body.email, 254).toLowerCase(), province: str(req.body.province, 40) };
    const errors = {};
    if (v.name.length < 2) errors.name = T('err_required');
    if (!['lawyer', 'gestoria'].includes(v.kind)) errors.kind = T('err_required');
    if (v.registration.length < 3) errors.registration = T('err_required');
    if (!EMAIL_RE.test(v.email)) errors.email = T('err_email');
    if (!C.findProvince(v.province)) errors.province = T('err_province');
    if (req.body.consent !== 'yes') errors.consent = T('err_terms');
    if (!Object.keys(errors).length && await sec.rateLimited(db, `partner-apply:${req.ip}`, 5, 3600000)) errors.email = T('err_too_many');
    if (Object.keys(errors).length) return renderPartners(res, { errors, values: v }, 400);
    await db.prepare('INSERT INTO partner_applications (name, kind, registration, email, province) VALUES (?,?,?,?,?)').run(v.name, v.kind, v.registration, v.email, v.province);
    renderPartners(res, { sent: true });
  });

  app.get('/login', (req, res) => (req.user ? res.redirect('/overview') : res.render('login', { error: null, email: '' })));
  app.post('/login', async (req, res) => {
    const T = res.locals.T;
    const email = str(req.body.email, 254).toLowerCase();
    if (await sec.rateLimited(db, `login:ip:${req.ip}`, 20, 15 * 60000) || await sec.rateLimited(db, `login:email:${email}`, 8, 15 * 60000)) {
      return res.status(429).render('login', { error: T('err_too_many'), email });
    }
    const u = await db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    const ok = sec.verifyPassword(String(req.body.password || ''), u ? u.password_hash : sec.DUMMY_HASH);
    if (!u || !ok) return res.status(400).render('login', { error: T('err_login'), email });
    await startSession(res, u.id);
    res.redirect('/overview');
  });

  app.get('/register', (req, res) => (req.user ? res.redirect('/overview') : res.render('register', { errors: {}, email: '' })));
  app.post('/register', async (req, res) => {
    const T = res.locals.T;
    const email = str(req.body.email, 254).toLowerCase();
    const pw = String(req.body.password || '');
    const errors = {};
    if (!EMAIL_RE.test(email)) errors.email = T('err_email');
    if (pw.length < 10 || pw.length > 200) errors.password = T('err_password_len');
    if (req.body.terms !== 'yes') errors.terms = T('err_terms');
    if (!Object.keys(errors).length && await sec.rateLimited(db, `register:ip:${req.ip}`, 10, 3600000)) errors.email = T('err_too_many');
    if (!Object.keys(errors).length && await db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) errors.email = T('err_email_taken');
    if (Object.keys(errors).length) return res.status(400).render('register', { errors, email });
    const r = await db.prepare("INSERT INTO users (email, password_hash, language, notify_email, terms_accepted_at) VALUES (?,?,?,0,datetime('now'))")
      .run(email, sec.hashPassword(pw), res.locals.lang);
    await startSession(res, r.lastInsertRowid);
    res.redirect('/welcome');
  });

  app.post('/logout', auth, async (req, res) => {
    await db.prepare('DELETE FROM sessions WHERE token = ?').run(req.session.token);
    setCookie(res, '', 0);
    res.redirect('/login');
  });

  // ---------- Onboarding and dashboard ----------
  app.get('/welcome', auth, async (req, res) => res.render('welcome', await state(req.user.id)));
  app.get('/overview', auth, async (req, res) => {
    const st = await state(req.user.id);
    res.render('overview', { ...st, events: await eventsFor(req.user.id, 6), alertRows: await alertRows(req.user.id), channelsAvailable: channels() });
  });

  // ---------- Availability alerts ----------
  async function alertRows(userId) {
    const rows = await db.prepare('SELECT * FROM alerts WHERE user_id = ? ORDER BY status, id DESC').all(userId);
    for (const a of rows) a.st = await alerts.status(db, a);
    return rows;
  }
  const renderAlerts = async (req, res, extra = {}, code = 200) => {
    const st = await state(req.user.id);
    res.status(code).render('alerts', {
      rows: await alertRows(req.user.id), channelOn: st.channelOn, available: channels(), errors: {}, values: {},
      history: await db.prepare("SELECT n.*, a.province, a.procedure FROM notifications n JOIN alerts a ON a.id = n.alert_id WHERE n.user_id = ? ORDER BY n.id DESC LIMIT 30").all(req.user.id),
      PROVINCES: C.PROVINCES, PROCEDURES: C.PROCEDURES, OFFICIAL_URL: C.OFFICIAL_URL, MAX: alerts.MAX_ACTIVE, ...extra,
    });
  };
  app.get('/alerts', auth, (req, res) => renderAlerts(req, res));
  app.post('/alerts', auth, async (req, res) => {
    const T = res.locals.T;
    const v = { province: str(req.body.province, 40), procedure: str(req.body.procedure, 40), office: str(req.body.office, 80) };
    const errors = {};
    if (!C.findProvince(v.province)) errors.province = T('err_province');
    if (!C.findProcedure(v.procedure)) errors.procedure = T('err_procedure');
    if (!Object.keys(errors).length) {
      const count = await db.prepare('SELECT COUNT(*) AS c FROM alerts WHERE user_id = ?').get(req.user.id);
      if (count.c >= alerts.MAX_ACTIVE) errors.province = T('err_alert_limit', { n: alerts.MAX_ACTIVE });
      else if (await db.prepare("SELECT 1 FROM alerts WHERE user_id = ? AND province = ? AND procedure = ? AND COALESCE(office,'') = ?").get(req.user.id, v.province, v.procedure, v.office)) errors.province = T('err_alert_exists');
    }
    if (Object.keys(errors).length) return renderAlerts(req, res, { errors, values: v }, 400);
    const r = await db.prepare('INSERT INTO alerts (user_id, province, procedure, office) VALUES (?,?,?,?)').run(req.user.id, v.province, v.procedure, v.office || null);
    await log(req.user.id, null, 'alert_created', `${v.province}|${v.procedure}`);
    res.redirect(`/alerts?ok=alert_created#alert-${r.lastInsertRowid}`);
  });
  const ownAlert = async (req, res, next) => {
    req.alert = await db.prepare('SELECT * FROM alerts WHERE id = ? AND user_id = ?').get(Number(req.params.id) || 0, req.user.id);
    return req.alert ? next() : notFound(res);
  };
  for (const [action, statusTo] of [['pause', 'paused'], ['resume', 'active']]) {
    app.post(`/alerts/:id/${action}`, auth, ownAlert, async (req, res) => {
      await db.prepare('UPDATE alerts SET status = ? WHERE id = ?').run(statusTo, req.alert.id);
      await log(req.user.id, null, `alert_${statusTo}`, `${req.alert.province}|${req.alert.procedure}`);
      res.redirect(`/alerts?ok=alert_${statusTo}#alert-${req.alert.id}`);
    });
  }
  app.post('/alerts/:id/delete', auth, ownAlert, async (req, res) => {
    await db.prepare('DELETE FROM alerts WHERE id = ?').run(req.alert.id);
    await db.prepare('UPDATE notifications SET alert_id = NULL WHERE alert_id = ?').run(req.alert.id);
    await log(req.user.id, null, 'alert_deleted', `${req.alert.province}|${req.alert.procedure}`);
    res.redirect('/alerts?ok=alert_deleted');
  });

  // ---------- Applicant profile ----------
  app.get('/profile', auth, async (req, res) => {
    const p = await db.prepare('SELECT * FROM profiles WHERE user_id = ?').get(req.user.id);
    res.render('profile', { p, DOC_TYPES, errors: {}, values: p || {}, from: req.query.from === 'welcome' ? 'welcome' : '' });
  });
  app.post('/profile', auth, async (req, res) => {
    const T = res.locals.T;
    const v = {};
    for (const k of ['full_name', 'doc_type', 'nationality', 'contact_email', 'phone']) v[k] = str(req.body[k], 120);
    const docNumber = str(req.body.doc_number, 30).toUpperCase().replace(/[\s-]/g, '');
    const existing = await db.prepare('SELECT * FROM profiles WHERE user_id = ?').get(req.user.id);
    const errors = {};
    if (v.full_name.length < 2) errors.full_name = T('err_full_name');
    if (!DOC_TYPES.includes(v.doc_type)) errors.doc_type = T('err_required');
    if (docNumber ? !/^[A-Z0-9]{5,20}$/.test(docNumber) : !existing) errors.doc_number = T('err_doc_number');
    if (v.nationality.length < 2) errors.nationality = T('err_required');
    if (!EMAIL_RE.test(v.contact_email)) errors.contact_email = T('err_email');
    if (!/^\+?[0-9 ]{6,20}$/.test(v.phone)) errors.phone = T('err_phone');
    const from = req.body.from === 'welcome' ? 'welcome' : '';
    if (Object.keys(errors).length) return res.status(400).render('profile', { p: existing, DOC_TYPES, errors, values: v, from });
    let enc = existing?.doc_number_enc;
    if (docNumber) enc = sec.encrypt(docNumber);
    else if (sec.needsReencrypt(enc)) enc = sec.encrypt(sec.decrypt(enc));
    const last4 = docNumber ? docNumber.slice(-4) : existing.doc_last4;
    await db.prepare(`INSERT INTO profiles (user_id, full_name, doc_type, doc_number_enc, doc_last4, nationality, contact_email, phone)
      VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET full_name=excluded.full_name, doc_type=excluded.doc_type,
      doc_number_enc=excluded.doc_number_enc, doc_last4=excluded.doc_last4, nationality=excluded.nationality,
      contact_email=excluded.contact_email, phone=excluded.phone, updated_at=datetime('now')`)
      .run(req.user.id, v.full_name, v.doc_type, enc, last4, v.nationality, v.contact_email, v.phone);
    await log(req.user.id, null, 'profile_saved');
    res.redirect(from ? '/welcome?ok=saved' : '/profile?ok=saved');
  });

  // ---------- Appointment requests (assisted booking) ----------
  // Guided wizard: values travel in hidden fields and are validated at every step.
  function wizardValues(body) {
    return {
      procedure: str(body.procedure, 40), province: str(body.province, 40), office_note: str(body.office_note, 120),
      prereq: str(body.prereq, 3), date_from: str(body.date_from, 10), date_to: str(body.date_to, 10),
      time_pref: TIME_PREFS[body.time_pref] ? body.time_pref : 'any',
    };
  }
  function validateUpTo(step, v, T) {
    const e = {};
    if (!C.findProcedure(v.procedure)) e.procedure = T('err_choose_procedure');
    else if (PREREQ.includes(v.procedure) && v.prereq !== 'yes') e.prereq = T(`err_prereq_${v.procedure}`);
    if (step >= 2 && !C.findProvince(v.province)) e.province = T('err_choose_province');
    if (step >= 3) {
      const today = todayIn('Europe/Madrid');
      if (!DATE_RE.test(v.date_from) || v.date_from < today) e.date_from = T('err_date_from');
      else if (!DATE_RE.test(v.date_to) || v.date_to < v.date_from) e.date_to = T('err_date_to');
      else if (v.date_to > addDays(today, 365)) e.date_to = T('err_date_far');
    }
    return e;
  }
  const renderWizard = async (req, res, step, v, errors = {}, status = 200) => res.status(status).render('request-new', {
    step, v, errors, PROVINCES: C.PROVINCES, PROCEDURES: C.PROCEDURES, PREREQ,
    hasProfile: !!(await db.prepare('SELECT 1 FROM profiles WHERE user_id = ?').get(req.user.id)),
    defaults: { from: todayIn('Europe/Madrid'), to: addDays(todayIn('Europe/Madrid'), 60) },
  });

  app.get('/requests/new', auth, (req, res) => renderWizard(req, res, 1, wizardValues({})));
  app.post('/requests/new', auth, async (req, res) => {
    const T = res.locals.T;
    const v = wizardValues(req.body);
    const step = Math.min(Math.max(parseInt(req.body.step, 10) || 1, 1), 4);
    if (req.body.back) return renderWizard(req, res, Math.max(step - 1, 1), v);
    const errors = validateUpTo(step, v, T);
    if (Object.keys(errors).length) {
      const firstBad = errors.procedure || errors.prereq ? 1 : errors.province ? 2 : 3;
      return renderWizard(req, res, Math.min(step, firstBad), v, errors, 400);
    }
    if (step < 4) return renderWizard(req, res, step + 1, v);

    if (!(await db.prepare('SELECT 1 FROM profiles WHERE user_id = ?').get(req.user.id))) return renderWizard(req, res, 4, v, { form: T('err_need_profile') }, 400);
    if (req.body.consent !== 'yes') return renderWizard(req, res, 4, v, { consent: T('err_consent') }, 400);
    const dup = await db.prepare(`SELECT id FROM requests WHERE user_id = ? AND mode = 'assisted' AND procedure = ? AND status IN ${ACTIVE_ASSISTED}`).get(req.user.id, v.procedure);
    if (dup) return renderWizard(req, res, 4, v, { form: T('err_active_exists') }, 400);
    const [tf, tt] = TIME_PREFS[v.time_pref];
    const r = await db.prepare(`INSERT INTO requests (user_id, mode, province, procedure, offices, office_note, answers, date_from, date_to, time_from, time_to,
      provider, status, consent_at) VALUES (?, 'assisted', ?, ?, '[]', ?, ?, ?, ?, ?, ?, 'none', 'awaiting_booking', datetime('now'))`)
      .run(req.user.id, v.province, v.procedure, v.office_note || null, JSON.stringify({ prereq: v.prereq || null, time_pref: v.time_pref }), v.date_from, v.date_to, tf, tt);
    await log(req.user.id, r.lastInsertRowid, 'request_created');
    await notify(db, req.user.id, 'request_created', { procedure: view.procName(v.procedure, res.locals.lang), province: view.provinceName(v.province) });
    res.redirect(`/requests/${r.lastInsertRowid}?ok=request_created`);
  });

  app.get('/requests', auth, async (req, res) => {
    const tab = req.query.tab === 'past' ? 'past' : 'active';
    const rows = await db.prepare(`SELECT r.*, b.date AS b_date, b.time AS b_time, b.status AS b_status FROM requests r
      LEFT JOIN bookings b ON b.request_id = r.id WHERE r.user_id = ? AND r.mode = 'assisted'
      AND r.status ${tab === 'active' ? 'IN' : 'NOT IN'} ${ACTIVE_ASSISTED} ORDER BY r.id DESC`).all(req.user.id);
    res.render('requests', { rows, tab });
  });

  const ownAssisted = async (req, res, next) => {
    const r = await db.prepare("SELECT * FROM requests WHERE id = ? AND user_id = ? AND mode = 'assisted'").get(Number(req.params.id) || 0, req.user.id);
    if (!r) return notFound(res);
    req.appt = r; next();
  };
  async function renderRequest(res, r, extra = {}, status = 200) {
    const booking = await db.prepare('SELECT * FROM bookings WHERE request_id = ?').get(r.id);
    const province = C.findProvince(r.province);
    res.status(status).render('request', {
      r, booking, province, proc: C.findProcedure(r.procedure), errors: {}, values: {},
      events: await db.prepare("SELECT e.*, 'assisted' AS mode FROM events e WHERE request_id = ? ORDER BY id DESC LIMIT 20").all(r.id),
      isPast: booking ? zonedToUtc(booking.date, booking.time, booking.timezone) < Date.now() : false,
      officialUrl: C.OFFICIAL_URL, today: todayIn(province.tz), ...extra,
    });
  }
  app.get('/requests/:id', auth, ownAssisted, (req, res) => renderRequest(res, req.appt));

  app.post('/requests/:id/booking', auth, ownAssisted, async (req, res) => {
    const T = res.locals.T;
    const r = req.appt;
    const province = C.findProvince(r.province);
    const v = { date: str(req.body.date, 10), time: str(req.body.time, 5), office_name: str(req.body.office_name, 120), address: str(req.body.address, 200), reference: str(req.body.reference, 40) };
    const errors = {};
    if (!DATE_RE.test(v.date) || v.date < todayIn(province.tz)) errors.date = T('err_booking_date');
    if (!TIME_RE.test(v.time)) errors.time = T('err_booking_time');
    if (v.office_name.length < 2) errors.office_name = T('err_required');
    if (!/^[A-Za-z0-9-]{3,40}$/.test(v.reference)) errors.reference = T('err_reference');
    if (r.status !== 'awaiting_booking') errors.form = T('err_already_booked');
    if (Object.keys(errors).length) return renderRequest(res, r, { errors, values: v }, 400);
    // Atomic: only one booking per request.
    const claimed = (await db.prepare("UPDATE requests SET status = 'booked' WHERE id = ? AND status = 'awaiting_booking'").run(r.id)).changes === 1;
    if (claimed) {
      await db.prepare(`INSERT INTO bookings (request_id, reference, office_id, office_name, address, date, time, timezone, is_demo, source, status)
        VALUES (?, ?, '', ?, ?, ?, ?, ?, 0, 'customer', 'confirmed')`).run(r.id, v.reference, v.office_name, v.address || null, v.date, v.time, province.tz);
      await log(req.user.id, r.id, 'booking_recorded', `${v.date} ${v.time}`);
      await notify(db, req.user.id, 'booking_recorded', { procedure: view.procName(r.procedure, res.locals.lang), date: formatDate(v.date, res.locals.lang), time: v.time, office: v.office_name });
    }
    res.redirect(`/requests/${r.id}?ok=booking_recorded`);
  });

  app.post('/requests/:id/booking/status', auth, ownAssisted, async (req, res) => {
    const to = { attended: 'attended', cancelled: 'cancelled' }[req.body.status];
    if (!to) return notFound(res);
    const changed = (await db.prepare("UPDATE bookings SET status = ? WHERE request_id = ? AND status = 'confirmed'").run(to, req.appt.id)).changes === 1;
    if (changed) {
      await db.prepare('UPDATE requests SET status = ? WHERE id = ?').run(to === 'attended' ? 'completed' : 'cancelled', req.appt.id);
      await log(req.user.id, req.appt.id, to === 'attended' ? 'booking_attended' : 'booking_cancelled');
    }
    res.redirect(`/requests/${req.appt.id}`);
  });

  app.post('/requests/:id/cancel', auth, ownAssisted, async (req, res) => {
    const changed = (await db.prepare("UPDATE requests SET status = 'cancelled' WHERE id = ? AND status = 'awaiting_booking'").run(req.appt.id)).changes === 1;
    if (changed) await log(req.user.id, req.appt.id, 'request_cancelled');
    res.redirect('/requests?tab=past');
  });

  app.get('/requests/:id/calendar.ics', auth, ownAssisted, async (req, res) => {
    const b = await db.prepare("SELECT * FROM bookings WHERE request_id = ? AND status = 'confirmed'").get(req.appt.id);
    if (!b) return notFound(res);
    const { T, lang } = res.locals;
    res.set({ 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': 'attachment; filename="autocita-appointment.ics"', 'Cache-Control': 'no-store' });
    res.send(ics({
      uid: `autocita-${b.id}@autocita`, date: b.date, time: b.time, tz: b.timezone,
      summary: `${T('ics_title')}: ${view.procName(req.appt.procedure, lang)}`,
      location: [b.office_name, b.address].filter(Boolean).join(', '),
      description: `${T('reference')}: ${b.reference}\n${T('ics_bring')}`,
    }));
  });

  // ---------- Activity and notifications ----------
  app.get('/activity', auth, async (req, res) => res.render('activity', { events: await eventsFor(req.user.id, 200) }));
  app.get('/notifications', auth, async (req, res) => {
    const notes = await db.prepare("SELECT * FROM notifications WHERE user_id = ? AND channel = 'inapp' ORDER BY id DESC LIMIT 100").all(req.user.id);
    res.render('notifications', { notes });
  });
  app.post('/notifications/read', auth, async (req, res) => {
    await db.prepare('UPDATE notifications SET read = 1 WHERE user_id = ?').run(req.user.id);
    res.redirect('/notifications');
  });

  // ---------- Settings ----------
  const settingsView = async (req, extra = {}) => ({
    ext: await db.prepare('SELECT * FROM extension_tokens WHERE user_id = ?').get(req.user.id),
    sessionsCount: (await db.prepare('SELECT COUNT(*) AS c FROM sessions WHERE user_id = ? AND expires_at > ?').get(req.user.id, Date.now())).c,
    available: channels(), pushCount: (await db.prepare('SELECT COUNT(*) AS c FROM push_subscriptions WHERE user_id = ?').get(req.user.id)).c,
    vapidKey: vapidKeys()?.publicKey || '', tgLink: null, newCode: null, errors: {}, ...extra,
  });
  app.get('/settings', auth, async (req, res) => res.render('settings', await settingsView(req)));
  app.post('/settings', auth, async (req, res) => {
    const lang = LANGS.includes(req.body.language) ? req.body.language : 'en';
    await db.prepare('UPDATE users SET language = ?, notify_telegram = ?, notify_email = ?, notify_push = ? WHERE id = ?')
      .run(lang, req.body.notify_telegram ? 1 : 0, req.body.notify_email ? 1 : 0, req.body.notify_push ? 1 : 0, req.user.id);
    res.redirect('/settings?ok=saved#channels');
  });

  // Telegram: one-time link, confirmed by Telegram calling our webhook.
  app.post('/settings/telegram', auth, async (req, res) => {
    const username = await tg.ensureSetup(db, baseUrl(req));
    if (!username) return res.status(503).render('settings', await settingsView(req, { errors: { telegram: res.locals.T('err_telegram_setup') } }));
    const code = await tg.createLink(db, req.user.id);
    res.set('Cache-Control', 'no-store');
    res.render('settings', await settingsView(req, { tgLink: `https://t.me/${username}?start=${code}` }));
  });
  app.post('/settings/telegram/disconnect', auth, async (req, res) => {
    await db.prepare('UPDATE users SET telegram_chat_id = NULL, notify_telegram = 0 WHERE id = ?').run(req.user.id);
    res.redirect('/settings?ok=saved#channels');
  });
  app.post('/api/telegram/webhook', async (req, res) => {
    if (!process.env.TELEGRAM_BOT_TOKEN || !tg.validSecret(req.headers['x-telegram-bot-api-secret-token'])) return res.status(401).end();
    await tg.handleUpdate(db, req.body).catch((e) => console.error(`[telegram] ${e.message}`));
    res.json({ ok: true });
  });

  // Web push: the browser subscription is stored so alerts reach a closed tab.
  app.post('/settings/push', auth, async (req, res) => {
    const endpoint = str(req.body.endpoint, 1000); const p256dh = str(req.body.p256dh, 200); const authKey = str(req.body.auth, 100);
    if (!/^https:\/\//.test(endpoint) || !p256dh || !authKey) return res.status(400).json({ ok: false });
    await db.batch([
      ['DELETE FROM push_subscriptions WHERE endpoint = ?', [endpoint]],
      ['INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth) VALUES (?,?,?,?)', [req.user.id, endpoint, p256dh, authKey]],
      ['UPDATE users SET notify_push = 1 WHERE id = ?', [req.user.id]],
    ]);
    res.json({ ok: true });
  });
  app.post('/settings/push/off', auth, async (req, res) => {
    await db.batch([['DELETE FROM push_subscriptions WHERE user_id = ?', [req.user.id]], ['UPDATE users SET notify_push = 0 WHERE id = ?', [req.user.id]]]);
    res.redirect('/settings?ok=saved#channels');
  });
  app.get('/sw.js', (req, res) => {
    res.set({ 'Content-Type': 'text/javascript', 'Service-Worker-Allowed': '/', 'Cache-Control': 'no-cache' });
    res.sendFile(path.join(__dirname, '..', 'public', 'sw.js'));
  });
  app.post('/settings/password', auth, async (req, res) => {
    const T = res.locals.T;
    const cur = String(req.body.current_password || '');
    const next = String(req.body.new_password || '');
    const errors = {};
    if (await sec.rateLimited(db, `pwchange:${req.user.id}`, 5, 15 * 60000)) errors.current_password = T('err_too_many');
    else if (!sec.verifyPassword(cur, req.user.password_hash)) errors.current_password = T('err_current_password');
    if (next.length < 10 || next.length > 200) errors.new_password = T('err_password_len');
    if (Object.keys(errors).length) return res.status(400).render('settings', await settingsView(req, { errors }));
    await db.batch([
      ['UPDATE users SET password_hash = ? WHERE id = ?', [sec.hashPassword(next), req.user.id]],
      ['DELETE FROM sessions WHERE user_id = ? AND token != ?', [req.user.id, req.session.token]],
    ]);
    await log(req.user.id, null, 'password_changed');
    res.redirect('/settings?ok=password_changed');
  });
  app.post('/settings/sessions/revoke', auth, async (req, res) => {
    await db.prepare('DELETE FROM sessions WHERE user_id = ? AND token != ?').run(req.user.id, req.session.token);
    await log(req.user.id, null, 'sessions_revoked');
    res.redirect('/settings?ok=sessions_revoked');
  });

  // Browser extension: the code is shown once, only its hash is stored, and it expires.
  app.post('/settings/extension', auth, async (req, res) => {
    const code = 'ac_' + sec.token(24);
    await db.batch([
      ['DELETE FROM extension_tokens WHERE user_id = ?', [req.user.id]],
      ['INSERT INTO extension_tokens (user_id, token_hash, expires_at) VALUES (?, ?, ?)', [req.user.id, sec.sha256(code), Date.now() + EXT_CODE_DAYS * 86400000]],
    ]);
    await log(req.user.id, null, 'ext_code_created');
    res.set('Cache-Control', 'no-store');
    res.render('settings', await settingsView(req, { newCode: code }));
  });
  app.post('/settings/extension/revoke', auth, async (req, res) => {
    await db.prepare('DELETE FROM extension_tokens WHERE user_id = ?').run(req.user.id);
    await log(req.user.id, null, 'ext_disconnected');
    res.redirect('/settings?ok=ext_revoked');
  });

  const deleteUserData = (uid) => [
    ['DELETE FROM bookings WHERE request_id IN (SELECT id FROM requests WHERE user_id = ?)', [uid]],
    ...['requests', 'notifications', 'events', 'profiles', 'extension_tokens', 'alerts', 'push_subscriptions', 'telegram_links'].map((tbl) => [`DELETE FROM ${tbl} WHERE user_id = ?`, [uid]]),
    ['UPDATE sightings SET reporter_id = NULL WHERE reporter_id = ?', [uid]],
    ['UPDATE users SET telegram_chat_id = NULL, notify_telegram = 0, notify_push = 0 WHERE id = ?', [uid]],
  ];
  app.post('/settings/delete-personal', auth, async (req, res) => {
    await db.batch(deleteUserData(req.user.id));
    res.redirect('/settings?ok=deleted');
  });
  app.post('/settings/delete-account', auth, async (req, res) => {
    await db.batch([...deleteUserData(req.user.id), ['DELETE FROM sessions WHERE user_id = ?', [req.user.id]], ['DELETE FROM users WHERE id = ?', [req.user.id]]]);
    setCookie(res, '', 0);
    res.redirect('/register');
  });

  // ---------- Extension API ----------
  async function extToken(req, res) {
    res.set('Cache-Control', 'no-store');
    const m = /^Bearer (ac_[a-f0-9]{48})$/.exec(req.headers.authorization || '');
    if (!m) { res.status(401).json({ error: 'missing_code' }); return null; }
    const hash = sec.sha256(m[1]);
    if (await sec.rateLimited(db, `ext:${hash}`, 30, 60000)) { res.status(429).json({ error: 'too_many_requests' }); return null; }
    const row = await db.prepare('SELECT * FROM extension_tokens WHERE token_hash = ?').get(hash);
    if (!row) { res.status(401).json({ error: 'invalid_code' }); return null; }
    if (row.expires_at && row.expires_at < Date.now()) { res.status(401).json({ error: 'expired_code' }); return null; }
    return row;
  }
  app.get('/api/ext/profile', async (req, res) => {
    const row = await extToken(req, res);
    if (!row) return;
    if (!row.last_used_at) await log(row.user_id, null, 'ext_connected');
    await db.prepare("UPDATE extension_tokens SET last_used_at = datetime('now') WHERE id = ?").run(row.id);
    const p = await db.prepare('SELECT * FROM profiles WHERE user_id = ?').get(row.user_id);
    if (!p) return res.status(404).json({ error: 'no_profile' });
    const docNumber = sec.decrypt(p.doc_number_enc);
    if (sec.needsReencrypt(p.doc_number_enc)) await db.prepare('UPDATE profiles SET doc_number_enc = ? WHERE user_id = ?').run(sec.encrypt(docNumber), row.user_id);
    res.json({ fullName: p.full_name, docType: p.doc_type, docNumber, nationality: p.nationality, email: p.contact_email, phone: p.phone });
  });
  // What the reporter is looking for, so sharing takes one click. No personal data.
  app.get('/api/ext/context', async (req, res) => {
    const row = await extToken(req, res);
    if (!row) return;
    const mine = await db.prepare("SELECT province, procedure, office FROM alerts WHERE user_id = ? ORDER BY status = 'active' DESC, id DESC").all(row.user_id);
    const req2 = await db.prepare("SELECT province, procedure FROM requests WHERE user_id = ? AND mode = 'assisted' ORDER BY id DESC LIMIT 1").get(row.user_id);
    res.json({
      suggestion: mine[0] || req2 || null,
      provinces: C.PROVINCES.map((p) => ({ id: p.id, name: p.name })),
      procedures: C.PROCEDURES.map((p) => ({ id: p.id, name: p.en })),
    });
  });
  // A person reports what the official page shows them right now.
  app.post('/api/ext/sighting', async (req, res) => {
    const row = await extToken(req, res);
    if (!row) return;
    const b = req.body || {};
    const province = str(b.province, 40); const procedure = str(b.procedure, 40);
    const state = ['available', 'none'].includes(b.state) ? b.state : null;
    if (!C.findProvince(province) || !C.findProcedure(procedure) || !state) return res.status(400).json({ error: 'invalid_report' });
    if (await sec.rateLimited(db, `sighting:${row.user_id}`, 12, 3600000)) return res.status(429).json({ error: 'too_many_requests' });
    // Ordinary users' reports are kept as unverified signals: they never alert anyone.
    await alerts.ingest(db, { source: 'community', province, procedure, office: str(b.office, 80) || null, state: state === 'available' ? 'available' : 'unavailable', reporterId: row.user_id }, { baseUrl: baseUrl(req) });
    await log(row.user_id, null, state === 'available' ? 'shared_available' : 'shared_none', `${province}|${procedure}`);
    res.json({ ok: true, notified: 0, verified: false });
  });

  // ---------- Verified partner reports (lawyers, gestorías) ----------
  async function partnerToken(req, res) {
    res.set('Cache-Control', 'no-store');
    const m = /^Bearer (pt_[a-f0-9]{48})$/.exec(req.headers.authorization || '');
    if (!m) { res.status(401).json({ error: 'missing_code' }); return null; }
    const hash = sec.sha256(m[1]);
    if (await sec.rateLimited(db, `partner:${hash}`, 60, 3600000)) { res.status(429).json({ error: 'too_many_requests' }); return null; }
    const p = await db.prepare("SELECT * FROM partners WHERE token_hash = ? AND status = 'active'").get(hash);
    if (!p) { res.status(401).json({ error: 'invalid_code' }); return null; }
    return p;
  }
  app.get('/api/partner/context', async (req, res) => {
    const p = await partnerToken(req, res);
    if (!p) return;
    res.json({
      partner: { name: p.name }, pilot: alerts.PILOT, suggestion: { ...alerts.PILOT, office: null },
      provinces: C.PROVINCES.map((x) => ({ id: x.id, name: x.name })), procedures: C.PROCEDURES.map((x) => ({ id: x.id, name: x.en })),
    });
  });
  app.post('/api/partner/report', async (req, res) => {
    const p = await partnerToken(req, res);
    if (!p) return;
    const b = req.body || {};
    const province = str(b.province, 40); const procedure = str(b.procedure, 40); const office = str(b.office, 80);
    const state = { available: 'available', unavailable: 'unavailable', none: 'unavailable' }[b.state];
    const channel = b.channel === undefined ? 'public' : (['public', 'reserved'].includes(b.channel) ? b.channel : null);
    const observedAt = typeof b.observedAt === 'number' ? b.observedAt : Date.parse(str(b.observedAt, 40));
    if (!C.findProvince(province) || !C.findProcedure(procedure) || office.length < 3 || !state || !channel || !Number.isFinite(observedAt)) {
      return res.status(400).json({ error: 'invalid_report', needs: 'province, procedure, exact office, state, observedAt, channel (public|reserved)' });
    }
    const out = await alerts.ingest(db, { source: 'partner', partnerId: p.id, province, procedure, office, state, channel, observedAt }, { baseUrl: baseUrl(req) });
    if (!out.ok) return res.status(422).json({ error: out.error });
    res.json({ ok: true, notified: out.notified, verified: true, channel, covered: alerts.covered({ province, procedure }) });
  });

  // Delivery measurement: the service worker confirms a push arrived; /go/ records when an alert was opened.
  const TOKEN_RE = /^[a-f0-9]{32}$/;
  app.post('/api/push/ack/:token', async (req, res) => {
    if (TOKEN_RE.test(req.params.token)) {
      await db.prepare("UPDATE notifications SET delivered_ms = COALESCE(delivered_ms, ?) WHERE feedback_token = ? AND channel = 'push'").run(Date.now(), req.params.token);
    }
    res.status(204).end();
  });
  app.get('/go/:token', async (req, res) => {
    if (TOKEN_RE.test(req.params.token)) {
      await db.prepare("UPDATE notifications SET opened_ms = COALESCE(opened_ms, ?) WHERE feedback_token = ? AND channel = 'inapp'").run(Date.now(), req.params.token);
    }
    res.redirect(C.OFFICIAL_URL);
  });

  // ---------- Alert feedback: did the customer get the appointment? ----------
  const FEEDBACK = ['booked', 'gone', 'not_tried'];
  const feedbackNote = (token) => db.prepare("SELECT n.id, n.created_at, f.outcome FROM notifications n LEFT JOIN alert_feedback f ON f.notification_id = n.id WHERE n.feedback_token = ? AND n.channel = 'inapp'").get(String(token).slice(0, 40));
  app.get('/f/:token', async (req, res) => {
    const n = await feedbackNote(req.params.token);
    if (!n) return notFound(res);
    res.render('feedback', { token: req.params.token, outcome: n.outcome || null, FEEDBACK });
  });
  app.post('/api/feedback/:token', async (req, res) => {
    const n = await feedbackNote(req.params.token);
    if (!n) return notFound(res);
    if (FEEDBACK.includes(req.body?.outcome)) await db.prepare('INSERT OR IGNORE INTO alert_feedback (notification_id, outcome, created_at) VALUES (?,?,?)').run(n.id, req.body.outcome, Date.now());
    res.redirect(`/f/${encodeURIComponent(req.params.token)}`);
  });
  app.post('/api/ext/disconnect', async (req, res) => {
    const row = await extToken(req, res);
    if (!row) return;
    await db.prepare('DELETE FROM extension_tokens WHERE id = ?').run(row.id);
    await log(row.user_id, null, 'ext_disconnected');
    res.json({ ok: true });
  });

  // Scheduled run (Vercel Cron): demo checks, reminders, session cleanup.
  app.get('/api/cron', async (req, res) => {
    const secret = process.env.CRON_SECRET;
    const allowed = secret ? req.headers.authorization === `Bearer ${secret}` : /vercel-cron/i.test(req.headers['user-agent'] || '');
    if (!allowed || await sec.rateLimited(db, 'cron', 1, 60000)) return res.status(401).json({ ok: false });
    if (DEMO_ENABLED) { await engine.recover({ staleMs: 120000 }); await engine.tick({ limit: 50 }); }
    const reminders = await runReminders(db);
    await db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(Date.now());
    await alerts.cleanup(db);
    res.json({ ok: true, reminders });
  });

  // ---------- Demo simulator (isolated from real requests) ----------
  if (DEMO_ENABLED) {
    const ownDemo = async (req, res, next) => {
      const r = await db.prepare("SELECT * FROM requests WHERE id = ? AND user_id = ? AND mode = 'demo'").get(Number(req.params.id) || 0, req.user.id);
      if (!r) return notFound(res);
      req.appt = r; next();
    };
    const demoDefaults = () => ({ province: 'madrid', procedure: 'fingerprints', offices: [], date_from: todayIn('Europe/Madrid'), date_to: addDays(todayIn('Europe/Madrid'), 60), time_from: '09:00', time_to: '14:00', demo_scenario: 'available' });
    const renderDemo = async (req, res, form, error = null, status = 200) => res.status(status).render('demo', {
      form, error, rows: await db.prepare("SELECT * FROM requests WHERE user_id = ? AND mode = 'demo' ORDER BY id DESC LIMIT 20").all(req.user.id),
      PROVINCES: C.PROVINCES, PROCEDURES: C.PROCEDURES, DEMO_OFFICES: C.DEMO_OFFICES, SCENARIOS,
    });
    app.get('/demo', auth, (req, res) => renderDemo(req, res, demoDefaults()));
    app.post('/demo', auth, async (req, res) => {
      const T = res.locals.T;
      const f = {
        province: str(req.body.province, 40), procedure: str(req.body.procedure, 40), offices: [].concat(req.body.offices || []).map((o) => str(o, 60)),
        date_from: str(req.body.date_from, 10), date_to: str(req.body.date_to, 10), time_from: str(req.body.time_from, 5), time_to: str(req.body.time_to, 5),
        demo_scenario: SCENARIOS.includes(req.body.demo_scenario) ? req.body.demo_scenario : 'random',
      };
      if (!C.findProvince(f.province) || !C.findProcedure(f.procedure) || !DATE_RE.test(f.date_from) || !DATE_RE.test(f.date_to) || !TIME_RE.test(f.time_from) || !TIME_RE.test(f.time_to)) return renderDemo(req, res, f, T('err_required'), 400);
      f.offices = f.offices.filter((o) => C.DEMO_OFFICES[f.province].some((x) => x.id === o));
      if (!f.offices.length) return renderDemo(req, res, f, T('err_offices'), 400);
      if (f.date_to < f.date_from || f.time_to < f.time_from) return renderDemo(req, res, f, T('err_date_to'), 400);
      if (!(await db.prepare('SELECT 1 FROM profiles WHERE user_id = ?').get(req.user.id))) return renderDemo(req, res, f, T('err_need_profile'), 400);
      const active = await db.prepare("SELECT COUNT(*) AS c FROM requests WHERE user_id = ? AND mode = 'demo' AND status IN ('monitoring','paused','booking')").get(req.user.id);
      if (active.c >= 3) return renderDemo(req, res, f, T('err_demo_limit'), 400);
      const r = await db.prepare(`INSERT INTO requests (user_id, mode, province, procedure, offices, date_from, date_to, time_from, time_to, provider, demo_scenario, status, consent_at)
        VALUES (?, 'demo', ?, ?, ?, ?, ?, ?, ?, 'demo', ?, 'monitoring', datetime('now'))`)
        .run(req.user.id, f.province, f.procedure, JSON.stringify(f.offices), f.date_from, f.date_to, f.time_from, f.time_to, f.demo_scenario);
      await engine.activate(await db.prepare('SELECT * FROM requests WHERE id = ?').get(r.lastInsertRowid));
      res.redirect(`/demo/${r.lastInsertRowid}`);
    });
    app.get('/demo/:id', auth, ownDemo, async (req, res) => {
      const r = req.appt;
      res.render('demo-request', {
        r, booking: await db.prepare('SELECT * FROM bookings WHERE request_id = ?').get(r.id),
        events: await db.prepare("SELECT e.*, 'demo' AS mode FROM events e WHERE request_id = ? ORDER BY id DESC LIMIT 30").all(r.id),
        autoRefresh: ['monitoring', 'booking'].includes(r.status),
      });
    });
    for (const action of ['pause', 'resume', 'cancel']) {
      app.post(`/demo/:id/${action}`, auth, ownDemo, async (req, res) => { await engine[action](req.appt.id); res.redirect(`/demo/${req.appt.id}`); });
    }
    app.post('/demo/:id/check-now', auth, ownDemo, async (req, res) => { await engine.checkRequest(req.appt.id); res.redirect(`/demo/${req.appt.id}`); });
  }

  app.use((req, res) => notFound(res));
  app.use((err, req, res, _next) => {
    console.error(`[app] ${req.method} ${req.path}: ${err.message}`); // never log bodies
    const T = res.locals.T || ((k) => k);
    res.status(500).render('error', { title: T('err_generic'), message: T('err_generic_body') });
  });
  return app;
}

module.exports = { createApp };
