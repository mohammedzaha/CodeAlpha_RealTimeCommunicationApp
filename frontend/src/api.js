/**
 * Client for the Laravel API.
 *
 * - Sends `Accept: application/json` on every call (the backend relies on it
 *   to answer validation errors as JSON).
 * - Attaches the Bearer token while a session exists.
 * - A 401 on an authenticated call means the token is invalid or expired, so
 *   the registered handler ends the session. Wrong credentials answer 422 and
 *   never reach that branch.
 */
const BASE_URL = import.meta.env.VITE_API_URL;

export class ApiError extends Error {
  constructor(status, message, errors = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors; // field -> string[] (Laravel validation format)
  }

  /** First validation message if there is one, otherwise the general message. */
  get summary() {
    const first = Object.values(this.errors)[0];
    return Array.isArray(first) ? first[0] : this.message;
  }

  /** First message per field, for showing errors next to inputs. */
  get fields() {
    return Object.fromEntries(
      Object.entries(this.errors).map(([field, messages]) => [field, messages[0]]),
    );
  }
}

let token = null;
let onUnauthorized = () => {};

export const setToken = (value) => {
  token = value;
};

/** Current session token, read by the realtime socket handshake. */
export const getToken = () => token;

export const setUnauthorizedHandler = (handler) => {
  onUnauthorized = handler;
};

async function request(path, { method = 'GET', body } = {}) {
  let response;
  try {
    response = await fetch(`${BASE_URL}/api${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.');
  }

  if (response.status === 204) return null;

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 401 && token) onUnauthorized();
    throw new ApiError(response.status, data.message || 'Request failed.', data.errors);
  }

  return data;
}

export const api = {
  register: (details) => request('/register', { method: 'POST', body: details }),
  login: (credentials) => request('/login', { method: 'POST', body: credentials }),
  logout: () => request('/logout', { method: 'POST' }),
  me: () => request('/user'),
  createRoom: (name) => request('/rooms', { method: 'POST', body: { name } }),
  getRoom: (code) => request(`/rooms/${encodeURIComponent(code)}`),
};