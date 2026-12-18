/**
 * Shared Socket.IO client for the realtime server.
 *
 * The connection is opened explicitly when joining a room, not at import time.
 * The auth callback runs on every connection attempt, so the handshake always
 * carries the current session token (sent in the handshake body, not in the URL).
 */
import { io } from 'socket.io-client';
import { getToken } from './api.js';

export const socket = io(import.meta.env.VITE_SOCKET_URL, {
  autoConnect: false,
  auth: (callback) => callback({ token: getToken() }),
});