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