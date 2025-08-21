"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const data_source_1 = require("../data-source");
const Tenant_1 = require("../entities/Tenant");
const ApiKey_1 = require("../entities/ApiKey");
const uuid_1 = require("uuid");
const router = (0, express_1.Router)();
router.post('/', async (req, res) => {
    const { name } = req.body;
    if (!name)
        return res.status(400).json({ error: 'missing_name' });
    const repo = data_source_1.AppDataSource.getRepository(Tenant_1.Tenant);
    const tenant = repo.create({ name });
    await repo.save(tenant);
    res.json(tenant);
});
router.get('/:tenant_id/keys', async (req, res) => {
    const { tenant_id } = req.params;
    const keyRepo = data_source_1.AppDataSource.getRepository(ApiKey_1.ApiKey);
    const keys = await keyRepo.find({ where: { tenant: { id: tenant_id } }, relations: ['tenant'] });
    if (!keys)
        return res.status(404).json({ error: 'tenant_not_found' });
    res.json(keys.map(k => ({ key_id: k.id, name: k.name })));
});
router.post('/:tenant_id/keys', async (req, res) => {
    const { tenant_id } = req.params;
    const { name } = req.body;
    const tenantRepo = data_source_1.AppDataSource.getRepository(Tenant_1.Tenant);
    const tenant = await tenantRepo.findOne({ where: { id: tenant_id } });
    if (!tenant)
        return res.status(404).json({ error: 'tenant_not_found' });
    const keyRepo = data_source_1.AppDataSource.getRepository(ApiKey_1.ApiKey);
    const key = keyRepo.create({ key: (0, uuid_1.v4)(), name, tenant });
    await keyRepo.save(key);
    res.json({ key_id: key.id, key: key.key, name: key.name });
});
exports.default = router;
