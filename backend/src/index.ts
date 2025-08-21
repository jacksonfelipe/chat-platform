import express from 'express';
import http from 'http';
import { Server as IOServer } from 'socket.io';
import dotenv from 'dotenv';
dotenv.config();

// TypeORM datasource (initialize early)
import { AppDataSource } from './data-source';
import stripeRouter from './handlers/stripeWebhook';
import authRouter from './routes/auth';
import tenantsRouter from './routes/tenants';
import chatRouter from './routes/chat';

const app = express();
app.use(express.json());

AppDataSource.initialize()
  .then(() => console.log('DataSource initialized'))
  .catch(err => console.error('DataSource init error', err));

// mount routes
app.use('/v1', stripeRouter);
app.use('/v1/auth', authRouter);
app.use('/v1/tenants', tenantsRouter);
app.use('/v1/chat', chatRouter);

// simple health
app.get('/v1/health', (req, res) => res.json({ ok: true }));

// Create session (stub) - kept for backwards compatibility
app.post('/v1/chat/session', (req, res) => {
  const sessionId = `sess_${Date.now()}`;
  res.json({ session_id: sessionId, websocket_url: `ws://${process.env.HOST || 'localhost'}:3000/socket.io`, token: sessionId });
});

// REST message (stub)
app.post('/v1/chat/message', (req, res) => {
  res.json({ message_id: `msg_${Date.now()}`, status: 'ok' });
});

const server = http.createServer(app);
const io = new IOServer(server, {
  path: '/socket.io',
  cors: { origin: '*' }
});

// Redis adapter optional
import { createAdapter } from '@socket.io/redis-adapter';
import Redis from 'ioredis';

if (process.env.REDIS_URL) {
  const pubClient = new Redis(process.env.REDIS_URL);
  const subClient = pubClient.duplicate();
  io.adapter(createAdapter(pubClient, subClient));
}

io.on('connection', (socket) => {
  console.log('socket connected', socket.id);
  socket.on('chat.message', (payload) => {
    io.emit('chat.message', payload);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`App listening on ${PORT}`);
});