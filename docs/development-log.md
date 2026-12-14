# Development log

Chronological record of what was built and the decisions behind it.

## Step 0: Environment and project setup

- Monorepo with three apps: `backend/` (Laravel 13 + Sanctum, SQLite), `frontend/` (React + Vite), `realtime/` (Node.js + Socket.IO).
- Decision: SQLite for development. The Node server has no database, so there is no benefit in running MySQL.
- Decision: Sanctum personal access tokens instead of cookie-based SPA authentication. The separate Node server needs a credential it can verify against Laravel. The trade-off is recorded in `requirements.md` (known limitations).
- Security: real `.env` files are git-ignored; only `.env.example` templates are committed. Verified with a dry run before the first commit.
- Dependency audit: advisory GHSA-37g9-w4hg-h9qr (`ws`) affected `socket.io-client`. Resolved with an `overrides` entry (`ws` ^8.23.1) in `frontend/package.json`. `npm audit` reports 0 vulnerabilities in the frontend and the realtime server.

## Step 1: Call spike (complete)

- Realtime server: room join (max 4 peers), relay of WebRTC offer, answer and ICE candidates between peers of the same room, `peer-joined` and `peer-left` events.
- Server hardening: `from` is set server-side, malformed payloads are ignored, and a socket cannot join a second room.
- Client: one `RTCPeerConnection` per remote peer (mesh topology). The newcomer sends the offers, which avoids offer collisions. ICE candidates that arrive early are queued.
- Known limitations: no socket authentication yet, hardcoded room id, public STUN only (no TURN relay).
- Verified manually: two tabs join the same room, exchange video and audio peer-to-peer, and the `peer-left` event closes the connection. Lint reports no warnings. Not yet tested with 3 or 4 participants.


## Step 2: Laravel authentication and rooms API (complete)

- Endpoints: `POST /api/register`, `POST /api/login`, `POST /api/logout`, `GET /api/user`, `POST /api/rooms`, `GET /api/rooms/{code}`, `POST /api/rooms/{code}/end`.
- Decision: invalid credentials answer 422 (validation error), so that 401 means only "missing or expired token". The client logs the user out on 401 and shows a form error on 422.
- Decision: login and registration return the same "credentials incorrect" message for unknown emails and wrong passwords, so the API does not reveal which emails exist.
- Security: Sanctum token expiry set to 480 minutes (default was "never"); login throttled to 5 attempts per minute, registration to 10; emails stored lowercase; passwords hashed by the model cast; only `id`, `name`, `email` are exposed; CORS restricted to `FRONTEND_URL`; all `/api/*` errors render as JSON.
- Decision: guests are never redirected (`redirectGuestsTo(fn () => null)`). The backend is API-only and has no login route; without this, requests lacking an `Accept` header crashed with `Route [login] not defined`. Found by `test_api_errors_are_json_even_without_an_accept_header`.
- Decision: room access is link-based. The 12-character random code is the access secret. Ended rooms are still returned with `status: "ended"` so clients can explain why joining failed. Only the owner can end a room.
- Tests: about 21 feature tests (PHPUnit) run against an in-memory SQLite database. They cover registration, hashing, duplicate emails, rate limiting, token expiry, logout, and room ownership.
- Known limitations: no email verification or password reset; login performs no constant-time check for unknown emails; tokens are not revoked on already-open sockets (see requirements, known limitations).

## Step 3: React authentication, home page and room entry (complete)

- Pages: login, register, home (create room, join by code or link), room entry (checks that the room exists and is active, shows the shareable link), not-found. The Step 1 call spike moved to `pages/CallSpike.jsx` at `/spike` and is reused in Step 5.
- Routing: React Router in declarative mode (`BrowserRouter`), imported from `react-router` (the separate `react-router-dom` package was removed in v8). `RequireAuth` protects pages and returns users to the page they asked for; `GuestOnly` keeps signed-in users off the login pages and is the single place that decides where to go after signing in.
- Decision: one API client (`api.js`) attaches the Bearer token and `Accept: application/json`. A 401 on an authenticated call ends the session; wrong credentials answer 422, so they never log a user out by accident.
- Decision: the token is stored in `localStorage` so a refresh keeps the session. Trade-off: a cross-site scripting flaw could read it. Mitigation: the app never renders user-provided text as HTML, tokens expire after 8 hours, and logout deletes the token on the server.
- Decision: logout also disconnects the realtime socket so a connection cannot outlive the session.
- Verified manually (19-point checklist): registration, duplicate email, login, wrong password, session restore, sign-out, protected routes with return-to-page, room creation and joining, unknown and invalid codes, expired or invalid token, server down, CORS with no console errors. Lint, production build and `npm audit` are clean.
- Known limitations: no refresh tokens (the session ends after 8 hours), no automated frontend tests, the room page does not contain the call yet.