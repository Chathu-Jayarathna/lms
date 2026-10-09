import { PrismaClient } from '@prisma/client';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

// Global singleton declaration to prevent connection exhaustion in development / hot reload
const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    datasourceUrl: env.DATABASE_URL,
    log:
      env.NODE_ENV === 'development'
        ? [
            { emit: 'event', level: 'query' },
            { emit: 'stdout', level: 'error' },
            { emit: 'stdout', level: 'warn' },
          ]
        : [{ emit: 'stdout', level: 'error' }],
  });

if (env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

export async function checkDatabaseConnection(): Promise<{
  isConnected: boolean;
  latencyMs?: number;
  error?: string;
}> {
  const start = Date.now();
  try {
    // Standard fast lightweight query to verify active connectivity
    await prisma.$queryRawUnsafe('SELECT 1');
    const latencyMs = Date.now() - start;
    return { isConnected: true, latencyMs };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Database connection check failed';
    logger.warn('Database health check warning', { error: errorMsg });
    return { isConnected: false, error: errorMsg };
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
