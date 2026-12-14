// Telegram connection: the user taps a one-time link (t.me/<bot>?start=<code>),
// Telegram calls our webhook, and we store their chat ID. No IDs are typed by hand.
const crypto = require('node:crypto');
const { telegramApi, sendTelegram, telegramEnabled } = require('./notify');
const sec = require('./security');
const { t } = require('./i18n');

const LINK_MS = 15 * 60000;
// Webhook secret derived from the bot token, so no extra setting is needed.
const webhookSecret = () => crypto.createHash('sha256').update(`autocita-tg:${process.env.TELEGRAM_BOT_TOKEN}`).digest('hex').slice(0, 48);

async function meta(db, key, value) {
  if (value === undefined) return (await db.prepare('SELECT value FROM meta WHERE key = ?').get(key))?.value ?? null;
  await db.prepare('INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, value);
}

// Registers the webhook and learns the bot's username once per server address.
async function ensureSetup(db, baseUrl) {
  if (!telegramEnabled()) return null;
  const url = `${process.env.APP_URL || baseUrl}/api/telegram/webhook`;
  const tokenTag = sec.sha256(process.env.TELEGRAM_BOT_TOKEN).slice(0, 12);
  try {
    if (await meta(db, 'tg_webhook') !== `${tokenTag}|${url}`) {
      await telegramApi('setWebhook', { url, secret_token: webhookSecret(), allowed_updates: ['message'] });
      await meta(db, 'tg_webhook', `${tokenTag}|${url}`);
    }
    let username = await meta(db, 'tg_username');
    if (!username || await meta(db, 'tg_token') !== tokenTag) {
      username = (await telegramApi('getMe', {})).result.username;
      await meta(db, 'tg_username', username);
      await meta(db, 'tg_token', tokenTag);
    }
    return username;
  } catch (e) {
    console.error(`[telegram] setup failed: ${e.message}`);
    return null;
  }
}

async function createLink(db, userId) {
  const code = sec.token(16);
  await db.batch([
    ['DELETE FROM telegram_links WHERE user_id = ?', [userId]],
    ['INSERT INTO telegram_links (code_hash, user_id, expires_at) VALUES (?,?,?)', [sec.sha256(code), userId, Date.now() + LINK_MS]],
  ]);
  return code;
}

function validSecret(header) {
  const a = Buffer.from(String(header || ''));
  const b = Buffer.from(webhookSecret());
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// Handles /start <code> and /stop. Always answers 200 so Telegram doesn't retry.
async function handleUpdate(db, update) {
  const msg = update?.message;
  const chatId = msg?.chat?.id;
  const text = String(msg?.text || '').trim();
  if (!chatId || msg.chat.type !== 'private') return;
  const start = /^\/start(?:@\w+)?\s+([a-f0-9]{32})$/.exec(text);
  if (start) {
    const link = await db.prepare('SELECT * FROM telegram_links WHERE code_hash = ? AND expires_at > ?').get(sec.sha256(start[1]), Date.now());
    if (!link) return sendTelegram(chatId, t('en', 'tg_link_invalid')).catch(() => {});
    const user = await db.prepare('SELECT language FROM users WHERE id = ?').get(link.user_id);
    await db.batch([
      ['UPDATE users SET telegram_chat_id = ?, notify_telegram = 1 WHERE id = ?', [String(chatId), link.user_id]],
      ['DELETE FROM telegram_links WHERE user_id = ?', [link.user_id]],
    ]);
    return sendTelegram(chatId, t(user?.language || 'en', 'tg_connected')).catch(() => {});
  }
  if (/^\/stop\b/.test(text)) {
    await db.prepare('UPDATE users SET telegram_chat_id = NULL, notify_telegram = 0 WHERE telegram_chat_id = ?').run(String(chatId));
    return sendTelegram(chatId, t('en', 'tg_stopped')).catch(() => {});
  }
  if (/^\/start\b/.test(text)) return sendTelegram(chatId, t('en', 'tg_hello')).catch(() => {});
}

module.exports = { ensureSetup, createLink, validSecret, handleUpdate, webhookSecret };
