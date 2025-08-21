import { AppDataSource } from '../src/data-source';
import { User } from '../src/entities/User';
import bcrypt from 'bcryptjs';

async function seed() {
  await AppDataSource.initialize();
  const repo = AppDataSource.getRepository(User);
  await repo.delete({});
  const hash = await bcrypt.hash(process.env.ADMIN_PASSWORD || 'adminpass', 10);
  await repo.save({ email: process.env.ADMIN_EMAIL || 'admin@local', password_hash: hash, is_admin: true });
  await AppDataSource.destroy();
}

seed().catch(err => { console.error(err); process.exit(1); });
