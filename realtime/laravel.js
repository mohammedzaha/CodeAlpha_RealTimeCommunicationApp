/**
 * Minimal client for the Laravel API, used by the realtime server to ask who a
 * token belongs to and whether a room is active.
 *
 * Failures are reported as a LaravelError with a `kind`, so callers decide what
 * to tell the user without parsing HTTP details:
 *   unauthorized: the token is invalid, revoked or expired
 *   not_found:    the resource does not exist
 *   unavailable:  Laravel did not answer, or answered unexpectedly
 */
export class LaravelError extends Error {
  constructor(kind, message) {
    super(message);
    this.name = 'LaravelError';
    this.kind = kind;
  }
}

export function createLaravelClient(baseUrl, { timeoutMs = 5000 } = {}) {
  async function get(path, token) {
    let response;
    try {
      response = await fetch(`${baseUrl}/api${path}`, {
        headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch {
      throw new LaravelError('unavailable', 'Laravel API unreachable');
    }

    if (response.status === 401) throw new LaravelError('unauthorized', 'Invalid or expired token');
    if (response.status === 404) throw new LaravelError('not_found', 'Not found');
    if (!response.ok) throw new LaravelError('unavailable', `Unexpected status ${response.status}`);

    return response.json();
  }

  return {
    getUser: (token) => get('/user', token),
    getRoom: (token, code) => get(`/rooms/${encodeURIComponent(code)}`, token),
  };
}