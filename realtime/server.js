/**
 * Realtime signaling server (Socket.IO).
 *
 * Responsibilities:
 *  - Group clients into rooms of at most MAX_PEERS participants.
 *  - Relay WebRTC signaling messages (offer, answer, ICE candidates) between
 *    two peers of the same room.
 *
 * Media never transits through this server; peers exchange it directly.
 *
 * TODO(FR-2, NFR-1): authenticate sockets against the Laravel API.
 * TODO(FR-8, FR-10, FR-12): participant list, chat and whiteboard events.
 */
import 'dotenv/config';
import { createServer } from 'http';
import { Server } from 'socket.io';

const httpServer = createServer();
const io = new Server(httpServer, {
  cors: { origin: process.env.FRONTEND_URL },
});

// A full mesh opens n * (n - 1) / 2 connections, so room size is capped.
const MAX_PEERS = 4;

const SIGNALING_EVENTS = ['webrtc:offer', 'webrtc:answer', 'webrtc:ice'];

io.on('connection', (socket) => {
  console.log('client connected:', socket.id);

  /**
   * Joins a room. Acknowledges with { peers } (ids already in the room) or { error }.
   * The joining client sends the offers, which is why it needs those ids.
   *
   * NOTE: the capacity check and the join are not atomic, so two simultaneous
   * joins into the last free slot could both succeed. Acceptable at this scale.
   */
  socket.on('room:join', async (roomId, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};

    if (typeof roomId !== 'string' || roomId.length === 0 || roomId.length > 64) {
      return reply({ error: 'Invalid room' });
    }
    if (socket.data.roomId) return reply({ error: 'Already in a room' });

    const members = await io.in(roomId).fetchSockets();
    if (members.length >= MAX_PEERS) return reply({ error: 'Room is full' });

    socket.join(roomId);
    socket.data.roomId = roomId;
    socket.to(roomId).emit('peer-joined', socket.id);
    reply({ peers: members.map((s) => s.id) });
  });

  /**
   * Relays a signaling message to a single peer. Delivery is limited to peers
   * in the same room, and `from` is set here so clients cannot spoof it.
   * Malformed payloads are ignored rather than allowed to throw.
   */
  for (const event of SIGNALING_EVENTS) {
    socket.on(event, (payload) => {
      const { to, data } = payload ?? {};
      const target = typeof to === 'string' ? io.sockets.sockets.get(to) : null;
      if (!target || target.data.roomId !== socket.data.roomId) return;
      target.emit(event, { from: socket.id, data });
    });
  }

  socket.on('disconnect', () => {
    const roomId = socket.data.roomId;
    if (roomId) socket.to(roomId).emit('peer-left', socket.id);
    console.log('client disconnected:', socket.id);
  });
});

const port = process.env.PORT || 3001;
httpServer.listen(port, () => console.log(`Realtime server on port ${port}`));