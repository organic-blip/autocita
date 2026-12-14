// Service worker: shows AutoCita alerts even when the site is closed.
self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { data = {}; }
  // Tell AutoCita the alert reached this device (used only to measure delivery time).
  const ack = typeof data.ack === 'string' && data.ack.startsWith(self.location.origin + '/api/push/ack/')
    ? fetch(data.ack, { method: 'POST', credentials: 'omit' }).catch(() => {}) : Promise.resolve();
  event.waitUntil(Promise.all([ack, self.registration.showNotification(data.title || 'AutoCita', {
    body: data.body || '', tag: 'autocita-alert', renotify: true, requireInteraction: true,
    data: { url: typeof data.url === 'string' && data.url.startsWith('https://') ? data.url : '/alerts' },
  })]));
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(clients.openWindow(event.notification.data.url));
});
