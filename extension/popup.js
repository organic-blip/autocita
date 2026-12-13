const $ = (id) => document.getElementById(id);
const LABELS = [['fullName', 'Full name'], ['docType', 'Document type'], ['docNumber', 'ID number'], ['nationality', 'Nationality'], ['phone', 'Phone'], ['email', 'Email']];
const ERRORS = { invalid_code: 'That code is not valid. Create a new one in AutoCita Settings.', no_profile: 'Connected, but your Applicant Profile is empty. Fill it in on AutoCita first.', network: 'Could not reach AutoCita.' };

async function load() {
  const { code } = await chrome.storage.local.get('code');
  if (!code) { $('connect').hidden = false; $('main').hidden = true; return; }
  const res = await chrome.runtime.sendMessage({ type: 'getProfile' });
  if (!res.ok) {
    if (res.error === 'invalid_code') await chrome.storage.local.remove('code');
    $('connect').hidden = false; $('main').hidden = true;
    $('connect-msg').textContent = ERRORS[res.error] || 'Something went wrong.';
    return;
  }
  const p = res.profile;
  $('connect').hidden = true; $('main').hidden = false;
  $('who').textContent = `Connected: ${p.fullName}`;
  $('fields').replaceChildren(...LABELS.map(([k, label]) => {
    const row = document.createElement('div'); row.className = 'field';
    const value = k === 'docNumber' ? `••••${String(p[k]).slice(-4)}` : p[k];
    row.innerHTML = '<span class="label"></span><span class="value"></span><button class="copy">Copy</button>';
    row.querySelector('.label').textContent = label;
    row.querySelector('.value').textContent = value;
    row.querySelector('.copy').addEventListener('click', async (e) => {
      await navigator.clipboard.writeText(String(p[k]));
      e.target.textContent = 'Copied'; setTimeout(() => { e.target.textContent = 'Copy'; }, 1500);
    });
    return row;
  }));
}

$('save').addEventListener('click', async () => {
  const code = $('code').value.trim();
  if (!/^ac_[a-f0-9]{48}$/.test(code)) { $('connect-msg').textContent = 'That does not look like an AutoCita code.'; return; }
  await chrome.storage.local.set({ code });
  $('code').value = '';
  load();
});
$('disconnect').addEventListener('click', async () => { await chrome.storage.local.remove('code'); load(); });
load();
