// Browser tests: accessibility (axe-core, WCAG 2.2 AA rules), mobile layout, bilingual pages.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { startApp, client, signUp, createRequest, day } = require('./helpers');

const chrome = process.env.CHROME_PATH || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => fs.existsSync(p));
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const PAGES = ['/welcome', '/overview', '/alerts', '/profile', '/requests/new', '/requests', '/requests/1', '/activity', '/notifications', '/settings', '/demo', '/privacy'];

test('UI: accessibility, mobile layout and both languages', { skip: !chrome && 'no Chrome', timeout: 180000 }, async () => {
  const { chromium } = require('playwright-core');
  const app = await startApp();
  const c = client(app.base);
  const csrf = await signUp(c);
  const id = await createRequest(c, csrf);
  await c.post('/alerts', { _csrf: csrf, province: 'madrid', procedure: 'fingerprints', office: 'Aluche' });
  await app.db.prepare("INSERT INTO sightings (province, procedure, state, reporter_id, created_at) VALUES ('madrid','fingerprints','available',99,?)").run(Date.now() - 120000);
  await c.post(`/requests/${id}/booking`, { _csrf: csrf, date: day(7), time: '09:30', office_name: 'Oficina de Extranjería', reference: 'REF-777' });
  const browser = await chromium.launch({ executablePath: chrome });
  try {
    const ctx = await browser.newContext({ bypassCSP: true }); // only so axe can be injected
    await ctx.addCookies([{ name: 'sid', value: c.cookie.split('=')[1], url: app.base }]);
    const page = await ctx.newPage();
    const problems = [];
    for (const lang of ['en', 'es']) {
      if (lang === 'es') await c.post('/settings', { _csrf: csrf, language: 'es' });
      for (const p of PAGES) {
        await page.setViewportSize({ width: 1280, height: 900 });
        await page.goto(app.base + p);
        const html = await page.content();
        const missing = html.match(/⟦[a-z_0-9]+⟧/g);
        if (missing) problems.push(`${lang} ${p}: missing text ${missing}`);
        assert.equal(await page.getAttribute('html', 'lang'), lang);
        await page.addScriptTag({ content: AXE });
        const res = await page.evaluate(async () => window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }));
        for (const v of res.violations.filter((x) => ['serious', 'critical'].includes(x.impact))) {
          problems.push(`${lang} ${p}: ${v.id} (${v.nodes.length}) ${v.nodes[0].target}`);
        }
        await page.setViewportSize({ width: 375, height: 800 });
        await page.goto(app.base + p);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        if (overflow > 1) problems.push(`${lang} ${p}: horizontal overflow ${overflow}px on mobile`);
      }
    }
    for (const p of ['/login', '/register', '/forgot', '/terms', '/partners']) {
      const anon = await browser.newPage({ bypassCSP: true });
      await anon.goto(app.base + p);
      await anon.addScriptTag({ content: AXE });
      const res = await anon.evaluate(async () => window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] }));
      for (const v of res.violations.filter((x) => ['serious', 'critical'].includes(x.impact))) problems.push(`anon ${p}: ${v.id} ${v.nodes[0].target}`);
      await anon.close();
    }
    assert.deepEqual(problems, []);
  } finally { await browser.close(); app.close(); }
});
