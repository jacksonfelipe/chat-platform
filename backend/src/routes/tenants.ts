import { Router } from 'express';
import { AppDataSource } from '../data-source';
import { Tenant } from '../entities/Tenant';
import { ApiKey } from '../entities/ApiKey';
import { v4 as uuidv4 } from 'uuid';

const router = Router();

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
  const keys = await keyRepo.find({ where: { tenant: { id: tenant_id } }, relations: ['tenant'] });
  if (!keys) return res.status(404).json({ error: 'tenant_not_found' });
  res.json(keys.map(k => ({ key_id: k.id, name: k.name })));
});

router.post('/:tenant_id/keys', async (req, res) => {
  const { tenant_id } = req.params;
  const { name } = req.body;
  const tenantRepo = AppDataSource.getRepository(Tenant);
  const tenant = await tenantRepo.findOne({ where: { id: tenant_id } });
  if (!tenant) return res.status(404).json({ error: 'tenant_not_found' });
  const keyRepo = AppDataSource.getRepository(ApiKey);
  const key = keyRepo.create({ key: uuidv4(), name, tenant });
  await keyRepo.save(key);
  res.json({ key_id: key.id, key: key.key, name: key.name });
});

export default router;
