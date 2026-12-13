// Show only the selected province's offices.
const sel = document.getElementById('province');
if (sel) sel.addEventListener('change', () => {
  document.querySelectorAll('.demo-offices').forEach((el) => {
    const show = el.dataset.province === sel.value;
    el.hidden = !show;
    if (!show) el.querySelectorAll('input').forEach((i) => { i.checked = false; });
  });
});
