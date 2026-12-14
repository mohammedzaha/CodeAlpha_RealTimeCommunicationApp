/**
 * Holds the signed-in user and exposes login, register and logout.
 *
 * The token is kept in localStorage so a refresh keeps the session.
 * Trade-off: any script running on the page could read it, which is why the
 * app never renders user-provided text as HTML.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, setToken, setUnauthorizedHandler } from '../api.js';
import { socket } from '../socket.js';
import { AuthContext } from './context.js';
import { clearStoredToken, readStoredToken, storeToken } from './storage.js';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // True only while a saved session is being verified with the API.
  const [loading, setLoading] = useState(() => readStoredToken() !== null);

  const clearSession = useCallback(() => {
    setToken(null);
    clearStoredToken();
    setUser(null);
    socket.disconnect(); // a realtime connection must not outlive the session
  }, []);

  // Restore a saved session on page load.
  useEffect(() => {
    setUnauthorizedHandler(clearSession);

    const saved = readStoredToken();
    if (!saved) return;

    setToken(saved);
    api
      .me()
      .then(setUser)
      // A 401 already ended the session through the handler. Any other failure
      // (for example the server being down) leaves the user signed out without
      // erasing the stored token.
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, [clearSession]);

  const startSession = useCallback(({ user: nextUser, token: nextToken }) => {
    setToken(nextToken);
    storeToken(nextToken);
    setUser(nextUser);
  }, []);

  const login = useCallback(
    async (credentials) => startSession(await api.login(credentials)),
    [startSession],
  );

  const register = useCallback(
    async (details) => startSession(await api.register(details)),
    [startSession],
  );

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // The token may already be invalid; the local session ends either way.
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const value = useMemo(
    () => ({ user, loading, login, register, logout }),
    [user, loading, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}