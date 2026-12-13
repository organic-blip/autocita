// LOCAL REPLICA of a government-style appointment booking journey.
// Generic, simplified flow based on publicly documented steps (see FEASIBILITY.md).
// It is NOT a copy of the official site's markup and only runs on localhost.
//
// Journey: province+procedure -> access method -> applicant details -> check details
//          -> office -> contact -> availability/slots -> SMS code + terms -> confirmation
//
// Admin (demo control): GET /admin/scenario?set=available|none|taken|down
//                       GET /admin/challenge?set=on|off   (human check step)
//                       GET /admin/inbox                  (demo "phone": last SMS code)
const express = require('express');
const crypto = require('node:crypto');

const PROVINCES = ['Madrid', 'Barcelona', 'Valencia'];
const PROCEDURES = ['Fingerprints (TIE issue)', 'NIE assignment', 'TIE collection'];
const OFFICES = { Madrid: ['Madrid Demo Office 1', 'Madrid Demo Office 2'], Barcelona: ['Barcelona Demo Office 1'], Valencia: ['Valencia Demo Office 1'] };
const SESSION_MS = 5 * 60 * 1000;      // session expiry
const RATE_LIMIT = 60;                 // requests per minute per IP

function createReplica() {
  const app = express();
  app.use(express.urlencoded({ extended: false }));
  const state = { scenario: 'available', challenge: false, inbox: null, bookings: new Map() };
  const sessions = new Map();
  const hits = new Map();

  // Rate limit: excess requests are refused, as real services do.
  app.use((req, res, next) => {
    if (req.path.startsWith('/admin')) return next();
    const now = Date.now();
    const list = (hits.get(req.ip) || []).filter((t) => now - t < 60000);
    list.push(now); hits.set(req.ip, list);
    if (list.length > RATE_LIMIT) return res.status(429).send(page('Too many requests', '<p id="status">Too many requests. Try again later.</p>'));
    next();
  });

  // Session handling with expiry
  app.use((req, res, next) => {
    if (req.path.startsWith('/admin')) return next();
    const sid = /rsid=([a-f0-9]+)/.exec(req.headers.cookie || '')?.[1];
    let s = sid && sessions.get(sid);
    if (s && Date.now() - s.last > SESSION_MS) { sessions.delete(sid); s = null; if (req.path !== '/') return res.send(page('Session expired', '<p id="status">Your session has expired.</p><a href="/">Start again</a>')); }
    if (!s) { const id = crypto.randomBytes(12).toString('hex'); s = { id, data: {} }; sessions.set(id, s); res.set('Set-Cookie', `rsid=${id}; HttpOnly; SameSite=Lax; Path=/`); }
    s.last = Date.now(); req.s = s; next();
  });

  // Every step requires the previous one (no skipping ahead).
  const need = (...keys) => (req, res, next) => (keys.every((k) => req.s.data[k] !== undefined) ? next() : res.redirect('/'));

  app.get('/admin/scenario', (req, res) => { state.scenario = req.query.set || state.scenario; res.json({ scenario: state.scenario }); });
  app.get('/admin/challenge', (req, res) => { state.challenge = req.query.set === 'on'; res.json({ challenge: state.challenge }); });
  app.get('/admin/inbox', (req, res) => res.json({ code: state.inbox }));
  app.get('/admin/bookings', (req, res) => res.json([...state.bookings.values()]));

  app.use((req, res, next) => (state.scenario === 'down' && !req.path.startsWith('/admin')
    ? res.status(503).send(page('Service unavailable', '<p id="status">The service is temporarily unavailable.</p>')) : next()));

  // 1. Province + procedure
  app.get('/', (req, res) => { req.s.data = {}; res.send(page('Appointment request', `
    <form method="post" action="/start">
      <label>Province <select name="province">${PROVINCES.map((p) => `<option>${p}</option>`).join('')}</select></label>
      <label>Procedure <select name="procedure">${PROCEDURES.map((p) => `<option>${p}</option>`).join('')}</select></label>
      <button>Accept</button></form>`)); });
  app.post('/start', (req, res) => {
    if (!PROVINCES.includes(req.body.province) || !PROCEDURES.includes(req.body.procedure)) return res.redirect('/');
    Object.assign(req.s.data, { province: req.body.province, procedure: req.body.procedure }); res.redirect('/access');
  });

  // 2. Access method (digital ID or manual details), optional human check
  app.get('/access', need('province'), (req, res) => res.send(page('Access', `
    <p>Requirements: bring your documents to the appointment.</p>
    <form method="post" action="/access">
      ${state.challenge ? '<fieldset id="human-check"><legend>Human verification</legend><label><input type="checkbox" name="human" value="1"> I am not a robot (demo)</label></fieldset>' : ''}
      <button name="method" value="digital" disabled title="Not available in replica">Continue with digital ID</button>
      <button name="method" value="manual">Continue without digital ID</button></form>`)));
  app.post('/access', need('province'), (req, res) => {
    if (state.challenge && req.body.human !== '1') return res.redirect('/access');
    req.s.data.access = 'manual'; res.redirect('/details');
  });

  // 3. Applicant details
  app.get('/details', need('access'), (req, res) => res.send(page('Your details', `
    <form method="post" action="/details">
      <label>Document type <select name="doc_type"><option>NIE</option><option>PASSPORT</option></select></label>
      <label>Document number <input name="doc_number" required></label>
      <label>Full name <input name="full_name" required></label>
      <label>Nationality <input name="nationality" required></label>
      <button>Accept</button></form>`)));
  app.post('/details', need('access'), (req, res) => {
    const { doc_type, doc_number, full_name, nationality } = req.body;
    if (!doc_number || !full_name || !nationality) return res.redirect('/details');
    Object.assign(req.s.data, { doc_type, doc_number, full_name, nationality }); res.redirect('/check');
  });

  // 4. Check details
  app.get('/check', need('full_name'), (req, res) => res.send(page('Check your details', `
    <p>Name: <strong id="name">${esc(req.s.data.full_name)}</strong></p>
    <p>Document: <strong>${esc(req.s.data.doc_type)} ••••${esc(req.s.data.doc_number.slice(-4))}</strong></p>
    <form method="post" action="/check"><button>Request appointment</button></form>`)));
  app.post('/check', need('full_name'), (req, res) => { req.s.data.checked = true; res.redirect('/office'); });

  // 5. Office
  app.get('/office', need('checked'), (req, res) => res.send(page('Office', `
    <form method="post" action="/office"><label>Office <select name="office">${OFFICES[req.s.data.province].map((o) => `<option>${o}</option>`).join('')}</select></label>
    <button>Next</button></form>`)));
  app.post('/office', need('checked'), (req, res) => {
    if (!OFFICES[req.s.data.province].includes(req.body.office)) return res.redirect('/office');
    req.s.data.office = req.body.office; res.redirect('/contact');
  });

  // 6. Contact (email twice)
  app.get('/contact', need('office'), (req, res) => res.send(page('Contact details', `
    <form method="post" action="/contact">
      <label>Phone <input name="phone" required></label>
      <label>Email <input name="email" type="email" required></label>
      <label>Repeat email <input name="email2" type="email" required></label>
      <button>Next</button></form>`)));
  app.post('/contact', need('office'), (req, res) => {
    if (!req.body.phone || !req.body.email || req.body.email !== req.body.email2) return res.redirect('/contact');
    Object.assign(req.s.data, { phone: req.body.phone, email: req.body.email }); res.redirect('/slots');
  });

  // 7. Availability
  app.get('/slots', need('email'), (req, res) => {
    if (state.scenario === 'none') return res.send(page('Availability', '<p id="status">No appointments are available at the moment.</p><a href="/">Start again</a>'));
    const base = Date.now() + 3 * 86400000;
    const slots = [0, 1, 2].map((i) => { const d = new Date(base + i * 86400000).toISOString().slice(0, 10); return { id: `${d}T${10 + i}:00`, label: `${d} ${10 + i}:00` }; });
    req.s.data.offered = slots.map((s) => s.id);
    res.send(page('Availability', `<form method="post" action="/slots"><fieldset><legend>Available appointments</legend>
      ${slots.map((s, i) => `<label><input type="radio" name="slot" value="${s.id}" ${i === 0 ? 'checked' : ''}> ${s.label}</label>`).join('')}
      </fieldset><button>Next</button></form>`));
  });
  app.post('/slots', need('email'), (req, res) => {
    if (!(req.s.data.offered || []).includes(req.body.slot)) return res.redirect('/slots');
    req.s.data.slot = req.body.slot;
    req.s.data.code = String(crypto.randomInt(100000, 999999));
    state.inbox = req.s.data.code;            // the "SMS" goes to the applicant's phone
    req.s.data.codeTries = 0;
    res.redirect('/verify');
  });

  // 8. SMS code + terms
  app.get('/verify', need('slot'), (req, res) => res.send(page('Confirm appointment', `
    <p>Appointment: <strong>${esc(req.s.data.slot.replace('T', ' '))}</strong>, ${esc(req.s.data.office)}</p>
    <p>We sent a code by SMS to ${esc(req.s.data.phone.slice(0, 3))}•••.</p>
    <form method="post" action="/verify">
      <label>SMS code <input name="code" inputmode="numeric" required></label>
      <label><input type="checkbox" name="terms" value="1"> I accept the terms</label>
      <button>Confirm</button></form>`)));
  app.post('/verify', need('slot'), (req, res) => {
    const d = req.s.data;
    if (req.body.code !== d.code || req.body.terms !== '1') {
      d.codeTries += 1;
      if (d.codeTries >= 3) { req.s.data = {}; return res.send(page('Verification failed', '<p id="status">Verification failed too many times.</p>')); }
      return res.redirect('/verify');
    }
    if (state.scenario === 'taken') return res.send(page('Not available', '<p id="status">This appointment is no longer available.</p><a href="/">Start again</a>'));
    const ref = 'REPLICA-' + crypto.randomBytes(4).toString('hex').toUpperCase();
    state.bookings.set(ref, { reference: ref, office: d.office, slot: d.slot, procedure: d.procedure, name: d.full_name });
    state.inbox = null; req.s.data = {};
    res.send(page('Appointment confirmed', `<p id="status">Appointment confirmed.</p>
      <p>Reference: <strong id="reference">${ref}</strong></p><p>${esc(d.slot.replace('T', ' '))} · ${esc(d.office)} · ${esc(d.procedure)}</p>
      <p><em>Local replica. Not a real appointment.</em></p>`));
  });

  return { app, state };
}

function esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function page(title, body) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${title} · Replica</title>
<style>body{font:15px system-ui;max-width:560px;margin:40px auto;padding:0 16px}label{display:block;margin:10px 0}input,select{display:block;margin-top:4px;padding:6px;width:100%}button{margin-top:12px;padding:8px 14px}.bar{background:#fff3cd;padding:6px 10px;font-size:13px}</style>
</head><body><div class="bar">LOCAL REPLICA for testing. Not the official website.</div><h1>${title}</h1>${body}</body></html>`;
}

if (require.main === module) {
  const port = Number(process.env.REPLICA_PORT || 4100);
  createReplica().app.listen(port, '127.0.0.1', () => console.log(`Replica on http://127.0.0.1:${port}`));
}
module.exports = { createReplica };
