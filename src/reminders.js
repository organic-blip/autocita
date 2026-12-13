// Appointment reminders (3 days and 1 day before), for customer-recorded bookings.
// Runs from the daily cron and whenever the user opens a page.
const { zonedToUtc, formatDate } = require('./time');
const { findProcedure } = require('./catalog');
const { notify } = require('./notify');

const DAY = 86400000;

async function runReminders(db, { userId, now = Date.now() } = {}) {
  const rows = await db.prepare(`SELECT b.*, r.user_id, r.procedure, u.language FROM bookings b
    JOIN requests r ON r.id = b.request_id JOIN users u ON u.id = r.user_id
    WHERE r.mode = 'assisted' AND b.status = 'confirmed' AND (b.reminder_3d_at IS NULL OR b.reminder_1d_at IS NULL)
    ${userId ? 'AND r.user_id = ?' : ''}`).all(...(userId ? [userId] : []));
  let sent = 0;
  for (const b of rows) {
    const start = zonedToUtc(b.date, b.time, b.timezone);
    const left = start - now;
    if (left <= 0) continue;
    const kind = left <= DAY ? '1d' : left <= 3 * DAY ? '3d' : null;
    if (!kind) continue;
    // Claim the reminder first so it is sent once, even with parallel runs.
    const col = kind === '1d' ? 'reminder_1d_at' : 'reminder_3d_at';
    const extra = kind === '1d' ? ', reminder_3d_at = COALESCE(reminder_3d_at, datetime(\'now\'))' : '';
    const won = (await db.prepare(`UPDATE bookings SET ${col} = datetime('now')${extra} WHERE id = ? AND ${col} IS NULL`).run(b.id)).changes === 1;
    if (!won) continue;
    const proc = findProcedure(b.procedure);
    await notify(db, b.user_id, `reminder_${kind}`, {
      procedure: proc ? proc[b.language] || proc.en : b.procedure, date: formatDate(b.date, b.language), time: b.time, office: b.office_name || '',
    });
    await db.prepare('INSERT INTO events (user_id, request_id, type) VALUES (?, ?, ?)').run(b.user_id, b.request_id, 'reminder_sent');
    sent++;
  }
  return sent;
}

module.exports = { runReminders };
