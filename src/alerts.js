// Availability alerts.
//
// Every observation goes through ingest(). Each one records where it came from, when it was
// observed and when it expires. Only trusted sources can trigger customer alerts:
//   partner:   verified professionals (lawyers, gestorías) reporting what they saw
//   official:  reserved for a future authorised data feed (none exists today)
//   community: ordinary users' reports. Stored as unverified signals; they never alert anyone
//              and never set a status.
// AutoCita never queries the government website itself, and demo data never reaches here.
const { deliver } = require('./notify');
const { t } = require('./i18n');
const sec = require('./security');
const C = require('./catalog');

const SOURCES = { partner: { trusted: true }, official: { trusted: true }, community: { trusted: false } };
const TTL = { available: 10 * 60000, unavailable: 30 * 60000 }; // how long an observation stays current
const MAX_AGE = 15 * 60000; // observations older than this are refused
const REPEAT_MS = 20 * 60000; // at most one alert per 20 minutes for the same alert
const MAX_ACTIVE = 10;

const PILOT = { province: process.env.PILOT_PROVINCE || 'madrid', procedure: process.env.PILOT_PROCEDURE || 'fingerprints' };
const covered = (a) => a.province === PILOT.province && a.procedure === PILOT.procedure;

const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
// An alert without an office matches any office. An alert with an office needs a report for that office.
const officeMatches = (alertOffice, reportOffice) => {
  const a = norm(alertOffice); const r = norm(reportOffice);
  return !a || (!!r && (r.includes(a) || a.includes(r)));
};
const clock = (ms, province) => new Intl.DateTimeFormat('en-GB', { timeZone: C.findProvince(province)?.tz || 'Europe/Madrid', hour: '2-digit', minute: '2-digit' }).format(new Date(ms));

async function ingest(db, obs, { baseUrl, now = Date.now() } = {}) {
  const source = SOURCES[obs.source];
  if (!source) throw new Error('unknown source');
  const state = obs.state === 'available' ? 'available' : 'unavailable';
  const observedAt = Number(obs.observedAt) || now;
  if (observedAt < now - MAX_AGE || observedAt > now + 60000) return { ok: false, error: 'stale_observation' };
  const expiresAt = observedAt + TTL[state];
  // public: bookable by anyone on the official website. reserved: quota only professionals can book.
  const channel = obs.channel === 'reserved' ? 'reserved' : 'public';
  const r = await db.prepare(`INSERT INTO sightings (province, procedure, office, state, source, channel, reporter_id, partner_id, verified, observed_at, expires_at, created_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`).run(obs.province, obs.procedure, obs.office || null, state, obs.source, channel,
    obs.reporterId ?? null, obs.partnerId ?? null, source.trusted ? 1 : 0, observedAt, expiresAt, now);
  // Customers can only book public appointments, so only those alert them.
  if (state !== 'available' || channel !== 'public' || !source.trusted || !covered(obs)) return { ok: true, notified: 0 };
  return { ok: true, notified: await alertMatching(db, { ...obs, id: r.lastInsertRowid, observedAt, expiresAt }, baseUrl, now) };
}

async function alertMatching(db, s, baseUrl, now) {
  const candidates = await db.prepare(`SELECT a.id AS alert_id, a.office AS alert_office, u.*
    FROM alerts a JOIN users u ON u.id = a.user_id
    WHERE a.province = ? AND a.procedure = ? AND a.status = 'active' AND a.user_id != ?
      AND (a.last_notified_at IS NULL OR a.last_notified_at < ?)`).all(s.province, s.procedure, s.reporterId ?? -1, now - REPEAT_MS);
  let notified = 0;
  for (const c of candidates) {
    if (!officeMatches(c.alert_office, s.office)) continue;
    // Claim first so parallel reports never alert the same person twice.
    const claim = await db.prepare('UPDATE alerts SET last_notified_at = ? WHERE id = ? AND (last_notified_at IS NULL OR last_notified_at < ?)')
      .run(now, c.alert_id, now - REPEAT_MS);
    if (!claim.changes) continue;
    const lang = c.language;
    const feedback = sec.token(16);
    const vars = {
      province: C.findProvince(s.province)?.name || s.province,
      procedure: (C.findProcedure(s.procedure) || {})[lang] || s.procedure,
      office: s.office || t(lang, 'any_office'),
      seen: clock(s.observedAt, s.province), expires: clock(s.expiresAt, s.province),
      feedback: `${baseUrl}/f/${feedback}`,
    };
    // Links go through /go/<token> so we can measure when the customer opened the alert.
    const open = `${baseUrl}/go/${feedback}`;
    await deliver(db, c, {
      type: 'slot_reported', alertId: c.alert_id, sightingId: s.id, feedbackToken: feedback, url: open, ackUrl: `${baseUrl}/api/push/ack/${feedback}`,
      subject: t(lang, 'n_slot_reported_s', vars), body: t(lang, 'n_slot_reported_b', vars),
      button: { text: t(lang, 'open_official'), url: open },
    });
    notified++;
  }
  return notified;
}

// Status for one alert from current, verified observations only.
// available / unavailable: a verified observation that has not expired. unknown: nothing current.
async function status(db, alert, now = Date.now()) {
  if (!covered(alert)) return { state: 'not_covered', pilot: PILOT };
  const rows = await db.prepare(`SELECT office, state, channel, observed_at, expires_at FROM sightings
    WHERE province = ? AND procedure = ? AND verified = 1 AND observed_at > ? ORDER BY observed_at DESC LIMIT 300`)
    .all(alert.province, alert.procedure, now - 7 * 86400000);
  const all = rows.filter((r) => !alert.office || !r.office || officeMatches(alert.office, r.office));
  const mine = all.filter((r) => r.channel === 'public');
  // Latest report per office only; an older report never stands in for a newer expired one.
  const latestPerOffice = new Map();
  for (const r of mine) { const k = norm(r.office); if (!latestPerOffice.has(k)) latestPerOffice.set(k, r); }
  const fresh = [...latestPerOffice.values()].filter((r) => r.expires_at > now);
  const current = fresh.find((r) => r.state === 'available') || fresh[0] || null;
  const reserved = all.find((r) => r.channel === 'reserved' && r.state === 'available' && r.expires_at > now);
  return {
    tz: C.findProvince(alert.province)?.tz, state: current ? current.state : 'unknown',
    observedAt: current?.observed_at || null, expiresAt: current?.expires_at || null, office: current?.office || null,
    lastObservation: mine[0]?.observed_at || null, lastState: mine[0]?.state || null,
    reports24h: mine.filter((r) => r.observed_at > now - 86400000).length,
    reservedSeenAt: reserved?.observed_at || null,
  };
}

async function cleanup(db, now = Date.now()) {
  await db.prepare('DELETE FROM sightings WHERE created_at < ?').run(now - 90 * 86400000);
  await db.prepare("DELETE FROM alert_feedback WHERE created_at < ?").run(now - 180 * 86400000);
  await db.prepare("DELETE FROM notifications WHERE created_at < datetime('now', '-180 days')").run();
  await db.prepare("DELETE FROM partner_applications WHERE status != 'pending' AND created_at < datetime('now', '-90 days')").run();
  await db.prepare('DELETE FROM telegram_links WHERE expires_at < ?').run(now);
}

module.exports = { ingest, status, cleanup, officeMatches, covered, PILOT, TTL, SOURCES, MAX_ACTIVE };
