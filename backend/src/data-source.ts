import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { User } from './entities/User';
import { Tenant } from './entities/Tenant';
import { Plan } from './entities/Plan';
import { ApiKey } from './entities/ApiKey';
import { Session } from './entities/Session';
import { Message } from './entities/Message';
import { Subscription } from './entities/Subscription';

const type = (process.env.DB_TYPE as any) || 'postgres';

export const AppDataSource = new DataSource({
  type: type as any,
  url: process.env.DATABASE_URL,
  host: process.env.DB_HOST,
  port: process.env.DB_PORT ? parseInt(process.env.DB_PORT) : undefined,
  username: process.env.DB_USER,
  password: process.env.DB_PASS,
  database: process.env.DB_NAME,
  synchronize: false,
  logging: false,
  entities: [User, Tenant, Plan, ApiKey, Session, Message, Subscription],
  migrations: [__dirname + '/../migrations/*.{js,ts}']
});
