// Turns on web push for this device (progressive enhancement).
(function () {
  const btn = document.getElementById('push-on');
  if (!btn) return;
  const status = document.getElementById('push-status');
  const say = (text) => { if (status) status.textContent = text; };
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return say(btn.dataset.unsupported);
  btn.hidden = false;
  const toKey = (b64) => {
    const raw = atob((b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from(raw, (c) => c.charCodeAt(0));
  };
  btn.addEventListener('click', async () => {
    btn.disabled = true;
    try {
      if (await Notification.requestPermission() !== 'granted') { btn.disabled = false; return say(btn.dataset.denied); }
      const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toKey(btn.dataset.key) });
      const j = sub.toJSON();
      const body = new URLSearchParams({ _csrf: btn.dataset.csrf, endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth });
      const res = await fetch('/settings/push', { method: 'POST', body, credentials: 'same-origin' });
      if (!res.ok) throw new Error('save');
      location.href = '/settings?ok=saved#channels';
    } catch {
      btn.disabled = false; say(btn.dataset.failed);
    }
  });
})();
