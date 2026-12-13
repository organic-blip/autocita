// Security and privacy behaviour.
const test = require('node:test');
const assert = require('node:assert/strict');
const { startApp, client, signUp, createRequest, day } = require('./helpers');
const sec = require('../src/security');

test('sessions: token stored hashed, cookie HttpOnly, sign out works', async () => {
  const app = await startApp(); const c = client(app.base);
  try {
    const r = await c.post('/register', { email: 's@example.test', password: 'correct-horse-1', terms: 'yes' });
    assert.match(r.headers.get('set-cookie'), /HttpOnly; SameSite=Lax/);
    const raw = c.cookie.split('=')[1];
    const row = await app.db.prepare('SELECT token FROM sessions').get();
    assert.notEqual(row.token, raw, 'raw session token is never stored');
    assert.equal(row.token, sec.sha256(raw));
    const csrf = await c.csrf();
    await c.post('/logout', { _csrf: csrf });
    assert.equal((await c.get('/overview')).location, '/login');
  } finally { app.close(); }
});

test('security headers are set', async () => {
  const app = await startApp(); const c = client(app.base);
  try {
    const r = await c.get('/login');
    assert.match(r.headers.get('content-security-policy'), /default-src 'self'.*frame-ancestors 'none'/);
    assert.equal(r.headers.get('x-frame-options'), 'DENY');
    assert.match(r.headers.get('permissions-policy'), /camera=\(\)/);
    assert.equal(r.headers.get('x-powered-by'), null);
  } finally { app.close(); }
});

test('CSRF: posts without a valid token are refused', async () => {
  const app = await startApp(); const c = client(app.base);
  try {
    await c.post('/register', { email: 'c@example.test', password: 'correct-horse-1', terms: 'yes' });
    assert.equal((await c.post('/settings/delete-account', {})).status, 403);
    assert.equal((await c.post('/settings/delete-account', { _csrf: 'wrong' })).status, 403);
    assert.equal((await app.db.prepare('SELECT COUNT(*) c FROM users').get()).c, 1);
  } finally { app.close(); }
});

test('login throttling is stored in the database (works across instances)', async () => {
  const app = await startApp(); const c = client(app.base);
  try {
    await c.post('/register', { email: 't@example.test', password: 'correct-horse-1', terms: 'yes' });
    const other = client(app.base);
    let last;
    for (let i = 0; i < 9; i++) last = await other.post('/login', { email: 't@example.test', password: 'wrong-password' });
    assert.equal(last.status, 429);
    assert.match(last.text, /Too many attempts/);
    assert.ok((await app.db.prepare("SELECT COUNT(*) c FROM rate_limits WHERE key LIKE 'login:%'").get()).c > 0);
  } finally { app.close(); }
});

test('password change requires current password and signs out other devices', async () => {
  const app = await startApp(); const a = client(app.base); const b = client(app.base);
  try {
    await a.post('/register', { email: 'p@example.test', password: 'correct-horse-1', terms: 'yes' });
    await b.post('/login', { email: 'p@example.test', password: 'correct-horse-1' });
    assert.equal((await b.get('/overview')).status, 200);
    const csrf = await a.csrf();
    assert.equal((await a.post('/settings/password', { _csrf: csrf, current_password: 'nope', new_password: 'new-password-1' })).status, 400);
    const r = await a.post('/settings/password', { _csrf: csrf, current_password: 'correct-horse-1', new_password: 'new-password-1' });
    assert.match(r.location, /password_changed/);
    assert.equal((await b.get('/overview')).location, '/login', 'other device signed out');
    assert.equal((await a.get('/overview')).status, 200, 'this device stays signed in');
    const fresh = client(app.base);
    assert.equal((await fresh.post('/login', { email: 'p@example.test', password: 'new-password-1' })).location, '/overview');
  } finally { app.close(); }
});

test('account isolation: other users cannot see requests or calendar files', async () => {
  const app = await startApp(); const a = client(app.base); const b = client(app.base);
  try {
    const csrf = await signUp(a, 'a@example.test');
    const id = await createRequest(a, csrf);
    await a.post(`/requests/${id}/booking`, { _csrf: csrf, date: day(5), time: '09:00', office_name: 'Oficina', reference: 'REF-1' });
    const csrfB = await signUp(b, 'b@example.test');
    assert.equal((await b.get(`/requests/${id}`)).status, 404);
    assert.equal((await b.get(`/requests/${id}/calendar.ics`)).status, 404);
    assert.equal((await b.post(`/requests/${id}/cancel`, { _csrf: csrfB })).status, 404);
    assert.equal((await b.post(`/requests/${id}/booking/status`, { _csrf: csrfB, status: 'cancelled' })).status, 404);
  } finally { app.close(); }
});

test('extension codes: hashed, expire, revoke from app and from extension', async () => {
  const app = await startApp(); const c = client(app.base);
  try {
    const csrf = await signUp(c);
    const page = await c.post('/settings/extension', { _csrf: csrf });
    assert.equal(page.headers.get('cache-control'), 'no-store');
    const code = /(ac_[a-f0-9]{48})/.exec(page.text)[1];
    assert.ok(!(await c.get('/settings')).text.includes(code), 'shown only once');
    const auth = { Authorization: `Bearer ${code}` };
    let r = await fetch(`${app.base}/api/ext/profile`, { headers: auth });
    assert.equal(r.status, 200);
    assert.equal((await r.json()).docNumber, 'X1234567T');
    // Expiry
    await app.db.prepare('UPDATE extension_tokens SET expires_at = ?').run(Date.now() - 1000);
    r = await fetch(`${app.base}/api/ext/profile`, { headers: auth });
    assert.equal(r.status, 401);
    assert.equal((await r.json()).error, 'expired_code');
    // Disconnect from the extension revokes on the server
    const page2 = await c.post('/settings/extension', { _csrf: csrf });
    const code2 = /(ac_[a-f0-9]{48})/.exec(page2.text)[1];
    r = await fetch(`${app.base}/api/ext/disconnect`, { method: 'POST', headers: { Authorization: `Bearer ${code2}` } });
    assert.equal(r.status, 200);
    r = await fetch(`${app.base}/api/ext/profile`, { headers: { Authorization: `Bearer ${code2}` } });
    assert.equal(r.status, 401);
    assert.equal((await fetch(`${app.base}/api/ext/profile`)).status, 401);
  } finally { app.close(); }
});

test('delete personal information and delete account remove everything', async () => {
  const app = await startApp(); const c = client(app.base);
  try {
    const csrf = await signUp(c);
    const id = await createRequest(c, csrf);
    await c.post(`/requests/${id}/booking`, { _csrf: csrf, date: day(5), time: '09:00', office_name: 'Oficina', reference: 'REF-1' });
    await c.post('/settings/extension', { _csrf: csrf });
    await c.post('/settings/delete-personal', { _csrf: csrf });
    for (const tbl of ['profiles', 'requests', 'bookings', 'events', 'notifications', 'extension_tokens']) {
      assert.equal((await app.db.prepare(`SELECT COUNT(*) c FROM ${tbl}`).get()).c, 0, tbl);
    }
    await c.post('/settings/delete-account', { _csrf: csrf });
    assert.equal((await app.db.prepare('SELECT COUNT(*) c FROM users').get()).c, 0);
    assert.equal((await app.db.prepare('SELECT COUNT(*) c FROM sessions').get()).c, 0);
  } finally { app.close(); }
});

test('cron endpoint refuses unauthenticated calls', async () => {
  const app = await startApp();
  try {
    assert.equal((await fetch(`${app.base}/api/cron`)).status, 401);
  } finally { app.close(); }
});
