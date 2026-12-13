// Web application (Express + EJS, server-rendered).
const path = require('node:path');
const express = require('express');
const { t, LANGS } = require('./i18n');
const { hashPassword, verifyPassword, encrypt, decrypt, token, mask } = require('./security');
const crypto = require('node:crypto');
const sha256 = (v) => crypto.createHash('sha256').update(v).digest('hex');
const { PROVINCES, PROCEDURES, OFFICES, findOffice, findProvince, findProcedure } = require('./catalog');
const { SCENARIOS } = require('./providers/demo');

const SESSION_DAYS = 7;
const DOC_TYPES = ['NIE', 'PASSPORT', 'DNI'];

function parseCookies(header = '') {
  return Object.fromEntries(header.split(';').map((c) => c.trim().split('=')).filter(([k]) => k)
    .map(([k, ...v]) => [k, decodeURIComponent(v.join('='))]));
}

// Very small in-memory login limiter (per IP).
const attempts = new Map();
function tooManyAttempts(ip) {
  const now = Date.now();
  const list = (attempts.get(ip) || []).filter((ts) => now - ts < 15 * 60 * 1000);
  attempts.set(ip, list);
  return list.length >= 10;
}

function createApp({ db, engine }) {
  const app = express();
  app.set('view engine', 'ejs');
  app.set('views', path.join(__dirname, '..', 'views'));
  app.disable('x-powered-by');
  if (process.env.VERCEL) app.set('trust proxy', 1);
  app.use(express.urlencoded({ extended: false, limit: '20kb' }));
  app.use('/static', express.static(path.join(__dirname, '..', 'public')));

  // Security headers
  app.use(async (req, res, next) => {
    res.set({
      'Content-Security-Policy': "default-src 'self'; style-src 'self'; script-src 'self'; img-src 'self' data:; form-action 'self'; frame-ancestors 'none'",
      'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'X-Frame-Options': 'DENY',
    });
    next();
  });

  // Session + CSRF + language
  app.use(async (req, res, next) => {
    const sid = parseCookies(req.headers.cookie).sid;
    req.user = null;
    if (sid) {
      const s = await db.prepare('SELECT * FROM sessions WHERE token = ? AND expires_at > ?').get(sid, Date.now());
      if (s) { req.session = s; req.user = await db.prepare('SELECT * FROM users WHERE id = ?').get(s.user_id); }
    }
    const lang = req.user?.language || (LANGS.includes(req.query.lang) ? req.query.lang : 'en');
    res.locals.lang = lang;
    res.locals.t = (k, v) => t(lang, k, v);
    res.locals.user = req.user;
    res.locals.csrf = req.session?.csrf || '';
    res.locals.path = req.path;
    res.locals.flash = req.query.ok ? t(lang, req.query.ok) : null;
    // Login/register run before a session exists: protected by SameSite=Lax cookies instead.
    const preAuth = ['/login', '/register'].includes(req.path);
    if (req.method === 'POST' && req.session && !preAuth && req.body?._csrf !== req.session.csrf) {
      return res.status(403).render('error', { message: 'This form expired. Please go back, refresh the page and try again.' });
    }
    if (req.method === 'POST' && !req.session && !['/login', '/register'].includes(req.path)) {
      return res.status(403).send('Not signed in');
    }
    // Serverless-friendly worker: run this user's due checks when they view a page.
    if (req.user && req.method === 'GET' && !req.path.startsWith('/static')) {
      await engine.tick({ userId: req.user.id, limit: 5 });
    }
    next();
  });

  const auth = (req, res, next) => (req.user ? next() : res.redirect('/login'));
  const ownRequest = async (req, res, next) => {
    const r = await db.prepare('SELECT * FROM requests WHERE id = ? AND user_id = ?').get(Number(req.params.id), req.user.id);
    if (!r) return res.status(404).render('error', { message: 'Not found' });
    req.apptRequest = r; next();
  };

  async function startSession(res, userId) {
    const sid = token();
    await db.prepare('INSERT INTO sessions (token, user_id, csrf, expires_at) VALUES (?,?,?,?)')
      .run(sid, userId, token(16), Date.now() + SESSION_DAYS * 86400000);
    const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
    res.set('Set-Cookie', `sid=${sid}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_DAYS * 86400}${secure}`);
  }

  // Helpers for views
  const view = {
    officeName: (id) => findOffice(id)?.name || id,
    officeAddress: (id) => findOffice(id)?.address || '',
    provinceName: (id) => findProvince(id)?.name || id,
    procName: (id, lang) => { const p = findProcedure(id); return p ? p[lang] || p.en : id; },
    fmtTs: (ms) => (ms ? new Date(ms).toISOString().replace('T', ' ').slice(0, 19) + ' UTC' : null),
  };
  app.locals.view = view;

  // ---------- Auth ----------
  app.get('/', (req, res) => res.redirect(req.user ? '/overview' : '/login'));
  app.get('/login', (req, res) => req.user ? res.redirect('/overview') : res.render('login', { error: null, email: '' }));
  app.post('/login', async (req, res) => {
    const ip = req.ip;
    if (tooManyAttempts(ip)) return res.status(429).render('login', { error: 'Too many attempts. Try again later.', email: '' });
    const email = String(req.body.email || '').trim().toLowerCase();
    const u = await db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (!u || !verifyPassword(String(req.body.password || ''), u.password_hash)) {
      attempts.get(ip).push(Date.now());
      return res.status(400).render('login', { error: res.locals.t('invalid_login'), email });
    }
    await startSession(res, u.id);
    res.redirect('/overview');
  });
  app.get('/register', (req, res) => req.user ? res.redirect('/overview') : res.render('register', { error: null, email: '' }));
  app.post('/register', async (req, res) => {
    const email = String(req.body.email || '').trim().toLowerCase();
    const pw = String(req.body.password || '');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).render('register', { error: res.locals.t('err_required'), email });
    if (pw.length < 8) return res.status(400).render('register', { error: res.locals.t('pw_short'), email });
    if (await db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) return res.status(400).render('register', { error: res.locals.t('email_taken'), email });
    const lang = res.locals.lang;
    const r = await db.prepare('INSERT INTO users (email, password_hash, language) VALUES (?,?,?)').run(email, hashPassword(pw), lang);
    await startSession(res, r.lastInsertRowid);
    res.redirect('/profile');
  });
  app.post('/logout', auth, async (req, res) => {
    await db.prepare('DELETE FROM sessions WHERE token = ?').run(req.session.token);
    res.set('Set-Cookie', 'sid=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0');
    res.redirect('/login');
  });

  // ---------- Overview ----------
  app.get('/overview', auth, async (req, res) => {
    const uid = req.user.id;
    const active = await db.prepare("SELECT * FROM requests WHERE user_id = ? AND status IN ('monitoring','paused','booking','action_required') ORDER BY id DESC LIMIT 1").get(uid);
    const latestBooked = await db.prepare("SELECT r.*, b.reference, b.office_id, b.date, b.time, b.is_demo FROM requests r JOIN bookings b ON b.request_id = r.id WHERE r.user_id = ? ORDER BY b.id DESC LIMIT 1").get(uid);
    const events = await db.prepare('SELECT * FROM events WHERE user_id = ? ORDER BY id DESC LIMIT 8').all(uid);
    const notes = await db.prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 6').all(uid);
    res.render('overview', { active, latestBooked, events, notes, autoRefresh: !!active && ['monitoring', 'booking'].includes(active.status) });
  });

  // ---------- Profile ----------
  app.get('/profile', auth, async (req, res) => {
    const p = await db.prepare('SELECT * FROM profiles WHERE user_id = ?').get(req.user.id);
    res.render('profile', { p, DOC_TYPES, error: null, mask });
  });
  app.post('/profile', auth, async (req, res) => {
    const b = Object.fromEntries(['full_name', 'doc_type', 'doc_number', 'nationality', 'contact_email', 'phone']
      .map((k) => [k, String(req.body[k] || '').trim()]));
    const existing = await db.prepare('SELECT * FROM profiles WHERE user_id = ?').get(req.user.id);
    const docNumber = b.doc_number.toUpperCase().replace(/\s/g, '');
    const valid = b.full_name.length >= 2 && b.full_name.length <= 120 && DOC_TYPES.includes(b.doc_type)
      && (docNumber ? /^[A-Z0-9]{5,20}$/.test(docNumber) : !!existing)
      && b.nationality.length >= 2 && b.nationality.length <= 60
      && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.contact_email) && /^\+?[0-9 ]{6,20}$/.test(b.phone);
    if (!valid) return res.status(400).render('profile', { p: existing, DOC_TYPES, error: res.locals.t('err_required'), mask });
    const enc = docNumber ? encrypt(docNumber) : existing.doc_number_enc;
    const last4 = docNumber ? docNumber.slice(-4) : existing.doc_last4;
    await db.prepare(`INSERT INTO profiles (user_id, full_name, doc_type, doc_number_enc, doc_last4, nationality, contact_email, phone)
      VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET full_name=excluded.full_name, doc_type=excluded.doc_type,
      doc_number_enc=excluded.doc_number_enc, doc_last4=excluded.doc_last4, nationality=excluded.nationality,
      contact_email=excluded.contact_email, phone=excluded.phone, updated_at=datetime('now')`)
      .run(req.user.id, b.full_name, b.doc_type, enc, last4, b.nationality, b.contact_email, b.phone);
    res.redirect('/profile?ok=saved');
  });

  // ---------- New request ----------
  const today = () => new Date().toISOString().slice(0, 10);
  const plusDays = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
  const formDefaults = () => ({ province: 'madrid', procedure: 'fingerprints', offices: [], date_from: today(), date_to: plusDays(60), time_from: '09:00', time_to: '14:00', demo_scenario: 'random' });
  const renderNew = async (res, form, error, status = 200) => res.status(status).render('new', {
    form, error, PROVINCES, PROCEDURES, OFFICES, SCENARIOS,
    hasProfile: !!await db.prepare('SELECT 1 FROM profiles WHERE user_id = ?').get(res.locals.user.id),
  });
  app.get('/requests/new', auth, async (req, res) => renderNew(res, formDefaults(), null));
  app.post('/requests/new', auth, async (req, res) => {
    const T = res.locals.t;
    const f = {
      province: String(req.body.province || ''), procedure: String(req.body.procedure || ''),
      offices: [].concat(req.body.offices || []).map(String),
      date_from: String(req.body.date_from || ''), date_to: String(req.body.date_to || ''),
      time_from: String(req.body.time_from || ''), time_to: String(req.body.time_to || ''),
      demo_scenario: SCENARIOS.includes(req.body.demo_scenario) ? req.body.demo_scenario : 'random',
    };
    if (!await db.prepare('SELECT 1 FROM profiles WHERE user_id = ?').get(req.user.id)) return await renderNew(res, f, T('need_profile'), 400);
    const dateRe = /^\d{4}-\d{2}-\d{2}$/, timeRe = /^\d{2}:\d{2}$/;
    if (!findProvince(f.province) || !findProcedure(f.procedure) || !dateRe.test(f.date_from) || !dateRe.test(f.date_to)
      || !timeRe.test(f.time_from) || !timeRe.test(f.time_to)) return await renderNew(res, f, T('err_required'), 400);
    const validOffices = OFFICES[f.province].map((o) => o.id);
    f.offices = f.offices.filter((o) => validOffices.includes(o));
    if (!f.offices.length) return await renderNew(res, f, T('err_offices'), 400);
    if (f.date_to < f.date_from || f.time_to < f.time_from) return await renderNew(res, f, T('err_dates'), 400);
    if (req.body.consent !== 'yes') return await renderNew(res, f, T('err_consent'), 400);
    const dup = await db.prepare("SELECT 1 FROM requests WHERE user_id = ? AND procedure = ? AND status IN ('monitoring','paused','booking','action_required')").get(req.user.id, f.procedure);
    if (dup) return await renderNew(res, f, T('err_active_exists'), 400);
    const r = await db.prepare(`INSERT INTO requests (user_id, province, procedure, offices, date_from, date_to, time_from, time_to,
      provider, demo_scenario, status, consent_at) VALUES (?,?,?,?,?,?,?,?, 'demo', ?, 'monitoring', datetime('now'))`)
      .run(req.user.id, f.province, f.procedure, JSON.stringify(f.offices), f.date_from, f.date_to, f.time_from, f.time_to, f.demo_scenario);
    await engine.activate(await db.prepare('SELECT * FROM requests WHERE id = ?').get(r.lastInsertRowid));
    res.redirect(`/requests/${r.lastInsertRowid}`);
  });

  // ---------- Requests ----------
  app.get('/requests', auth, async (req, res) => {
    const rows = await db.prepare('SELECT * FROM requests WHERE user_id = ? ORDER BY id DESC').all(req.user.id);
    res.render('requests', { rows });
  });
  app.get('/requests/:id', auth, ownRequest, async (req, res) => {
    const r = req.apptRequest;
    const booking = await db.prepare('SELECT * FROM bookings WHERE request_id = ?').get(r.id);
    const events = await db.prepare('SELECT * FROM events WHERE request_id = ? ORDER BY id DESC LIMIT 30').all(r.id);
    res.render('request', { r, booking, events, autoRefresh: ['monitoring', 'booking'].includes(r.status) });
  });
  for (const action of ['pause', 'resume', 'cancel']) {
    app.post(`/requests/:id/${action}`, auth, ownRequest, async (req, res) => {
      await engine[action](req.apptRequest.id);
      res.redirect(req.body.back === 'overview' ? '/overview' : `/requests/${req.apptRequest.id}`);
    });
  }
  // Demo only: run a check immediately instead of waiting for the schedule.
  app.post('/requests/:id/check-now', auth, ownRequest, async (req, res) => {
    if (req.apptRequest.provider === 'demo') await engine.checkRequest(req.apptRequest.id);
    res.redirect(`/requests/${req.apptRequest.id}`);
  });

  // ---------- Activity ----------
  app.get('/activity', auth, async (req, res) => {
    const events = await db.prepare('SELECT * FROM events WHERE user_id = ? ORDER BY id DESC LIMIT 200').all(req.user.id);
    res.render('activity', { events });
  });

  // ---------- Settings ----------
  const settingsView = async (req, extra = {}) => ({
    LANGS,
    extConnected: !!(await db.prepare('SELECT 1 FROM extension_tokens WHERE user_id = ?').get(req.user.id)),
    newCode: null,
    ...extra,
  });
  app.get('/settings', auth, async (req, res) => res.render('settings', await settingsView(req)));

  // ---------- Browser extension connection ----------
  // A connection code is shown once; only its hash is stored. Creating one replaces old ones.
  app.post('/settings/extension', auth, async (req, res) => {
    const code = 'ac_' + token(24);
    await db.batch([
      ['DELETE FROM extension_tokens WHERE user_id = ?', [req.user.id]],
      ['INSERT INTO extension_tokens (user_id, token_hash) VALUES (?, ?)', [req.user.id, sha256(code)]],
    ]);
    res.set('Cache-Control', 'no-store');
    res.render('settings', await settingsView(req, { newCode: code }));
  });
  app.post('/settings/extension/revoke', auth, async (req, res) => {
    await db.prepare('DELETE FROM extension_tokens WHERE user_id = ?').run(req.user.id);
    res.redirect('/settings?ok=ext_revoked');
  });

  // Extension API: returns the applicant profile for form filling. Bearer code required.
  const extHits = new Map();
  app.get('/api/ext/profile', async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const m = /^Bearer (ac_[a-f0-9]{48})$/.exec(req.headers.authorization || '');
    if (!m) return res.status(401).json({ error: 'missing_code' });
    const now = Date.now();
    const hits = (extHits.get(m[1]) || []).filter((t) => now - t < 60000);
    hits.push(now); extHits.set(m[1], hits);
    if (hits.length > 30) return res.status(429).json({ error: 'too_many_requests' });
    const row = await db.prepare('SELECT * FROM extension_tokens WHERE token_hash = ?').get(sha256(m[1]));
    if (!row) return res.status(401).json({ error: 'invalid_code' });
    await db.prepare("UPDATE extension_tokens SET last_used_at = datetime('now') WHERE id = ?").run(row.id);
    const p = await db.prepare('SELECT * FROM profiles WHERE user_id = ?').get(row.user_id);
    if (!p) return res.status(404).json({ error: 'no_profile' });
    res.json({
      fullName: p.full_name, docType: p.doc_type, docNumber: decrypt(p.doc_number_enc),
      nationality: p.nationality, email: p.contact_email, phone: p.phone,
    });
  });
  app.post('/settings', auth, async (req, res) => {
    const lang = LANGS.includes(req.body.language) ? req.body.language : 'en';
    const chat = String(req.body.telegram_chat_id || '').trim();
    if (chat && !/^-?\d{1,20}$/.test(chat)) return res.status(400).render('settings', await settingsView(req));
    await db.prepare('UPDATE users SET language = ?, notify_email = ?, notify_telegram = ?, telegram_chat_id = ? WHERE id = ?')
      .run(lang, req.body.notify_email ? 1 : 0, req.body.notify_telegram ? 1 : 0, chat || null, req.user.id);
    res.redirect('/settings?ok=saved');
  });
  app.post('/settings/delete-personal', auth, async (req, res) => {
    const uid = req.user.id;
    await db.batch([
      ['DELETE FROM bookings WHERE request_id IN (SELECT id FROM requests WHERE user_id = ?)', [uid]],
      ['DELETE FROM requests WHERE user_id = ?', [uid]],
      ['DELETE FROM notifications WHERE user_id = ?', [uid]],
      ['DELETE FROM events WHERE user_id = ?', [uid]],
      ['DELETE FROM profiles WHERE user_id = ?', [uid]],
      ['DELETE FROM extension_tokens WHERE user_id = ?', [uid]],
      ['UPDATE users SET telegram_chat_id = NULL WHERE id = ?', [uid]],
    ]);
    res.redirect('/settings?ok=deleted');
  });
  app.post('/settings/delete-account', auth, async (req, res) => {
    const uid = req.user.id;
    await db.batch([
      ['DELETE FROM bookings WHERE request_id IN (SELECT id FROM requests WHERE user_id = ?)', [uid]],
      ...['requests', 'notifications', 'events', 'profiles', 'sessions', 'extension_tokens'].map((tbl) => [`DELETE FROM ${tbl} WHERE user_id = ?`, [uid]]),
      ['DELETE FROM users WHERE id = ?', [uid]],
    ]);
    res.set('Set-Cookie', 'sid=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0');
    res.redirect('/register');
  });

  // Scheduled run (Vercel Cron or any external scheduler). Protected by CRON_SECRET.
  // Without CRON_SECRET, only Vercel Cron's user agent is accepted, at most once a minute.
  let lastCron = 0;
  app.get('/api/cron', async (req, res) => {
    const secret = process.env.CRON_SECRET;
    const allowed = secret
      ? req.headers.authorization === `Bearer ${secret}`
      : /vercel-cron/i.test(req.headers['user-agent'] || '') && Date.now() - lastCron > 60000;
    if (!allowed) return res.status(401).json({ ok: false });
    lastCron = Date.now();
    await engine.recover({ staleMs: 120000 });
    await engine.tick({ limit: 50 });
    res.json({ ok: true });
  });

  app.use((req, res) => res.status(404).render('error', { message: 'Not found' }));
  app.use((err, req, res, _next) => {
    console.error(`[app] ${req.method} ${req.path}: ${err.message}`); // no request bodies logged
    res.status(500).render('error', { message: 'Something went wrong' });
  });
  return app;
}

module.exports = { createApp };
