// Notifications. In-app is always stored. Telegram, email and web push are sent only
// when the server has the matching keys and the user turned the channel on.
// Messages never contain ID numbers or other personal data.
const webpush = require('web-push');
const { t } = require('./i18n');

const telegramEnabled = () => !!process.env.TELEGRAM_BOT_TOKEN;
const emailEnabled = () => !!(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
const pushEnabled = () => !!(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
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

async function sendEmail(to, subject, text) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.RESEND_API_KEY}` },
    body: JSON.stringify({ from: process.env.EMAIL_FROM, to, subject, text }),
  });
  if (!res.ok) throw new Error(`Email HTTP ${res.status}`);
}

async function sendPush(db, userId, payload) {
  const subs = await db.prepare('SELECT * FROM push_subscriptions WHERE user_id = ?').all(userId);
  if (!subs.length) return false;
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:support@autocita.invalid', process.env.VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY);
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
async function deliver(db, user, { type, subject, body, alertId = null, sightingId = null, feedbackToken = null, url = null, button = null, external = true }) {
  const extra = { alertId, sightingId };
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
    jobs.push(['push', async () => { if (!(await sendPush(db, user.id, { title: subject, body, url }))) throw new Error('no push'); }]);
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

module.exports = { notify, deliver, telegramApi, sendTelegram, telegramEnabled, emailEnabled, pushEnabled, channels };
