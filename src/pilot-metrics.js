// Pilot evidence: does verified reporting actually tell customers about real appointments in time?
// Computed only from real records (verified observations, notifications, customer feedback, bookings).
const { PILOT } = require('./alerts');

const BUCKET = 10 * 60000;
const TARGETS = { coverage: 0.7, latencyP50Sec: 60, bookedRate: 0.25, goneRate: 0.3, minAlerts: 20 };

const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : null);
const quantile = (xs, q) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(q * s.length))];
};
// Service hours: Monday to Friday, 08:00 to 20:00 Madrid time (when offices release appointments).
const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', weekday: 'short', hour: '2-digit', hourCycle: 'h23' });
function inServiceHours(ms) {
  const parts = Object.fromEntries(fmt.formatToParts(new Date(ms)).map((p) => [p.type, p.value]));
  return !['Sat', 'Sun'].includes(parts.weekday) && Number(parts.hour) >= 8 && Number(parts.hour) < 20;
}

async function pilotMetrics(db, { days = 14, now = Date.now() } = {}) {
  const from = now - days * 86400000;
  const scope = [PILOT.province, PILOT.procedure, from];
  const obs = await db.prepare(`SELECT id, state, source, channel, verified, partner_id, observed_at, expires_at, created_at FROM sightings
    WHERE province = ? AND procedure = ? AND observed_at >= ? ORDER BY observed_at`).all(...scope);
  const verified = obs.filter((o) => o.verified && o.channel === 'public');
  const reserved = obs.filter((o) => o.verified && o.channel === 'reserved');

  // Coverage: share of service-hour buckets with a current verified observation.
  let buckets = 0; let known = 0; let availableBuckets = 0;
  for (let t = from - (from % BUCKET); t < now; t += BUCKET) {
    if (!inServiceHours(t)) continue;
    buckets++;
    const cur = verified.filter((o) => o.observed_at <= t && o.expires_at > t);
    if (cur.length) known++;
    if (cur.some((o) => o.state === 'available')) availableBuckets++;
  }
  const gaps = [];
  const inHours = verified.filter((o) => inServiceHours(o.observed_at));
  for (let i = 1; i < inHours.length; i++) gaps.push((inHours[i].observed_at - inHours[i - 1].observed_at) / 60000);

  const notes = await db.prepare(`SELECT n.id, n.user_id, n.channel, n.delivery, n.sent_ms, n.delivered_ms, n.opened_ms, n.created_at, s.observed_at, s.created_at AS received_at, f.outcome
    FROM notifications n JOIN sightings s ON s.id = n.sighting_id LEFT JOIN alert_feedback f ON f.notification_id = n.id
    WHERE s.province = ? AND s.procedure = ? AND s.observed_at >= ?`).all(...scope);
  const inapp = notes.filter((n) => n.channel === 'inapp');
  const external = notes.filter((n) => n.channel !== 'inapp');
  const channels = {};
  for (const n of external) {
    channels[n.channel] ??= { sent: 0, failed: 0, latencies: [] };
    channels[n.channel][n.delivery === 'sent' ? 'sent' : 'failed']++;
    if (n.delivery === 'sent') channels[n.channel].latencies.push((n.sent_ms - n.observed_at) / 1000);
  }
  const allLatency = external.filter((n) => n.delivery === 'sent').map((n) => (n.sent_ms - n.observed_at) / 1000);
  const sec = (a, b) => (a - b) / 1000;
  // Full delay chain: seen on the page -> received by AutoCita -> sent -> on the device -> opened.
  const delays = {
    observedToReceivedSecP50: quantile(inapp.map((n) => sec(n.received_at, n.observed_at)), 0.5),
    receivedToSentSecP50: quantile(external.filter((n) => n.delivery === 'sent').map((n) => sec(n.sent_ms, n.received_at)), 0.5),
    observedToDeviceSecP50: quantile(external.filter((n) => n.delivered_ms).map((n) => sec(n.delivered_ms, n.observed_at)), 0.5),
    observedToOpenedSecP50: quantile(inapp.filter((n) => n.opened_ms).map((n) => sec(n.opened_ms, n.observed_at)), 0.5),
    pushConfirmedOnDevicePct: pct(external.filter((n) => n.channel === 'push' && n.delivered_ms).length, external.filter((n) => n.channel === 'push' && n.delivery === 'sent').length),
    openedPct: pct(inapp.filter((n) => n.opened_ms).length, inapp.length),
  };
  const outcomes = { booked: 0, gone: 0, not_tried: 0 };
  for (const n of inapp) if (n.outcome) outcomes[n.outcome]++;
  const answered = outcomes.booked + outcomes.gone + outcomes.not_tried;

  // Bookings saved in AutoCita within 24 h after an alert to the same customer.
  let bookingsAfterAlert = 0;
  for (const n of inapp) {
    const b = await db.prepare(`SELECT 1 FROM bookings b JOIN requests r ON r.id = b.request_id
      WHERE r.user_id = ? AND r.mode = 'assisted' AND r.province = ? AND r.procedure = ? AND b.created_at BETWEEN ? AND datetime(?, '+1 day')`)
      .get(n.user_id, PILOT.province, PILOT.procedure, n.created_at, n.created_at);
    if (b) bookingsAfterAlert++;
  }

  const partners = await db.prepare("SELECT id, name, status FROM partners").all();
  const perPartner = partners.map((p) => ({
    name: p.name, status: p.status,
    reports: verified.filter((o) => o.partner_id === p.id).length,
    available: verified.filter((o) => o.partner_id === p.id && o.state === 'available').length,
  }));

  const m = {
    pilot: PILOT, days, serviceHours: 'Mon–Fri 08:00–20:00 Europe/Madrid',
    observations: {
      verified: verified.length, verifiedAvailable: verified.filter((o) => o.state === 'available').length,
      reservedForProfessionals: reserved.length, unverifiedCommunity: obs.filter((o) => !o.verified).length,
      reportingDelaySecP50: quantile(verified.map((o) => (o.created_at - o.observed_at) / 1000), 0.5),
    },
    coverage: {
      serviceBuckets: buckets, knownPct: pct(known, buckets), unknownPct: pct(buckets - known, buckets), availablePct: pct(availableBuckets, buckets),
      gapMinP50: quantile(gaps, 0.5), gapMinMax: gaps.length ? Math.max(...gaps) : null,
    },
    notifications: {
      alerts: inapp.length, customers: new Set(inapp.map((n) => n.user_id)).size,
      latencySecP50: quantile(allLatency, 0.5), latencySecP95: quantile(allLatency, 0.95), delays,
      channels: Object.fromEntries(Object.entries(channels).map(([k, v]) => [k, { sent: v.sent, failed: v.failed, successPct: pct(v.sent, v.sent + v.failed), latencySecP50: quantile(v.latencies, 0.5) }])),
    },
    outcomes: {
      ...outcomes, answeredPct: pct(answered, inapp.length), bookedPct: pct(outcomes.booked, answered),
      gonePct: pct(outcomes.gone, outcomes.booked + outcomes.gone), bookingsSavedAfterAlert: bookingsAfterAlert,
    },
    partners: perPartner,
  };

  // Verdict against the pilot targets. Never "viable" without enough real alerts.
  const checks = {
    enoughData: inapp.length >= TARGETS.minAlerts,
    coverage: m.coverage.knownPct !== null && m.coverage.knownPct >= TARGETS.coverage * 100,
    latency: m.notifications.latencySecP50 !== null && m.notifications.latencySecP50 <= TARGETS.latencyP50Sec,
    booked: m.outcomes.bookedPct !== null && m.outcomes.bookedPct >= TARGETS.bookedRate * 100,
    accuracy: m.outcomes.gonePct !== null && m.outcomes.gonePct <= TARGETS.goneRate * 100,
  };
  m.targets = TARGETS;
  m.checks = checks;
  m.verdict = !checks.enoughData ? 'insufficient_data' : (Object.values(checks).every(Boolean) ? 'viable' : 'not_yet_viable');
  return m;
}

module.exports = { pilotMetrics, inServiceHours, TARGETS };
