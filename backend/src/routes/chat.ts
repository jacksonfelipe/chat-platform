import { Router } from 'express';
import { AppDataSource } from '../data-source';
import { Session } from '../entities/Session';

const router = Router();

router.post('/session', async (req, res) => {
  const { tenant_id, metadata } = req.body;
  if (!tenant_id) return res.status(400).json({ error: 'missing_tenant' });
  const repo = AppDataSource.getRepository(Session);
  const session = repo.create({ tenant_id, metadata });
  await repo.save(session);
  res.json({ session_id: session.id, websocket_url: `${process.env.WS_URL || 'wss://localhost:3000'}/v1/ws?token=${session.id}`, token: session.id });
});

router.post('/message', async (req, res) => {
  const { session_id, message, metadata } = req.body;
  // for brevity, only acknowledge; in real app you'd persist message and broadcast
  res.json({ status: 'ok', message_id: `msg_${Date.now()}` });
});

export default router;
