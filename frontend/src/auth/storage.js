/**
 * Persists the API token so a page refresh keeps the session.
 *
 * localStorage can throw (private mode, disabled storage), so every access is
 * guarded. Without storage the session simply lasts until the page closes.
 */
const KEY = 'auth_token';

export function readStoredToken() {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function storeToken(token) {
  try {
    localStorage.setItem(KEY, token);
  } catch {
    // Storage unavailable: the session lasts until the page closes.
  }
}

export function clearStoredToken() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing to clear.
  }
}