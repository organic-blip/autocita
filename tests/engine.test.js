const test = require('node:test');
const assert = require('node:assert/strict');
const { openDb } = require('../src/db');
const { createEngine } = require('../src/engine');
const { DemoProvider } = require('../src/providers/demo');
const { encrypt } = require('../src/security');

const day = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);

async function setup(scenario, { rng, provider } = {}) {
  const db = await openDb(':memory:');
  const uid = (await db.prepare("INSERT INTO users (email, password_hash) VALUES ('a@test.dev','x')").run()).lastInsertRowid;
  await db.prepare(`INSERT INTO profiles (user_id, full_name, doc_type, doc_number_enc, doc_last4, nationality, contact_email, phone)
    VALUES (?, 'Ana Demo', 'NIE', ?, '000T', 'Testland', 'ana@test.dev', '+34600000000')`).run(uid, encrypt('X0000000T'));
  const rid = (await db.prepare(`INSERT INTO requests (user_id, province, procedure, offices, date_from, date_to, time_from, time_to,
    demo_scenario, status, consent_at) VALUES (?, 'madrid', 'fingerprints', '["madrid-1","madrid-2"]', ?, ?, '09:00', '14:00', ?, 'monitoring', datetime('now'))`)
    .run(uid, day(0), day(30), scenario)).lastInsertRowid;
  const prov = provider || new DemoProvider(db, rng ? { rng } : {});
  const engine = createEngine({ db, providerFactory: () => prov, intervalSec: 1 });
  const req = () => db.prepare('SELECT * FROM requests WHERE id = ?').get(rid);
  const events = async () => (await db.prepare('SELECT type FROM events WHERE request_id = ? ORDER BY id').all(rid)).map((e) => e.type);
  const bookings = () => db.prepare('SELECT * FROM bookings WHERE request_id = ?').all(rid);
  const notes = async () => (await db.prepare("SELECT type FROM notifications WHERE user_id = ? AND channel = 'inapp'").all(uid)).map((n) => n.type);
  return { db, uid, rid, engine, req, events, bookings, notes, prov };
}

test('no availability keeps monitoring and books nothing', async () => {
  const s = await setup('none');
  assert.equal(await s.engine.checkRequest(s.rid), 'none');
  assert.equal((await s.req()).status, 'monitoring');
  assert.equal((await s.bookings()).length, 0);
  assert.deepEqual((await s.events()), ['no_slots']);
});

test('available slot is booked, validated, notified, and monitoring stops', async () => {
  const s = await setup('available');
  assert.equal(await s.engine.checkRequest(s.rid), 'booked');
  assert.equal((await s.req()).status, 'booked');
  const [b] = (await s.bookings());
  assert.match(b.reference, /^DEMO-\d{8}$/);
  assert.equal(b.is_demo, 1);
  assert.ok(b.date >= day(0) && b.date <= day(30));
  assert.ok(['madrid-1', 'madrid-2'].includes(b.office_id));
  assert.deepEqual((await s.events()), ['detected', 'booking_attempt', 'booked', 'stopped']);
  assert.deepEqual((await s.notes()), ['available', 'booked']);
  // Further checks do nothing
  assert.equal(await s.engine.checkRequest(s.rid), 'skipped');
  await s.engine.tick();
  assert.equal((await s.bookings()).length, 1);
});

test('notifications never contain the identification number', async () => {
  const s = await setup('available');
  await s.engine.checkRequest(s.rid);
  const all = await s.db.prepare('SELECT subject, body FROM notifications').all();
  for (const n of all) assert.ok(!(n.subject + n.body).includes('X0000000T'));
});

test('slot taken returns to monitoring', async () => {
  const s = await setup('slot_taken');
  assert.equal(await s.engine.checkRequest(s.rid), 'slot_taken');
  assert.equal((await s.req()).status, 'monitoring');
  assert.equal((await s.bookings()).length, 0);
  assert.ok((await s.events()).includes('slot_taken'));
});

