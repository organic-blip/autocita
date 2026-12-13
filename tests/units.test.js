// Unit tests: time zones, calendar files, encryption keys, reminders.
const test = require('node:test');
const assert = require('node:assert/strict');
const { zonedToUtc, ics, relative } = require('../src/time');
const { openDb } = require('../src/db');
const { runReminders } = require('../src/reminders');

test('zonedToUtc handles Madrid, Canary Islands and daylight saving', () => {
  assert.equal(new Date(zonedToUtc('2026-12-20', '10:00', 'Europe/Madrid')).toISOString(), '2026-12-20T09:00:00.000Z');
  assert.equal(new Date(zonedToUtc('2026-07-01', '10:00', 'Europe/Madrid')).toISOString(), '2026-07-01T08:00:00.000Z');
  assert.equal(new Date(zonedToUtc('2026-12-20', '10:00', 'Atlantic/Canary')).toISOString(), '2026-12-20T10:00:00.000Z');
  assert.equal(new Date(zonedToUtc('2026-07-01', '10:00', 'Atlantic/Canary')).toISOString(), '2026-07-01T09:00:00.000Z');
  assert.equal(new Date(zonedToUtc('2027-03-28', '12:00', 'Europe/Madrid')).toISOString(), '2027-03-28T10:00:00.000Z'); // DST day
});

test('ics: valid structure, escaped text, folded lines', () => {
  const out = ics({ uid: 'u1', date: '2026-12-20', time: '09:30', tz: 'Europe/Madrid', summary: 'Huellas; TIE, Madrid', location: 'Calle X, 1', description: 'Line 1\nLine 2 '.repeat(10) });
  assert.match(out, /^BEGIN:VCALENDAR\r\n/);
  assert.match(out, /DTSTART;TZID=Europe\/Madrid:20261220T093000/);
  assert.match(out, /DTEND;TZID=Europe\/Madrid:20261220T100000/);
  assert.match(out, /SUMMARY:Huellas\; TIE\\, Madrid/);
  for (const line of out.split('\r\n')) assert.ok(Buffer.byteLength(line) <= 75, 'line folded');
});

test('relative time is localised', () => {
  const now = Date.parse('2026-12-13T12:00:00Z');
  assert.equal(relative('2026-12-13 11:00:00', 'en', now), '1 hour ago');
  assert.equal(relative('2026-12-13 11:00:00', 'es', now), 'hace 1 hora');
});

test('encryption: APP_SECRET values use s1 prefix; legacy values still readable', () => {
  const load = () => { delete require.cache[require.resolve('../src/security')]; return require('../src/security'); };
  const saved = process.env.APP_SECRET;
  try {
    delete process.env.APP_SECRET;
    let sec = load();
    const legacy = sec.encrypt('X1234567T');
    assert.ok(!legacy.startsWith('s1:'));
    process.env.APP_SECRET = 'a'.repeat(40);
    sec = load();
    assert.equal(sec.decrypt(legacy), 'X1234567T', 'old data still readable');
    assert.ok(sec.needsReencrypt(legacy));
    const modern = sec.encrypt('X1234567T');
    assert.ok(modern.startsWith('s1:'));
    assert.equal(sec.decrypt(modern), 'X1234567T');
    assert.ok(!sec.needsReencrypt(modern));
    assert.throws(() => sec.decrypt(modern.slice(0, -4) + 'AAAA'), 'tampering detected');
  } finally {
    if (saved === undefined) delete process.env.APP_SECRET; else process.env.APP_SECRET = saved;
    load();
  }
});

test('reminders: 3-day and 1-day reminders are sent once, never for past or demo bookings', async () => {
  const db = await openDb(':memory:');
  const uid = (await db.prepare("INSERT INTO users (email, password_hash) VALUES ('r@example.test','x')").run()).lastInsertRowid;
  const mk = async (mode, date) => {
    const rid = (await db.prepare(`INSERT INTO requests (user_id, mode, province, procedure, offices, date_from, date_to, time_from, time_to, status, consent_at)
      VALUES (?, ?, 'madrid', 'fingerprints', '[]', '2026-01-01', '2026-12-31', '08:00', '20:00', 'booked', datetime('now'))`).run(uid, mode)).lastInsertRowid;
    await db.prepare("INSERT INTO bookings (request_id, reference, office_id, office_name, date, time, timezone, source, status) VALUES (?, 'R1', '', 'Oficina', ?, '10:00', 'Europe/Madrid', 'customer', 'confirmed')").run(rid, date);
  };
  await mk('assisted', '2026-12-20');
  await mk('demo', '2026-12-20');
  await mk('assisted', '2026-12-01'); // past
  const at = (iso) => Date.parse(iso);
  assert.equal(await runReminders(db, { now: at('2026-12-10T09:00:00Z') }), 0, 'too early');
  assert.equal(await runReminders(db, { now: at('2026-12-17T10:00:00Z') }), 1, '3-day reminder');
  assert.equal(await runReminders(db, { now: at('2026-12-17T11:00:00Z') }), 0, 'not twice');
  assert.equal(await runReminders(db, { now: at('2026-12-19T10:00:00Z') }), 1, '1-day reminder');
  assert.equal(await runReminders(db, { now: at('2026-12-19T12:00:00Z') }), 0);
  const types = (await db.prepare("SELECT type FROM notifications WHERE channel = 'inapp' ORDER BY id").all()).map((n) => n.type);
  assert.deepEqual(types, ['reminder_3d', 'reminder_1d']);
});

test('migrations are additive and idempotent on an existing database', async () => {
  const fs = require('node:fs'); const os = require('node:os'); const path = require('node:path');
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ac-')), 'db.sqlite');
  const first = await openDb(`file:${file}`);
  await first.prepare("INSERT INTO users (email, password_hash) VALUES ('m@example.test','x')").run();
  first.close();
  const second = await openDb(`file:${file}`); // runs migrations again
  assert.equal((await second.prepare('SELECT COUNT(*) c FROM users').get()).c, 1, 'data kept');
  const cols = (await second.prepare('PRAGMA table_info(bookings)').all()).map((c) => c.name);
  for (const c of ['source', 'timezone', 'status', 'reminder_3d_at', 'reminder_1d_at']) assert.ok(cols.includes(c), c);
  second.close();
});

test('translations: Spanish has every English key, with the same placeholders', () => {
  const { DICTS } = require('../src/i18n');
  for (const [k, v] of Object.entries(DICTS.en)) {
    assert.ok(k in DICTS.es, `es missing ${k}`);
    const ph = (s) => (s.match(/\{\w+\}/g) || []).sort().join();
    assert.equal(ph(DICTS.es[k]), ph(v), `placeholders differ for ${k}`);
  }
});
