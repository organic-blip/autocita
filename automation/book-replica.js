// Playwright booking assistant for the LOCAL REPLICA only.
// Hard guard: refuses any host that is not localhost/127.0.0.1.
// Never solves human checks; hands verification steps to a person.
//
// Usage:
//   node automation/book-replica.js --base http://127.0.0.1:4100 [--interval 60] [--max-checks 20]
//        [--verification human|demo-inbox] [--headed]
const readline = require('node:readline/promises');

function args() {
  const a = process.argv.slice(2), o = { base: 'http://127.0.0.1:4100', interval: 60, maxChecks: 20, verification: 'human', headed: false };
  for (let i = 0; i < a.length; i++) {
    if (a[i] === '--base') o.base = a[++i];
    else if (a[i] === '--interval') o.interval = Number(a[++i]);
    else if (a[i] === '--max-checks') o.maxChecks = Number(a[++i]);
    else if (a[i] === '--verification') o.verification = a[++i];
    else if (a[i] === '--headed') o.headed = true;
  }
  return o;
}

function assertLocal(base) {
  const host = new URL(base).hostname;
  if (!['localhost', '127.0.0.1', '::1'].includes(host)) {
    throw new Error(`Refusing to run against "${host}". This tool only drives the local replica.`);
  }
}

const MIN_INTERVAL_SEC = 3; // floor even for local demos; real use would follow provider limits
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Fictional applicant (never real data)
const APPLICANT = {
  province: 'Madrid', procedure: 'Fingerprints (TIE issue)', office: 'Madrid Demo Office 1',
  docType: 'NIE', docNumber: 'X0000000T', fullName: 'Ana Demo Ejemplo', nationality: 'Testland',
  phone: '+34600000000', email: 'ana.demo@example.test',
};

async function getCode(page, base, mode) {
  if (mode === 'demo-inbox') {
    // Local demo only: read the code the replica "sent" to the fictional phone.
    const r = await fetch(new URL('/admin/inbox', base));
    return (await r.json()).code;
  }
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const code = await rl.question('Manual step: enter the SMS code sent to the applicant: ');
  rl.close();
  return code.trim();
}

// Runs the journey once. Returns {outcome, reference?}
async function attempt(page, o, log) {
  const res = await page.goto(o.base + '/');
  if (res.status() === 429) return { outcome: 'rate_limited' };
  if (res.status() === 503) return { outcome: 'service_unavailable' };

  await page.getByLabel('Province').selectOption(APPLICANT.province);
  await page.getByLabel('Procedure').selectOption(APPLICANT.procedure);
  await page.getByRole('button', { name: 'Accept' }).click();

  if (await page.locator('#human-check').count()) return { outcome: 'manual_action_required', reason: 'human verification step' };
  await page.getByRole('button', { name: 'Continue without digital ID' }).click();

  await page.getByLabel('Document type').selectOption(APPLICANT.docType);
  await page.getByLabel('Document number').fill(APPLICANT.docNumber);
  await page.getByLabel('Full name').fill(APPLICANT.fullName);
  await page.getByLabel('Nationality').fill(APPLICANT.nationality);
  await page.getByRole('button', { name: 'Accept' }).click();

  await page.getByRole('button', { name: 'Request appointment' }).click();
  await page.getByLabel('Office').selectOption(APPLICANT.office);
  await page.getByRole('button', { name: 'Next' }).click();

  await page.getByLabel('Phone').fill(APPLICANT.phone);
  await page.getByLabel('Email', { exact: true }).fill(APPLICANT.email);
  await page.getByLabel('Repeat email').fill(APPLICANT.email);
  await page.getByRole('button', { name: 'Next' }).click();

  const status = page.locator('#status');
  if (await status.count() && /No appointments/i.test(await status.innerText())) return { outcome: 'no_availability' };
  if (await status.count() && /expired/i.test(await status.innerText())) return { outcome: 'session_expired' };

  const slot = page.getByRole('radio').first();
  log(`Appointment detected: ${await slot.evaluate((el) => el.parentElement.textContent.trim())}`);
  await slot.check();
  await page.getByRole('button', { name: 'Next' }).click();

  const code = await getCode(page, o.base, o.verification);
  if (!code) return { outcome: 'manual_action_required', reason: 'no verification code' };
  await page.getByLabel('SMS code').fill(code);
  await page.getByLabel('I accept the terms').check();
  await page.getByRole('button', { name: 'Confirm' }).click();

  const text = await status.innerText().catch(() => '');
  if (/no longer available/i.test(text)) return { outcome: 'slot_taken' };
  if (/confirmed/i.test(text)) return { outcome: 'booked', reference: await page.locator('#reference').innerText() };
  return { outcome: 'booking_failed' };
}

async function run(o = args(), { chromium } = require('playwright-core')) {
  assertLocal(o.base);
  const interval = Math.max(MIN_INTERVAL_SEC, o.interval);
  const log = (m) => console.log(`[${new Date().toISOString()}] ${m}`);
  const browser = await chromium.launch({ headless: !o.headed, executablePath: process.env.CHROME_PATH || undefined });
  const page = await browser.newPage();
  let errors = 0;
  try {
    for (let i = 1; i <= o.maxChecks; i++) {
      log(`Check ${i}/${o.maxChecks}`);
      const r = await attempt(page, o, log);
      log(`Result: ${r.outcome}${r.reference ? ' ' + r.reference : ''}${r.reason ? ' (' + r.reason + ')' : ''}`);
      if (r.outcome === 'booked') {
        // Validate the confirmation with the provider before reporting success.
        const all = await (await fetch(new URL('/admin/bookings', o.base))).json();
        if (!all.some((b) => b.reference === r.reference)) return { outcome: 'invalid_confirmation' };
        await page.screenshot({ path: 'automation/confirmation.png' });
        log('Monitoring stopped after successful booking.');
        return r;
      }
      if (['manual_action_required', 'rate_limited'].includes(r.outcome)) { log('Stopping: needs a person or the provider asked us to slow down.'); return r; }
      if (r.outcome === 'service_unavailable') { errors++; if (errors >= 5) return { outcome: 'paused' }; await sleep(interval * 1000 * 2 ** errors); continue; }
      errors = 0;
      await sleep(interval * 1000);
    }
    return { outcome: 'max_checks_reached' };
  } finally { await browser.close(); }
}

if (require.main === module) run().then((r) => { console.log(JSON.stringify(r)); process.exit(r.outcome === 'booked' ? 0 : 1); })
  .catch((e) => { console.error(e.message); process.exit(2); });
module.exports = { run, assertLocal };
