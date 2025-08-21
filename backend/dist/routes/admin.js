"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const data_source_1 = require("../data-source");
const router = (0, express_1.Router)();
router.post('/tenants/:id/suspend', async (req, res) => {
    const { id } = req.params;
    const reason = req.body.reason || 'manual_suspend';
    if (!data_source_1.AppDataSource.isInitialized)
        await data_source_1.AppDataSource.initialize();
    await data_source_1.AppDataSource.query('UPDATE tenants SET status = $1 WHERE id = $2', ['suspended', id]);
    await data_source_1.AppDataSource.query('INSERT INTO audit_logs (id, tenant_id, user_id, action, ip, metadata, created_at) VALUES (gen_random_uuid(), $1, NULL, $2, NULL, $3, now())', [id, 'admin_suspend', JSON.stringify({ reason })]);
    res.json({ ok: true });
});
router.post('/tenants/:id/activate', async (req, res) => {
    const { id } = req.params;
    if (!data_source_1.AppDataSource.isInitialized)
        await data_source_1.AppDataSource.initialize();
    await data_source_1.AppDataSource.query('UPDATE tenants SET status = $1, activated_at = now() WHERE id = $2', ['active', id]);
    await data_source_1.AppDataSource.query('INSERT INTO audit_logs (id, tenant_id, user_id, action, ip, metadata, created_at) VALUES (gen_random_uuid(), $1, NULL, $2, NULL, $3, now())', [id, 'admin_activate', JSON.stringify({})]);
    res.json({ ok: true });
});
router.post('/tenants/:id/extend', async (req, res) => {
    const { id } = req.params;
    const { days } = req.body;
    const daysInt = parseInt(days);
    if (!days || isNaN(daysInt))
        return res.status(400).json({ error: 'invalid_days' });
    if (!data_source_1.AppDataSource.isInitialized)
        await data_source_1.AppDataSource.initialize();
    await data_source_1.AppDataSource.query("UPDATE tenants SET expires_at = COALESCE(expires_at, now()) + ($1 || ' days')::interval WHERE id = $2", [daysInt, id]);
    await data_source_1.AppDataSource.query('INSERT INTO audit_logs (id, tenant_id, user_id, action, ip, metadata, created_at) VALUES (gen_random_uuid(), $1, NULL, $2, NULL, $3, now())', [id, 'admin_extend', JSON.stringify({ days: daysInt })]);
    res.json({ ok: true });
});
exports.default = router;
