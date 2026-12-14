// Vercel entry: one app instance per warm function, created lazily.
const { openDb } = require('./db');
const { createEngine } = require('./engine');
const { createApp } = require('./app');

let ready;
function getApp() {
  ready ??= (async () => {
    // Preview (pilot) deployments use their own database and never fall back to production's.
    const preview = process.env.VERCEL_ENV === 'preview';
    const url = preview ? process.env.PILOT_TURSO_DATABASE_URL : (process.env.TURSO_DATABASE_URL || process.env.DATABASE_URL);
    const token = preview ? process.env.PILOT_TURSO_AUTH_TOKEN : (process.env.TURSO_AUTH_TOKEN || process.env.DATABASE_AUTH_TOKEN);
    if (!url) throw new Error(preview ? 'PILOT_TURSO_DATABASE_URL is not set for preview' : 'Database URL is not set (TURSO_DATABASE_URL or DATABASE_URL)');
    // Keys derived from the database token (encryption, push) follow the same database.
    if (preview) process.env.TURSO_AUTH_TOKEN = token;
    const db = await openDb(url, token);
    const engine = createEngine({ db, intervalSec: Number(process.env.CHECK_INTERVAL_SEC || 15) });
    await engine.recover({ staleMs: 120000 }); // only requests stuck > 2 min
    return createApp({ db, engine });
  })().catch((e) => { ready = null; throw e; });
  return ready;
}
module.exports = { getApp };
