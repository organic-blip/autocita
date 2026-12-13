// Password hashing, field encryption, tokens and masking.
const crypto = require('node:crypto');

// Encryption key: APP_SECRET if set, otherwise derived (HKDF) from the
// database auth token, so a Vercel deploy needs only one secret.
function getKey() {
  const secret = process.env.APP_SECRET;
  if (secret && secret.length >= 32) return crypto.createHash('sha256').update(secret).digest();
  const dbToken = process.env.TURSO_AUTH_TOKEN || process.env.DATABASE_AUTH_TOKEN;
  if (dbToken && dbToken.length >= 32) {
    return Buffer.from(crypto.hkdfSync('sha256', dbToken, 'autocita', 'field-encryption-v1', 32));
  }
  if (process.env.NODE_ENV === 'production') throw new Error('Set APP_SECRET (32+ chars) or DATABASE_AUTH_TOKEN in production');
  return crypto.createHash('sha256').update('autocita-dev-only-secret-change-me').digest();
}

function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(pw, salt, 64);
  return `scrypt$${salt.toString('hex')}$${hash.toString('hex')}`;
}

function verifyPassword(pw, stored) {
  const [, saltHex, hashHex] = String(stored).split('$');
  if (!saltHex || !hashHex) return false;
  const hash = crypto.scryptSync(pw, Buffer.from(saltHex, 'hex'), 64);
  return crypto.timingSafeEqual(hash, Buffer.from(hashHex, 'hex'));
}

// AES-256-GCM. Output: iv.tag.ciphertext (base64)
function encrypt(text) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', getKey(), iv);
  const enc = Buffer.concat([c.update(String(text), 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString('base64')).join('.');
}

function decrypt(payload) {
  const [iv, tag, enc] = payload.split('.').map((s) => Buffer.from(s, 'base64'));
  const d = crypto.createDecipheriv('aes-256-gcm', getKey(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(enc), d.final()]).toString('utf8');
}

const token = (n = 32) => crypto.randomBytes(n).toString('hex');

function mask(last4) {
  return `••••${last4}`;
}

module.exports = { hashPassword, verifyPassword, encrypt, decrypt, token, mask };
