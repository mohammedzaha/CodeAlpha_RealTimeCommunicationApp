# Requirements Specification: Video Conferencing App

**Project:** CodeAlpha Full Stack Development, Task 4 (Real-Time Communication App)
**Version:** 2.0 (updated after architecture review)

## 1. Purpose

A web application where registered users create or join rooms for multi-user video calls, with screen sharing, file sharing, chat, and a shared whiteboard.

## 2. Technology stack

| Layer | Technology | Responsibility |
|---|---|---|
| Frontend | React + Vite (JavaScript) | UI, WebRTC connections, screen sharing, whiteboard canvas |
| Backend API | Laravel 13 + Sanctum (PHP 8.3+) | Users, authentication, rooms, file storage, SQLite database |
| Real-time | Node.js + Socket.IO | WebRTC signaling, presence, chat, whiteboard sync |
| Media | WebRTC (mesh, Google public STUN) | Audio, video, screen sharing (encrypted by DTLS-SRTP) |

Socket.IO does not own a database or user system. It validates users by forwarding their token to Laravel.

## 3. Users

Registered users only. Guests cannot join. Any logged-in user who has a room code can join an active room (link-based access). The room creator is the owner and can end the room.

## 4. Functional requirements

| ID | Requirement | Priority | Acceptance criteria |
|---|---|---|---|
| FR-1 | Register with name, email, password | Must | Account created; duplicate email and passwords under 8 characters rejected |
| FR-2 | Log in and log out | Must | Valid login returns a token; invalid is refused; logout deletes the token |
| FR-3 | Create a room | Must | Returns a unique code and shareable link |
| FR-4 | Join a room by code | Must | Nonexistent, ended, or full (4 people) rooms are rejected with a clear message |
| FR-5 | Multi-user audio/video, up to 4 participants | Must | 3-4 tabs see and hear each other |
| FR-6 | Mute microphone, turn camera on/off | Must | Remote users see the change |
| FR-7 | Screen sharing | Must | Others see the shared screen; stopping returns to the camera |
| FR-8 | Participant list | Must | Updates when someone joins or leaves; a disconnected user disappears within 30 seconds |
| FR-9 | Leave a room cleanly; owner can end it | Must | Peer connections and tracks are closed; others see the user leave |
| FR-10 | Text chat in a room | Must | Messages reach everyone in under 1 second. Not saved after the session. |
| FR-11 | File sharing | Must | Upload via Laravel (max 5 MB, allowed types only); other participants can download the file intact |
| FR-12 | Shared whiteboard (draw, clear) | Must | Strokes appear live for all participants |
| FR-13 | Error handling | Must | Camera/microphone permission denied, failed connection, and page refresh each show a clear message or rejoin the room |

## 5. Non-functional requirements

- **NFR-1 Security:**
  - Passwords are hashed (Laravel default).
  - Tokens expire (e.g. 8 hours) and are deleted on logout.
  - Protected routes require a valid token.
  - Socket.IO rejects unauthenticated connections.
  - The sender's identity comes from the server, never from the client.
  - CORS is limited to the frontend origin.
  - Inputs are validated in Laravel and Node.
  - Chat and file names are rendered as text only (no raw HTML).
  - File uploads are limited by size and type.
  - Secrets live in `.env`, which is never committed.
- **NFR-2 Encryption:** WebRTC encrypts media and data channels automatically. Signaling and API traffic would use HTTPS/WSS in production. Passwords are hashed. This is the project's "data encryption" story. It is not custom cryptography.
- **NFR-3 Capacity:** 4 participants per room (mesh topology: 6 connections for 4 people).
- **NFR-4 Compatibility:** Latest desktop Chrome and Firefox.
- **NFR-5 Usability:** Join a call in 3 clicks or fewer after login.

## 6. Data model

- `users`
- `personal_access_tokens` (created by Sanctum)
- `rooms` (id, name, code, owner_id, status active/ended, created_at)
- `room_files` (id, room_id, user_id, original_name, path, mime, size, created_at)

## 7. Out of scope

Call recording, mobile apps, rooms over 4 people, saved chat history, deployment, TURN server, server-side force-disconnect on logout, SFU architecture.

## 8. Known limitations (copy into the README)

1. Mesh topology limits rooms to 4 people.
2. Only a public STUN server is used. Calls may fail across restrictive networks without a TURN server.
3. The app is demonstrated on localhost. Camera and screen sharing need HTTPS (or localhost) to work. Testing from another device would require HTTPS.
4. A logged-out user's already-open socket stays connected until it closes. The token is invalid for new connections.
5. Chat is not saved.
6. Auth uses Sanctum personal access tokens. Laravel's docs recommend cookie-based SPA authentication for first-party SPAs. Tokens were chosen because the separate Node service needs a verifiable credential.

## 9. Future work

TURN server, deployment with HTTPS/WSS, SFU for larger rooms, saved chat and meeting history, token revocation push to Socket.IO.
