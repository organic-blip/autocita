// Manage verified partners (operator only, run locally with the database credentials).
//   npm run partner -- add "Name" lawyer "ICAM 12345" "Checked on the ICAM public directory on 2026-12-14"
//   npm run partner -- list | suspend <id> | activate <id> | new-code <id>
// The partner code is printed once. Only its hash is stored.
const sec = require('../src/security');
const open = require('./db');

(async () => {
  const [cmd, ...a] = process.argv.slice(2);
  const db = await open();
  const code = () => 'pt_' + sec.token(24);
  if (cmd === 'add') {
    const [name, kind, registration, note] = a;
    if (!name || !['lawyer', 'gestoria'].includes(kind) || !registration || !note) {
      throw new Error('Usage: add "<name>" <lawyer|gestoria> "<registration number>" "<how it was verified>"');
    }
    const c = code();
    const r = await db.prepare('INSERT INTO partners (name, kind, registration, verification_note, token_hash) VALUES (?,?,?,?,?)').run(name, kind, registration, note, sec.sha256(c));
    console.log(`Partner ${r.lastInsertRowid} added. Give them this code privately (shown once):\n${c}`);
  } else if (cmd === 'list') {
    console.table(await db.prepare('SELECT id, name, kind, registration, status, verified_at FROM partners').all());
  } else if (['suspend', 'activate'].includes(cmd)) {
    await db.prepare('UPDATE partners SET status = ? WHERE id = ?').run(cmd === 'suspend' ? 'suspended' : 'active', Number(a[0]));
    console.log(`Partner ${a[0]} ${cmd === 'suspend' ? 'suspended' : 'activated'}.`);
  } else if (cmd === 'new-code') {
    const c = code();
    await db.prepare('UPDATE partners SET token_hash = ? WHERE id = ?').run(sec.sha256(c), Number(a[0]));
    console.log(`New code for partner ${a[0]} (old code stops working):\n${c}`);
  } else {
    console.log('Commands: add, list, suspend <id>, activate <id>, new-code <id>');
  }
  db.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
