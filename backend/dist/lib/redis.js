"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const ioredis_1 = __importDefault(require("ioredis"));
const redisUrl = process.env.REDIS_URL || 'redis://redis:6379';
// sensible defaults with retry/backoff
const redis = new ioredis_1.default(redisUrl, {
    maxRetriesPerRequest: 5,
    enableOfflineQueue: true,
    reconnectOnError: (err) => {
        // reconnect on connection errors
        return true;
    },
    retryStrategy(times) {
        // exponential backoff up to ~5s
        const delay = Math.min(50 * Math.pow(2, times), 5000);
        return delay;
    }
});
redis.on('error', (err) => console.error('Redis error', err));
redis.on('connect', () => console.info('Connected to Redis'));
exports.default = redis;
