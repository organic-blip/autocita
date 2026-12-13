// Fetches the applicant profile from AutoCita on demand. Nothing is cached.
const API_BASE = 'https://autocita-ecru.vercel.app';

async function getProfile() {
  const { code } = await chrome.storage.local.get('code');
  if (!code) return { ok: false, error: 'not_connected' };
  try {
    const res = await fetch(`${API_BASE}/api/ext/profile`, { headers: { Authorization: `Bearer ${code}` }, cache: 'no-store' });
    if (res.status === 401) return { ok: false, error: 'invalid_code' };
    if (res.status === 404) return { ok: false, error: 'no_profile' };
    if (!res.ok) return { ok: false, error: `http_${res.status}` };
    return { ok: true, profile: await res.json() };
  } catch (e) {
    return { ok: false, error: 'network' };
  }
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg?.type === 'getProfile') { getProfile().then(sendResponse); return true; }
  return false;
});
