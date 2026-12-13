// Show/hide password toggle (progressive enhancement).
document.querySelectorAll('[data-toggle-password]').forEach((btn) => {
  const input = document.getElementById(btn.dataset.togglePassword);
  btn.hidden = false;
  btn.addEventListener('click', () => {
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    btn.textContent = show ? btn.dataset.hide : btn.dataset.show;
    btn.setAttribute('aria-pressed', String(show));
  });
});
