// Availability alerts: creation without ID data, real-report matching, channels, Telegram linking.
const test = require('node:test');
const assert = require('node:assert/strict');
const { startApp, client } = require('./helpers');
const tg = require('../src/telegram');

async function user(app, email) {
  const c = client(app.base);
  await c.post('/register', { email, password: 'correct-horse-1', terms: 'yes' });
  c.csrfToken = await c.csrf();
  return c;
}
async function extCode(c) {
  const r = await c.post('/settings/extension', { _csrf: c.csrfToken });
  return /ac_[a-f0-9]{48}/.exec(r.text)[0];
}
const share = (app, code, body) => fetch(`${app.base}/api/ext/sighting`, {
  method: 'POST', headers: { authorization: `Bearer ${code}`, 'content-type': 'application/json' }, body: JSON.stringify(body),
});
const sec = require('../src/security');
async function partner(app, name = 'Despacho Test') {
  const code = 'pt_' + sec.token(24);
  await app.db.prepare("INSERT INTO partners (name, kind, registration, verification_note, token_hash) VALUES (?, 'lawyer', 'ICAM 1', 'test', ?)").run(name, sec.sha256(code));
  return code;
}
const preport = (app, code, body) => fetch(`${app.base}/api/partner/report`, {
  method: 'POST', headers: { authorization: `Bearer ${code}`, 'content-type': 'application/json' }, body: JSON.stringify({ observedAt: Date.now(), ...body }),
});
const alertNotes = (app, email) => app.db.prepare("SELECT n.* FROM notifications n JOIN users u ON u.id = n.user_id WHERE u.email = ? AND n.alert_id IS NOT NULL").all(email);

test('alerts: created without a profile, validated, paused, resumed, owner-only', async () => {
  const app = await startApp();
  try {
    const a = await user(app, 'a@example.test');
    let r = await a.post('/alerts', { _csrf: a.csrfToken, province: 'nowhere', procedure: 'fingerprints' });
    assert.equal(r.status, 400);
    r = await a.post('/alerts', { _csrf: a.csrfToken, province: 'madrid', procedure: 'fingerprints' });
    assert.equal(r.status, 302);
    assert.equal((await app.db.prepare('SELECT COUNT(*) c FROM profiles').get()).c, 0, 'no ID data needed');
    r = await a.post('/alerts', { _csrf: a.csrfToken, province: 'madrid', procedure: 'fingerprints' });
    assert.equal(r.status, 400, 'duplicate refused');
    const id = (await app.db.prepare('SELECT id FROM alerts').get()).id;
    await a.post(`/alerts/${id}/pause`, { _csrf: a.csrfToken });
    assert.equal((await app.db.prepare('SELECT status FROM alerts').get()).status, 'paused');
    r = await a.get('/alerts');
    assert.match(r.text, /Paused: no alerts will be sent/);
    assert.match(r.text, /Unknown: no verified report yet/);
    const b = await user(app, 'b@example.test');
    assert.equal((await b.post(`/alerts/${id}/resume`, { _csrf: b.csrfToken })).status, 404, 'other users cannot touch it');
    await a.post(`/alerts/${id}/resume`, { _csrf: a.csrfToken });
    assert.equal((await app.db.prepare('SELECT status FROM alerts').get()).status, 'active');
  } finally { app.close(); }
});

test('community reports are stored as unverified and never alert or set a status', async () => {
  const app = await startApp();
  try {
    const a = await user(app, 'a@example.test');
    const reporter = await user(app, 'r@example.test');
    await a.post('/alerts', { _csrf: a.csrfToken, province: 'madrid', procedure: 'fingerprints' });
    const code = await extCode(reporter);
    let r = await share(app, code, { province: 'madrid', procedure: 'fingerprints', state: 'maybe' });
    assert.equal(r.status, 400);
    r = await share(app, code, { province: 'madrid', procedure: 'fingerprints', state: 'available' });
    assert.deepEqual(await r.json(), { ok: true, notified: 0, verified: false });
    assert.equal((await alertNotes(app, 'a@example.test')).length, 0);
    assert.equal((await app.db.prepare('SELECT verified FROM sightings').get()).verified, 0);
    const page = await a.get('/alerts');
    assert.match(page.text, /Unknown: no verified report yet/);
    for (let i = 0; i < 11; i++) await share(app, code, { province: 'sevilla', procedure: 'fingerprints', state: 'none' });
    assert.equal((await share(app, code, { province: 'sevilla', procedure: 'fingerprints', state: 'none' })).status, 429);
  } finally { app.close(); }
});

