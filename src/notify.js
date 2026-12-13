// Notifications: always stored in-app. Telegram is sent only when the server
// has TELEGRAM_BOT_TOKEN and the user added a chat ID. No ID numbers in messages.
const { t } = require('./i18n');

const telegramEnabled = () => !!process.env.TELEGRAM_BOT_TOKEN;

async function sendTelegram(chatId, text) {
  const res = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat_id: chatId, text }),
  });
  if (!res.ok) throw new Error(`Telegram HTTP ${res.status}`);
}

async function notify(db, userId, type, vars = {}, { isDemo = false } = {}) {
  const user = await db.prepare('SELECT language, notify_telegram, telegram_chat_id FROM users WHERE id = ?').get(userId);
  if (!user) return;
  const lang = user.language;
  const subject = t(lang, `n_${type}_s`) + (isDemo ? t(lang, 'demo_suffix') : '');
  const body = t(lang, `n_${type}_b`, vars);
  await db.prepare("INSERT INTO notifications (user_id, channel, type, subject, body, delivery) VALUES (?, 'inapp', ?, ?, ?, 'sent')")
    .run(userId, type, subject, body);
  if (!isDemo && telegramEnabled() && user.notify_telegram && user.telegram_chat_id) {
    const ok = await sendTelegram(user.telegram_chat_id, `${subject}\n${body}`).then(() => true, () => false);
    await db.prepare("INSERT INTO notifications (user_id, channel, type, subject, body, delivery, read) VALUES (?, 'telegram', ?, ?, ?, ?, 1)")
      .run(userId, type, subject, body, ok ? 'sent' : 'failed');
  }
}

module.exports = { notify, telegramEnabled };
