// Service worker: shows AutoCita alerts even when the site is closed.
self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { data = {}; }
  event.waitUntil(self.registration.showNotification(data.title || 'AutoCita', {
    body: data.body || '', tag: 'autocita-alert', renotify: true, requireInteraction: true,
    data: { url: typeof data.url === 'string' && data.url.startsWith('https://') ? data.url : '/alerts' },
  }));
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(clients.openWindow(event.notification.data.url));
});
