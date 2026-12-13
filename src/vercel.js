// Vercel entry: one app instance per warm function, created lazily.
const { openDb } = require('./db');
const { createEngine } = require('./engine');
const { createApp } = require('./app');

let ready;
function getApp() {
  ready ??= (async () => {
    if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set (Turso libsql:// URL)');
    const db = await openDb(process.env.DATABASE_URL, process.env.DATABASE_AUTH_TOKEN);
    const engine = createEngine({ db, intervalSec: Number(process.env.CHECK_INTERVAL_SEC || 15) });
    await engine.recover({ staleMs: 120000 }); // only requests stuck > 2 min
    return createApp({ db, engine });
  })().catch((e) => { ready = null; throw e; });
  return ready;
}
module.exports = { getApp };
