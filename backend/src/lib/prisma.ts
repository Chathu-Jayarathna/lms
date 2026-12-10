import { PrismaClient } from '@prisma/client';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

// Global singleton declaration to prevent connection exhaustion in development / hot reload
const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
  slowQueryHooked?: boolean;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    datasourceUrl: env.DATABASE_URL,
    log:
      env.NODE_ENV !== 'test'
        ? [
            { emit: 'event', level: 'query' },
            { emit: 'stdout', level: 'error' },
            { emit: 'stdout', level: 'warn' },
          ]
        : [{ emit: 'stdout', level: 'error' }],
  });

// Monitor genuinely slow queries without polluting console output on fast reads
if (env.NODE_ENV !== 'test' && !globalForPrisma.slowQueryHooked) {
  globalForPrisma.slowQueryHooked = true;
  (prisma as any).$on?.('query', (event: { duration?: number; query?: string; target?: string }) => {
    const duration = Number(event?.duration ?? 0);
    if (duration >= env.DB_SLOW_QUERY_MS) {
      logger.warn('Slow database query detected', {
        durationMs: duration,
        target: event?.target,
        queryPreview: typeof event?.query === 'string' ? event.query.slice(0, 180) : undefined,
      });
    }
  });
}

if (env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

export async function checkDatabaseConnection(timeoutMs = 2500): Promise<{
  isConnected: boolean;
  latencyMs?: number;
  error?: string;
}> {
  const start = Date.now();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      prisma.$queryRawUnsafe('SELECT 1'),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error(`Database health check timed out after ${timeoutMs}ms`));
        }, timeoutMs);
        timer.unref?.();
      }),
    ]);
    const latencyMs = Date.now() - start;
    return { isConnected: true, latencyMs };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Database connection check failed';
    logger.warn('Database health check warning', { error: errorMsg });
    return { isConnected: false, error: errorMsg };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function connectDatabase(): Promise<void> {
  try {
    await prisma.$connect();
    logger.info('Database client successfully connected.');
  } catch (err) {
    logger.error('Failed to establish initial database connection', err);
    if (env.NODE_ENV === 'production') {
      throw err;
    }
  }
}

export async function disconnectDatabase(): Promise<void> {
  await prisma.$disconnect();
  logger.info('Database client disconnected cleanly.');
}
