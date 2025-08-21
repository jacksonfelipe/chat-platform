import { AppDataSource } from '../src/data-source';

async function seed() {
  await AppDataSource.initialize();
  await AppDataSource.query('DELETE FROM subscriptions');
  await AppDataSource.query('DELETE FROM payments');

  // create a fake subscription and payment for first tenant if exists
  const tenants = await AppDataSource.query('SELECT id FROM tenants LIMIT 1');
  if (tenants && tenants.length > 0) {
    const t = tenants[0];
    await AppDataSource.query(`INSERT INTO subscriptions (id, tenant_id, provider, provider_subscription_id, status, current_period_end, created_at) VALUES (gen_random_uuid(), $1, 'stripe', $2, 'active', now() + interval '30 days', now())`, [t.id, 'sub_dev_123']);
    await AppDataSource.query(`INSERT INTO payments (id, tenant_id, provider, provider_payment_id, amount_cents, currency, status, metadata, created_at) VALUES (gen_random_uuid(), $1, $2, 4999, 'USD', 'succeeded', '{}'::jsonb, now())`, [t.id, 'pay_dev_123']);
  }

  await AppDataSource.destroy();
}

seed().catch(err => { console.error(err); process.exit(1); });
