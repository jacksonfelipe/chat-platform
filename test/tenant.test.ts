import request from 'supertest';
import express from 'express';
import integrationsRouter from '../backend/src/routes/integrations';

const app = express();
app.use(express.json());
app.use('/v1/integrations', integrationsRouter as any);

describe('Integrations', () => {
  test('register requires fields', async () => {
    const res = await request(app).post('/v1/integrations/register').send({});
    expect(res.status).toBe(400);
  });
});
