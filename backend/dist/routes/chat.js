"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const data_source_1 = require("../data-source");
const Session_1 = require("../entities/Session");
const router = (0, express_1.Router)();
router.post('/session', async (req, res) => {
    const { tenant_id, metadata } = req.body;
    if (!tenant_id)
        return res.status(400).json({ error: 'missing_tenant' });
    const repo = data_source_1.AppDataSource.getRepository(Session_1.Session);
    const session = repo.create({ tenant_id, metadata });
    await repo.save(session);
    res.json({ session_id: session.id, websocket_url: `${process.env.WS_URL || 'wss://localhost:3000'}/v1/ws?token=${session.id}`, token: session.id });
});
router.post('/message', async (req, res) => {
    const { session_id, message, metadata } = req.body;
    // for brevity, only acknowledge; in real app you'd persist message and broadcast
    res.json({ status: 'ok', message_id: `msg_${Date.now()}` });
});
exports.default = router;
