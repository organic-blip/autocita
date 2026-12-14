// Database: libSQL (SQLite-compatible).
// Local: file:./data/autocita.db   Cloud (Vercel): Turso libsql://... + auth token.
const { createClient } = require('@libsql/client');

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  language TEXT NOT NULL DEFAULT 'en',
  notify_email INTEGER NOT NULL DEFAULT 1,
  notify_telegram INTEGER NOT NULL DEFAULT 0,
  telegram_chat_id TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  csrf TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS profiles (
  user_id INTEGER PRIMARY KEY,
  full_name TEXT NOT NULL,
  doc_type TEXT NOT NULL,
  doc_number_enc TEXT NOT NULL,
  doc_last4 TEXT NOT NULL,
  nationality TEXT NOT NULL,
  contact_email TEXT NOT NULL,
  phone TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS requests (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL,
  province TEXT NOT NULL,
  procedure TEXT NOT NULL,
  offices TEXT NOT NULL,
  date_from TEXT NOT NULL,
  date_to TEXT NOT NULL,
  time_from TEXT NOT NULL,
  time_to TEXT NOT NULL,
  provider TEXT NOT NULL DEFAULT 'demo',
  demo_scenario TEXT NOT NULL DEFAULT 'random',
  status TEXT NOT NULL,
  attempt INTEGER NOT NULL DEFAULT 0,
  error_count INTEGER NOT NULL DEFAULT 0,
  next_check_at INTEGER NOT NULL DEFAULT 0,
  last_check_at INTEGER,
  consent_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS bookings (
  id INTEGER PRIMARY KEY,
  request_id INTEGER NOT NULL UNIQUE,
  reference TEXT NOT NULL,
  office_id TEXT NOT NULL,
  date TEXT NOT NULL,
  time TEXT NOT NULL,
  is_demo INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL,
  request_id INTEGER,
  type TEXT NOT NULL,
  detail TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL,
  channel TEXT NOT NULL,
  type TEXT NOT NULL,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  delivery TEXT NOT NULL,
  read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS demo_provider_bookings (
  reference TEXT PRIMARY KEY,
  idempotency_key TEXT NOT NULL UNIQUE,
  office_id TEXT NOT NULL,
  date TEXT NOT NULL,
  time TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS extension_tokens (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  last_used_at TEXT
);
CREATE TABLE IF NOT EXISTS rate_limits (
  key TEXT NOT NULL,
  ts INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS alerts (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL,
  province TEXT NOT NULL,
  procedure TEXT NOT NULL,
  office TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  last_notified_at INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS sightings (
  id INTEGER PRIMARY KEY,
  province TEXT NOT NULL,
  procedure TEXT NOT NULL,
  office TEXT,
  state TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'extension',
  reporter_id INTEGER,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS push_subscriptions (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS telegram_links (
  code_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS partners (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  kind TEXT NOT NULL,
  registration TEXT NOT NULL,
  verification_note TEXT NOT NULL,
  verified_at TEXT NOT NULL DEFAULT (datetime('now')),
  token_hash TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'active'
);
CREATE TABLE IF NOT EXISTS partner_applications (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  kind TEXT NOT NULL,
  registration TEXT NOT NULL,
  email TEXT NOT NULL,
  province TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS alert_feedback (
  notification_id INTEGER PRIMARY KEY,
  outcome TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,
  value TEXT
);
CREATE INDEX IF NOT EXISTS idx_alerts_match ON alerts(province, procedure, status);
CREATE INDEX IF NOT EXISTS idx_sightings_match ON sightings(province, procedure, created_at);
CREATE INDEX IF NOT EXISTS idx_rate_limits ON rate_limits(key, ts);
CREATE INDEX IF NOT EXISTS idx_requests_due ON requests(status, next_check_at);
CREATE INDEX IF NOT EXISTS idx_events_user ON events(user_id, id);
`;

const plain = (row) => (row ? { ...row } : row);

// Small async wrapper: db.prepare(sql).get/all/run(...args), db.batch([[sql,args],...])
function wrap(client) {
  const exec = (sql, args) => client.execute({ sql, args });
  return {
    client,
    prepare(sql) {
      return {
        async get(...args) { return plain((await exec(sql, args)).rows[0]); },
        async all(...args) { return (await exec(sql, args)).rows.map(plain); },
        async run(...args) {
          const r = await exec(sql, args);
          return { changes: r.rowsAffected, lastInsertRowid: r.lastInsertRowid == null ? null : Number(r.lastInsertRowid) };
        },
      };
    },
    // Atomic multi-statement write
    async batch(stmts) { await client.batch(stmts.map(([sql, args = []]) => ({ sql, args })), 'write'); },
    close() { client.close(); },
  };
}

// Additive migrations only (V1 keeps working on the same database).
const COLUMNS = [
  ['users', 'terms_accepted_at', 'TEXT'],
  ['requests', 'mode', "TEXT NOT NULL DEFAULT 'demo'"],
  ['requests', 'office_note', 'TEXT'],
  ['requests', 'answers', 'TEXT'],
  ['bookings', 'source', "TEXT NOT NULL DEFAULT 'provider'"],
  ['bookings', 'office_name', 'TEXT'],
  ['bookings', 'address', 'TEXT'],
  ['bookings', 'timezone', "TEXT NOT NULL DEFAULT 'Europe/Madrid'"],
  ['bookings', 'status', "TEXT NOT NULL DEFAULT 'confirmed'"],
  ['bookings', 'reminder_3d_at', 'TEXT'],
  ['bookings', 'reminder_1d_at', 'TEXT'],
  ['extension_tokens', 'expires_at', 'INTEGER'],
  ['notifications', 'alert_id', 'INTEGER'],
  ['users', 'notify_push', 'INTEGER NOT NULL DEFAULT 0'],
  ['sightings', 'observed_at', 'INTEGER'],
  ['sightings', 'expires_at', 'INTEGER'],
  ['sightings', 'partner_id', 'INTEGER'],
  ['sightings', 'verified', 'INTEGER NOT NULL DEFAULT 0'],
  ['notifications', 'sighting_id', 'INTEGER'],
  ['notifications', 'sent_ms', 'INTEGER'],
  ['notifications', 'feedback_token', 'TEXT'],
  ['notifications', 'delivered_ms', 'INTEGER'],
  ['notifications', 'opened_ms', 'INTEGER'],
  ['sightings', 'channel', "TEXT NOT NULL DEFAULT 'public'"],
];

async function migrate(client) {
  for (const [table, column, type] of COLUMNS) {
    const cols = (await client.execute(`PRAGMA table_info(${table})`)).rows.map((r) => r.name);
    if (!cols.includes(column)) await client.execute(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);
  }
}

async function openDb(url = 'file:./data/autocita.db', authToken) {
  const client = createClient({ url, authToken });
  await client.executeMultiple(SCHEMA);
  await migrate(client);
  return wrap(client);
}

module.exports = { openDb };
