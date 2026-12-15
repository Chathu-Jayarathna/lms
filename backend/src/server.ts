import path from 'path';
import { pathToFileURL } from 'url';
import { app } from './app.js';
import { env } from './config/env.js';
import { ensureDatabaseServerRunning } from './devDb.js';
import { checkDatabaseConnection } from './lib/prisma.js';
import { startMaintenanceScheduler, stopMaintenanceScheduler } from './services/maintenanceService.js';

async function bootstrap() {
  if (env.NODE_ENV !== 'production') {
    try {
      await ensureDatabaseServerRunning();
    } catch (err) {
      console.warn('[TGL LMS] Dev database autostart notice:', err);
    }
  }

  const dbHealth = await checkDatabaseConnection();
  if (dbHealth.isConnected) {
    console.log(`[TGL LMS] Database connected successfully (latency: ${dbHealth.latencyMs ?? 0}ms)`);
    if (env.NODE_ENV !== 'production') {
      let unregisterTsx: (() => void) | undefined;
      try {
        console.log('[TGL LMS] Ensuring development test accounts and seed records exist...');
        const tsxApi = await import('tsx/esm/api').catch(() => null);
        if (typeof tsxApi?.register === 'function') {
          unregisterTsx = tsxApi.register();
        }
        const { prisma } = await import('./lib/prisma.js');
        const seedPath = path.resolve(process.cwd(), 'prisma/seed.ts');
        const seedUrl = pathToFileURL(seedPath).href;
        const seedModule = (await import(seedUrl)) as { seedDatabase?: (client: unknown) => Promise<void> };
        if (typeof seedModule.seedDatabase === 'function') {
          await seedModule.seedDatabase(prisma);
          console.log('[TGL LMS] Development test accounts and seed records verified.');
        }
      } catch (err) {
        console.warn('[TGL LMS] Dev auto-seed notice:', err);
      } finally {
        unregisterTsx?.();
      }
    }
  } else {
    if (env.NODE_ENV === 'production') {
      console.error(`[TGL LMS] [FATAL] Database connection failed at startup in production mode: ${dbHealth.error || 'Connection failed'}`);
      throw new Error(`Database connection failed on startup in production: ${dbHealth.error || 'Connection failed'}`);
    }
    console.warn(`[TGL LMS] Database warning: ${dbHealth.error || 'Connection failed'}`);
  }

  const host = env.HOST || '0.0.0.0';
  const server = app.listen(env.PORT, host, () => {
    console.log(`[TGL LMS] Backend REST API running on http://${host}:${env.PORT} in ${env.NODE_ENV} mode`);
    console.log(`[TGL LMS] Health check: http://localhost:${env.PORT}/api/v1/health`);
  });

  // Security & Stability: Align HTTP server timeouts with proxy idle & local CPU Ollama timeout
  server.keepAliveTimeout = 65000;
  server.headersTimeout = 66000;
  server.requestTimeout = Math.max(195000, (env.OLLAMA_TIMEOUT_MS || 180000) + 15000);

  startMaintenanceScheduler();

  let shuttingDown = false;
  const shutdown = async () => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log('[TGL LMS] Shutting down HTTP server gracefully...');
    stopMaintenanceScheduler();

    const forceExitTimer = setTimeout(() => {
      console.warn('[TGL LMS] Forced shutdown after grace timeout.');
      process.exit(1);
    }, 10000);
    forceExitTimer.unref?.();

    server.close(async () => {
      clearTimeout(forceExitTimer);
      console.log('[TGL LMS] HTTP server closed cleanly.');
      try {
        const { prisma } = await import('./lib/prisma.js');
        await prisma.$disconnect();
        console.log('[TGL LMS] Database connection pool closed.');
      } catch (err) {
        console.warn('[TGL LMS] Error disconnecting database during shutdown:', err);
      }
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => void shutdown());
  process.on('SIGINT', () => void shutdown());
}

bootstrap().catch((err) => {
  console.error('[TGL LMS] Fatal error during server startup:', err);
  process.exit(1);
});
