// Vercel entry: one app instance per warm function, created lazily.
const { openDb } = require('./db');
const { createEngine } = require('./engine');
const { createApp } = require('./app');

let ready;
function getApp() {
  ready ??= (async () => {
    // Vercel's Turso integration sets TURSO_*; manual setup uses DATABASE_*.
    const url = process.env.TURSO_DATABASE_URL || process.env.DATABASE_URL;
    const token = process.env.TURSO_AUTH_TOKEN || process.env.DATABASE_AUTH_TOKEN;
    if (!url) throw new Error('Database URL is not set (TURSO_DATABASE_URL or DATABASE_URL)');
    const db = await openDb(url, token);
    const engine = createEngine({ db, intervalSec: Number(process.env.CHECK_INTERVAL_SEC || 15) });
    await engine.recover({ staleMs: 120000 }); // only requests stuck > 2 min
    return createApp({ db, engine });
  })().catch((e) => { ready = null; throw e; });
  return ready;
}
module.exports = { getApp };
