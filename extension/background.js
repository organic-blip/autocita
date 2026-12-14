// Talks to AutoCita on demand. The profile is never stored by the extension.
const API_BASE = 'https://autocita-ecru.vercel.app';
const CODE_RE = /^ac_[a-f0-9]{48}$/;

async function call(path, method = 'GET', body) {
  const { code } = await chrome.storage.local.get('code');
  if (!code) return { ok: false, error: 'not_connected' };
  try {
    const headers = { Authorization: `Bearer ${code}`, ...(body ? { 'Content-Type': 'application/json' } : {}) };
    const res = await fetch(`${API_BASE}${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined, cache: 'no-store', credentials: 'omit' });
    const body = await res.json().catch(() => ({}));
    if (res.ok) return { ok: true, data: body };
    // A revoked or expired code cannot recover: forget it so the popup asks for a new one.
    if (res.status === 401) await chrome.storage.local.remove('code');
    return { ok: false, error: body.error || `http_${res.status}` };
  } catch {
    return { ok: false, error: 'network' };
  }
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  // Only accept messages from this extension's own pages and content scripts.
  if (sender.id !== chrome.runtime.id) return false;
  (async () => {
    switch (msg?.type) {
      case 'getProfile': { const r = await call('/api/ext/profile'); return r.ok ? { ok: true, profile: r.data } : r; }
      case 'connect': {
        if (!CODE_RE.test(String(msg.code || ''))) return { ok: false, error: 'bad_format' };
        await chrome.storage.local.set({ code: msg.code });
        const r = await call('/api/ext/profile');
        if (!r.ok && r.error !== 'no_profile' && r.error !== 'network') await chrome.storage.local.remove('code');
        return r.ok ? { ok: true, profile: r.data } : r;
      }
      case 'getContext': { const r = await call('/api/ext/context'); return r.ok ? { ok: true, context: r.data } : r; }
      case 'share': {
        const p = msg.report || {};
        const report = { province: String(p.province || '').slice(0, 40), procedure: String(p.procedure || '').slice(0, 40), office: String(p.office || '').slice(0, 80), state: p.state === 'available' ? 'available' : 'none' };
        const r = await call('/api/ext/sighting', 'POST', report);
        return r.ok ? { ok: true, notified: r.data.notified || 0 } : r;
      }
      case 'disconnect': { await call('/api/ext/disconnect', 'POST'); await chrome.storage.local.remove('code'); return { ok: true }; }
      default: return { ok: false, error: 'unknown' };
    }
  })().then(sendResponse);
  return true;
});
