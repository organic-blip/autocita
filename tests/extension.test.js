// Tests the extension's form filler on sample forms (Spanish table layout,
// the local replica) and the server's extension API.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createReplica } = require('../replica/server');
const { openDb } = require('../src/db');
const { createEngine } = require('../src/engine');
const { createApp } = require('../src/app');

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
    const result = await page.evaluate((p) => window.AutoCitaFill(document, p), PROFILE);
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

test('extension API: code shown once, profile returned, revoke works', async () => {
  const db = await openDb(':memory:');
  const server = createApp({ db, engine: createEngine({ db }) }).listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  let cookie = '';
  const req = async (method, p, form, headers = {}) => {
    const res = await fetch(base + p, { method, redirect: 'manual', headers: { cookie, ...headers, ...(form ? { 'content-type': 'application/x-www-form-urlencoded' } : {}) }, body: form ? new URLSearchParams(form).toString() : undefined });
    const set = res.headers.get('set-cookie'); if (set) cookie = set.split(';')[0];
    return { status: res.status, text: await res.text() };
  };
  try {
    await req('POST', '/register', { email: 'x@example.test', password: 'password123' });
    const csrf = /name="_csrf" value="([a-f0-9]+)"/.exec((await req('GET', '/profile')).text)[1];
    await req('POST', '/profile', { _csrf: csrf, full_name: 'Ana Demo', doc_type: 'NIE', doc_number: 'X1234567T', nationality: 'Testland', contact_email: 'ana@example.test', phone: '+34600000000' });

    assert.equal((await req('GET', '/api/ext/profile')).status, 401);
    const page = await req('POST', '/settings/extension', { _csrf: csrf });
    const code = /(ac_[a-f0-9]{48})/.exec(page.text)[1];
    assert.ok(!(await req('GET', '/settings')).text.includes(code), 'code shown only once');
    const stored = await db.prepare('SELECT token_hash FROM extension_tokens').get();
    assert.notEqual(stored.token_hash, code, 'only the hash is stored');

    const r = await fetch(base + '/api/ext/profile', { headers: { Authorization: `Bearer ${code}` } });
    assert.equal(r.status, 200);
    const p = await r.json();
    assert.equal(p.docNumber, 'X1234567T');
    assert.equal(p.fullName, 'Ana Demo');

    await req('POST', '/settings/extension/revoke', { _csrf: csrf });
    assert.equal((await fetch(base + '/api/ext/profile', { headers: { Authorization: `Bearer ${code}` } })).status, 401);
  } finally { server.close(); }
});
