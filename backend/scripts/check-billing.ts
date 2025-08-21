import { AppDataSource } from '../src/data-source';
const { sendEmail } = require('../src/lib/notify');

// This script checks subscriptions and payments, applies grace period, and suspends tenants if unpaid.
// Usage: node scripts/check-billing.js   (compiled) or ts-node scripts/check-billing.ts

async function run() {
  await AppDataSource.initialize();
  const client = (AppDataSource as any).manager.connection;
  // find subscriptions in past_due or unpaid and older than grace period
  const graceDays = parseInt(process.env.BILLING_GRACE_DAYS || '7', 10);
  const res = await AppDataSource.query(`SELECT s.id, s.tenant_id, s.status, s.current_period_end FROM subscriptions s WHERE s.status IN ('past_due','unpaid')`);

  for (const r of res) {
    const tenantId = r.tenant_id;
    const periodEnd = r.current_period_end ? new Date(r.current_period_end) : null;
    if (!periodEnd) continue;
    const graceExpires = new Date(periodEnd.getTime() + graceDays * 24 * 60 * 60 * 1000);
    if (new Date() > graceExpires) {
      console.log('Suspending tenant due to unpaid subscription', tenantId);
      await AppDataSource.query('UPDATE tenants SET status = $1 WHERE id = $2', ['suspended', tenantId]);
      await AppDataSource.query('INSERT INTO audit_logs (id, tenant_id, user_id, action, ip, metadata, created_at) VALUES (gen_random_uuid(), $1, NULL, $2, NULL, $3, now())', [tenantId, 'suspended_for_unpaid', JSON.stringify({ subscription: r.id })]);
      // send notification email to admin
      try {
        const adminEmail = process.env.BILLING_NOTIFY_EMAIL || process.env.ADMIN_EMAIL;
        if (adminEmail) {
          await sendEmail(adminEmail, `Tenant suspended: ${tenantId}`, `Tenant ${tenantId} was suspended due to unpaid subscription ${r.id}.`);
        }
      } catch (e) {
        console.error('Failed to send suspension email', e);
      }
    }
  }

  await AppDataSource.destroy();
}

run().catch(err => { console.error(err); process.exit(1); });
