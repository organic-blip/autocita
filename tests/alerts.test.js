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
    assert.match(r.text, /No reports yet/);
    const b = await user(app, 'b@example.test');
    assert.equal((await b.post(`/alerts/${id}/resume`, { _csrf: b.csrfToken })).status, 404, 'other users cannot touch it');
    await a.post(`/alerts/${id}/resume`, { _csrf: a.csrfToken });
    assert.equal((await app.db.prepare('SELECT status FROM alerts').get()).status, 'active');
  } finally { app.close(); }
});

test('reports: only real shared reports trigger alerts, once, to matching active alerts', async () => {
  const app = await startApp();
  try {
    const a = await user(app, 'a@example.test');
    const p = await user(app, 'p@example.test');
    const o = await user(app, 'o@example.test');
    const reporter = await user(app, 'r@example.test');
    await a.post('/alerts', { _csrf: a.csrfToken, province: 'madrid', procedure: 'fingerprints' });
    await p.post('/alerts', { _csrf: p.csrfToken, province: 'madrid', procedure: 'fingerprints' });
    await p.post(`/alerts/${(await app.db.prepare("SELECT a.id FROM alerts a JOIN users u ON u.id=a.user_id WHERE u.email='p@example.test'").get()).id}/pause`, { _csrf: p.csrfToken });
    await o.post('/alerts', { _csrf: o.csrfToken, province: 'madrid', procedure: 'fingerprints', office: 'Aluche' });
    await reporter.post('/alerts', { _csrf: reporter.csrfToken, province: 'madrid', procedure: 'fingerprints' });
    const code = await extCode(reporter);

    let r = await fetch(`${app.base}/api/ext/sighting`, { method: 'POST' });
    assert.equal(r.status, 401);
    r = await share(app, code, { province: 'madrid', procedure: 'fingerprints', state: 'maybe' });
    assert.equal(r.status, 400);

    r = await share(app, code, { province: 'madrid', procedure: 'fingerprints', state: 'none' });
    assert.deepEqual(await r.json(), { ok: true, notified: 0 });
    let page = await a.get('/alerts');
    assert.match(page.text, /No appointments at last report/);

    r = await share(app, code, { province: 'madrid', procedure: 'fingerprints', office: 'Oficina de Extranjería Madrid centro', state: 'available' });
    assert.equal((await r.json()).notified, 1, 'only the matching active alert');
    const notes = await alertNotes(app, 'a@example.test');
    assert.equal(notes.length, 1);
    assert.match(notes[0].subject, /Appointments reported: Madrid/);
    assert.equal((await alertNotes(app, 'p@example.test')).length, 0, 'paused alert gets nothing');
    assert.equal((await alertNotes(app, 'o@example.test')).length, 0, 'different office gets nothing');
    assert.equal((await alertNotes(app, 'r@example.test')).length, 0, 'reporter is not alerted about own report');

    r = await share(app, code, { province: 'madrid', procedure: 'fingerprints', state: 'available' });
    assert.equal((await r.json()).notified, 1, 'office alert now matches a report without office');
    assert.equal((await alertNotes(app, 'a@example.test')).length, 1, 'no repeat within 20 minutes');

    page = await a.get('/alerts');
    assert.match(page.text, /Appointments reported/);
    assert.match(page.text, /Notification history/);
    page = await a.get('/overview');
    assert.match(page.text, /Appointments reported/);

    for (let i = 0; i < 9; i++) await share(app, code, { province: 'sevilla', procedure: 'fingerprints', state: 'none' });
    r = await share(app, code, { province: 'sevilla', procedure: 'fingerprints', state: 'none' });
    assert.equal(r.status, 429, 'reports are rate limited per person');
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
    const rep = await user(app, 'r@example.test');
    await share(app, await extCode(rep), { province: 'madrid', procedure: 'fingerprints', state: 'available' });
    const msg = sent.filter((s) => s.method === 'sendMessage' && s.body.chat_id === '555').pop();
    assert.match(msg.body.text, /Appointments reported/);
    assert.equal(msg.body.reply_markup.inline_keyboard[0][0].url, 'https://icp.administracionelectronica.gob.es/icpplus/index.html');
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
