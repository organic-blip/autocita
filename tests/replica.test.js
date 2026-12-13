// Browser automation against the local replica (Playwright + Chrome).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { createReplica } = require('../replica/server');
const { run, assertLocal } = require('../automation/book-replica');

const chrome = process.env.CHROME_PATH || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => fs.existsSync(p));
if (chrome) process.env.CHROME_PATH = chrome;

async function withReplica(fn) {
  const { app, state } = createReplica();
  const server = app.listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try { return await fn(base, state); } finally { server.close(); }
}
const opts = (base, extra = {}) => ({ base, interval: 3, maxChecks: 3, verification: 'demo-inbox', headed: false, ...extra });

test('refuses non-local hosts', () => {
  assert.throws(() => assertLocal('https://example.gob.es/'), /Refusing/);
  assert.doesNotThrow(() => assertLocal('http://127.0.0.1:4100'));
});

test('replica: full automatic booking with fictional data', { skip: !chrome && 'no Chrome' }, async () => {
  await withReplica(async (base, state) => {
    const r = await run(opts(base));
    assert.equal(r.outcome, 'booked');
    assert.match(r.reference, /^REPLICA-[0-9A-F]{8}$/);
    assert.equal(state.bookings.size, 1);
  });
});

test('replica: waits through "no appointments", then books', { skip: !chrome && 'no Chrome' }, async () => {
  await withReplica(async (base, state) => {
    state.scenario = 'none';
    setTimeout(() => { state.scenario = 'available'; }, 1500);
    const r = await run(opts(base));
    assert.equal(r.outcome, 'booked');
    assert.equal(state.bookings.size, 1);
  });
});

test('replica: human check stops for manual action, never solved', { skip: !chrome && 'no Chrome' }, async () => {
  await withReplica(async (base, state) => {
    state.challenge = true;
    const r = await run(opts(base));
    assert.equal(r.outcome, 'manual_action_required');
    assert.equal(state.bookings.size, 0);
  });
});

test('replica: slot taken at confirmation is not reported as booked', { skip: !chrome && 'no Chrome' }, async () => {
  await withReplica(async (base, state) => {
    state.scenario = 'taken';
    const r = await run(opts(base, { maxChecks: 1 }));
    assert.equal(r.outcome, 'max_checks_reached');
    assert.equal(state.bookings.size, 0);
  });
});
