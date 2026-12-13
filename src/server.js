// Local entry point: web app + background worker in one process.
const fs = require('node:fs');
const { openDb } = require('./db');
const { createEngine } = require('./engine');
const { createApp } = require('./app');

(async () => {
  const url = process.env.DATABASE_URL || 'file:./data/autocita.db';
  if (url.startsWith('file:')) fs.mkdirSync('./data', { recursive: true });
  const db = await openDb(url, process.env.DATABASE_AUTH_TOKEN);
  const engine = createEngine({ db });
  const app = createApp({ db, engine });
  await engine.start();
  const port = Number(process.env.PORT || 3000);
  app.listen(port, () => console.log(`AutoCita running on http://localhost:${port} (demo provider, check interval ${process.env.CHECK_INTERVAL_SEC || 30}s)`));
  setInterval(() => db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(Date.now()), 3600 * 1000).unref();
})();
