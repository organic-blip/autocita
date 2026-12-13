// Password hashing, field encryption, tokens, masking and rate limiting.
const crypto = require('node:crypto');

// Encryption keys
// - "s1:" values use APP_SECRET (preferred; set it in production).
// - Unprefixed values are legacy (V1): key derived from the database token, or APP_SECRET if it was set.
function appSecretKey() {
  const s = process.env.APP_SECRET;
  return s && s.length >= 32 ? crypto.createHash('sha256').update(s).digest() : null;
}
function legacyKey() {
  const t = process.env.TURSO_AUTH_TOKEN || process.env.DATABASE_AUTH_TOKEN;
  if (t && t.length >= 32) return Buffer.from(crypto.hkdfSync('sha256', t, 'autocita', 'field-encryption-v1', 32));
  if (process.env.NODE_ENV === 'production') throw new Error('Set APP_SECRET (32+ chars) in production');
  return crypto.createHash('sha256').update('autocita-dev-only-secret-change-me').digest();
}
const usingAppSecret = () => !!appSecretKey();

function seal(key, text) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key, iv);
  const enc = Buffer.concat([c.update(String(text), 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString('base64')).join('.');
}
function open(key, payload) {
  const [iv, tag, enc] = payload.split('.').map((s) => Buffer.from(s, 'base64'));
  const d = crypto.createDecipheriv('aes-256-gcm', key, iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(enc), d.final()]).toString('utf8');
}

function encrypt(text) {
  const k = appSecretKey();
  return k ? `s1:${seal(k, text)}` : seal(legacyKey(), text);
}
function decrypt(payload) {
  if (payload.startsWith('s1:')) {
    const k = appSecretKey();
    if (!k) throw new Error('APP_SECRET is required to read this value');
    return open(k, payload.slice(3));
  }
  try { return open(legacyKey(), payload); } catch (e) {
    const k = appSecretKey();
    if (k) return open(k, payload); // V1 installs that already used APP_SECRET
    throw e;
  }
}
// True when a value should be re-encrypted with the preferred key.
const needsReencrypt = (payload) => usingAppSecret() && !payload.startsWith('s1:');

// Passwords (scrypt)
function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  return `scrypt$${salt.toString('hex')}$${crypto.scryptSync(pw, salt, 64).toString('hex')}`;
}
function verifyPassword(pw, stored) {
  const [, saltHex, hashHex] = String(stored).split('$');
  if (!saltHex || !hashHex) return false;
  const hash = crypto.scryptSync(pw, Buffer.from(saltHex, 'hex'), 64);
  return crypto.timingSafeEqual(hash, Buffer.from(hashHex, 'hex'));
}
// Same cost as a real check, so unknown emails take as long as wrong passwords.
const DUMMY_HASH = hashPassword(crypto.randomBytes(16).toString('hex'));

const token = (n = 32) => crypto.randomBytes(n).toString('hex');
const sha256 = (v) => crypto.createHash('sha256').update(v).digest('hex');

// Database-backed rate limiting (works across serverless instances).
async function rateLimited(db, key, limit, windowMs) {
  const now = Date.now();
  if (Math.random() < 0.05) await db.prepare('DELETE FROM rate_limits WHERE ts < ?').run(now - 24 * 3600 * 1000);
  const { c } = await db.prepare('SELECT COUNT(*) AS c FROM rate_limits WHERE key = ? AND ts > ?').get(key, now - windowMs);
  if (c >= limit) return true;
  await db.prepare('INSERT INTO rate_limits (key, ts) VALUES (?, ?)').run(key, now);
  return false;
}

module.exports = { hashPassword, verifyPassword, DUMMY_HASH, encrypt, decrypt, needsReencrypt, token, sha256, rateLimited };
