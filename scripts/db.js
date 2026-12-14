// Opens the same database as the app (Turso in production, local file otherwise).
const { openDb } = require('../src/db');
module.exports = () => openDb(
  process.env.TURSO_DATABASE_URL || process.env.DATABASE_URL || 'file:./data/autocita.db',
  process.env.TURSO_AUTH_TOKEN || process.env.DATABASE_AUTH_TOKEN,
);
