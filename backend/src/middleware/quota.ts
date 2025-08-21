import { Request, Response, NextFunction } from 'express';
import redis from '../lib/redis';
import { ApiKey } from '../entities/ApiKey';
import { findApiKey } from '../lib/keys';

// Basic quota middleware example: counts requests per API key in webhook_events table (demo only)
export default async function quotaMiddleware(req: Request, res: Response, next: NextFunction) {
  const headerKey = (req.headers['x-api-key'] || req.query['api_key']) as string | undefined;
  if (!headerKey) return next();

  try {
    const keyMeta = await findApiKey(headerKey);
    if (!keyMeta) return res.status(403).send('invalid_api_key');

    const tenantId = keyMeta.tenant_id;
    const date = new Date().toISOString().slice(0,10).replace(/-/g, '');
    const redisKey = `quota:${tenantId}:${date}`;
    const limit = parseInt(process.env.API_KEY_DAILY_LIMIT || '10000', 10);

    const current = await redis.incr(redisKey);
    if (current === 1) {
      await redis.expire(redisKey, 86400);
    }

    if (current > limit) {
      return res.status(429).send('quota_exceeded');
    }

    // attach tenant info for downstream handlers
    (req as any).tenant = { id: tenantId };

    return next();
  } catch (e) {
    console.error('Quota middleware error', e);
    return res.status(500).send('quota_error');
  }
}
