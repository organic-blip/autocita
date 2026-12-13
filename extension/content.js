// Adds a "Fill my details" button to the official booking pages.
// Filling only happens when the person clicks. Nothing is submitted.
(function () {
  if (document.getElementById('autocita-fill-btn')) return;
  if (!document.querySelector('input:not([type=hidden]), select')) return;

  const LABELS = { docType: 'document type', docNumber: 'ID number', fullName: 'name', nationality: 'nationality', email: 'email', phone: 'phone' };
  const ERRORS = {
    not_connected: 'Connect the extension first: click the AutoCita icon and paste your connection code.',
    invalid_code: 'This browser was disconnected. Create a new code in AutoCita → Settings.',
    expired_code: 'Your connection code expired. Create a new one in AutoCita → Settings.',
    no_profile: 'Complete your Applicant profile in AutoCita first.',
    too_many_requests: 'Too many requests. Wait a minute and try again.',
    network: 'Could not reach AutoCita. Check your internet connection.',
  };

  const btn = document.createElement('button');
  btn.id = 'autocita-fill-btn';
  btn.type = 'button';
  btn.textContent = 'AutoCita: fill my details';
  document.body.appendChild(btn);

  const toast = document.createElement('div');
  toast.id = 'autocita-toast';
  toast.setAttribute('role', 'status');
  toast.hidden = true;
  document.body.appendChild(toast);
  const show = (text, ok) => {
    toast.textContent = text; toast.className = ok ? 'ok' : 'err'; toast.hidden = false;
    clearTimeout(show.t); show.t = setTimeout(() => { toast.hidden = true; }, 10000);
  };

  btn.addEventListener('click', async () => {
    btn.disabled = true; btn.textContent = 'AutoCita: filling…';
    const res = await chrome.runtime.sendMessage({ type: 'getProfile' }).catch(() => ({ ok: false, error: 'network' }));
    btn.disabled = false; btn.textContent = 'AutoCita: fill my details';
    if (!res?.ok) return show(ERRORS[res?.error] || 'Something went wrong. Try again.', false);
    const { filled, elements } = window.AutoCitaFill(document, res.profile);
    if (!filled.length) return show('Nothing to fill on this page. You can copy values from the AutoCita icon instead.', false);
    elements.forEach((el) => { el.classList.add('autocita-filled'); setTimeout(() => el.classList.remove('autocita-filled'), 4000); });
    show(`Filled: ${filled.map((k) => LABELS[k]).join(', ')}. Check them, then continue yourself.`, true);
  });
})();
