import 'dotenv/config';
import { createServer } from 'http';
import { Server } from 'socket.io';

const httpServer = createServer();
const io = new Server(httpServer, {
  cors: { origin: process.env.FRONTEND_URL },
});

io.on('connection', (socket) => {
  console.log('client connected:', socket.id);
});

const port = process.env.PORT || 3001;
httpServer.listen(port, () => console.log(`Realtime server on port ${port}`));