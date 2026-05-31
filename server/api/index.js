/**
 * Vercel serverless entry — Vercel passes Node (req, res); invoke Express directly.
 */
const { loadEnvFiles } = require('../lib/loadEnvFiles');
loadEnvFiles();

require('express');

function sendJson(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}

/**
 * `vercel.json` rewrites `/(.*)` → `/api`, so this file (`api/index.js`) receives traffic.
 * For subpaths, Vercel often strips the `/api` mount prefix before invoking the function, so
 * Express sees `/health` instead of `/api/health` — no route matches → connectDB runs → hang/504.
 * Reconstruct the path Express expects. See: unpaid-interns-mu /api/health timeouts.
 */
function normalizeVercelRequestUrl(req) {
  if (!process.env.VERCEL) return;
  let raw = String(req.url || '');
  const qIndex = raw.indexOf('?');
  let pathPart = qIndex === -1 ? raw : raw.slice(0, qIndex);
  const query = qIndex === -1 ? '' : raw.slice(qIndex);

  // Some runtimes omit the leading slash.
  if (pathPart.length > 0 && pathPart[0] !== '/') {
    pathPart = `/${pathPart}`;
    raw = pathPart + query;
    req.url = raw;
  }

  // Root page rewritten to this function sometimes arrives as `/api` instead of `/`.
  if (pathPart === '/api') {
    req.url = `/${query}`;
    return;
  }

  if (
    pathPart.startsWith('/api') ||
    pathPart === '/' ||
    pathPart === '' ||
    pathPart.startsWith('/socket.io') ||
    pathPart === '/favicon.ico' ||
    pathPart.startsWith('/app/')
  ) {
    return;
  }

  req.url = `/api${pathPart}${query}`;
}

let cachedHandler;

/**
 * Cheap paths first — do not require() the full app (cold start can exceed Vercel timeout).
 */
module.exports = (req, res) => {
  const pathname = String(req.url || '').split('?')[0];

  if (pathname === '/app/health' || pathname.endsWith('/app/health')) {
    sendJson(res, 200, {
      ok: true,
      message: 'Use /api/health for database status.',
      open: '/api/health',
    });
    return;
  }

  if (pathname === '/favicon.ico') {
    res.statusCode = 204;
    res.end();
    return;
  }

  normalizeVercelRequestUrl(req);

  if (!cachedHandler) {
    const createApp = require('../createApp');
    const { app } = createApp();
    // Vercel passes real Node (req, res). serverless-http expects Lambda (event, context) — do not use it here.
    cachedHandler = (r, s) => app(r, s);
  }
  return cachedHandler(req, res);
};
