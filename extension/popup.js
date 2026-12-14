const $ = (id) => document.getElementById(id);
const FIELDS = [['fullName', 'Full name'], ['docType', 'Document'], ['docNumber', 'ID number'], ['nationality', 'Nationality'], ['phone', 'Phone'], ['email', 'Email']];
const APP = 'https://autocita-ecru.vercel.app';
const PROBLEMS = {
  no_profile: ['Your Applicant profile is empty. Complete it in AutoCita, then try again.', 'Complete profile', `${APP}/profile`],
  network: ['Could not reach AutoCita. Check your internet connection.', null, null],
  too_many_requests: ['Too many requests. Wait a minute and try again.', null, null],
};
const CONNECT_ERRORS = {
  bad_format: 'That does not look like an AutoCita code. It starts with "ac_" (customers) or "pt_" (partners).',
  invalid_code: 'That code is not valid. Create a new one in AutoCita Settings.',
  expired_code: 'That code has expired. Create a new one in AutoCita Settings.',
};

function view(name, status, cls = '') {
  for (const id of ['loading', 'connect', 'problem', 'main']) $(id).hidden = id !== name;
  $('status').textContent = status; $('status').className = `badge ${cls}`;
}

function render(res) {
  if (res.ok && res.partner) { view('main', 'Partner', 'green'); $('who').textContent = `${res.partner.name} (verified partner)`; $('fields').replaceChildren(); return; }
  if (res.ok) return showProfile(res.profile);
  if (['not_connected', 'invalid_code', 'expired_code'].includes(res.error)) {
    view('connect', 'Not connected');
    if (res.error !== 'not_connected') $('connect-msg').textContent = CONNECT_ERRORS[res.error];
    return;
  }
  const [msg, label, href] = PROBLEMS[res.error] || ['Something went wrong. Try again.', null, null];
  view('problem', 'Needs attention', 'amber');
  $('problem-msg').textContent = msg;
  $('problem-link').hidden = !href;
  if (href) { $('problem-link').textContent = label; $('problem-link').href = href; }
}

function showProfile(p) {
  view('main', 'Connected', 'green');
  $('who').textContent = p.fullName;
  $('fields').replaceChildren(...FIELDS.map(([k, label]) => {
    const row = document.createElement('div'); row.className = 'field';
    const l = document.createElement('span'); l.className = 'label'; l.textContent = label;
    const v = document.createElement('span'); v.className = 'value'; v.textContent = k === 'docNumber' ? `••••${String(p[k]).slice(-4)}` : p[k];
    const b = document.createElement('button'); b.className = 'copy'; b.textContent = 'Copy'; b.setAttribute('aria-label', `Copy ${label}`);
    b.addEventListener('click', async () => {
      await navigator.clipboard.writeText(String(p[k]));
      b.textContent = 'Copied'; setTimeout(() => { b.textContent = 'Copy'; }, 1500);
    });
    row.append(l, v, b);
    return row;
  }));
}

async function load() {
  view('loading', '…');
  render(await chrome.runtime.sendMessage({ type: 'getProfile' }));
}

$('save').addEventListener('click', async () => {
  $('connect-msg').textContent = '';
  $('save').disabled = true; $('save').textContent = 'Connecting…';
  const res = await chrome.runtime.sendMessage({ type: 'connect', code: $('code').value.trim() });
  $('save').disabled = false; $('save').textContent = 'Connect';
  if (!res.ok && CONNECT_ERRORS[res.error]) { $('connect-msg').textContent = CONNECT_ERRORS[res.error]; return; }
  $('code').value = '';
  render(res);
});
$('code').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('save').click(); });
$('retry').addEventListener('click', load);
$('disconnect').addEventListener('click', async () => {
  $('disconnect').disabled = true;
  await chrome.runtime.sendMessage({ type: 'disconnect' });
  $('disconnect').disabled = false;
  load();
});
load();
