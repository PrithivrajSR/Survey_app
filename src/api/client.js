// Talks to the BloomSurvey backend. Every screen should use these helpers instead of fetch().
//
//   import { api } from '../../api/client';
//   const surveys = await api.get('/company/surveys?status=draft');
//   await api.post('/surveys/3/start');
//   await api.put('/my/responses/5/answers', { answers: [...] });
//
// Errors throw an ApiError with .status and a readable .message, so screens can do:
//   try { ... } catch (e) { Alert.alert('Error', e.message); }
//
// Server address: set EXPO_PUBLIC_API_URL before `npm start`, e.g.
//   EXPO_PUBLIC_API_URL=http://192.168.1.20:8000 npm start
// On a real phone `localhost` means the phone itself, so use your laptop's network IP.

import { clearSession, getToken } from './session';

export const API_URL = (process.env.EXPO_PUBLIC_API_URL || 'http://localhost:8000').replace(/\/$/, '');
const API_PREFIX = '/api/v1';

export class ApiError extends Error {
  constructor(status, message, detail) {
    super(message);
    this.status = status;
    this.detail = detail;
  }
}

// Called when the server says the login has expired (401). App.js sets it to go back to Login.
let onUnauthorized = null;
export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler;
}

function readableMessage(status, detail) {
  if (typeof detail === 'string') return detail;
  // FastAPI validation errors: [{ loc: [...], msg: '...' }]
  if (Array.isArray(detail) && detail.length) {
    const first = detail[0];
    const field = Array.isArray(first.loc) ? first.loc[first.loc.length - 1] : '';
    return field ? `${field}: ${first.msg}` : first.msg;
  }
  if (status >= 500) return 'Something went wrong on the server. Please try again.';
  return `Request failed (${status}).`;
}

async function request(method, path, { body, form, auth = true } = {}) {
  const headers = { Accept: 'application/json' };
  if (auth) {
    const token = await getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  let payload;
  if (form) {
    payload = form; // FormData: let fetch set the multipart boundary itself
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  let res;
  try {
    res = await fetch(`${API_URL}${API_PREFIX}${path}`, { method, headers, body: payload });
  } catch (err) {
    throw new ApiError(0, `Can't reach the server at ${API_URL}. Is the backend running?`);
  }

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();

  if (!res.ok) {
    const detail = data && typeof data === 'object' ? data.detail : data;
    if (res.status === 401 && auth) {
      await clearSession();
      if (onUnauthorized) onUnauthorized();
    }
    throw new ApiError(res.status, readableMessage(res.status, detail), detail);
  }
  return data;
}

export const api = {
  get: (path, opts) => request('GET', path, opts),
  post: (path, body, opts = {}) => request('POST', path, { ...opts, body }),
  put: (path, body, opts = {}) => request('PUT', path, { ...opts, body }),
  patch: (path, body, opts = {}) => request('PATCH', path, { ...opts, body }),
  delete: (path, body, opts = {}) => request('DELETE', path, { ...opts, body }),
  // Multipart upload: api.upload('/me/profile/avatar', formData)
  upload: (path, form, opts = {}) => request(opts.method || 'POST', path, { ...opts, form }),
  // Raw text (e.g. CSV export)
  text: (path, opts) => request('GET', path, opts),
};

// Turns "/uploads/logos/abc.png" from the API into a full URL an <Image> can load.
export function fileUrl(path) {
  if (!path) return null;
  if (/^https?:\/\//.test(path)) return path;
  return `${API_URL}${path}`;
}

// A picked file (expo-image-picker / expo-document-picker asset) as a FormData part.
export function filePart(asset, fallbackName = 'upload') {
  const name = asset.name || asset.fileName || asset.uri.split('/').pop() || fallbackName;
  const type = asset.mimeType || asset.type || 'application/octet-stream';
  return { uri: asset.uri, name, type: type.includes('/') ? type : `image/${type}` };
}

// ---------- formatting helpers shared by screens ----------

export function formatMoney(amount) {
  const n = Number(amount || 0);
  return `₹${n.toLocaleString('en-IN', { maximumFractionDigits: n % 1 === 0 ? 0 : 2 })}`;
}

export function formatDate(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatDateTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return `${formatDate(iso)}, ${d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}`;
}

export function timeAgo(iso) {
  if (!iso) return '';
  const seconds = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return 'just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  if (seconds < 7 * 86400) return `${Math.floor(seconds / 86400)}d ago`;
  return formatDate(iso);
}
