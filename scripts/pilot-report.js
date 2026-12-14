// Prints the pilot evidence report: npm run pilot:report [-- days]
const open = require('./db');
const { pilotMetrics } = require('../src/pilot-metrics');

(async () => {
  const db = await open();
  console.log(JSON.stringify(await pilotMetrics(db, { days: Number(process.argv[2]) || 14 }), null, 2));
  db.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
