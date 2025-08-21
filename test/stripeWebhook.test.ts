import request from 'supertest';
import express from 'express';
import stripeRouter from '../backend/src/handlers/stripeWebhook';

const app = express();
app.use('/v1', stripeRouter as any);

describe('Stripe webhook', () => {
  test('missing signature returns 400', async () => {
    const res = await request(app).post('/v1/payments/webhook').send({ type: 'test.event' }).set('Content-Type', 'application/json');
    expect(res.status).toBe(400);
  });
});
