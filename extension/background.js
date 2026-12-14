// Talks to AutoCita on demand. The profile is never stored by the extension.
const API_BASE = 'https://autocita-ecru.vercel.app';
const CODE_RE = /^(ac|pt)_[a-f0-9]{48}$/; // ac_ = customer, pt_ = verified partner
const isPartner = async () => String((await chrome.storage.local.get('code')).code || '').startsWith('pt_');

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
      case 'getProfile': {
        if (await isPartner()) { const r = await call('/api/partner/context'); return r.ok ? { ok: true, partner: r.data.partner } : r; }
        const r = await call('/api/ext/profile'); return r.ok ? { ok: true, profile: r.data } : r;
      }
      case 'connect': {
        if (!CODE_RE.test(String(msg.code || ''))) return { ok: false, error: 'bad_format' };
        await chrome.storage.local.set({ code: msg.code });
        const partner = msg.code.startsWith('pt_');
        const r = await call(partner ? '/api/partner/context' : '/api/ext/profile');
        if (!r.ok && r.error !== 'no_profile' && r.error !== 'network') await chrome.storage.local.remove('code');
        if (!r.ok) return r;
        return partner ? { ok: true, partner: r.data.partner } : { ok: true, profile: r.data };
      }
      case 'getContext': {
        const partner = await isPartner();
        const r = await call(partner ? '/api/partner/context' : '/api/ext/context');
        return r.ok ? { ok: true, context: { ...r.data, partner } } : r;
      }
      case 'share': {
        const p = msg.report || {};
        const partner = await isPartner();
        const report = {
          province: String(p.province || '').slice(0, 40), procedure: String(p.procedure || '').slice(0, 40), office: String(p.office || '').slice(0, 80),
          state: p.state === 'available' ? 'available' : (partner ? 'unavailable' : 'none'), observedAt: Number(p.observedAt) || Date.now(),
        };
        const r = await call(partner ? '/api/partner/report' : '/api/ext/sighting', 'POST', report);
        return r.ok ? { ok: true, notified: r.data.notified || 0, verified: !!r.data.verified } : r;
      }
      case 'disconnect': { await call('/api/ext/disconnect', 'POST'); await chrome.storage.local.remove('code'); return { ok: true }; }
      default: return { ok: false, error: 'unknown' };
    }
  })().then(sendResponse);
  return true;
});
