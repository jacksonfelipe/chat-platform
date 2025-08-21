// Exemplo de handler Express para Stripe webhooks
// Instalar: npm i express stripe pg dotenv
const express = require('express');
const Stripe = require('stripe');
const { Pool } = require('pg');
const crypto = require('crypto');
require('dotenv').config();

const app = express();
// raw body needed to validate stripe signature
app.use(express.raw({ type: 'application/json' }));

const stripe = Stripe(process.env.STRIPE_SECRET_KEY);
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

app.post('/v1/payments/webhook', async (req, res) => {
  const sig = req.headers['stripe-signature'];
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
  } catch (err) {
    console.error('⚠️  Webhook signature verification failed.', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  try {
    if (event.type === 'invoice.payment_succeeded' || event.type === 'checkout.session.completed') {
      const data = event.data.object;
      // Extract metadata (example: tenant_id stored in checkout session metadata)
      const tenantId = (data.metadata && data.metadata.tenant_id) || null;
      const amount = data.amount_paid || data.amount_total || 0;
      // Mark payment in DB
      await pool.query(
        `INSERT INTO payments (tenant_id, provider, provider_payment_id, amount_cents, currency, status)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [tenantId, 'stripe', data.id || data.payment_intent || data.invoice, amount, data.currency || 'usd', 'succeeded']
      );
      // Provision tenant if needed (pseudo-logic)
      if (tenantId) {
        // Activate tenant and set expiry based on plan interval
        await pool.query(
          `UPDATE tenants SET status='active', activated_at=now(), expires_at = now() + interval '1 month' WHERE id=$1`,
          [tenantId]
        );
        // generate long-lived api key
        const rawKey = crypto.randomBytes(32).toString('hex');
        const keyHash = crypto.createHash('sha256').update(rawKey).digest('hex');
        await pool.query(
          `INSERT INTO api_keys (tenant_id, key_hash, scopes) VALUES ($1, $2, $3)`,
          [tenantId, keyHash, ['chat:send','chat:read']]
        );
        // NOTE: send rawKey to customer via email (not stored in DB)
        console.log('API KEY for tenant', tenantId, rawKey);
      }
    } else if (event.type === 'invoice.payment_failed') {
      const data = event.data.object;
      const tenantId = (data.metadata && data.metadata.tenant_id) || null;
      // Mark subscription/payment as failed / create notification
      if (tenantId) {
        await pool.query(`UPDATE tenants SET status='suspended' WHERE id=$1`, [tenantId]);
      }
    }
    res.json({ received: true });
  } catch (err) {
    console.error('Handler error', err);
    res.status(500).send('internal error');
  }
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`Stripe webhook listener running on ${PORT}`));