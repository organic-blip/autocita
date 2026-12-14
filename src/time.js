// Time helpers: Spanish appointment times are wall-clock times in the
// province's zone (Europe/Madrid or Atlantic/Canary).

function offsetMs(tz, utcMs) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(new Date(utcMs)).map((p) => [p.type, p.value]));
  return Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second) - utcMs;
}

// "2026-12-20", "10:00", "Europe/Madrid" -> UTC milliseconds
function zonedToUtc(date, time, tz) {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  const wall = Date.UTC(y, m - 1, d, hh, mm);
  let utc = wall - offsetMs(tz, wall);
  utc = wall - offsetMs(tz, utc); // second pass handles DST edges
  return utc;
}

const LOCALE = { en: 'en-GB', es: 'es-ES' };

function formatDate(date, lang) {
  const [y, m, d] = date.split('-').map(Number);
  return new Intl.DateTimeFormat(LOCALE[lang] || 'en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(Date.UTC(y, m - 1, d)));
}

// "3 minutes ago" from an SQLite UTC timestamp ("YYYY-MM-DD HH:MM:SS")
// Accepts an SQLite UTC timestamp ("YYYY-MM-DD HH:MM:SS") or epoch milliseconds.
function relative(when, lang, now = Date.now()) {
  const ms = typeof when === 'number' ? when : Date.parse(when.replace(' ', 'T') + 'Z');
  const s = Math.round((ms - now) / 1000);
  const rtf = new Intl.RelativeTimeFormat(LOCALE[lang] || 'en-GB', { numeric: 'auto' });
  for (const [unit, size] of [['day', 86400], ['hour', 3600], ['minute', 60]]) {
    if (Math.abs(s) >= size) return rtf.format(Math.round(s / size), unit);
  }
  return rtf.format(0, 'minute');
}

// iCalendar (.ics) with time zone definitions, so phones show the right local time.
const VTIMEZONE = {
  'Europe/Madrid': ['BEGIN:VTIMEZONE', 'TZID:Europe/Madrid',
    'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'TZNAME:CEST', 'DTSTART:19700329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT',
    'BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'TZNAME:CET', 'DTSTART:19701025T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD',
    'END:VTIMEZONE'],
  'Atlantic/Canary': ['BEGIN:VTIMEZONE', 'TZID:Atlantic/Canary',
    'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0000', 'TZOFFSETTO:+0100', 'TZNAME:WEST', 'DTSTART:19700329T010000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT',
    'BEGIN:STANDARD', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0000', 'TZNAME:WET', 'DTSTART:19701025T020000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD',
    'END:VTIMEZONE'],
};
const icsText = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
function fold(line) {
  const out = []; let rest = line;
  while (Buffer.byteLength(rest) > 75) { let i = 74; while (Buffer.byteLength(rest.slice(0, i)) > 74) i--; out.push(rest.slice(0, i)); rest = ' ' + rest.slice(i); }
  out.push(rest);
  return out.join('\r\n');
}
function ics({ uid, date, time, tz, minutes = 30, summary, location, description }) {
  const local = (ms) => new Date(ms + offsetMs(tz, ms)).toISOString().replace(/[-:]/g, '').slice(0, 15);
  const start = zonedToUtc(date, time, tz);
  const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//AutoCita//Appointment//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    ...VTIMEZONE[tz],
    'BEGIN:VEVENT', `UID:${uid}`, `DTSTAMP:${stamp}`, `DTSTART;TZID=${tz}:${local(start)}`, `DTEND;TZID=${tz}:${local(start + minutes * 60000)}`,
    `SUMMARY:${icsText(summary)}`, `LOCATION:${icsText(location)}`, `DESCRIPTION:${icsText(description)}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Reminder', 'TRIGGER:-P1D', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR'];
  return lines.map(fold).join('\r\n') + '\r\n';
}

module.exports = { zonedToUtc, formatDate, relative, ics };
