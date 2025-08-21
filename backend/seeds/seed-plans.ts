import { AppDataSource } from '../src/data-source';
import { Plan } from '../src/entities/Plan';

async function seed() {
  await AppDataSource.initialize();
  const repo = AppDataSource.getRepository(Plan);
  await repo.delete({});
  await repo.save([{ name: 'free', seat_limit: 1, price: '0.00' }, { name: 'pro', seat_limit: 10, price: '49.99' }, { name: 'enterprise', seat_limit: 100, price: '499.99' }]);
  await AppDataSource.destroy();
}

seed().catch(err => { console.error(err); process.exit(1); });
