import express from 'express';
import http from 'http';
import { Server as IOServer } from 'socket.io';
import dotenv from 'dotenv';
dotenv.config();

const app = express();
app.use(express.json());

const server = http.createServer(app);
const io = new IOServer(server, {
  path: '/socket.io',
  cors: { origin: '*' }
});

// simple health
app.get('/v1/health', (req, res) => res.json({ ok: true }));

// Create session (stub)
app.post('/v1/chat/session', (req, res) => {
  const sessionId = `sess_${Date.now()}`;
  res.json({ session_id: sessionId, websocket_url: `ws://${process.env.HOST || 'localhost'}:3000/socket.io`, token: sessionId });
});

// REST message (stub)
app.post('/v1/chat/message', (req, res) => {
  // here you'd persist message, push to WS, etc.
  res.json({ message_id: `msg_${Date.now()}`, status: 'ok' });
});

io.on('connection', (socket) => {
  console.log('socket connected', socket.id);
  socket.on('chat.message', (payload) => {
    // broadcast for demo
    io.emit('chat.message', payload);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`App listening on ${PORT}`);
});