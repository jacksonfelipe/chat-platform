import { Router } from 'express';
import Stripe from 'stripe';
import { AppDataSource } from '../data-source';

const router = Router();
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || '', { apiVersion: '2022-11-15' });

router.post('/create-checkout', async (req, res) => {
  const { tenant_id, plan_id, success_url, cancel_url } = req.body;
  if (!tenant_id || !plan_id) return res.status(400).json({ error: 'missing_fields' });

  // ensure DB initialized
  if (!AppDataSource.isInitialized) await AppDataSource.initialize();

  // load plan
  const plan = await AppDataSource.getRepository('Plan').findOne({ where: { id: plan_id } as any });
  if (!plan) return res.status(404).json({ error: 'plan_not_found' });

  // create checkout session
  try {
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      line_items: [{ price: plan.stripe_price_id, quantity: 1 }],
      metadata: { tenant_id, plan_id },
      success_url: success_url || process.env.DEFAULT_SUCCESS_URL || 'https://yourdomain.com/success',
      cancel_url: cancel_url || process.env.DEFAULT_CANCEL_URL || 'https://yourdomain.com/cancel'
    });

    // record a pending subscription/payment (best-effort)
    await AppDataSource.query('INSERT INTO subscriptions (id, tenant_id, provider, provider_subscription_id, status, created_at) VALUES (gen_random_uuid(), $1, $2, $3, $4, now())', [tenant_id, 'stripe', session.subscription || null, 'pending']);

    return res.json({ url: session.url });
  } catch (e) {
    console.error('create-checkout error', e);
    return res.status(500).json({ error: 'checkout_error' });
  }
});

router.get('/status/:tenant_id', async (req, res) => {
  const { tenant_id } = req.params;
  if (!AppDataSource.isInitialized) await AppDataSource.initialize();
  const subs = await AppDataSource.query('SELECT * FROM subscriptions WHERE tenant_id = $1', [tenant_id]);
  res.json({ subscriptions: subs });
});

export default router;