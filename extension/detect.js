// Reads what the official page shows, only to pre-select the person's answer.
// Nothing is sent until the person clicks a button.
(function () {
  function AutoCitaDetect(doc) {
    const text = (doc.body?.innerText || doc.body?.textContent || '').toLowerCase();
    let suggested = null;
    if (/no hay citas disponibles/.test(text)) suggested = 'none';
    else if (/(seleccione|elija).{0,40}(cita|hora|fecha)|citas disponibles|hueco/.test(text) && doc.querySelector('input[type=radio]')) suggested = 'available';
    let office = null;
    for (const sel of doc.querySelectorAll('select')) {
      if (!/sede|oficina/i.test(`${sel.name} ${sel.id}`) || sel.selectedIndex <= 0) continue;
      office = (sel.options[sel.selectedIndex].text || '').trim().slice(0, 80) || null;
    }
    return { suggested, office };
  }
  if (typeof window !== 'undefined') window.AutoCitaDetect = AutoCitaDetect;
})();
