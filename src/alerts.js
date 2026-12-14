// Availability alerts.
// Source of truth: reports from real people who looked at the official website themselves
// (the AutoCita extension, one click, no personal data). AutoCita never queries the
// government website on its own. Simulated (demo) data never reaches these tables.
const { deliver } = require('./notify');
const { t } = require('./i18n');
const C = require('./catalog');

const REPEAT_MS = 20 * 60000; // at most one alert per 20 minutes for the same alert
const FRESH_MS = 30 * 60000; // "slots reported" is shown as current for 30 minutes
const WEEK_MS = 7 * 86400000;
const MAX_ACTIVE = 10;

const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
// An alert without an office matches any office; a report without an office matches any alert.
const officeMatches = (alertOffice, reportOffice) => {
  const a = norm(alertOffice); const r = norm(reportOffice);
  return !a || !r || r.includes(a) || a.includes(r);
};

async function report(db, { province, procedure, office = null, state, reporterId, baseUrl, now = Date.now() }) {
  await db.prepare('INSERT INTO sightings (province, procedure, office, state, source, reporter_id, created_at) VALUES (?,?,?,?,?,?,?)')
    .run(province, procedure, office, state, 'extension', reporterId, now);
  if (state !== 'available') return { notified: 0 };

  const candidates = await db.prepare(`SELECT a.id AS alert_id, a.office AS alert_office, u.*
    FROM alerts a JOIN users u ON u.id = a.user_id
    WHERE a.province = ? AND a.procedure = ? AND a.status = 'active' AND a.user_id != ?
      AND (a.last_notified_at IS NULL OR a.last_notified_at < ?)`).all(province, procedure, reporterId ?? -1, now - REPEAT_MS);

  let notified = 0;
  for (const c of candidates) {
    if (!officeMatches(c.alert_office, office)) continue;
    // Claim the alert first so parallel reports never send it twice.
    const claim = await db.prepare('UPDATE alerts SET last_notified_at = ? WHERE id = ? AND (last_notified_at IS NULL OR last_notified_at < ?)')
      .run(now, c.alert_id, now - REPEAT_MS);
    if (!claim.changes) continue;
    const lang = c.language;
    const vars = {
      province: C.findProvince(province)?.name || province,
      procedure: (C.findProcedure(procedure) || {})[lang] || procedure,
      office: office || t(lang, 'any_office'),
      url: `${baseUrl}/alerts`,
    };
    await deliver(db, c, {
      type: 'slot_reported', alertId: c.alert_id, url: C.OFFICIAL_URL,
      subject: t(lang, 'n_slot_reported_s', vars), body: t(lang, 'n_slot_reported_b', vars),
      button: { text: t(lang, 'open_official'), url: C.OFFICIAL_URL },
    });
    notified++;
  }
  return { notified };
}

// Monitoring status for one alert, from real reports only.
async function status(db, alert, now = Date.now()) {
  const rows = await db.prepare('SELECT office, state, created_at, reporter_id FROM sightings WHERE province = ? AND procedure = ? AND created_at > ? ORDER BY created_at DESC LIMIT 200')
    .all(alert.province, alert.procedure, now - WEEK_MS);
  const mine = rows.filter((r) => officeMatches(alert.office, r.office));
  const last = mine[0] || null;
  const lastAvailable = mine.find((r) => r.state === 'available') || null;
  const reporters = new Set(mine.map((r) => r.reporter_id)).size;
  let availability = 'unknown';
  if (lastAvailable && now - lastAvailable.created_at < FRESH_MS) availability = 'reported';
  else if (last) availability = 'none';
  return { lastCheck: last?.created_at || null, lastAvailable: lastAvailable?.created_at || null, availability, reporters };
}

async function cleanup(db, now = Date.now()) {
  await db.prepare('DELETE FROM sightings WHERE created_at < ?').run(now - 30 * 86400000);
  await db.prepare('DELETE FROM telegram_links WHERE expires_at < ?').run(now);
}

module.exports = { report, status, cleanup, officeMatches, MAX_ACTIVE, FRESH_MS };
