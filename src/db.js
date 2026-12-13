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

async function openDb(url = 'file:./data/autocita.db', authToken) {
  const client = createClient({ url, authToken });
  await client.executeMultiple(SCHEMA);
  return wrap(client);
}

module.exports = { openDb };