test('booking failure notifies and returns to monitoring', async () => {
  const s = await setup('booking_fails');
  assert.equal(await s.engine.checkRequest(s.rid), 'failed');
  assert.equal((await s.req()).status, 'monitoring');
  assert.ok((await s.notes()).includes('failed'));
});

test('verification required stops and asks the user', async () => {
  const s = await setup('verification');
  assert.equal(await s.engine.checkRequest(s.rid), 'action_required');
  assert.equal((await s.req()).status, 'action_required');
  assert.equal((await s.bookings()).length, 0);
  assert.ok((await s.notes()).includes('verification'));
});

test('service down backs off, then pauses after max errors', async () => {
  const s = await setup('service_down');
  for (let i = 1; i <= 4; i++) {
    assert.equal(await s.engine.checkRequest(s.rid), 'retry');
    assert.equal((await s.req()).error_count, i);
  }
  assert.ok((await s.req()).next_check_at > Date.now());
  assert.equal(await s.engine.checkRequest(s.rid), 'paused');
  assert.equal((await s.req()).status, 'paused');
  assert.ok((await s.notes()).includes('paused'));
  assert.ok(await s.engine.resume(s.rid));
  assert.equal((await s.req()).error_count, 0);
});

test('concurrent checks produce exactly one booking', async () => {
  const s = await setup('available');
  const results = await Promise.all([s.engine.checkRequest(s.rid), s.engine.checkRequest(s.rid), s.engine.checkRequest(s.rid)]);
  assert.equal(results.filter((r) => r === 'booked').length, 1);
  assert.equal((await s.bookings()).length, 1);
  assert.equal((await s.db.prepare('SELECT COUNT(*) c FROM demo_provider_bookings').get()).c, 1);
});

test('slots outside preferences are not booked', async () => {
  const s = await setup('available');
  await s.db.prepare("UPDATE requests SET offices = '[\"madrid-3\"]' WHERE id = ?").run(s.rid);
  // Provider offers madrid-1/2 only via a custom stub
  s.prov.checkAvailability = async () => ({ slots: [{ officeId: 'madrid-1', date: day(1), time: '10:00' }] });
  assert.equal(await s.engine.checkRequest(s.rid), 'no_match');
  assert.equal((await s.bookings()).length, 0);
});

test('invalid confirmation is not shown as booked', async () => {
  const s = await setup('available');
  s.prov.getBooking = async () => null; // provider cannot confirm the reference
  assert.equal(await s.engine.checkRequest(s.rid), 'invalid');
  assert.equal((await s.req()).status, 'monitoring');
  assert.equal((await s.bookings()).length, 0);
});

test('restart recovery: confirmed on provider -> booked; not confirmed -> monitoring', async () => {
  const s = await setup('available');
  // Simulate crash after provider booked but before we recorded it
  await s.db.prepare("UPDATE requests SET status = 'booking', attempt = 1 WHERE id = ?").run(s.rid);
  await s.prov.book({ slot: { officeId: 'madrid-1', date: day(2), time: '10:00' }, idempotencyKey: `req-${s.rid}-attempt-1`, scenario: 'available' });
  await s.engine.recover();
  assert.equal((await s.req()).status, 'booked');
  assert.equal((await s.bookings()).length, 1);

  const s2 = await setup('available');
  await s2.db.prepare("UPDATE requests SET status = 'booking', attempt = 1 WHERE id = ?").run(s2.rid);
  await s2.engine.recover();
  assert.equal((await s2.req()).status, 'monitoring');
  assert.equal((await s2.bookings()).length, 0);
});

test('pause, resume and cancel controls', async () => {
  const s = await setup('available');
  assert.ok(await s.engine.pause(s.rid));
  assert.equal(await s.engine.checkRequest(s.rid), 'skipped');
  assert.ok(await s.engine.resume(s.rid));
  assert.ok(await s.engine.cancel(s.rid));
  assert.equal(await s.engine.checkRequest(s.rid), 'skipped');
  assert.equal((await s.bookings()).length, 0);
  assert.ok((await s.events()).includes('cancelled'));
});

test('authorised provider stays disabled', () => {
  const { getProvider } = require('../src/providers');
  assert.throws(() => getProvider('authorised', null), /disabled/);
});
