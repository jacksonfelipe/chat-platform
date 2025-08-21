How to run migrations and seeds (TypeORM)

# Install deps
npm install

# Run migrations
npx typeorm-ts-node-commonjs migration:run -d src/data-source.ts

# Run seeds (node scripts)
node backend/seeds/seed-plans.ts
node backend/seeds/seed-admin.ts

# Notes
- Ensure DATABASE_URL or DB_* env vars are set. DB_TYPE can be 'postgres' or 'mysql'.
- Migrations included assume Postgres for uuid generation (pgcrypto). Adjust migration SQL if using MySQL.
