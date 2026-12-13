// Notifications: in-app always; email and Telegram as preview unless configured.
// Bodies never contain identification numbers.
const { t } = require('./i18n');

async function sendTelegram(chatId, text) {
  const tokenEnv = process.env.TELEGRAM_BOT_TOKEN;
  const res = await fetch(`https://api.telegram.org/bot${tokenEnv}/sendMessage`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text }),
  });
  if (!res.ok) throw new Error(`Telegram HTTP ${res.status}`);
}

// type: activated | available | booked | failed | verification | paused
async function notify(db, userId, type, vars = {}, { isDemo = true } = {}) {
  const user = await db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  if (!user) return;
  const lang = user.language;
  const suffix = isDemo ? t(lang, 'demo_suffix') : '';
  const subject = t(lang, `n_${type}_s`) + suffix;
  const body = t(lang, `n_${type}_b`, vars);
  const ins = db.prepare(
    'INSERT INTO notifications (user_id, channel, type, subject, body, delivery) VALUES (?,?,?,?,?,?)'
  );
  await ins.run(userId, 'inapp', type, subject, body, 'sent');

  if (user.notify_email) {
    // No mail server in the MVP: record a preview. Plug SMTP in here later.
    await ins.run(userId, 'email', type, subject, body, 'preview');
  }
  if (user.notify_telegram && user.telegram_chat_id) {
    if (process.env.TELEGRAM_BOT_TOKEN) {
      const r = await ins.run(userId, 'telegram', type, subject, body, 'sent');
      await sendTelegram(user.telegram_chat_id, `${subject}\n${body}`).catch(() =>
        db.prepare("UPDATE notifications SET delivery = 'failed' WHERE id = ?").run(r.lastInsertRowid));
    } else {
      await ins.run(userId, 'telegram', type, subject, body, 'preview');
    }
  }
}

module.exports = { notify };
