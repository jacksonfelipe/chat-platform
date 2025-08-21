"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const data_source_1 = require("../data-source");
const Session_1 = require("../entities/Session");
const Tenant_1 = require("../entities/Tenant");
const Plan_1 = require("../entities/Plan");
const redis_1 = __importDefault(require("../lib/redis"));
const keys_1 = require("../lib/keys");
const router = (0, express_1.Router)();
// Helper to get plan features for a tenant (with Redis cache)
async function getPlanFeatures(tenant) {
    if (!tenant.plan_id)
        return {};
    const cacheKey = `plan:features:${tenant.plan_id}`;
    const cached = await redis_1.default.get(cacheKey);
    if (cached)
        return JSON.parse(cached);
    const planRepo = data_source_1.AppDataSource.getRepository(Plan_1.Plan);
    const plan = await planRepo.findOne({ where: { id: tenant.plan_id } });
    const features = (plan && plan.features) || {};
    await redis_1.default.setex(cacheKey, 300, JSON.stringify(features));
    return features;
}
router.post('/session', async (req, res) => {
    // require API key
    const headerKey = (req.headers['x-api-key'] || req.query['api_key']);
    if (!headerKey)
        return res.status(401).json({ error: 'missing_api_key' });
    const keyMeta = await (0, keys_1.findApiKey)(headerKey);
    if (!keyMeta)
        return res.status(403).json({ error: 'invalid_api_key' });
    const tenantId = keyMeta.tenant_id;
    if (!data_source_1.AppDataSource.isInitialized)
        await data_source_1.AppDataSource.initialize();
    const tenantRepo = data_source_1.AppDataSource.getRepository(Tenant_1.Tenant);
    const tenant = await tenantRepo.findOne({ where: { id: tenantId } });
    if (!tenant)
        return res.status(404).json({ error: 'tenant_not_found' });
    if (tenant.status !== 'active')
        return res.status(403).json({ error: 'tenant_inactive' });
    const features = await getPlanFeatures(tenant);
    const concurrentLimit = features.concurrent_connections || parseInt(process.env.DEFAULT_CONCURRENT_LIMIT || '10', 10);
    // check current concurrent connections
    const currentConns = parseInt((await redis_1.default.get(`conns:${tenantId}`)) || '0', 10);
    if (currentConns >= concurrentLimit) {
        return res.status(429).json({ error: 'concurrent_connections_exceeded' });
    }
    // create session
    const { metadata } = req.body;
    const repo = data_source_1.AppDataSource.getRepository(Session_1.Session);
    const session = repo.create({ tenant_id: tenantId, metadata });
    await repo.save(session);
    // increment concurrent connections and map session -> tenant
    await redis_1.default.incr(`conns:${tenantId}`);
    // set mapping with TTL of 24 hours by default
    await redis_1.default.setex(`session:tenant:${session.id}`, parseInt(process.env.SESSION_TTL_SECONDS || '86400', 10), tenantId);
    res.json({ session_id: session.id, websocket_url: `${process.env.WS_URL || 'wss://localhost:3000'}/v1/ws?token=${session.id}`, token: session.id });
});
router.post('/message', async (req, res) => {
    const headerKey = (req.headers['x-api-key'] || req.query['api_key']);
    if (!headerKey)
        return res.status(401).json({ error: 'missing_api_key' });
    const keyMeta = await (0, keys_1.findApiKey)(headerKey);
    if (!keyMeta)
        return res.status(403).json({ error: 'invalid_api_key' });
    const tenantId = keyMeta.tenant_id;
    if (!data_source_1.AppDataSource.isInitialized)
        await data_source_1.AppDataSource.initialize();
    const tenantRepo = data_source_1.AppDataSource.getRepository(Tenant_1.Tenant);
    const tenant = await tenantRepo.findOne({ where: { id: tenantId } });
    if (!tenant)
        return res.status(404).json({ error: 'tenant_not_found' });
    if (tenant.status !== 'active')
        return res.status(403).json({ error: 'tenant_inactive' });
    const features = await getPlanFeatures(tenant);
    const messagesPerDay = features.messages_per_day || parseInt(process.env.DEFAULT_MESSAGES_PER_DAY || '10000', 10);
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const cnt = await redis_1.default.incr(`messages:${tenantId}:${date}`);
    if (cnt === 1)
        await redis_1.default.expire(`messages:${tenantId}:${date}`, 86400);
    if (cnt > messagesPerDay)
        return res.status(429).json({ error: 'messages_per_day_exceeded' });
    // persist message (basic)
    const { session_id, message, metadata } = req.body;
    const msgRepo = data_source_1.AppDataSource.getRepository('Message');
    // best-effort insert; in a mature app use repository.save
    await data_source_1.AppDataSource.query('INSERT INTO messages (id, session_id, message, metadata, created_at) VALUES (gen_random_uuid(), $1, $2, $3, now())', [session_id, message, metadata || {}]);
    res.json({ status: 'ok', message_id: `msg_${Date.now()}` });
});
exports.default = router;
