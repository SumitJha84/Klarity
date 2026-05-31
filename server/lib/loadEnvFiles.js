const path = require('path');

/**
 * Load .env files for local dev only. On Vercel, env comes from the dashboard — a committed
 * `server/.env` with `override: true` would overwrite MONGODB_URI and break Atlas.
 */
function loadEnvFiles() {
  if (process.env.VERCEL) return;
  const serverDir = path.join(__dirname, '..');
  require('dotenv').config({ path: path.join(serverDir, '..', '.env') });
  require('dotenv').config({ path: path.join(serverDir, '.env'), override: true });
}

module.exports = { loadEnvFiles };