test('partner reports: verified, timestamped, exact office, expiring, alert once', async () => {
  const app = await startApp();
  try {
    const a = await user(app, 'a@example.test');
    const p = await user(app, 'p@example.test');
    const o = await user(app, 'o@example.test');
    const x = await user(app, 'x@example.test');
    await a.post('/alerts', { _csrf: a.csrfToken, province: 'madrid', procedure: 'fingerprints' });
    await p.post('/alerts', { _csrf: p.csrfToken, province: 'madrid', procedure: 'fingerprints' });
    await p.post(`/alerts/${(await app.db.prepare("SELECT a.id FROM alerts a JOIN users u ON u.id=a.user_id WHERE u.email='p@example.test'").get()).id}/pause`, { _csrf: p.csrfToken });
    await o.post('/alerts', { _csrf: o.csrfToken, province: 'madrid', procedure: 'fingerprints', office: 'Aluche' });
    await x.post('/alerts', { _csrf: x.csrfToken, province: 'sevilla', procedure: 'fingerprints' });
    const code = await partner(app);

    assert.equal((await fetch(`${app.base}/api/partner/report`, { method: 'POST' })).status, 401);
    assert.equal((await preport(app, 'pt_' + 'a'.repeat(48), { province: 'madrid', procedure: 'fingerprints', office: 'Aluche', state: 'available' })).status, 401);
    let r = await preport(app, code, { province: 'madrid', procedure: 'fingerprints', state: 'available' });
    assert.equal(r.status, 400, 'exact office required');
    r = await preport(app, code, { province: 'madrid', procedure: 'fingerprints', office: 'Aluche', state: 'available', observedAt: Date.now() - 20 * 60000 });
    assert.equal(r.status, 422, 'old observations refused');

    let page = await a.get('/alerts');
    assert.match(page.text, /Unknown: no verified report yet/);
    r = await preport(app, code, { province: 'madrid', procedure: 'fingerprints', office: 'Comisaría Aluche', state: 'unavailable' });
    assert.equal((await r.json()).notified, 0);
    page = await a.get('/alerts');
    assert.match(page.text, /No appointments seen at \d\d:\d\d/);

    r = await preport(app, code, { province: 'madrid', procedure: 'fingerprints', office: 'Comisaría Aluche', state: 'available', observedAt: new Date().toISOString() });
    assert.deepEqual(await r.json(), { ok: true, notified: 2, verified: true, channel: 'public', covered: true });
    const notes = await alertNotes(app, 'a@example.test');
    assert.equal(notes.length, 1);
    assert.match(notes[0].body, /verified partner saw free appointments at Comisaría Aluche at \d\d:\d\d/);
    assert.match(notes[0].body, /expires at \d\d:\d\d/);
    assert.ok(notes[0].sighting_id && notes[0].feedback_token, 'linked to the observation, with feedback link');
    assert.equal((await alertNotes(app, 'o@example.test')).length, 1, 'office alert matched exact office');
    assert.equal((await alertNotes(app, 'p@example.test')).length, 0, 'paused');
    assert.equal((await alertNotes(app, 'x@example.test')).length, 0, 'other province');
    page = await x.get('/alerts');
    assert.match(page.text, /Not covered yet. The pilot covers Madrid/);

    page = await a.get('/alerts');
    assert.match(page.text, /Appointments seen at \d\d:\d\d \(.+\) by a verified partner\. They may already be gone/);
    await preport(app, code, { province: 'madrid', procedure: 'fingerprints', office: 'Comisaría Aluche', state: 'available' });
    assert.equal((await alertNotes(app, 'a@example.test')).length, 1, 'no repeat within 20 minutes');

    // Expiry: an available report stops counting after 10 minutes.
    await app.db.prepare('UPDATE sightings SET observed_at = observed_at - 660000, expires_at = expires_at - 660000').run();
    page = await a.get('/alerts');
    assert.match(page.text, /Unknown\. Last verified report/);
    assert.doesNotMatch(page.text, /by a verified partner\. They may already be gone/);

    // Feedback from the customer, once.
    const token = notes[0].feedback_token;
    assert.match((await a.get(`/f/${token}`)).text, /Did you get an appointment/);
    await fetch(`${app.base}/api/feedback/${token}`, { method: 'POST', body: new URLSearchParams({ outcome: 'booked' }), redirect: 'manual' });
    await fetch(`${app.base}/api/feedback/${token}`, { method: 'POST', body: new URLSearchParams({ outcome: 'gone' }), redirect: 'manual' });
    assert.equal((await app.db.prepare('SELECT outcome FROM alert_feedback').get()).outcome, 'booked');
    assert.equal((await fetch(`${app.base}/f/nope`)).status, 404);

    await app.db.prepare("UPDATE partners SET status = 'suspended'").run();
    assert.equal((await preport(app, code, { province: 'madrid', procedure: 'fingerprints', office: 'Aluche', state: 'available' })).status, 401, 'suspended partners cannot report');
  } finally { app.close(); }
});

