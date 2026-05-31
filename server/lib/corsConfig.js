/**
 * CORS / Socket.io origins from env (comma-separated).
 *
 * Set on the API (Vercel backend project):
 *   ALLOWED_ORIGINS=https://your-frontend.vercel.app
 * Scheme + host must match the browser Origin (trailing `/` ignored; host casing normalized).
 *
 * Optional: CORS_ALLOW_VERCEL_PREVIEWS=true allows any https://*.vercel.app origin
 * (convenient for previews; less strict for production APIs).
 *
 * If the browser shows CORS errors and Network shows 401 on "preflight":
 *   Vercel → this API project → Settings → Deployment Protection → disable for Production
 *   (or use Standard Protection per Vercel docs). Protection runs before this app runs.
 */
function canonicalOrigin(originLike) {
  const s = String(originLike || '').trim().replace(/\/$/, '');
  if (!s) return '';
  try {
    return new URL(s).origin;
  } catch {
    return s;
  }
}

function parseAllowedOrigins() {
  const raw = process.env.ALLOWED_ORIGINS || process.env.FRONTEND_URL || '';
  return raw
    .split(',')
    .map((s) => canonicalOrigin(s.trim()))
    .filter(Boolean);
}

function isVercelPreviewOrigin(origin) {
  if (!origin) return false;
  const normalized = canonicalOrigin(origin);
  return /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(normalized);
}

function expressCorsOptions() {
  const list = parseAllowedOrigins();
  const relaxVercel =
    String(process.env.CORS_ALLOW_VERCEL_PREVIEWS || '').toLowerCase() === 'true' ||
    String(process.env.CORS_ALLOW_VERCEL_PREVIEWS || '') === '1';

  if (list.length === 0) {
    return {
      origin: true,
      credentials: false,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept'],
      maxAge: 86400,
    };
  }

  return {
    origin(origin, cb) {
      if (!origin) return cb(null, true);
      const normalized = canonicalOrigin(origin);
      if (list.includes(normalized)) return cb(null, true);
      if (relaxVercel && isVercelPreviewOrigin(normalized)) return cb(null, true);
      return cb(null, false);
    },
    credentials: false,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept'],
    maxAge: 86400,
  };
}

/** Socket.io `cors.origin` — string | string[] | boolean (no callback form). */
function socketIoCorsOrigin() {
  const list = parseAllowedOrigins();
  const relaxVercel =
    String(process.env.CORS_ALLOW_VERCEL_PREVIEWS || '').toLowerCase() === 'true' ||
    String(process.env.CORS_ALLOW_VERCEL_PREVIEWS || '') === '1';
  if (list.length === 0 || relaxVercel) return true;
  return list;
}

module.exports = { parseAllowedOrigins, expressCorsOptions, socketIoCorsOrigin };
