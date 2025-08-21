import { Router, Request, Response } from 'express';
import Stripe from 'stripe';
import fetch from 'node-fetch';
import { AppDataSource } from '../data-source';

const router = Router();
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || '', { apiVersion: '2022-11-15' });

router.post('/payments/webhook', expressRawJson(), async (req: Request, res: Response) => {
  const sig = req.headers['stripe-signature'] as string | undefined;
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!sig || !webhookSecret) return res.status(400).send('missing signature or secret');

  let event: Stripe.Event;
  try {
    // @ts-ignore - raw body required
    event = stripe.webhooks.constructEvent((req as any).rawBody, sig, webhookSecret);
  } catch (err: any) {
    console.error('Webhook signature verification failed:', err.message || err);
    return res.status(400).send(`Webhook Error: ${err.message || err}`);
  }

  try {
    switch (event.type) {
      case 'invoice.paid':
      case 'checkout.session.completed':
        console.log('Payment succeeded:', event.id, event.type);
        await handleSuccessfulPaymentEvent(event);
        break;
      case 'payment_intent.payment_failed':
        console.warn('Payment failed:', event.id);
        break;
      case 'charge.refunded':
        console.log('Charge refunded:', event.id);
        break;
      default:
        console.log('Unhandled event type', event.type);
    }
    return res.json({ received: true });
  } catch (err) {
    console.error('Handler error', err);
    return res.status(500).send('internal_error');
  }
});

async function notifyBillingEvent(event: Stripe.Event) {
  if (!process.env.SENDGRID_API_KEY) return;
  const to = process.env.BILLING_NOTIFY_EMAIL || process.env.ADMIN_EMAIL;
  if (!to) return;

  const body = {
    personalizations: [{ to: [{ email: to }] }],
    from: { email: process.env.NOTIFY_FROM || 'no-reply@yourdomain.com' },
    subject: `Billing event: ${event.type}`,
    content: [{ type: 'text/plain', value: `Evento ${event.type} id ${event.id}` }]
  };

  const resp = await fetch('https://api.sendgrid.com/v3/mail/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.SENDGRID_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(body)
  });

  if (!resp.ok) {
    const text = await resp.text();
    console.error('SendGrid failed', resp.status, text);
  }
}

// Handle successful payment events: try to activate tenant if metadata.tenant_id is present
async function handleSuccessfulPaymentEvent(event: Stripe.Event) {
  // notify admin/devs
  await notifyBillingEvent(event);

  try {
    const obj: any = (event.data && event.data.object) || {};
    const metadata = obj.metadata || {};
    const tenantId = metadata.tenant_id || obj.client_reference_id || null;
    if (!tenantId) return;

    // compute activated_at and optional expires_at
    const activatedAt = new Date();
    let expiresAt: Date | null = null;
    if (metadata.expires_in_days) {
      const days = parseInt(metadata.expires_in_days, 10);
      if (!isNaN(days)) {
        expiresAt = new Date(activatedAt.getTime() + days * 24 * 60 * 60 * 1000);
      }
    }

    // update tenants table directly to avoid relying on missing entity columns
    const update: any = { status: 'active', activated_at: activatedAt };
    if (expiresAt) update.expires_at = expiresAt;

    await AppDataSource.createQueryBuilder()
      .update('tenants')
      .set(update)
      .where('id = :id', { id: tenantId })
      .execute();

    console.log(`Activated tenant ${tenantId}`);
  } catch (err) {
    console.error('Error activating tenant from webhook', err);
  }
}

// helper to parse raw body into req.rawBody (used by stripe)
function expressRawJson() {
  const raw = (req: any, res: any, next: any) => {
    const buf: any[] = [];
    req.on('data', (chunk: any) => buf.push(chunk));
    req.on('end', () => {
      req.rawBody = Buffer.concat(buf).toString();
      try { req.body = JSON.parse(req.rawBody); } catch (e) { req.body = {}; }
      next();
    });
  };
  return raw;
}

export default router;
