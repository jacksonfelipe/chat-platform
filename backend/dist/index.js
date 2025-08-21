"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const http_1 = __importDefault(require("http"));
const socket_io_1 = require("socket.io");
const dotenv_1 = __importDefault(require("dotenv"));
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const redis_adapter_1 = require("@socket.io/redis-adapter");
const data_source_1 = require("./data-source");
const stripeWebhook_1 = __importDefault(require("./handlers/stripeWebhook"));
const auth_1 = __importDefault(require("./routes/auth"));
const tenants_1 = __importDefault(require("./routes/tenants"));
const chat_1 = __importDefault(require("./routes/chat"));
const quota_1 = __importDefault(require("./middleware/quota"));
const redis_1 = __importDefault(require("./lib/redis"));
dotenv_1.default.config();
const app = (0, express_1.default)();
// Capture rawBody for webhook signature verification while still parsing JSON for handlers
app.use(express_1.default.json({
    verify: (req, _res, buf) => {
        // store raw buffer for endpoints that need it (e.g. Stripe webhooks)
        req.rawBody = buf;
    }
}));
// Basic rate limiter
app.use((0, express_rate_limit_1.default)({ windowMs: 15 * 60 * 1000, max: 200 }));
// redis client available in lib/redis singleton
const redisClient = redis_1.default;
// Socket.IO setup with Redis adapter (if available)
const server = http_1.default.createServer(app);
const io = new socket_io_1.Server(server, {
    path: '/socket.io',
    cors: { origin: '*' }
});
try {
    // use redis singleton to create duplicate connections for pub/sub
    const pub = redis_1.default.duplicate();
    const sub = redis_1.default.duplicate();
    pub.on('error', (err) => console.error('Redis pub error', err));
    sub.on('error', (err) => console.error('Redis sub error', err));
    io.adapter((0, redis_adapter_1.createAdapter)(pub, sub));
    console.info('Socket.IO Redis adapter configured');
}
catch (e) {
    console.error('Failed to create Redis adapter for Socket.IO', e);
}
// Initialize DB gracefully
data_source_1.AppDataSource.initialize()
    .then(() => console.log('DataSource initialized'))
    .catch((err) => console.error('DataSource init error', err));
// mount routes
app.use('/v1', quota_1.default);
app.use('/v1', stripeWebhook_1.default);
app.use('/v1/integrations', require('./routes/integrations').default);
app.use('/v1/billing', require('./routes/billing').default);
app.use('/v1/auth', auth_1.default);
app.use('/v1/tenants', tenants_1.default);
app.use('/v1/chat', chat_1.default);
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