test('pilot metrics: coverage, latency, delivery, outcomes and an honest verdict', async () => {
  const app = await startApp();
  try {
    const { pilotMetrics } = require('../src/pilot-metrics');
    let m = await pilotMetrics(app.db);
    assert.equal(m.verdict, 'insufficient_data');
    assert.equal(m.coverage.knownPct, 0);
    const a = await user(app, 'a@example.test');
    await a.post('/alerts', { _csrf: a.csrfToken, province: 'madrid', procedure: 'fingerprints' });
    const code = await partner(app);
    await preport(app, code, { province: 'madrid', procedure: 'fingerprints', office: 'Aluche', state: 'available' });
    m = await pilotMetrics(app.db);
    assert.equal(m.observations.verified, 1);
    assert.equal(m.notifications.alerts, 1);
    assert.equal(m.partners[0].reports, 1);
    assert.equal(m.verdict, 'insufficient_data', 'one alert is never evidence of viability');
  } finally { app.close(); }
});

test('extension context: suggests the reporter\'s own alert, no personal data', async () => {
  const app = await startApp();
  try {
    const a = await user(app, 'a@example.test');
    await a.post('/alerts', { _csrf: a.csrfToken, province: 'malaga', procedure: 'tie_collection' });
    const code = await extCode(a);
    const r = await fetch(`${app.base}/api/ext/context`, { headers: { authorization: `Bearer ${code}` } });
    const j = await r.json();
    assert.deepEqual(j.suggestion, { province: 'malaga', procedure: 'tie_collection', office: null });
    assert.equal(j.provinces.length, 52);
    assert.ok(!JSON.stringify(j).includes('a@example.test'));
  } finally { app.close(); }
});

test('telegram: one-time link connects the chat; alerts are sent with a button', async () => {
  const realFetch = global.fetch;
  const sent = [];
  process.env.TELEGRAM_BOT_TOKEN = '123:test-token';
  global.fetch = async (url, opts) => {
    const u = String(url);
    if (!u.startsWith('https://api.telegram.org/')) return realFetch(url, opts);
    const method = u.split('/').pop();
    sent.push({ method, body: JSON.parse(opts.body || '{}') });
    const result = method === 'getMe' ? { username: 'AutoCitaTestBot' } : true;
    return new Response(JSON.stringify({ ok: true, result }), { status: 200 });
  };
  const app = await startApp();
  try {
    const a = await user(app, 'a@example.test');
    let r = await a.post('/settings/telegram', { _csrf: a.csrfToken });
    const link = /https:\/\/t\.me\/AutoCitaTestBot\?start=([a-f0-9]{32})/.exec(r.text);
    assert.ok(link, 'deep link shown');
    assert.ok(sent.some((s) => s.method === 'setWebhook' && s.body.secret_token === tg.webhookSecret()));

    const hook = (secret, text) => fetch(`${app.base}/api/telegram/webhook`, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-telegram-bot-api-secret-token': secret },
      body: JSON.stringify({ message: { chat: { id: 555, type: 'private' }, text } }),
    });
    assert.equal((await hook('wrong', `/start ${link[1]}`)).status, 401);
    assert.equal((await hook(tg.webhookSecret(), `/start ${link[1]}`)).status, 200);
    const u = await app.db.prepare("SELECT telegram_chat_id, notify_telegram FROM users WHERE email = 'a@example.test'").get();
    assert.deepEqual(u, { telegram_chat_id: '555', notify_telegram: 1 });
    assert.equal((await app.db.prepare('SELECT COUNT(*) c FROM telegram_links').get()).c, 0, 'link used once');

    await a.post('/alerts', { _csrf: a.csrfToken, province: 'madrid', procedure: 'fingerprints' });
    await preport(app, await partner(app), { province: 'madrid', procedure: 'fingerprints', office: 'Aluche', state: 'available' });
    const msg = sent.filter((s) => s.method === 'sendMessage' && s.body.chat_id === '555').pop();
    assert.match(msg.body.text, /Appointments seen/);
    assert.match(msg.body.reply_markup.inline_keyboard[0][0].url, /\/go\/[a-f0-9]{32}$/);
    const delivered = await alertNotes(app, 'a@example.test');
    assert.deepEqual(delivered.map((n) => n.channel).sort(), ['inapp', 'telegram']);

    r = await a.get('/alerts');
    assert.match(r.text, /Telegram<\/span>\s*<span class="badge green">On/);
    await hook(tg.webhookSecret(), '/stop');
    assert.equal((await app.db.prepare("SELECT telegram_chat_id FROM users WHERE email = 'a@example.test'").get()).telegram_chat_id, null);
  } finally {
    app.close(); global.fetch = realFetch; delete process.env.TELEGRAM_BOT_TOKEN;
  }
});

