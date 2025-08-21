import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { AppDataSource } from '../data-source';
import redis from './redis';

const SALT_ROUNDS = 12;

export async function generateApiKey(): Promise<{ token: string; key_id: string; hash: string }> {
  // key_id: k_live_<short>
  const key_id = `k_${crypto.randomBytes(8).toString('hex')}`;
  const token = `sk_live_${crypto.randomBytes(24).toString('hex')}`;
  const hash = await bcrypt.hash(token, SALT_ROUNDS);
  return { token, key_id, hash };
}

export async function verifyApiKey(hash: string, token: string): Promise<boolean> {
  try {
    return await bcrypt.compare(token, hash);
  } catch (e) {
    console.error('verifyApiKey error', e);
    return false;
  }
}

export function fingerprintToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export async function findApiKey(token: string): Promise<{ id: string; tenant_id: string; key_id?: string; name?: string } | null> {
  try {
    const fp = fingerprintToken(token);
    const cacheKey = `api:key:${fp}`;
    const cached = await redis.get(cacheKey);
    if (cached) {
      try { return JSON.parse(cached); } catch (e) { /* fallthrough */ }
    }

    // Fallback: scan DB keys and compare bcrypt hashes (inefficient but acceptable for small scale)
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
    }
    const rows: any[] = await AppDataSource.query('SELECT id, tenant_id, key_hash, key_id, name FROM api_keys');
    for (const r of rows) {
      try {
        if (r.key_hash && await bcrypt.compare(token, r.key_hash)) {
          const out = { id: r.id, tenant_id: r.tenant_id, key_id: r.key_id, name: r.name };
          // cache mapping for 1 hour
          await redis.setex(cacheKey, 3600, JSON.stringify(out));
          return out;
        }
      } catch (e) {
        console.warn('bcrypt compare error', e);
      }
    }
    return null;
  } catch (e) {
    console.error('findApiKey error', e);
    return null;
  }
}

export default { generateApiKey, verifyApiKey, fingerprintToken, findApiKey };
