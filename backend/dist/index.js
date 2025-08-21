"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const http_1 = __importDefault(require("http"));
const socket_io_1 = require("socket.io");
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
// TypeORM datasource (initialize early)
const data_source_1 = require("./data-source");
const stripeWebhook_1 = __importDefault(require("./handlers/stripeWebhook"));
const auth_1 = __importDefault(require("./routes/auth"));
const tenants_1 = __importDefault(require("./routes/tenants"));
const chat_1 = __importDefault(require("./routes/chat"));
const app = (0, express_1.default)();
app.use(express_1.default.json());
data_source_1.AppDataSource.initialize()
    .then(() => console.log('DataSource initialized'))
    .catch(err => console.error('DataSource init error', err));
// mount routes
app.use('/v1', stripeWebhook_1.default);
app.use('/v1/auth', auth_1.default);
app.use('/v1/tenants', tenants_1.default);
app.use('/v1/chat', chat_1.default);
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
const server = http_1.default.createServer(app);
const io = new socket_io_1.Server(server, {
    path: '/socket.io',
    cors: { origin: '*' }
});
// Redis adapter optional
const redis_adapter_1 = require("@socket.io/redis-adapter");
const ioredis_1 = __importDefault(require("ioredis"));
if (process.env.REDIS_URL) {
    const pubClient = new ioredis_1.default(process.env.REDIS_URL);
    const subClient = pubClient.duplicate();
    io.adapter((0, redis_adapter_1.createAdapter)(pubClient, subClient));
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