test('deleting an account removes alerts and anonymises shared reports', async () => {
  const app = await startApp();
  try {
    const a = await user(app, 'a@example.test');
    await a.post('/alerts', { _csrf: a.csrfToken, province: 'madrid', procedure: 'fingerprints' });
    await share(app, await extCode(a), { province: 'madrid', procedure: 'fingerprints', state: 'none' });
    await a.post('/settings/delete-account', { _csrf: a.csrfToken });
    assert.equal((await app.db.prepare('SELECT COUNT(*) c FROM alerts').get()).c, 0);
    assert.equal((await app.db.prepare('SELECT reporter_id FROM sightings').get()).reporter_id, null);
  } finally { app.close(); }
});

test('reserved-for-professionals availability never alerts customers but is shown separately', async () => {
  const app = await startApp();
  try {
    const a = await user(app, 'a@example.test');
    await a.post('/alerts', { _csrf: a.csrfToken, province: 'madrid', procedure: 'fingerprints' });
    const code = await partner(app);
    assert.equal((await preport(app, code, { province: 'madrid', procedure: 'fingerprints', office: 'Aluche', state: 'available', channel: 'quota' })).status, 400);
    const r = await preport(app, code, { province: 'madrid', procedure: 'fingerprints', office: 'Aluche', state: 'available', channel: 'reserved' });
    assert.equal((await r.json()).notified, 0);
    const page = await a.get('/alerts');
    assert.match(page.text, /Professional-reserved appointments seen at \d\d:\d\d/);
    assert.match(page.text, /Unknown: no verified report yet/, 'reserved does not count as public availability');
  } finally { app.close(); }
});

test('delay tracking: opened via /go/ and push confirmed on device', async () => {
  const app = await startApp();
  try {
    const a = await user(app, 'a@example.test');
    await a.post('/alerts', { _csrf: a.csrfToken, province: 'madrid', procedure: 'fingerprints' });
    await preport(app, await partner(app), { province: 'madrid', procedure: 'fingerprints', office: 'Aluche', state: 'available' });
    const n = await app.db.prepare("SELECT * FROM notifications WHERE channel = 'inapp' AND feedback_token IS NOT NULL").get();
    const go = await fetch(`${app.base}/go/${n.feedback_token}`, { redirect: 'manual' });
    assert.equal(go.status, 302);
    assert.equal(go.headers.get('location'), 'https://icp.administracionelectronica.gob.es/icpplus/index.html');
    assert.ok((await app.db.prepare('SELECT opened_ms FROM notifications WHERE id = ?').get(n.id)).opened_ms);
    assert.equal((await fetch(`${app.base}/go/not-a-token`, { redirect: 'manual' })).headers.get('location'), 'https://icp.administracionelectronica.gob.es/icpplus/index.html', 'fixed target, never an open redirect');
    assert.equal((await fetch(`${app.base}/api/push/ack/${n.feedback_token}`, { method: 'POST' })).status, 204);
  } finally { app.close(); }
});

