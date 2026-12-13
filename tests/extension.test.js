// Tests the extension's form filler on sample forms (Spanish table layout,
// the local replica) and the server's extension API.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createReplica } = require('../replica/server');

const chrome = process.env.CHROME_PATH || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => fs.existsSync(p));
const FILL = fs.readFileSync(path.join(__dirname, '..', 'extension', 'fill.js'), 'utf8');
const PROFILE = { fullName: 'Ana Demo Ejemplo', docType: 'NIE', docNumber: 'X1234567T', nationality: 'Colombia', email: 'ana@example.test', phone: '600000000' };

// Spanish government-style form: table layout, labels in the previous cell.
const SPANISH_FORM = `<!doctype html><html><body><form id="f" onsubmit="window.submitted=true;return false">
<table>
<tr><td>Tipo de documento</td><td><label><input type="radio" name="rdbTipoDoc" value="N.I.E."> N.I.E.</label> <label><input type="radio" name="rdbTipoDoc" value="PASAPORTE"> PASAPORTE</label></td></tr>
<tr><td>N.I.E.</td><td><input type="text" id="txtIdCitado" name="txtIdCitado"></td></tr>
<tr><td>Nombre y apellidos</td><td><input type="text" id="txtDesCitado" name="txtDesCitado"></td></tr>
<tr><td>País de nacionalidad</td><td><select id="txtPaisNac" name="txtPaisNac"><option value="">Seleccione</option><option value="104">COLOMBIA</option><option value="105">COREA</option></select></td></tr>
<tr><td>Teléfono</td><td><input type="text" id="txtTelefonoCitado"></td></tr>
<tr><td>Correo electrónico</td><td><input type="text" id="emailUNO"></td></tr>
<tr><td>Repita el correo electrónico</td><td><input type="text" id="emailDOS"></td></tr>
<tr><td>Código SMS</td><td><input type="text" id="txtCodigoVerificacion"></td></tr>
<tr><td>Captcha</td><td><input type="text" id="captcha"></td></tr>
</table><button id="btnEnviar">Aceptar</button></form></body></html>`;

test('filler: Spanish table form, never touches SMS/CAPTCHA, never submits', { skip: !chrome && 'no Chrome' }, async () => {
  const { chromium } = require('playwright-core');
  const browser = await chromium.launch({ executablePath: chrome });
  try {
    const page = await browser.newPage();
    await page.setContent(SPANISH_FORM);
    await page.addScriptTag({ content: FILL });
    const result = await page.evaluate((p) => { const r = window.AutoCitaFill(document, p); return { filled: r.filled, count: r.elements.length }; }, PROFILE);
    const v = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('input[type=text],select')].map((e) => [e.id, e.value])));
    assert.equal(v.txtIdCitado, 'X1234567T');
    assert.equal(v.txtDesCitado, 'Ana Demo Ejemplo');
    assert.equal(v.txtPaisNac, '104');
    assert.equal(v.txtTelefonoCitado, '600000000');
    assert.equal(v.emailUNO, 'ana@example.test');
    assert.equal(v.emailDOS, 'ana@example.test');
    assert.equal(v.txtCodigoVerificacion, '', 'SMS code must stay empty');
    assert.equal(v.captcha, '', 'CAPTCHA must stay empty');
    assert.ok(await page.evaluate(() => document.querySelector('input[value="N.I.E."]').checked));
    assert.equal(await page.evaluate(() => window.submitted), undefined, 'must not submit');
    assert.deepEqual(result.filled.sort(), ['docNumber', 'docType', 'email', 'fullName', 'nationality', 'phone']);
    assert.equal(result.count, 7, 'filled elements returned for highlighting');
  } finally { await browser.close(); }
});

test('filler: works on the local replica details and contact steps', { skip: !chrome && 'no Chrome' }, async () => {
  const { chromium } = require('playwright-core');
  const { app } = createReplica();
  const server = app.listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ executablePath: chrome });
  try {
    const page = await browser.newPage();
    await page.goto(base + '/');
    await page.getByRole('button', { name: 'Accept' }).click();
    await page.getByRole('button', { name: 'Continue without digital ID' }).click();
    await page.addScriptTag({ content: FILL });
    await page.evaluate((p) => window.AutoCitaFill(document, { ...p, nationality: 'Testland' }), PROFILE);
    assert.equal(await page.getByLabel('Document number').inputValue(), 'X1234567T');
    assert.equal(await page.getByLabel('Full name').inputValue(), 'Ana Demo Ejemplo');
    assert.equal(await page.getByLabel('Nationality').inputValue(), 'Testland');
    await page.getByRole('button', { name: 'Accept' }).click(); // the person clicks
    await page.getByRole('button', { name: 'Request appointment' }).click();
    await page.getByRole('button', { name: 'Next' }).click();
    await page.addScriptTag({ content: FILL });
    await page.evaluate((p) => window.AutoCitaFill(document, p), PROFILE);
    assert.equal(await page.getByLabel('Phone').inputValue(), '600000000');
    assert.equal(await page.getByLabel('Email', { exact: true }).inputValue(), 'ana@example.test');
    assert.equal(await page.getByLabel('Repeat email').inputValue(), 'ana@example.test');
  } finally { await browser.close(); server.close(); }
});

test('extension manifest: minimal permissions, official sites only, no remote code', () => {
  const m = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'extension', 'manifest.json'), 'utf8'));
  assert.deepEqual(m.permissions, ['storage']);
  assert.deepEqual(m.host_permissions, ['https://autocita-ecru.vercel.app/*']);
  for (const match of m.content_scripts[0].matches) assert.match(match, /^https:\/\/(icp\.administracionelectronica\.gob\.es|sede\.administracionespublicas\.gob\.es|ssweb\.seap\.minhap\.es)\/icpplus\/\*$/);
  const all = fs.readdirSync(path.join(__dirname, '..', 'extension')).map((f) => fs.readFileSync(path.join(__dirname, '..', 'extension', f), 'utf8')).join('\n');
  assert.doesNotMatch(all, /\beval\(|new Function|\.submit\(\)|requestSubmit/, 'no eval, no form submission');
});

test('extension popup: states for not connected, connected and expired code', { skip: !chrome && 'no Chrome' }, async () => {
  const { chromium } = require('playwright-core');
  const browser = await chromium.launch({ executablePath: chrome });
  const open = async (response) => {
    const p = await browser.newPage();
    await p.addInitScript((r) => { window.chrome = { runtime: { sendMessage: async () => r } }; }, response);
    await p.goto('file://' + path.join(__dirname, '..', 'extension', 'popup.html'));
    await p.waitForFunction(() => document.getElementById('loading').hidden);
    return p;
  };
  try {
    let p = await open({ ok: false, error: 'not_connected' });
    assert.ok(await p.isVisible('#connect'));
    p = await open({ ok: true, profile: { fullName: 'Ana Demo', docType: 'NIE', docNumber: 'X1234567T', nationality: 'Testland', email: 'a@example.test', phone: '600' } });
    assert.ok(await p.isVisible('#main'));
    assert.equal(await p.textContent('#who'), 'Ana Demo');
    assert.ok((await p.textContent('#fields')).includes('••••567T'));
    assert.ok(!(await p.textContent('#fields')).includes('X1234567T'), 'ID masked in popup');
    p = await open({ ok: false, error: 'expired_code' });
    assert.match(await p.textContent('#connect-msg'), /expired/);
    p = await open({ ok: false, error: 'no_profile' });
    assert.ok(await p.isVisible('#problem'));
  } finally { await browser.close(); }
});
