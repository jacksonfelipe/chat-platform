"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateApiKey = generateApiKey;
exports.verifyApiKey = verifyApiKey;
exports.fingerprintToken = fingerprintToken;
exports.findApiKey = findApiKey;
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const crypto_1 = __importDefault(require("crypto"));
const data_source_1 = require("../data-source");
const redis_1 = __importDefault(require("./redis"));
const SALT_ROUNDS = 12;
async function generateApiKey() {
    // key_id: k_live_<short>
    const key_id = `k_${crypto_1.default.randomBytes(8).toString('hex')}`;
    const token = `sk_live_${crypto_1.default.randomBytes(24).toString('hex')}`;
    const hash = await bcryptjs_1.default.hash(token, SALT_ROUNDS);
    return { token, key_id, hash };
}
async function verifyApiKey(hash, token) {
    try {
        return await bcryptjs_1.default.compare(token, hash);
    }
    catch (e) {
        console.error('verifyApiKey error', e);
        return false;
    }
}
function fingerprintToken(token) {
    return crypto_1.default.createHash('sha256').update(token).digest('hex');
}
async function findApiKey(token) {
    try {
        const fp = fingerprintToken(token);
        const cacheKey = `api:key:${fp}`;
        const cached = await redis_1.default.get(cacheKey);
        if (cached) {
            try {
                return JSON.parse(cached);
            }
            catch (e) { /* fallthrough */ }
        }
        // Fallback: scan DB keys and compare bcrypt hashes (inefficient but acceptable for small scale)
        if (!data_source_1.AppDataSource.isInitialized) {
            await data_source_1.AppDataSource.initialize();
        }
        const rows = await data_source_1.AppDataSource.query('SELECT id, tenant_id, key_hash, key_id, name FROM api_keys');
        for (const r of rows) {
            try {
                if (r.key_hash && await bcryptjs_1.default.compare(token, r.key_hash)) {
                    const out = { id: r.id, tenant_id: r.tenant_id, key_id: r.key_id, name: r.name };
                    // cache mapping for 1 hour
                    await redis_1.default.setex(cacheKey, 3600, JSON.stringify(out));
                    return out;
                }
            }
            catch (e) {
                console.warn('bcrypt compare error', e);
            }
        }
        return null;
    }
    catch (e) {
        console.error('findApiKey error', e);
        return null;
    }
}
exports.default = { generateApiKey, verifyApiKey, fingerprintToken, findApiKey };
