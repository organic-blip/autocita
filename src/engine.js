// Appointment workflow engine: scheduled checks, matching, booking,
// confirmation validation, retries, pause/resume, restart recovery.
// Works both as a long-running worker (local) and per-request/cron (Vercel).
const { getProvider } = require('./providers');
const { findOffice, findProcedure, findProvince } = require('./catalog');
const { notify } = require('./notify');
const { decrypt } = require('./security');

const ACTIVE = ['monitoring', 'paused', 'booking'];

function createEngine({
  db,
  providerFactory = (name) => getProvider(name, db),
  intervalSec = Number(process.env.CHECK_INTERVAL_SEC || 30),
  maxErrors = 5,
  now = () => Date.now(),
} = {}) {
  const log = (userId, requestId, type, detail = null) =>
    db.prepare('INSERT INTO events (user_id, request_id, type, detail) VALUES (?,?,?,?)').run(userId, requestId, type, detail);
  const get = (id) => db.prepare('SELECT * FROM requests WHERE id = ?').get(id);
  const schedule = (id, delaySec) =>
    db.prepare('UPDATE requests SET next_check_at = ? WHERE id = ?').run(now() + delaySec * 1000, id);
  const setStatus = (id, status) => db.prepare('UPDATE requests SET status = ? WHERE id = ?').run(status, id);
  const keyFor = (req) => `req-${req.id}-attempt-${req.attempt}`;

  function matches(slot, req) {
    const offices = JSON.parse(req.offices);
    return offices.includes(slot.officeId)
      && slot.date >= req.date_from && slot.date <= req.date_to
      && slot.time >= req.time_from && slot.time <= req.time_to;
  }

  async function vars(req, booking) {
    const lang = (await db.prepare('SELECT language FROM users WHERE id = ?').get(req.user_id))?.language || 'en';
    const proc = findProcedure(req.procedure);
    const office = booking && findOffice(booking.officeId);
    return {
      procedure: proc ? proc[lang] || proc.en : req.procedure,
      province: findProvince(req.province)?.name || req.province,
      date: booking?.date, time: booking?.time, office: office?.name, reference: booking?.reference,
    };
  }

  // Validate the confirmation against the provider, then record it once.
  async function finalise(req, provider, result) {
    const remote = await provider.getBooking(result.reference);
    const ok = remote
      && remote.officeId === result.slot.officeId && remote.date === result.slot.date && remote.time === result.slot.time
      && matches(remote, req);
    if (!ok) {
      await log(req.user_id, req.id, 'invalid_confirmation');
      await setStatus(req.id, 'monitoring');
      await schedule(req.id, intervalSec);
      return 'invalid';
    }
    // Only the worker that moves booking -> booked records the booking.
    const won = (await db.prepare("UPDATE requests SET status = 'booked' WHERE id = ? AND status = 'booking'").run(req.id)).changes === 1;
    if (won) {
      await db.prepare('INSERT OR IGNORE INTO bookings (request_id, reference, office_id, date, time, is_demo) VALUES (?,?,?,?,?,?)')
        .run(req.id, remote.reference, remote.officeId, remote.date, remote.time, provider.isDemo ? 1 : 0);
      await log(req.user_id, req.id, 'booked', remote.reference);
      await log(req.user_id, req.id, 'stopped');
      await notify(db, req.user_id, 'booked', await vars(req, remote), { isDemo: provider.isDemo });
    }
    return 'booked';
  }

  async function handleError(req) {
    const errors = req.error_count + 1;
    await db.prepare('UPDATE requests SET error_count = ? WHERE id = ?').run(errors, req.id);
    await log(req.user_id, req.id, 'service_down');
    if (errors >= maxErrors) {
      await setStatus(req.id, 'paused');
      await log(req.user_id, req.id, 'paused');
      await notify(db, req.user_id, 'paused', {}, { isDemo: req.provider === 'demo' });
      return 'paused';
    }
    await schedule(req.id, Math.min(intervalSec * 2 ** errors, 1800)); // exponential backoff, max 30 min
    return 'retry';
  }

  async function checkRequest(id) {
    let req = await get(id);
    if (!req || req.status !== 'monitoring') return 'skipped';
    await db.prepare('UPDATE requests SET last_check_at = ? WHERE id = ?').run(now(), id);
    const provider = providerFactory(req.provider);

    let slots;
    try {
      ({ slots } = await provider.checkAvailability({
        province: req.province, procedure: req.procedure, offices: JSON.parse(req.offices),
        dateFrom: req.date_from, dateTo: req.date_to, scenario: req.demo_scenario,
      }));
    } catch (e) {
      return handleError(await get(id));
    }
    await db.prepare('UPDATE requests SET error_count = 0 WHERE id = ?').run(id);

    if (!slots.length) { await log(req.user_id, id, 'no_slots'); await schedule(id, intervalSec); return 'none'; }
    const eligible = slots.filter((s) => matches(s, req))
      .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    if (!eligible.length) { await log(req.user_id, id, 'slots_no_match'); await schedule(id, intervalSec); return 'no_match'; }

    const slot = eligible[0];
    // Atomic claim: only one worker can move monitoring -> booking.
    const claimed = (await db.prepare(
      "UPDATE requests SET status = 'booking', attempt = attempt + 1 WHERE id = ? AND status = 'monitoring'"
    ).run(id)).changes === 1;
    if (!claimed) return 'skipped';
    req = await get(id);
    await log(req.user_id, id, 'detected', `${slot.date} ${slot.time}`);
    await notify(db, req.user_id, 'available', await vars(req), { isDemo: provider.isDemo });
    await log(req.user_id, id, 'booking_attempt');

    const profile = await db.prepare('SELECT * FROM profiles WHERE user_id = ?').get(req.user_id);
    if (!profile) { await setStatus(id, 'action_required'); await log(req.user_id, id, 'verification'); return 'action_required'; }
    const applicant = {
      fullName: profile.full_name, docType: profile.doc_type, docNumber: decrypt(profile.doc_number_enc),
      nationality: profile.nationality, email: profile.contact_email, phone: profile.phone,
    };

    let result;
    try {
      result = await provider.book({ slot, applicant, idempotencyKey: keyFor(req), scenario: req.demo_scenario });
    } catch (e) {
      // The request may have reached the provider. Check before treating it as failed.
      const existing = await provider.findByIdempotencyKey(keyFor(req));
      result = existing ? { status: 'confirmed', reference: existing.reference, slot: existing } : { status: 'failed' };
    }

    if (result.status === 'confirmed') return finalise(req, provider, result);

    if (result.status === 'verification_required') {
      await setStatus(id, 'action_required');
      await log(req.user_id, id, 'verification');
      await log(req.user_id, id, 'stopped');
      await notify(db, req.user_id, 'verification', {}, { isDemo: provider.isDemo });
      return 'action_required';
    }
    if (result.status === 'slot_taken') await log(req.user_id, id, 'slot_taken');
    else { await log(req.user_id, id, 'booking_failed'); await notify(db, req.user_id, 'failed', {}, { isDemo: provider.isDemo }); }
    // Return to monitoring unless the user paused/cancelled meanwhile.
    await db.prepare("UPDATE requests SET status = 'monitoring' WHERE id = ? AND status = 'booking'").run(id);
    await schedule(id, intervalSec);
    return result.status;
  }

  // A request stuck in 'booking' (crash, timeout) is reconciled with the provider.
  // staleMs > 0 only touches requests stuck for that long (safe in serverless).
  async function recover({ staleMs = 0 } = {}) {
    const stuck = await db.prepare("SELECT * FROM requests WHERE status = 'booking' AND COALESCE(last_check_at, 0) <= ?").all(now() - staleMs);
    for (const req of stuck) {
      const provider = providerFactory(req.provider);
      const existing = await provider.findByIdempotencyKey(keyFor(req));
      await log(req.user_id, req.id, 'recovered');
      if (existing) await finalise(req, provider, { reference: existing.reference, slot: existing });
      else { await db.prepare("UPDATE requests SET status = 'monitoring' WHERE id = ? AND status = 'booking'").run(req.id); await schedule(req.id, 0); }
    }
  }

  // Run all due checks (optionally only one user's, max N).
  let running = false;
  async function tick({ userId, limit = 50 } = {}) {
    if (running) return;
    running = true;
    try {
      const due = userId
        ? await db.prepare("SELECT id FROM requests WHERE status = 'monitoring' AND next_check_at <= ? AND user_id = ? LIMIT ?").all(now(), userId, limit)
        : await db.prepare("SELECT id FROM requests WHERE status = 'monitoring' AND next_check_at <= ? LIMIT ?").all(now(), limit);
      for (const { id } of due) {
        try { await checkRequest(id); } catch (e) { console.error(`[engine] request ${id}: ${e.message}`); }
      }
    } finally { running = false; }
  }

  let timer;
  async function start(pollMs = 2000) { await recover(); timer = setInterval(() => tick(), pollMs); }
  function stop() { clearInterval(timer); }

  // User controls
  async function activate(req) {
    await log(req.user_id, req.id, 'activated');
    await notify(db, req.user_id, 'activated', await vars(req), { isDemo: req.provider === 'demo' });
  }
  async function pause(id) {
    const r = await db.prepare("UPDATE requests SET status = 'paused' WHERE id = ? AND status = 'monitoring'").run(id);
    if (r.changes) await log((await get(id)).user_id, id, 'paused');
    return r.changes === 1;
  }
  async function resume(id) {
    const r = await db.prepare("UPDATE requests SET status = 'monitoring', error_count = 0, next_check_at = 0 WHERE id = ? AND status = 'paused'").run(id);
    if (r.changes) await log((await get(id)).user_id, id, 'resumed');
    return r.changes === 1;
  }
  async function cancel(id) {
    const r = await db.prepare("UPDATE requests SET status = 'cancelled' WHERE id = ? AND status IN ('monitoring','paused','action_required')").run(id);
    if (r.changes) { const uid = (await get(id)).user_id; await log(uid, id, 'cancelled'); await log(uid, id, 'stopped'); }
    return r.changes === 1;
  }

  return { checkRequest, tick, recover, start, stop, activate, pause, resume, cancel, matches, ACTIVE };
}

module.exports = { createEngine, ACTIVE };
