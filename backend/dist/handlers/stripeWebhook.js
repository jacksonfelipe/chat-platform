"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const stripe_1 = __importDefault(require("stripe"));
const data_source_1 = require("../data-source");
const notify_1 = require("../lib/notify");
const router = (0, express_1.Router)();
const stripe = new stripe_1.default(process.env.STRIPE_SECRET_KEY || '', { apiVersion: '2022-11-15' });
router.post('/payments/webhook', async (req, res) => {
    const sig = req.headers['stripe-signature'];
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!sig || !webhookSecret)
        return res.status(400).send('missing signature or secret');
    // Replay protection: check timestamp in signature header before constructing event
    const tolerance = parseInt(process.env.STRIPE_WEBHOOK_TOLERANCE || '300', 10); // seconds
    try {
        const tPart = sig.split(',').find(p => p.startsWith('t='));
        if (tPart) {
            const ts = parseInt(tPart.split('=')[1], 10);
            if (isNaN(ts) || Math.abs(Math.floor(Date.now() / 1000) - ts) > tolerance) {
                console.warn('Stripe webhook timestamp outside tolerance', { ts, tolerance });
                return res.status(400).send('timestamp outside tolerance');
            }
        }
    }
    catch (e) {
        console.warn('Failed to validate stripe-signature timestamp', e);
        return res.status(400).send('invalid signature header');
    }
    let event;
    try {
        // use rawBody set by express.json verify option
        const raw = req.rawBody || Buffer.from(JSON.stringify(req.body));
        event = stripe.webhooks.constructEvent(raw, sig, webhookSecret);
    }
    catch (err) {
        console.error('Webhook signature verification failed:', err.message || err);
        return res.status(400).send(`Webhook Error: ${err.message || err}`);
    }
    // Ensure DataSource initialized before using DB for idempotency
    try {
        if (!data_source_1.AppDataSource.isInitialized) {
            await data_source_1.AppDataSource.initialize();
        }
    }
    catch (err) {
        console.error('DataSource init error in webhook handler', err);
        return res.status(500).send('db_init_error');
    }
    // Idempotency and processing inside a transaction: only mark processed after successful handling
    try {
        // create table if missing (safe in Postgres)
        await data_source_1.AppDataSource.query(`CREATE TABLE IF NOT EXISTS webhook_events (id TEXT PRIMARY KEY, processed_at TIMESTAMP)`);
        const exists = await data_source_1.AppDataSource.query('SELECT 1 FROM webhook_events WHERE id = $1', [event.id]);
        if (exists && exists.length > 0) {
            console.info('Duplicate webhook event received, ignoring', event.id);
            return res.json({ received: true });
        }
        // Process event and mark as processed atomically
        await data_source_1.AppDataSource.manager.transaction(async (manager) => {
            // helper to persist payment
            async function insertPayment(tenantId, provider, providerPaymentId, amountCents, currency, status, meta) {
                await manager.query(`INSERT INTO payments (id, tenant_id, provider, provider_payment_id, amount_cents, currency, status, metadata, created_at) VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, now())`, [tenantId, provider, providerPaymentId, amountCents, currency, status, meta || {}]);
            }
            async function upsertSubscription(tenantId, provider, providerSubId, status, periodEnd) {
                if (!providerSubId)
                    return;
                const existing = await manager.query('SELECT id FROM subscriptions WHERE provider = $1 AND provider_subscription_id = $2', [provider, providerSubId]);
                if (existing && existing.length > 0) {
                    await manager.query('UPDATE subscriptions SET status = $1, current_period_end = $2, updated_at = now() WHERE provider = $3 AND provider_subscription_id = $4', [status, periodEnd, provider, providerSubId]);
                }
                else {
                    await manager.query('INSERT INTO subscriptions (id, tenant_id, provider, provider_subscription_id, status, current_period_end, created_at) VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, now())', [tenantId, provider, providerSubId, status, periodEnd]);
                }
            }
            // handle event types that perform DB updates
            switch (event.type) {
                case 'invoice.payment_succeeded': {
                    const invoice = event.data.object;
                    const metadata = invoice.metadata || {};
                    const tenantId = metadata.tenant_id || null;
                    const providerSub = invoice.subscription || null;
                    const amount = invoice.amount_paid || invoice.total || null;
                    const currency = invoice.currency || invoice.currency || null;
                    // create payment record
                    await insertPayment(tenantId, 'stripe', invoice.id || invoice.charge || null, amount, currency, 'succeeded', invoice);
                    // update/create subscription
                    const periodEnd = invoice.current_period_end ? new Date(invoice.current_period_end * 1000).toISOString() : null;
                    await upsertSubscription(tenantId, 'stripe', providerSub, 'active', periodEnd);
                    // activate tenant if needed
                    if (tenantId) {
                        await manager.query('UPDATE tenants SET status = $1, activated_at = now(), expires_at = $2 WHERE id = $3', ['active', periodEnd, tenantId]);
                    }
                    break;
                }
                case 'checkout.session.completed': {
                    const sess = event.data.object;
                    const metadata = sess.metadata || {};
                    const tenantId = metadata.tenant_id || null;
                    // if subscription-based checkout
                    const providerSub = sess.subscription || null;
                    // create pending payment record
                    await insertPayment(tenantId, 'stripe', sess.payment_intent || sess.id || null, null, null, 'pending', sess);
                    if (providerSub) {
                        // create subscription entry
                        await upsertSubscription(tenantId, 'stripe', providerSub, 'active', null);
                        if (tenantId)
                            await manager.query('UPDATE tenants SET status = $1, activated_at = now() WHERE id = $2', ['active', tenantId]);
                    }
                    break;
                }
                case 'invoice.payment_failed': {
                    const invoice = event.data.object;
                    const metadata = invoice.metadata || {};
                    const tenantId = metadata.tenant_id || null;
                    const providerSub = invoice.subscription || null;
                    // record failed payment
                    await insertPayment(tenantId, 'stripe', invoice.id || null, invoice.amount_due || null, invoice.currency || null, 'failed', invoice);
                    // mark subscription as past_due
                    if (providerSub) {
                        await upsertSubscription(tenantId, 'stripe', providerSub, 'past_due', null);
                    }
                    // notify admin/tenant
                    await notifyBillingEvent(event);
                    break;
                }
                case 'customer.subscription.deleted': {
                    const sub = event.data.object;
                    const metadata = sub.metadata || {};
                    const tenantId = metadata.tenant_id || null;
                    const providerSub = sub.id;
                    await upsertSubscription(tenantId, 'stripe', providerSub, 'cancelled', null);
                    // optionally suspend tenant
                    if (tenantId) {
                        await manager.query('UPDATE tenants SET status = $1 WHERE id = $2', ['suspended', tenantId]);
                        await manager.query('INSERT INTO audit_logs (id, tenant_id, user_id, action, ip, metadata, created_at) VALUES (gen_random_uuid(), $1, NULL, $2, NULL, $3, now())', [tenantId, 'subscription_cancelled_via_provider', JSON.stringify({ provider: 'stripe', subscription: providerSub })]);
                    }
                    // notify admin/tenant
                    await notifyBillingEvent(event);
                    break;
                }
                default:
                    console.log('Unhandled event type', event.type);
            }
            // only insert processed marker after successful work
            await manager.query('INSERT INTO webhook_events (id, processed_at) VALUES ($1, NOW())', [event.id]);
        });
        return res.json({ received: true });
    }
    catch (err) {
        console.error('Webhook processing error', err);
        return res.status(500).send('internal_error');
    }
});
async function notifyBillingEvent(event) {
    if (!process.env.SENDGRID_API_KEY)
        return;
    const to = process.env.BILLING_NOTIFY_EMAIL || process.env.ADMIN_EMAIL;
    if (!to)
        return;
    try {
        await (0, notify_1.sendEmail)(to, `Billing event: ${event.type}`, `Evento ${event.type} id ${event.id}`);
    }
    catch (e) {
        console.error('notifyBillingEvent sendEmail failed', e);
    }
}
// This function performs DB updates for successful payments using the provided transaction manager.
async function processSuccessfulPaymentEvent(manager, event) {
    // notify admin/devs (non-blocking but we await to surface errors)
    await notifyBillingEvent(event);
    const obj = (event.data && event.data.object) || {};
    const metadata = obj.metadata || {};
    const tenantId = metadata.tenant_id || obj.client_reference_id || null;
    if (!tenantId)
        return;
    const activatedAt = new Date();
    let expiresAt = null;
    if (metadata.expires_in_days) {
        const days = parseInt(metadata.expires_in_days, 10);
        if (!isNaN(days)) {
            expiresAt = new Date(activatedAt.getTime() + days * 24 * 60 * 60 * 1000);
        }
    }
    const update = { status: 'active', activated_at: activatedAt };
    if (expiresAt)
        update.expires_at = expiresAt;
    // Use manager.query to update tenants table within the transaction
    const result = await manager.query(`UPDATE tenants SET status = $1, activated_at = $2 ${expiresAt ? ', expires_at = $3' : ''} WHERE id = $${expiresAt ? '4' : '3'}`, expiresAt ? ['active', activatedAt, expiresAt, tenantId] : ['active', activatedAt, tenantId]);
    // Optionally verify result row count (some DB drivers return affected row info differently)
    // If no rows updated, throw to make transaction fail
    // We attempt a simple check using a select
    const check = await manager.query('SELECT id FROM tenants WHERE id = $1', [tenantId]);
    if (!check || check.length === 0) {
        throw new Error(`Tenant not found: ${tenantId}`);
    }
    console.log(`Activated tenant ${tenantId}`);
}
// helper to parse raw body into req.rawBody (used by stripe)
function expressRawJson() {
    const raw = (req, res, next) => {
        const buf = [];
        req.on('data', (chunk) => buf.push(chunk));
        req.on('end', () => {
            req.rawBody = Buffer.concat(buf).toString();
            try {
                req.body = JSON.parse(req.rawBody);
            }
            catch (e) {
                req.body = {};
            }
            next();
        });
    };
    return raw;
}
exports.default = router;
