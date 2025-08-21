import express from 'express';
import http from 'http';
import { Server as IOServer } from 'socket.io';
import dotenv from 'dotenv';
import rateLimit from 'express-rate-limit';
import { createAdapter } from '@socket.io/redis-adapter';
import { AppDataSource } from './data-source';
import stripeRouter from './handlers/stripeWebhook';
import authRouter from './routes/auth';
import tenantsRouter from './routes/tenants';
import chatRouter from './routes/chat';
import quotaMiddleware from './middleware/quota';
import redis from './lib/redis';
dotenv.config();

const app = express();

// Capture rawBody for webhook signature verification while still parsing JSON for handlers
app.use(express.json({
  verify: (req: any, _res, buf: Buffer) => {
    // store raw buffer for endpoints that need it (e.g. Stripe webhooks)
    req.rawBody = buf;
  }
}));

// Basic rate limiter
app.use(rateLimit({ windowMs: 15 * 60 * 1000, max: 200 }));

// mount routes
app.use('/v1', quotaMiddleware);
app.use('/v1', stripeRouter);
app.use('/v1/integrations', require('./routes/integrations').default);
app.use('/v1/billing', require('./routes/billing').default);
app.use('/v1/auth', authRouter);
app.use('/v1/tenants', tenantsRouter);
app.use('/v1/chat', chatRouter);
app.use('/v1/admin', require('./routes/admin').default);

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

// Initialize DB gracefully
AppDataSource.initialize()
  .then(() => console.log('DataSource initialized'))
  .catch((err) => console.error('DataSource init error', err));

let serverInstance: http.Server | null = null;
let ioInstance: IOServer | null = null;

function startServer(port?: number) {
  const PORT = port || Number(process.env.PORT) || 3000;

  if (serverInstance) return serverInstance;

  // create HTTP server and Socket.IO only when explicitly starting the server
  serverInstance = http.createServer(app);
  ioInstance = new IOServer(serverInstance, {
    path: '/socket.io',
    cors: { origin: '*' }
  });

  try {
    // use redis singleton to create duplicate connections for pub/sub
    const pub = redis.duplicate();
    const sub = redis.duplicate();
    pub.on('error', (err) => console.error('Redis pub error', err));
    sub.on('error', (err) => console.error('Redis sub error', err));
    ioInstance.adapter(createAdapter(pub, sub));
    console.info('Socket.IO Redis adapter configured');
  } catch (e) {
    console.error('Failed to create Redis adapter for Socket.IO', e);
  }

  ioInstance.on('connection', (socket) => {
    console.log('socket connected', socket.id);
    socket.on('chat.message', (payload) => {
      ioInstance!.emit('chat.message', payload);
    });
  });

  serverInstance.listen(PORT, () => console.info(`Server listening on ${PORT}`));
  return serverInstance;
}

async function stopServer() {
  try {
    if (ioInstance) {
      // close socket.io server
      await new Promise<void>((res) => ioInstance!.close(() => res()));
      ioInstance = null;
    }
  } catch (e) {
    // ignore
  }
  try {
    if (serverInstance) {
      await new Promise<void>((res, rej) => serverInstance!.close((err) => err ? rej(err) : res()));
      serverInstance = null;
    }
  } catch (e) {
    // ignore
  }
}

const PORT = Number(process.env.PORT) || 3000;

// export the app for tests to import without starting the server
export { app, startServer, stopServer };

// start server only when not testing and when run directly
if (process.env.NODE_ENV !== 'test' && require.main === module) {
  startServer(PORT);
}