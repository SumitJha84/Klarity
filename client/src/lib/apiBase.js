/**
 * API origin for fetch(). In dev, empty string = same-origin `/api...` (Vite proxy → server).
 * On Vercel: set VITE_API_URL to your backend deployment URL (no trailing slash), e.g.
 *   https://kdg-api.vercel.app
 */
export function getApiBase() {
  const raw = import.meta.env.VITE_API_URL;
  if (raw != null && String(raw).trim() !== '') {
    return String(raw).replace(/\/$/, '');
  }
  if (import.meta.env.DEV) return '';
  return 'http://localhost:5001';
}

/** Socket.io cannot use relative URLs; use when getApiBase() is ''. */
export function getSocketUrl() {
  const socketRaw = import.meta.env.VITE_SOCKET_URL;
  if (socketRaw != null && String(socketRaw).trim() !== '') {
    return String(socketRaw).replace(/\/$/, '');
  }
  const base = getApiBase();
  if (base) return base;
  if (typeof window !== 'undefined') return window.location.origin;
  return 'http://localhost:5001';
}
