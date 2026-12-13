// Adds a "Fill my details" button to the official booking pages.
(function () {
  if (document.getElementById('autocita-fill-btn')) return;
  if (!document.querySelector('input:not([type=hidden]), select')) return;

  const LABELS = { docType: 'document type', docNumber: 'ID number', fullName: 'name', nationality: 'nationality', email: 'email', phone: 'phone' };
  const ERRORS = {
    not_connected: 'Connect the extension first: click the AutoCita icon and paste your connection code.',
    invalid_code: 'Your connection code no longer works. Create a new one in AutoCita Settings.',
    no_profile: 'Fill in your Applicant Profile in AutoCita first.',
    network: 'Could not reach AutoCita. Check your internet connection.',
  };

  const btn = document.createElement('button');
  btn.id = 'autocita-fill-btn';
  btn.type = 'button';
  btn.textContent = 'AutoCita: fill my details';
  document.body.appendChild(btn);

  const toast = document.createElement('div');
  toast.id = 'autocita-toast';
  toast.hidden = true;
  document.body.appendChild(toast);
  const show = (text, ok) => {
    toast.textContent = text; toast.className = ok ? 'ok' : 'err'; toast.hidden = false;
    clearTimeout(show.t); show.t = setTimeout(() => { toast.hidden = true; }, 9000);
  };

  btn.addEventListener('click', async () => {
    btn.disabled = true;
    const res = await chrome.runtime.sendMessage({ type: 'getProfile' });
    btn.disabled = false;
    if (!res?.ok) return show(ERRORS[res?.error] || 'Something went wrong. Try again.', false);
    const { filled } = window.AutoCitaFill(document, res.profile);
    if (!filled.length) return show('No matching fields on this page. Use the copy buttons in the AutoCita icon instead.', false);
    show(`Filled: ${filled.map((k) => LABELS[k]).join(', ')}. Check everything, then continue yourself.`, true);
  });
})();
