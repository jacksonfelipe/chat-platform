import { AppDataSource } from '../src/data-source';
import { Plan } from '../src/entities/Plan';

async function seed() {
  await AppDataSource.initialize();
  const repo = AppDataSource.getRepository(Plan);
  await repo.delete({});

  const plans = [
    {
      name: 'free',
      seat_limit: 1,
      price_cents: 0,
      interval: 'monthly',
      features: { messages_per_day: 1000, concurrent_connections: 2, history_days: 7, requests_per_minute: 60 }
    },
    {
      name: 'pro',
      seat_limit: 10,
      price_cents: 4999,
      interval: 'monthly',
      features: { messages_per_day: 100000, concurrent_connections: 50, history_days: 30, requests_per_minute: 600 }
    },
    {
      name: 'enterprise',
      seat_limit: 100,
      price_cents: 49999,
      interval: 'yearly',
      features: { messages_per_day: 1000000, concurrent_connections: 500, history_days: 365, requests_per_minute: 5000 }
    }
  ];

  for (const p of plans) {
    const plan = repo.create(p as any);
    await repo.save(plan);
  }

  await AppDataSource.destroy();
}

seed().catch(err => { console.error(err); process.exit(1); });
