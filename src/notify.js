// Notifications. In-app is always stored. Telegram, email and web push are sent only
// when the server has the matching keys and the user turned the channel on.
// Messages never contain ID numbers or other personal data.
const crypto = require('node:crypto');
const webpush = require('web-push');
const { t } = require('./i18n');

const telegramEnabled = () => !!process.env.TELEGRAM_BOT_TOKEN;
const emailEnabled = () => !!(process.env.BREVO_API_KEY && process.env.EMAIL_FROM);

// Web push keys: VAPID_* if set, otherwise derived from the server secret, so push works with no setup.
const P256_N = BigInt('0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551');
let vapidCache = null;
function vapidKeys() {
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) return { publicKey: process.env.VAPID_PUBLIC_KEY, privateKey: process.env.VAPID_PRIVATE_KEY };
  const root = process.env.APP_SECRET || process.env.TURSO_AUTH_TOKEN || process.env.DATABASE_AUTH_TOKEN;
  if (!root || root.length < 32) return null;
  if (vapidCache?.root === root) return vapidCache.keys;
  const seed = BigInt('0x' + Buffer.from(crypto.hkdfSync('sha256', root, 'autocita', 'vapid-v1', 32)).toString('hex'));
  const d = Buffer.from(((seed % (P256_N - 1n)) + 1n).toString(16).padStart(64, '0'), 'hex');
  const ecdh = crypto.createECDH('prime256v1');
  ecdh.setPrivateKey(d);
  const keys = { publicKey: ecdh.getPublicKey().toString('base64url'), privateKey: d.toString('base64url') };
  vapidCache = { root, keys };
  return keys;
}
const pushEnabled = () => !!vapidKeys();
const channels = () => ({ telegram: telegramEnabled(), email: emailEnabled(), push: pushEnabled() });

async function telegramApi(method, payload) {
  const res = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/${method}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`Telegram HTTP ${res.status}`);
  return res.json();
}

const sendTelegram = (chatId, text, button) => telegramApi('sendMessage', {
  chat_id: chatId, text, disable_web_page_preview: true,
  ...(button ? { reply_markup: { inline_keyboard: [[{ text: button.text, url: button.url }]] } } : {}),
});

// Email through Brevo (free plan: 300 emails a day, works with a verified sender address).
async function sendEmail(to, subject, text) {
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'api-key': process.env.BREVO_API_KEY },
    body: JSON.stringify({ sender: { email: process.env.EMAIL_FROM, name: 'AutoCita' }, to: [{ email: to }], subject, textContent: text }),
  });
  if (!res.ok) throw new Error(`Email HTTP ${res.status}`);
}

async function sendPush(db, userId, payload) {
  const subs = await db.prepare('SELECT * FROM push_subscriptions WHERE user_id = ?').all(userId);
  if (!subs.length) return false;
  const keys = vapidKeys();
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:support@autocita.invalid', keys.publicKey, keys.privateKey);
  let ok = false;
  for (const s of subs) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: 600, urgency: 'high' });
      ok = true;
    } catch (e) {
      // The browser unsubscribed: forget this subscription.
      if (e.statusCode === 404 || e.statusCode === 410) await db.prepare('DELETE FROM push_subscriptions WHERE id = ?').run(s.id);
    }
  }
  return ok;
}

const record = (db, userId, channel, type, subject, body, delivery, extra = {}) =>
  db.prepare('INSERT INTO notifications (user_id, channel, type, subject, body, delivery, read, alert_id, sighting_id, feedback_token, sent_ms) VALUES (?,?,?,?,?,?,?,?,?,?,?)')
    .run(userId, channel, type, subject, body, delivery, channel === 'inapp' ? 0 : 1, extra.alertId ?? null, extra.sightingId ?? null, extra.feedbackToken ?? null, Date.now());

// Sends one message on every channel the user has on. Returns the channels that worked.
async function deliver(db, user, { type, subject, body, alertId = null, sightingId = null, feedbackToken = null, url = null, ackUrl = null, button = null, external = true }) {
  const extra = { alertId, sightingId, feedbackToken };
  await record(db, user.id, 'inapp', type, subject, body, 'sent', { ...extra, feedbackToken });
  const sent = ['inapp'];
  if (!external) return sent;
  const jobs = [];
  if (telegramEnabled() && user.notify_telegram && user.telegram_chat_id) {
    jobs.push(['telegram', () => sendTelegram(user.telegram_chat_id, `${subject}\n\n${body}`, button)]);
  }
  if (emailEnabled() && user.notify_email) {
    jobs.push(['email', () => sendEmail(user.email, subject, `${body}${url ? `\n\n${url}` : ''}`)]);
  }
  if (pushEnabled() && user.notify_push) {
    jobs.push(['push', async () => { if (!(await sendPush(db, user.id, { title: subject, body, url, ack: ackUrl }))) throw new Error('no push'); }]);
  }
  const results = await Promise.allSettled(jobs.map(([, fn]) => fn()));
  for (const [i, r] of results.entries()) {
    const ch = jobs[i][0];
    await record(db, user.id, ch, type, subject, body, r.status === 'fulfilled' ? 'sent' : 'failed', extra);
    if (r.status === 'fulfilled') sent.push(ch);
  }
  return sent;
}

// Booking-related messages (reminders, demo). Demo messages never leave the app.
async function notify(db, userId, type, vars = {}, { isDemo = false } = {}) {
  const user = await db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  if (!user) return;
  const lang = user.language;
  const subject = t(lang, `n_${type}_s`) + (isDemo ? t(lang, 'demo_suffix') : '');
  await deliver(db, user, { type, subject, body: t(lang, `n_${type}_b`, vars), external: !isDemo });
}

module.exports = { notify, deliver, vapidKeys, sendEmail, telegramApi, sendTelegram, telegramEnabled, emailEnabled, pushEnabled, channels };
