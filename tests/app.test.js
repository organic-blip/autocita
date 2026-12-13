// End-to-end over HTTP: register -> profile -> request -> worker books -> confirmation shown.
const test = require('node:test');
const assert = require('node:assert/strict');
const { openDb } = require('../src/db');
const { createEngine } = require('../src/engine');
const { createApp } = require('../src/app');

function client(base) {
  let cookie = '';
  return {
    async req(method, path, form) {
      const res = await fetch(base + path, {
        method, redirect: 'manual',
        headers: { cookie, ...(form ? { 'content-type': 'application/x-www-form-urlencoded' } : {}) },
        body: form ? new URLSearchParams(form).toString() : undefined,
      });
      const set = res.headers.get('set-cookie');
      if (set) cookie = set.split(';')[0];
      return { status: res.status, location: res.headers.get('location'), text: await res.text() };
    },
    csrf(html) { return /name="_csrf" value="([a-f0-9]+)"/.exec(html)?.[1]; },
  };
}

test('full user journey to a demo confirmation', async () => {
  const db = await openDb(':memory:');
  const engine = createEngine({ db, intervalSec: 1 });
  const server = createApp({ db, engine }).listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  const c = client(base);
  try {
    let r = await c.req('POST', '/register', { email: 'demo@example.test', password: 'demo-password' });
    assert.equal(r.location, '/profile');

    r = await c.req('GET', '/profile');
    let csrf = c.csrf(r.text);
    assert.ok(csrf);

    // CSRF protection
    r = await c.req('POST', '/profile', { full_name: 'Ana Demo' });
    assert.equal(r.status, 403);

    r = await c.req('POST', '/profile', { _csrf: csrf, full_name: 'Ana Demo', doc_type: 'NIE', doc_number: 'X1234567T',
      nationality: 'Testland', contact_email: 'ana@example.test', phone: '+34 600 000 000' });
    assert.equal(r.location, '/profile?ok=saved');
    r = await c.req('GET', '/profile');
    assert.ok(r.text.includes('••••567T'));
    assert.ok(!r.text.includes('X1234567T'), 'full ID number must never be rendered');
    const stored = (await db.prepare('SELECT doc_number_enc FROM profiles').get()).doc_number_enc;
    assert.ok(!stored.includes('X1234567T'), 'ID must be encrypted at rest');

    const today = new Date().toISOString().slice(0, 10);
    const later = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
    const form = { _csrf: csrf, province: 'madrid', procedure: 'fingerprints', offices: 'madrid-1',
      date_from: today, date_to: later, time_from: '09:00', time_to: '14:00', demo_scenario: 'available' };

    r = await c.req('POST', '/requests/new', form); // no consent
    assert.equal(r.status, 400);

    r = await c.req('POST', '/requests/new', { ...form, consent: 'yes' });
    assert.match(r.location, /^\/requests\/\d+$/);
    const id = r.location.split('/').pop();

    r = await c.req('POST', '/requests/new', { ...form, consent: 'yes' }); // duplicate active request
    assert.equal(r.status, 400);

    await engine.tick(); // background worker run

    r = await c.req('GET', `/requests/${id}`);
    assert.ok(r.text.includes('Appointment confirmation'));
    assert.ok(r.text.includes('DEMONSTRATION'));
    assert.match(r.text, /DEMO-\d{8}/);

    r = await c.req('GET', '/overview');
    assert.ok(r.text.includes('Appointment booked (demo)'));

    // Another user cannot see this request
    const other = client(base);
    await other.req('POST', '/register', { email: 'other@example.test', password: 'other-password' });
    r = await other.req('GET', `/requests/${id}`);
    assert.equal(r.status, 404);

    // Delete personal information
    r = await c.req('POST', '/settings/delete-personal', { _csrf: csrf });
    assert.equal(r.location, '/settings?ok=deleted');
    assert.equal((await db.prepare('SELECT COUNT(*) c FROM profiles').get()).c, 0);
    assert.equal((await db.prepare('SELECT COUNT(*) c FROM bookings').get()).c, 0);

    // Registering again with a stale login cookie must not hit the CSRF check
    r = await c.req('POST', '/register', { email: 'second@example.test', password: 'second-password' });
    assert.equal(r.location, '/profile');
  } finally {
    server.close();
  }
});
