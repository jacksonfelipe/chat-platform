"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const data_source_1 = require("../data-source");
const Tenant_1 = require("../entities/Tenant");
const keys_1 = require("../lib/keys");
const router = (0, express_1.Router)();
// Public registration for integrators / onboarding
// Body: { company_name, contact_email, create_owner_password? }
router.post('/register', async (req, res) => {
    const { company_name, contact_email, create_owner_password } = req.body;
    if (!company_name || !contact_email)
        return res.status(400).json({ error: 'missing_fields' });
    try {
        if (!data_source_1.AppDataSource.isInitialized)
            await data_source_1.AppDataSource.initialize();
        const tenantRepo = data_source_1.AppDataSource.getRepository(Tenant_1.Tenant);
        // create tenant
        const tenant = tenantRepo.create({ name: company_name, company_name, status: 'pending' });
        await tenantRepo.save(tenant);
        // generate API key
        const { token, key_id, hash } = await (0, keys_1.generateApiKey)();
        await data_source_1.AppDataSource.query('INSERT INTO api_keys (id, tenant_id, key_id, key_hash, name, created_at) VALUES (gen_random_uuid(), $1, $2, $3, $4, now())', [tenant.id, key_id, hash, 'default']);
        // respond with tenant id and api key (token shown once)
        res.status(201).json({ tenant_id: tenant.id, api_key: token, key_id });
    }
    catch (e) {
        console.error('integration register error', e);
        return res.status(500).json({ error: 'internal_error' });
    }
});
exports.default = router;
