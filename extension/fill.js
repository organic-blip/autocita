// Fills applicant details into the visible form on the current page.
// It only types into fields. It never clicks buttons, submits forms,
// or touches CAPTCHA, SMS or verification code fields.
(function (root) {
  const RULES = {
    skip: /captcha|recaptcha|c[óo]digo|code|sms|otp|verificaci|token|contrase|password|fecha|date|caducidad|a[ñn]o|year/i,
    email: /e-?mail|correo/i,
    phone: /tel[ée]fono|phone|m[óo]vil|mobile/i,
    nationality: /nacionalidad|nationality|pa[ií]s de|country/i,
    fullName: /nombre|name|apellido/i,
    docNumber: /\bn\.?\s?i\.?\s?e\b|\bnie\b|pasaporte|passport|n[úu]m(ero)?\.? de documento|document(o)? (number|n[úu]m)|n[úu]mero de identidad|\bdni\b|documento de identidad/i,
  };
  const DOC_WORDS = { NIE: /\bn\.?i\.?e\b|\bnie\b/i, PASSPORT: /pasaporte|passport/i, DNI: /\bdni\b/i };

  // Own description: attributes and labels tied to this one field.
  function ownText(el) {
    const doc = el.ownerDocument;
    const parts = [el.id, el.name, el.placeholder, el.getAttribute('aria-label'), el.title];
    if (el.id) { const l = doc.querySelector(`label[for="${CSS.escape(el.id)}"]`); if (l) parts.push(l.textContent); }
    const wrap = el.closest('label'); if (wrap) parts.push(wrap.textContent);
    const cell = el.closest('td'); if (cell && cell.previousElementSibling) parts.push(cell.previousElementSibling.textContent);
    return parts.filter(Boolean).join(' ').replace(/\s+/g, ' ');
  }
  // Fallback: the small row around the field, only if that row holds no other field.
  function rowText(el) {
    const row = el.closest('tr, .form-group, li, p');
    if (!row || row.querySelectorAll('input, select, textarea').length !== 1) return '';
    return row.textContent.replace(/\s+/g, ' ').slice(0, 120);
  }
  const describe = (el) => `${ownText(el)} ${rowText(el)}`;

  function classify(el, text) {
    if (!text.trim()) return null;
    if (el.type === 'email' || RULES.email.test(text)) return 'email';
    if (el.type === 'tel' || RULES.phone.test(text)) return 'phone';
    if (RULES.nationality.test(text)) return 'nationality';
    if (RULES.docNumber.test(text)) return 'docNumber';
    if (RULES.fullName.test(text)) return 'fullName';
    return null;
  }

  function visible(el) {
    if (el.disabled || el.readOnly) return false;
    if (el.type === 'hidden') return false;
    const s = el.ownerDocument.defaultView.getComputedStyle(el);
    return s.display !== 'none' && s.visibility !== 'hidden' && (el.offsetWidth > 0 || el.offsetHeight > 0 || el.getClientRects().length > 0);
  }

  function setValue(el, value) {
    const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }

  const norm = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

  function selectOption(sel, wanted) {
    const w = norm(wanted);
    const opt = [...sel.options].find((o) => norm(o.text) === w) || [...sel.options].find((o) => norm(o.text).includes(w) || (w.length > 3 && w.includes(norm(o.text)) && norm(o.text).length > 3));
    if (!opt) return false;
    setValue(sel, opt.value);
    return true;
  }

  function fill(doc, profile) {
    const filled = new Set(); const touched = [];
    const fields = [...doc.querySelectorAll('input, select, textarea')].filter(visible);

    // Document type (radio buttons or a select)
    const docRe = DOC_WORDS[profile.docType];
    if (docRe) {
      for (const el of fields) {
        if (el.type === 'radio' && docRe.test(`${el.value} ${ownText(el)}`) && !el.checked) {
          el.click(); filled.add('docType'); touched.push(el); break;
        }
        if (el.tagName === 'SELECT' && /tipo|document|type/i.test(describe(el))) {
          const opt = [...el.options].find((o) => docRe.test(o.text));
          if (opt) { setValue(el, opt.value); filled.add('docType'); touched.push(el); break; }
        }
      }
    }

    for (const el of fields) {
      if (el.type === 'radio' || el.type === 'checkbox' || el.type === 'submit' || el.type === 'button') continue;
      if (RULES.skip.test(`${el.id} ${el.name} ${el.placeholder || ''} ${el.getAttribute('aria-label') || ''}`)) continue;
      const key = classify(el, ownText(el)) || classify(el, rowText(el));
      if (!key || (el.tagName === 'SELECT' && key !== 'nationality')) continue;
      if (key === 'nationality' && el.tagName === 'SELECT') {
        if (selectOption(el, profile.nationality)) { filled.add(key); touched.push(el); }
        continue;
      }
      if (el.value && el.value.trim() && key !== 'email') { filled.add(key); continue; } // keep what's already there
      setValue(el, profile[key]);
      filled.add(key); touched.push(el);
    }
    return { filled: [...filled], elements: touched };
  }

  root.AutoCitaFill = fill;
  if (typeof module !== 'undefined') module.exports = { fill };
})(typeof window !== 'undefined' ? window : globalThis);
