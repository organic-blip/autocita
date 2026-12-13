const { getApp } = require('../src/vercel');

module.exports = async (req, res) => {
  try {
    const app = await getApp();
    return app(req, res);
  } catch (e) {
    console.error(`[startup] ${e.message}`);
    res.statusCode = 500;
    res.end('AutoCita is not configured yet. Check the DATABASE_URL and APP_SECRET environment variables.');
  }
};
