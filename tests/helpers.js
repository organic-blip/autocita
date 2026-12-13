// Shared test helpers: in-memory app + a tiny cookie-keeping HTTP client.
const { openDb } = require('../src/db');
const { createEngine } = require('../src/engine');
const { createApp } = require('../src/app');

async function startApp() {
  const db = await openDb(':memory:');
  const server = createApp({ db, engine: createEngine({ db }) }).listen(0);
  await new Promise((r) => server.once('listening', r));
  return { db, server, base: `http://127.0.0.1:${server.address().port}`, close: () => server.close() };
}

function client(base) {
  let cookie = '';
  const c = {
    async req(method, path, form, headers = {}) {
      const res = await fetch(base + path, {
        method, redirect: 'manual',
        headers: { cookie, ...headers, ...(form ? { 'content-type': 'application/x-www-form-urlencoded' } : {}) },
        body: form ? new URLSearchParams(form).toString() : undefined,
      });
      const set = res.headers.get('set-cookie'); if (set) cookie = set.split(';')[0];
      return { status: res.status, location: res.headers.get('location'), text: await res.text(), headers: res.headers };
    },
    get: (p) => c.req('GET', p),
    post: (p, form) => c.req('POST', p, form),
    async csrf() { return /name="_csrf" value="([a-f0-9]+)"/.exec((await c.get('/settings')).text)[1]; },
    get cookie() { return cookie; },
  };
  return c;
}

const PROFILE = { full_name: 'Ana Demo Ejemplo', doc_type: 'NIE', doc_number: 'X1234567T', nationality: 'Testland', contact_email: 'ana@example.test', phone: '+34 600 000 000' };
const day = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);

async function signUp(c, email = 'ana@example.test') {
  await c.post('/register', { email, password: 'correct-horse-1', terms: 'yes' });
  const csrf = await c.csrf();
  await c.post('/profile', { _csrf: csrf, ...PROFILE });
  return csrf;
}

async function createRequest(c, csrf, extra = {}) {
  const v = { _csrf: csrf, procedure: 'fingerprints', prereq: 'yes', province: 'madrid', date_from: day(0), date_to: day(30), time_pref: 'any', ...extra };
  for (const step of [1, 2, 3]) await c.post('/requests/new', { ...v, step });
  const r = await c.post('/requests/new', { ...v, step: 4, consent: 'yes' });
  return Number(/\/requests\/(\d+)/.exec(r.location || '')?.[1]);
}

module.exports = { startApp, client, signUp, createRequest, PROFILE, day };
