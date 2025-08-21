import { AppDataSource } from '../src/data-source';

async function run() {
  try {
    await AppDataSource.initialize();
    console.log('DB ok');
    await AppDataSource.destroy();
    process.exit(0);
  } catch (e) {
    console.error('DB connection failed', e);
    process.exit(1);
  }
}

run();