test('channels: real web push encryption round-trip and Brevo email request', async () => {
  const crypto = require('node:crypto');
  const ece = require('http_ece');
  const webpush = require('web-push');
  const realSend = webpush.sendNotification;
  const realFetch = global.fetch;
  process.env.APP_SECRET = 'x'.repeat(40);
  process.env.BREVO_API_KEY = 'test-key'; process.env.EMAIL_FROM = 'alerts@example.test';
  const emails = []; const pushes = [];
  const sub = crypto.createECDH('prime256v1'); sub.generateKeys();
  const authSecret = crypto.randomBytes(16);
  webpush.sendNotification = async (subscription, payload, opts) => {
    const req = webpush.generateRequestDetails(subscription, payload, opts); // real encryption + VAPID signing
    const plain = ece.decrypt(req.body, { version: 'aes128gcm', privateKey: sub, authSecret: authSecret.toString('base64url') });
    pushes.push({ headers: req.headers, data: JSON.parse(plain.toString()) });
    return { statusCode: 201 };
  };
  global.fetch = async (url, opts) => {
    if (String(url).startsWith('https://api.brevo.com/')) { emails.push({ headers: opts.headers, body: JSON.parse(opts.body) }); return new Response('{}', { status: 201 }); }
    return realFetch(url, opts);
  };
  const app = await startApp();
  try {
    const a = await user(app, 'a@example.test');
    await app.db.prepare("INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth) SELECT id, 'https://fcm.googleapis.com/fcm/send/test', ?, ? FROM users WHERE email = 'a@example.test'")
      .run(sub.getPublicKey().toString('base64url'), authSecret.toString('base64url'));
    await app.db.prepare("UPDATE users SET notify_push = 1, notify_email = 1 WHERE email = 'a@example.test'").run();
    await a.post('/alerts', { _csrf: a.csrfToken, province: 'madrid', procedure: 'fingerprints' });
    const settings = await a.get('/settings');
    assert.match(settings.text, /data-key="[A-Za-z0-9_-]{87}"/, 'push key available with no extra setup');
    await preport(app, await partner(app), { province: 'madrid', procedure: 'fingerprints', office: 'Aluche', state: 'available' });

    assert.equal(pushes.length, 1);
    assert.match(pushes[0].data.title, /Appointments seen: Madrid/);
    assert.match(pushes[0].data.ack, /\/api\/push\/ack\/[a-f0-9]{32}$/);
    assert.match(pushes[0].headers.Authorization, /^vapid t=.+, k=/, 'VAPID signed');
    assert.equal(emails.length, 1);
    assert.equal(emails[0].headers['api-key'], 'test-key');
    assert.deepEqual(emails[0].body.to, [{ email: 'a@example.test' }]);
    assert.match(emails[0].body.textContent, /\/go\/[a-f0-9]{32}/);
    const rows = await app.db.prepare('SELECT channel, delivery FROM notifications WHERE alert_id IS NOT NULL ORDER BY channel').all();
    assert.deepEqual(rows.map((r) => `${r.channel}:${r.delivery}`), ['email:sent', 'inapp:sent', 'push:sent']);
  } finally {
    app.close(); webpush.sendNotification = realSend; global.fetch = realFetch;
    delete process.env.APP_SECRET; delete process.env.BREVO_API_KEY; delete process.env.EMAIL_FROM;
  }
});

test('partner applications: validated and stored as pending, no session needed', async () => {
  const app = await startApp();
  try {
    const page = await fetch(`${app.base}/partners`);
    assert.match(await page.text(), /Partner programme/);
    const post = (form) => fetch(`${app.base}/partners/apply`, { method: 'POST', body: new URLSearchParams(form), redirect: 'manual' });
    assert.equal((await post({ name: 'X' })).status, 400);
    const ok = await post({ name: 'Despacho Pérez', kind: 'lawyer', registration: 'ICAM 12345', email: 'p@example.test', province: 'madrid', consent: 'yes' });
    assert.equal(ok.status, 200);
    assert.match(await ok.text(), /We will check your registration/);
    assert.equal((await app.db.prepare("SELECT status FROM partner_applications").get()).status, 'pending');
  } finally { app.close(); }
});
