import IORedis from 'ioredis';

const redisUrl = process.env.REDIS_URL || 'redis://redis:6379';

let client: any = null;
const trackedClients = new Set<any>();
// Use a WeakMap so we don't hold strong references to client objects and
// avoid retaining memory. Creation stacks are captured for diagnostics but
// aren't retained strongly in production.
const creationStacks = new WeakMap<any, string | null>();

// Use mock only when running tests and FORCE_REAL_REDIS is not set
if (process.env.NODE_ENV === 'test' && process.env.FORCE_REAL_REDIS !== '1') {
  class MockRedis {
    private store = new Map<string, string>();
    private timeouts = new Map<string, NodeJS.Timeout>();
    on(_ev: string, _cb: (...args: any[]) => void) { /* no-op */ }
    async get(key: string) { return this.store.has(key) ? this.store.get(key) : null; }
    async setex(key: string, ttl: number, value: string) {
      this.store.set(key, value);
      if (this.timeouts.has(key)) clearTimeout(this.timeouts.get(key)!);
      const t = setTimeout(() => { this.store.delete(key); this.timeouts.delete(key); }, ttl * 1000);
      this.timeouts.set(key, t);
      return 'OK';
    }
    async set(key: string, value: string) { this.store.set(key, value); return 'OK'; }
    async incr(key: string) { const v = parseInt(this.store.get(key) || '0', 10) + 1; this.store.set(key, String(v)); return v; }
    async expire(key: string, ttl: number) { if (this.timeouts.has(key)) clearTimeout(this.timeouts.get(key)!); const t = setTimeout(() => { this.store.delete(key); this.timeouts.delete(key); }, ttl * 1000); this.timeouts.set(key, t); return 1; }
    duplicate() { return this; }
    quit() { return Promise.resolve(); }
  }

  client = new MockRedis();
  trackedClients.add(client);
  creationStacks.set(client, new Error().stack || null);
} else {
  // For real redis create on demand to avoid connecting at module import time.
  // createRealClient encapsulates creation & wiring so ensureClient() can call it lazily.
  const createRealClient = () => {
    const isTestReal = process.env.NODE_ENV === 'test' || process.env.FORCE_REAL_REDIS === '1';
    const redisOptions: any = isTestReal ? {
      // in test/integration runs we want deterministic shutdown: disable reconnection
      maxRetriesPerRequest: 0,
      enableOfflineQueue: false,
      reconnectOnError: () => false,
      retryStrategy: () => null
    } : {
      maxRetriesPerRequest: 5,
      enableOfflineQueue: true,
      reconnectOnError: (err: any) => true,
      retryStrategy(times: number) { return Math.min(50 * Math.pow(2, times), 5000); }
    };

    const c = new IORedis(redisUrl, redisOptions);

    // track creation
    trackedClients.add(c);
    creationStacks.set(c, new Error().stack || null);

    // intercept duplicates so we can track them and close later
    const originalDuplicate = c.duplicate.bind(c);
    c.duplicate = (...args: any[]) => {
      const dup = originalDuplicate(...args);
      trackedClients.add(dup);
      creationStacks.set(dup, new Error().stack || null);
      return dup;
    };

    c.on('error', (err: any) => console.error('Redis error', err));
    c.on('connect', () => console.info('Connected to Redis'));
    c.on('ready', () => console.info('Redis ready'));
    c.on('close', () => console.info('Redis connection closed'));
    c.on('end', () => console.info('Redis connection ended'));
    c.on('reconnecting', () => console.info('Redis reconnecting'));

    // When running tests against a real Redis instance, ensure we close the client so Jest can exit
    if (process.env.NODE_ENV === 'test' || process.env.FORCE_REAL_REDIS === '1') {
      const shutdown = async () => {
        try {
          console.info('shutdown: closing tracked Redis clients. Count=', trackedClients.size);
          await closeAll();
          await new Promise((res) => setTimeout(res, 50));
          console.info('shutdown: closeAll completed. trackedClients size=', trackedClients.size);
        } catch (e) {
          // ignore
        }
      };
      process.once('beforeExit', shutdown);
      process.once('exit', shutdown);
      process.once('SIGINT', async () => { await shutdown(); process.exit(0); });
      process.once('SIGTERM', async () => { await shutdown(); process.exit(0); });
    }

    return c;
  };

  const ensureClient = () => {
    if (!client) client = createRealClient();
    return client;
  };

  // create a proxy that lazily initializes the real client on first access
  const proxy: any = new Proxy({}, {
    get(_, prop: string) {
      const c = ensureClient();
      const val = (c as any)[prop];
      if (typeof val === 'function') return val.bind(c);
      return val;
    }
  });

  // set default export to proxy via assignment at the end of the module
  client = proxy;
}

export async function closeAll() {
  const quits: Promise<any>[] = [];
  for (const c of trackedClients) {
    try {
      console.info('closeAll: closing client type=', c && c.constructor && c.constructor.name, 'status=', c && c.status);
      // remove listeners to avoid reconnection loops
      try { if (c && typeof c.removeAllListeners === 'function') c.removeAllListeners(); } catch (e) { /* ignore */ }
      // try a hard disconnect first to stop underlying sockets
      try { if (c && typeof c.disconnect === 'function') c.disconnect(true); } catch (e) { /* ignore */ }
      if (c && typeof c.quit === 'function') {
        quits.push(c.quit());
      }
    } catch (e) {
      // ignore
    }
  }

  await Promise.allSettled(quits);

  // Wait for each client's socket to actually close (listen for 'end'/'close' events) up to a timeout
  const waitPromises: Promise<any>[] = [];
  for (const c of trackedClients) {
    waitPromises.push(new Promise((resolve) => {
      let resolved = false;
      const cleanup = () => { if (!resolved) { resolved = true; resolve(true); } };
      try {
        if (c && (c.destroyed === true || c.status === 'end' || c.status === 'close')) {
          cleanup();
          return;
        }
        const onClose = () => { cleanup(); };
        if (c && typeof c.once === 'function') {
          try { c.once('end', onClose); } catch (e) { /* ignore */ }
          try { c.once('close', onClose); } catch (e) { /* ignore */ }
        }
      } catch (e) {
        cleanup();
      }
      // timeout fallback
      setTimeout(() => cleanup(), 1000);
    }));
  }

  await Promise.allSettled(waitPromises);

  // Remove clients that are closed from tracking
  for (const c of Array.from(trackedClients)) {
    try {
      if (c && (c.destroyed === true || c.status === 'end' || c.status === 'close')) {
        trackedClients.delete(c);
      }
    } catch (e) {
      // ignore
    }
  }

  console.info('closeAll: remaining tracked clients after wait=', trackedClients.size);
}

export function debugClients() {
  const list: any[] = [];
  for (const c of trackedClients) {
    try {
      list.push({ type: c && c.constructor && c.constructor.name, status: c && c.status, localPort: c && c.localPort, remoteAddress: c && c.remoteAddress, creationStack: creationStacks.get(c) });
    } catch (e) {
      list.push({ type: 'unknown' });
    }
  }
  return list;
}

export default client;
