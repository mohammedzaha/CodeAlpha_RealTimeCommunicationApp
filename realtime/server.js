import 'dotenv/config';
import { createServer } from 'http';
import { Server } from 'socket.io';

const httpServer = createServer();
const io = new Server(httpServer, {
  cors: { origin: process.env.FRONTEND_URL },
});

const MAX_PEERS = 4;

io.on('connection', (socket) => {
  console.log('client connected:', socket.id);

  // A client asks to join a room and gets back the list of peers already inside
  socket.on('room:join', async (roomId, ack) => {
    if (typeof roomId !== 'string' || roomId.length === 0 || roomId.length > 64) {
      return ack?.({ error: 'Invalid room' });
    }
    const members = await io.in(roomId).fetchSockets();
    if (members.length >= MAX_PEERS) {
      return ack?.({ error: 'Room is full' });
    }
    const peers = members.map((s) => s.id);
    socket.join(roomId);
    socket.data.roomId = roomId;
    socket.to(roomId).emit('peer-joined', socket.id);
    ack?.({ peers });
  });

  // Relay WebRTC signaling messages to one specific peer in the same room
  for (const event of ['webrtc:offer', 'webrtc:answer', 'webrtc:ice']) {
    socket.on(event, ({ to, data }) => {
      const target = io.sockets.sockets.get(to);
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