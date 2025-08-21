module.exports = async () => {
  try {
    // Close Redis clients
    const redisModule = require('./src/lib/redis');
    if (redisModule && typeof redisModule.closeAll === 'function') {
      await redisModule.closeAll();
      await new Promise((res) => setTimeout(res, 100));
    } else {
      const client = redisModule && redisModule.default ? redisModule.default : redisModule;
      if (client && typeof client.quit === 'function') {
        await client.quit();
        await new Promise((res) => setTimeout(res, 100));
      }
    }
  } catch (e) {
    // ignore
  }

  try {
    // Close TypeORM DataSource if it exists
    const dsModule = require('./src/data-source');
    const AppDataSource = dsModule && dsModule.AppDataSource ? dsModule.AppDataSource : dsModule.default || dsModule;
    if (AppDataSource && typeof AppDataSource.isInitialized !== 'undefined') {
      if (AppDataSource.isInitialized) {
        await AppDataSource.destroy();
        await new Promise((res) => setTimeout(res, 100));
      }
    }
  } catch (e) {
    // ignore if data-source not present or already closed
  }

  // Optional debug: dump active handles/requests to help find lingering resources
  if (process.env.DEBUG_OPEN_HANDLES === '1') {
    try {
      const handles = process._getActiveHandles ? process._getActiveHandles() : [];
      const requests = process._getActiveRequests ? process._getActiveRequests() : [];
      console.error('--- DEBUG OPEN HANDLES START ---');
      console.error('Active handles count:', handles.length);
      handles.forEach((h, i) => {
        try {
          const info = { index: i, type: h.constructor && h.constructor.name };
          // socket specific info
          if (typeof h.remoteAddress !== 'undefined' || typeof h.remotePort !== 'undefined') {
            info.remoteAddress = h.remoteAddress;
            info.remotePort = h.remotePort;
          }
          if (typeof h.localAddress !== 'undefined' || typeof h.localPort !== 'undefined') {
            info.localAddress = h.localAddress;
            info.localPort = h.localPort;
          }
          // for net.Socket, address() returns remote info
          if (typeof h.address === 'function') {
            try { info.address = h.address(); } catch (e) { /* ignore */ }
          }
          if (typeof h.bytesRead !== 'undefined') info.bytesRead = h.bytesRead;
          if (typeof h.bytesWritten !== 'undefined') info.bytesWritten = h.bytesWritten;
          if (typeof h.destroyed !== 'undefined') info.destroyed = h.destroyed;
          console.error('HANDLE', JSON.stringify(info));
        } catch (err) {
          console.error('HANDLE (failed to stringify)', err);
        }
      });
      console.error('Active requests count:', requests.length);
      requests.forEach((r, i) => {
        console.error('REQUEST', i, r.constructor && r.constructor.name);
      });
      console.error('--- DEBUG OPEN HANDLES END ---');
    } catch (e) {
      console.error('Failed to dump open handles', e);
    }
  }

  // If running integration tests against a real Redis, wait a short time for clients to close
  if (process.env.FORCE_REAL_REDIS === '1' || process.env.CI === 'true') {
    try {
      const redisModule = require('./src/lib/redis');
      const debugFn = redisModule && typeof redisModule.debugClients === 'function' ? redisModule.debugClients : null;
      const maxWait = parseInt(process.env.REDIS_CLOSE_TIMEOUT_MS || '3000', 10);
      const poll = 100;
      const start = Date.now();
      let remaining = maxWait;
      while (Date.now() - start < maxWait) {
        let clients = [];
        try {
          clients = debugFn ? debugFn() : [];
        } catch (e) {
          clients = [];
        }
        if (!clients || clients.length === 0) break;
        // wait a bit and retry
        await new Promise((res) => setTimeout(res, poll));
        remaining = maxWait - (Date.now() - start);
      }
      // final check
      let finalClients = [];
      try { finalClients = debugFn ? debugFn() : []; } catch (e) { finalClients = []; }
      if (finalClients && finalClients.length > 0) {
        console.error('Teardown: Redis clients still open after wait:', finalClients);
        // We attempted graceful shutdown; do not force process.exit here so CI
        // can observe any remaining handles and surface issues.
      }
    } catch (e) {
      // ignore
    }
    // Do not force-exit from teardown; allow Jest/CI to observe any lingering handles.
    // Previously we forced an exit in integration runs to avoid CI hangs, but that
    // prevented surfacing issues. Keep teardown non-destructive.
  }
};