import request from 'supertest';
import express from 'express';
import billingRouter from '../backend/src/routes/billing';

const app = express();
app.use(express.json());
app.use('/v1/billing', billingRouter as any);

describe('Billing routes', () => {
  test('create-checkout missing fields returns 400', async () => {
    const res = await request(app).post('/v1/billing/create-checkout').send({});
    expect(res.status).toBe(400);
  });
});
