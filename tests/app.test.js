// Customer journeys over HTTP.
const test = require('node:test');
const assert = require('node:assert/strict');
const { startApp, client, signUp, createRequest, PROFILE, day } = require('./helpers');

test('sign-up needs terms and a 10+ character password, then opens the guide', async () => {
  const app = await startApp(); const c = client(app.base);
  try {
    let r = await c.post('/register', { email: 'a@example.test', password: 'short' });
    assert.equal(r.status, 400);
    assert.match(r.text, /aria-invalid="true"/);
    r = await c.post('/register', { email: 'a@example.test', password: 'long-enough-1' });
    assert.equal(r.status, 400, 'terms required');
    r = await c.post('/register', { email: 'a@example.test', password: 'long-enough-1', terms: 'yes' });
    assert.equal(r.location, '/welcome');
    r = await c.get('/welcome');
    assert.match(r.text, /0 of 4 steps done/);
    const u = await app.db.prepare('SELECT terms_accepted_at FROM users').get();
    assert.ok(u.terms_accepted_at);
  } finally { app.close(); }
});

test('full assisted journey: profile, guided request, record booking, calendar, attended', async () => {
  const app = await startApp(); const c = client(app.base);
  try {
    const csrf = await signUp(c);
    let r = await c.get('/profile');
    assert.ok(r.text.includes('••••567T'));
    assert.ok(!r.text.includes('X1234567T'), 'full ID never rendered');

    // Wizard: prerequisite is required for fingerprints
    r = await c.post('/requests/new', { _csrf: csrf, step: 1, procedure: 'fingerprints' });
    assert.equal(r.status, 400);
    assert.match(r.text, /approval letter/);
    // Back button keeps values
    r = await c.post('/requests/new', { _csrf: csrf, step: 3, procedure: 'nie', province: 'sevilla', back: '1' });
    assert.match(r.text, /value="sevilla" selected/);
    // Dates in the past are rejected
    r = await c.post('/requests/new', { _csrf: csrf, step: 3, procedure: 'nie', province: 'sevilla', date_from: '2020-01-01', date_to: day(5), time_pref: 'any' });
    assert.equal(r.status, 400);
    // Review needs consent
    r = await c.post('/requests/new', { _csrf: csrf, step: 4, procedure: 'nie', province: 'sevilla', date_from: day(0), date_to: day(5), time_pref: 'any' });
    assert.equal(r.status, 400);

    const id = await createRequest(c, csrf, { province: 'las-palmas' });
    assert.ok(id > 0);
    r = await c.get(`/requests/${id}`);
    assert.match(r.text, /Awaiting booking/);
    assert.match(r.text, /Canary Islands time/);
    assert.match(r.text, /EX-17/, 'procedure checklist shown');
    assert.match(r.text, /icp\.administracionelectronica\.gob\.es/);

    // Duplicate open request for the same procedure is refused
    assert.ok(Number.isNaN(await createRequest(c, csrf, { province: 'madrid' })));

    // Record the booking the customer made
    r = await c.post(`/requests/${id}/booking`, { _csrf: csrf, date: day(10), time: '10:30', office_name: 'Oficina Las Palmas', reference: 'JUST-123' });
    assert.match(r.location, /booking_recorded/);
    r = await c.post(`/requests/${id}/booking`, { _csrf: csrf, date: day(11), time: '10:30', office_name: 'X', reference: 'JUST-999' });
    assert.equal(r.status, 400, 'cannot record twice');
    assert.equal((await app.db.prepare('SELECT COUNT(*) c FROM bookings').get()).c, 1);

    r = await c.get('/overview');
    assert.match(r.text, /Upcoming appointment/);
    assert.match(r.text, /Oficina Las Palmas/);

    r = await c.get(`/requests/${id}/calendar.ics`);
    assert.equal(r.headers.get('content-type'), 'text/calendar; charset=utf-8');
    assert.match(r.text, /DTSTART;TZID=Atlantic\/Canary:\d{8}T103000/);
    assert.match(r.text, /BEGIN:VTIMEZONE\r\nTZID:Atlantic\/Canary/);

    r = await c.post(`/requests/${id}/booking/status`, { _csrf: csrf, status: 'attended' });
    assert.equal((await app.db.prepare('SELECT status FROM requests WHERE id = ?').get(id)).status, 'completed');
    r = await c.get('/requests?tab=past');
    assert.match(r.text, /Completed/);
  } finally { app.close(); }
});

test('dashboard next action follows progress: alert first, no ID needed', async () => {
  const app = await startApp(); const c = client(app.base);
  try {
    await c.post('/register', { email: 'n@example.test', password: 'correct-horse-1', terms: 'yes' });
    let r = await c.get('/overview');
    assert.match(r.text, /Create an availability alert/);
    const csrf = await c.csrf();
    r = await c.post('/alerts', { _csrf: csrf, province: 'madrid', procedure: 'fingerprints' });
    assert.equal(r.status, 302, 'alert created without any applicant profile');
    r = await c.get('/overview');
    assert.match(r.text, /Connect Telegram or another channel/);
    assert.match(r.text, /Fingerprints|fingerprint/i);
  } finally { app.close(); }
});

test('notifications: created on events, unread count, mark all read', async () => {
  const app = await startApp(); const c = client(app.base);
  try {
    const csrf = await signUp(c);
    await createRequest(c, csrf);
    let r = await c.get('/notifications');
    assert.match(r.text, /Request created/);
    assert.match(r.text, /class="count"/);
    await c.post('/notifications/read', { _csrf: csrf });
    r = await c.get('/notifications');
    assert.doesNotMatch(r.text, /class="count"/);
  } finally { app.close(); }
});

test('demo simulator is isolated and clearly labelled', async () => {
  const app = await startApp(); const c = client(app.base);
  try {
    const csrf = await signUp(c);
    let r = await c.post('/demo', { _csrf: csrf, province: 'madrid', procedure: 'nie', offices: 'madrid-1', date_from: day(0), date_to: day(30), time_from: '09:00', time_to: '14:00', demo_scenario: 'available' });
    const demoId = Number(r.location.split('/').pop());
    r = await c.get(`/demo/${demoId}`);
    assert.match(r.text, /Simulation only/);
    assert.match(r.text, /Simulated confirmation \(not real\)/);
    // Demo requests never appear as real appointments
    r = await c.get('/requests');
    assert.doesNotMatch(r.text, new RegExp(`/requests/${demoId}`));
    assert.equal((await c.get(`/requests/${demoId}`)).status, 404);
    r = await c.get('/overview');
    assert.match(r.text, /badge demo/, 'demo activity is tagged');
    assert.match(r.text, /<div class="value">0<\/div>/, 'demo booking not counted as a real appointment');
  } finally { app.close(); }
});

test('Spanish interface works end to end', async () => {
  const app = await startApp(); const c = client(app.base);
  try {
    let r = await c.get('/register?lang=es');
    assert.match(r.text, /Crea tu cuenta/);
    await c.post('/register?lang=es', { email: 'es@example.test', password: 'correct-horse-1', terms: 'yes' });
    r = await c.get('/welcome');
    assert.match(r.text, /<html lang="es">/);
    assert.match(r.text, /Te damos la bienvenida/);
  } finally { app.close(); }
});
