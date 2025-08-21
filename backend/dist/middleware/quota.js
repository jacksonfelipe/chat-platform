"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = quotaMiddleware;
const redis_1 = __importDefault(require("../lib/redis"));
const keys_1 = require("../lib/keys");
// Basic quota middleware example: counts requests per API key in webhook_events table (demo only)
async function quotaMiddleware(req, res, next) {
    const headerKey = (req.headers['x-api-key'] || req.query['api_key']);
    if (!headerKey)
        return next();
    try {
        const keyMeta = await (0, keys_1.findApiKey)(headerKey);
        if (!keyMeta)
            return res.status(403).send('invalid_api_key');
        const tenantId = keyMeta.tenant_id;
        const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
        const redisKey = `quota:${tenantId}:${date}`;
        const limit = parseInt(process.env.API_KEY_DAILY_LIMIT || '10000', 10);
        const current = await redis_1.default.incr(redisKey);
        if (current === 1) {
            await redis_1.default.expire(redisKey, 86400);
        }
        if (current > limit) {
            return res.status(429).send('quota_exceeded');
        }
        // attach tenant info for downstream handlers
        req.tenant = { id: tenantId };
        return next();
    }
    catch (e) {
        console.error('Quota middleware error', e);
        return res.status(500).send('quota_error');
    }
}
