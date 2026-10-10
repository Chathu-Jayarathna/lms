import path from 'path';
import { pathToFileURL } from 'url';
import { app } from './app.js';
import { env } from './config/env.js';
import { ensureDatabaseServerRunning } from './devDb.js';
import { checkDatabaseConnection } from './lib/prisma.js';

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
      try {
        console.log('[TGL LMS] Ensuring development test accounts and seed records exist...');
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
      }
    }
  } else {
    console.warn(`[TGL LMS] Database warning: ${dbHealth.error || 'Connection failed'}`);
  }

  const server = app.listen(env.PORT, () => {
    console.log(`[TGL LMS] Backend REST API running on port ${env.PORT} in ${env.NODE_ENV} mode`);
    console.log(`[TGL LMS] Health check: http://localhost:${env.PORT}/api/v1/health`);
  });

  const shutdown = () => {
    console.log('[TGL LMS] Shutting down HTTP server gracefully...');
    server.close(() => {
      console.log('[TGL LMS] HTTP server closed cleanly.');
      process.exit(0);
    });
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

bootstrap().catch((err) => {
  console.error('[TGL LMS] Fatal error during server startup:', err);
  process.exit(1);
});
