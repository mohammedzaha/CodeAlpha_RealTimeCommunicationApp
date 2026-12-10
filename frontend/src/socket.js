/**
 * Shared Socket.IO client for the realtime server.
 *
 * The connection is opened explicitly when joining a room, not at import
 * time, so that opening the page does not create a socket on its own.
 */
import { io } from 'socket.io-client';

export const socket = io(import.meta.env.VITE_SOCKET_URL, {
  autoConnect: false,
});