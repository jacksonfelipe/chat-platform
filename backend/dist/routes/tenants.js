"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const data_source_1 = require("../data-source");
const Tenant_1 = require("../entities/Tenant");
const ApiKey_1 = require("../entities/ApiKey");
const keys_1 = require("../lib/keys");
const router = express_1.default.Router();
// basic middleware to require API key for admin-like endpoints
router.use(async (req, res, next) => {
    const apiKey = (req.headers['x-api-key'] || req.query['api_key']);
    if (!apiKey)
        return res.status(401).send('missing_api_key');
    try {
        const meta = await (0, keys_1.findApiKey)(apiKey);
        if (!meta)
            return res.status(403).send('invalid_api_key');
        // attach meta for handlers
        req.apiKeyMeta = meta;
        next();
    }
    catch (e) {
        console.error('api key validation error', e);
        return res.status(500).send('api_key_error');
    }
});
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
    res.json(keys.map(k => ({ key_id: k.key_id, name: k.name, created_at: k.created_at, revoked_at: k.revoked_at, expires_at: k.expires_at, scopes: k.scopes })));
});
router.post('/:tenant_id/keys', async (req, res) => {
    const { tenant_id } = req.params;
    const { name } = req.body;
    const tenantRepo = data_source_1.AppDataSource.getRepository(Tenant_1.Tenant);
    const tenant = await tenantRepo.findOne({ where: { id: tenant_id } });
    if (!tenant)
        return res.status(404).json({ error: 'tenant_not_found' });
    const keyRepo = data_source_1.AppDataSource.getRepository(ApiKey_1.ApiKey);
    const { token, key_id, hash } = await (0, keys_1.generateApiKey)();
    const key = keyRepo.create({ key_id, key_hash: hash, name, tenant });
    await keyRepo.save(key);
    res.json({ key_id: key.key_id, key: token, name: key.name });
});
exports.default = router;
