import express from 'express';
import { AppDataSource } from '../data-source';
import { Tenant } from '../entities/Tenant';
import { ApiKey } from '../entities/ApiKey';
import { generateApiKey, verifyApiKey, findApiKey } from '../lib/keys';
import bcrypt from 'bcryptjs';

const router = express.Router();

// basic middleware to require API key for admin-like endpoints
router.use(async (req, res, next) => {
  const apiKey = (req.headers['x-api-key'] || req.query['api_key']) as string | undefined;
  if (!apiKey) return res.status(401).send('missing_api_key');
  try {
    const meta = await findApiKey(apiKey);
    if (!meta) return res.status(403).send('invalid_api_key');
    // attach meta for handlers
    (req as any).apiKeyMeta = meta;
    next();
  } catch (e) {
    console.error('api key validation error', e);
    return res.status(500).send('api_key_error');
  }
});

router.post('/', async (req, res) => {
  const { name } = req.body;
  if (!name) return res.status(400).json({ error: 'missing_name' });
  const repo = AppDataSource.getRepository(Tenant);
  const tenant = repo.create({ name });
  await repo.save(tenant);
  res.json(tenant);
});

router.get('/:tenant_id/keys', async (req, res) => {
  const { tenant_id } = req.params;
  const keyRepo = AppDataSource.getRepository(ApiKey);
  const keys = await keyRepo.find({ where: { tenant: { id: tenant_id } } as any, relations: ['tenant'] });
  if (!keys) return res.status(404).json({ error: 'tenant_not_found' });
  res.json(keys.map(k => ({ key_id: k.key_id, name: k.name, created_at: k.created_at, revoked_at: k.revoked_at, expires_at: k.expires_at, scopes: k.scopes })));
});

router.post('/:tenant_id/keys', async (req, res) => {
  const { tenant_id } = req.params;
  const { name } = req.body;
  const tenantRepo = AppDataSource.getRepository(Tenant);
  const tenant = await tenantRepo.findOne({ where: { id: tenant_id } });
  if (!tenant) return res.status(404).json({ error: 'tenant_not_found' });
  const keyRepo = AppDataSource.getRepository(ApiKey);
  const { token, key_id, hash } = await generateApiKey();
  const key = keyRepo.create({ key_id, key_hash: hash, name, tenant });
  await keyRepo.save(key);
  res.json({ key_id: key.key_id, key: token, name: key.name });
});

export default router;
