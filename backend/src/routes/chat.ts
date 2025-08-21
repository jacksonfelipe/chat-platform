import { Router } from 'express';
import { AppDataSource } from '../data-source';
import { Session } from '../entities/Session';
import { Tenant } from '../entities/Tenant';
import { Plan } from '../entities/Plan';
import redis from '../lib/redis';
import { findApiKey } from '../lib/keys';

const router = Router();

// Helper to get plan features for a tenant (with Redis cache)
async function getPlanFeatures(tenant: Tenant) {
  if (!tenant.plan_id) return {};
  const cacheKey = `plan:features:${tenant.plan_id}`;
  const cached = await redis.get(cacheKey);
  if (cached) return JSON.parse(cached);
  const planRepo = AppDataSource.getRepository(Plan);
  const plan = await planRepo.findOne({ where: { id: tenant.plan_id } as any });
  const features = (plan && (plan as any).features) || {};
  await redis.setex(cacheKey, 300, JSON.stringify(features));
  return features;
}

router.post('/session', async (req, res) => {
  // require API key
  const headerKey = (req.headers['x-api-key'] || req.query['api_key']) as string | undefined;
  if (!headerKey) return res.status(401).json({ error: 'missing_api_key' });

  const keyMeta = await findApiKey(headerKey);
  if (!keyMeta) return res.status(403).json({ error: 'invalid_api_key' });

  const tenantId = keyMeta.tenant_id;
  if (!AppDataSource.isInitialized) await AppDataSource.initialize();

  const tenantRepo = AppDataSource.getRepository(Tenant);
  const tenant = await tenantRepo.findOne({ where: { id: tenantId } as any });
  if (!tenant) return res.status(404).json({ error: 'tenant_not_found' });
  if (tenant.status !== 'active') return res.status(403).json({ error: 'tenant_inactive' });

  const features = await getPlanFeatures(tenant);
  const concurrentLimit = features.concurrent_connections || parseInt(process.env.DEFAULT_CONCURRENT_LIMIT || '10', 10);

  // check current concurrent connections
  const currentConns = parseInt((await redis.get(`conns:${tenantId}`)) || '0', 10);
  if (currentConns >= concurrentLimit) {
    return res.status(429).json({ error: 'concurrent_connections_exceeded' });
  }

  // create session
  const { metadata } = req.body;
  const repo = AppDataSource.getRepository(Session);
  const session = repo.create({ tenant_id: tenantId, metadata });
  await repo.save(session);

  // increment concurrent connections and map session -> tenant
  await redis.incr(`conns:${tenantId}`);
  // set mapping with TTL of 24 hours by default
  await redis.setex(`session:tenant:${session.id}`, parseInt(process.env.SESSION_TTL_SECONDS || '86400', 10), tenantId);

  res.json({ session_id: session.id, websocket_url: `${process.env.WS_URL || 'wss://localhost:3000'}/v1/ws?token=${session.id}`, token: session.id });
});

router.post('/message', async (req, res) => {
  const headerKey = (req.headers['x-api-key'] || req.query['api_key']) as string | undefined;
  if (!headerKey) return res.status(401).json({ error: 'missing_api_key' });
  const keyMeta = await findApiKey(headerKey);
  if (!keyMeta) return res.status(403).json({ error: 'invalid_api_key' });
  const tenantId = keyMeta.tenant_id;

  if (!AppDataSource.isInitialized) await AppDataSource.initialize();
  const tenantRepo = AppDataSource.getRepository(Tenant);
  const tenant = await tenantRepo.findOne({ where: { id: tenantId } as any });
  if (!tenant) return res.status(404).json({ error: 'tenant_not_found' });
  if (tenant.status !== 'active') return res.status(403).json({ error: 'tenant_inactive' });

  const features = await getPlanFeatures(tenant);
  const messagesPerDay = features.messages_per_day || parseInt(process.env.DEFAULT_MESSAGES_PER_DAY || '10000', 10);
  const date = new Date().toISOString().slice(0,10).replace(/-/g, '');
  const cnt = await redis.incr(`messages:${tenantId}:${date}`);
  if (cnt === 1) await redis.expire(`messages:${tenantId}:${date}`, 86400);
  if (cnt > messagesPerDay) return res.status(429).json({ error: 'messages_per_day_exceeded' });

  // persist message (basic)
  const { session_id, message, metadata } = req.body;
  const msgRepo = AppDataSource.getRepository('Message');
  // best-effort insert; in a mature app use repository.save
  await AppDataSource.query('INSERT INTO messages (id, session_id, message, metadata, created_at) VALUES (gen_random_uuid(), $1, $2, $3, now())', [session_id, message, metadata || {}]);

  res.json({ status: 'ok', message_id: `msg_${Date.now()}` });
});

export default router;
