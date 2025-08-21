"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppDataSource = void 0;
require("reflect-metadata");
const typeorm_1 = require("typeorm");
const User_1 = require("./entities/User");
const Tenant_1 = require("./entities/Tenant");
const Plan_1 = require("./entities/Plan");
const ApiKey_1 = require("./entities/ApiKey");
const Session_1 = require("./entities/Session");
const Message_1 = require("./entities/Message");
const Subscription_1 = require("./entities/Subscription");
const type = process.env.DB_TYPE || 'postgres';
exports.AppDataSource = new typeorm_1.DataSource({
    type: type,
    url: process.env.DATABASE_URL,
    host: process.env.DB_HOST,
    port: process.env.DB_PORT ? parseInt(process.env.DB_PORT) : undefined,
    username: process.env.DB_USER,
    password: process.env.DB_PASS,
    database: process.env.DB_NAME,
    synchronize: false,
    logging: false,
    entities: [User_1.User, Tenant_1.Tenant, Plan_1.Plan, ApiKey_1.ApiKey, Session_1.Session, Message_1.Message, Subscription_1.Subscription],
    migrations: [__dirname + '/../migrations/*.{js,ts}']
});
