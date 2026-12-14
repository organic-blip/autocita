// Adds a "Fill my details" button to the official booking pages.
// Filling only happens when the person clicks. Nothing is submitted.
(function () {
  if (document.getElementById('autocita-share-btn')) return;
  const hasForm = !!document.querySelector('input:not([type=hidden]), select');

  const LABELS = { docType: 'document type', docNumber: 'ID number', fullName: 'name', nationality: 'nationality', email: 'email', phone: 'phone' };
  const ERRORS = {
    not_connected: 'Connect the extension first: click the AutoCita icon and paste your connection code.',
    invalid_code: 'This browser was disconnected. Create a new code in AutoCita → Settings.',
    expired_code: 'Your connection code expired. Create a new one in AutoCita → Settings.',
    no_profile: 'Complete your Applicant profile in AutoCita first.',
    too_many_requests: 'Too many requests. Wait a minute and try again.',
    network: 'Could not reach AutoCita. Check your internet connection.',
  };

  const bar = document.createElement('div');
  bar.id = 'autocita-bar';
  document.body.appendChild(bar);
  const btn = document.createElement('button');
  btn.id = 'autocita-fill-btn';
  btn.type = 'button';
  btn.textContent = 'AutoCita: fill my details';
  if (hasForm) bar.appendChild(btn);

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

  // ---- Share availability: helps others waiting for the same appointment ----
  const shareBtn = document.createElement('button');
  shareBtn.id = 'autocita-share-btn';
  shareBtn.type = 'button';
  shareBtn.textContent = 'AutoCita: share availability';
  bar.appendChild(shareBtn);

  const el = (tag, props = {}, children = []) => { const n = Object.assign(document.createElement(tag), props); children.forEach((c) => n.append(c)); return n; };
  let panel = null;
  shareBtn.addEventListener('click', async () => {
    if (panel) { panel.remove(); panel = null; return; }
    shareBtn.disabled = true;
    const ctx = await chrome.runtime.sendMessage({ type: 'getContext' }).catch(() => ({ ok: false, error: 'network' }));
    shareBtn.disabled = false;
    if (!ctx?.ok) return show(ERRORS[ctx?.error] || 'Something went wrong. Try again.', false);
    const { provinces, procedures, suggestion } = ctx.context;
    const seen = window.AutoCitaDetect(document);
    const province = el('select', { id: 'autocita-province' }, provinces.map((p) => el('option', { value: p.id, textContent: p.name })));
    const procedure = el('select', { id: 'autocita-procedure' }, procedures.map((p) => el('option', { value: p.id, textContent: p.name })));
    if (suggestion) { province.value = suggestion.province; procedure.value = suggestion.procedure; }
    const office = el('input', { id: 'autocita-office', maxLength: 80, value: seen.office || suggestion?.office || '', placeholder: 'Any office' });
    const yes = el('button', { type: 'button', className: 'yes', textContent: 'Appointments are showing' });
    const no = el('button', { type: 'button', className: 'no', textContent: 'No appointments' });
    if (seen.suggested === 'available') yes.classList.add('suggested');
    if (seen.suggested === 'none') no.classList.add('suggested');
    panel = el('div', { id: 'autocita-panel', role: 'dialog', ariaLabel: 'Share availability' }, [
      el('strong', { textContent: 'What does this page show you right now?' }),
      el('p', { textContent: 'AutoCita alerts people waiting for this appointment. Only the province, procedure and office are shared. Never your details.' }),
      el('label', { textContent: 'Province' }, [province]), el('label', { textContent: 'Procedure' }, [procedure]), el('label', { textContent: 'Office (optional)' }, [office]),
      el('div', { className: 'actions' }, [yes, no]),
    ]);
    document.body.appendChild(panel);
    const send = async (state) => {
      yes.disabled = no.disabled = true;
      const r = await chrome.runtime.sendMessage({ type: 'share', report: { province: province.value, procedure: procedure.value, office: office.value.trim(), state } })
        .catch(() => ({ ok: false, error: 'network' }));
      yes.disabled = no.disabled = false;
      if (!r?.ok) return show(r?.error === 'too_many_requests' ? 'You have shared a lot this hour. Thank you! Try again later.' : (ERRORS[r?.error] || 'Could not share. Try again.'), false);
      panel.remove(); panel = null;
      show(state === 'available' ? `Thank you! ${r.notified} ${r.notified === 1 ? 'person was' : 'people were'} alerted. Book yours now.` : 'Thank you! This helps others know when to look.', true);
    };
    yes.addEventListener('click', () => send('available'));
    no.addEventListener('click', () => send('none'));
  });
})();
