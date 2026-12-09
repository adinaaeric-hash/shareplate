// Small helper for talking to the FastAPI backend.
// The browser always calls the SAME address the site was opened from (relative /api/... URLs).
// next.config.js forwards /api/* to the real backend (BACKEND_URL, default http://127.0.0.1:8000), so one
// public address (a tunnel, a Vercel site, a LAN IP) is enough and the browser never needs the backend's address.
// Set NEXT_PUBLIC_API_URL only if you want the browser to call a separate API address directly.
const API_URL = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/$/, '');

// Uploaded pictures come back as paths like /api/users/3/avatar?v=123 - point them at the backend.
export function assetUrl(path) {
  return path && path.startsWith('/api/') ? `${API_URL}${path}` : path;
}

export function getToken() {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('shareplate_token');
}

export function saveSession(token, user) {
  localStorage.setItem('shareplate_token', token);
  localStorage.setItem('shareplate_user', JSON.stringify(user));
}

export function clearSession() {
  localStorage.removeItem('shareplate_token');
  localStorage.removeItem('shareplate_user');
}

export class ApiError extends Error {
  constructor(message, status, details) {
    super(message);
    this.status = status;
    this.details = details || {};
  }
}

export async function api(path, { method = 'GET', body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    throw new ApiError('Cannot reach the server. Please check that the backend is running.', 0);
  }

  let data = null;
  try {
    data = await response.json();
  } catch (error) {
    data = null;
  }
  if (!response.ok) {
    throw new ApiError(data?.message || 'Something went wrong. Please try again.', response.status, data?.details);
  }
  return data;
}

// ---- date helpers: the database stores UTC, people see Pakistan time ----
export function formatDate(iso) {
  if (!iso) return '-';
  return new Date(iso).toLocaleString('en-PK', {
    timeZone: 'Asia/Karachi',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

// Value for <input type="datetime-local"> -> UTC ISO string for the API
export function toUtcIso(localValue) {
  return localValue ? new Date(localValue).toISOString() : null;
}

// UTC ISO string -> value for <input type="datetime-local"> (browser local time)
export function toLocalInput(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  const shifted = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return shifted.toISOString().slice(0, 16);
}

export function hoursLeft(iso) {
  return Math.max(0, (new Date(iso).getTime() - Date.now()) / 3600000);
}
