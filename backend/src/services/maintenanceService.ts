import { prisma } from '../lib/prisma.js';
import { storageService } from './storageService.js';
import { logger } from '../utils/logger.js';
import { env } from '../config/env.js';

export interface MaintenanceCycleResult {
  expiredTokensPurged: number;
  storageCleanedCount: number;
}

let maintenanceTimer: ReturnType<typeof globalThis.setInterval> | null = null;

/**
 * Executes lightweight periodic operational cleanup without external job queues:
 * 1. Removes expired RevokedToken records whose natural JWT expiry has passed.
 * 2. Purges stale temporary/quarantine files, orphaned sidecars, and expired retention files.
 */
export async function runMaintenanceCycle(): Promise<MaintenanceCycleResult> {
  let expiredTokensPurged = 0;
  let storageCleanedCount = 0;

  try {
    if (typeof prisma.revokedToken?.deleteMany === 'function') {
      const tokenRes = await prisma.revokedToken.deleteMany({
        where: { expiresAt: { lte: new Date() } },
      });
      expiredTokensPurged = tokenRes.count || 0;
    }
  } catch (err) {
    logger.warn('Maintenance revokedToken cleanup skipped', { error: String(err) });
  }

  try {
    const storageRes = await storageService.cleanupOrphanedFiles();
    storageCleanedCount = storageRes.cleanedCount || 0;
  } catch (err) {
    logger.warn('Maintenance storage cleanup skipped', { error: String(err) });
  }

  if (expiredTokensPurged > 0 || storageCleanedCount > 0) {
    logger.info('Background maintenance cycle purged stale operational artifacts', {
      expiredTokensPurged,
      storageCleanedCount,
    });
  }

  return { expiredTokensPurged, storageCleanedCount };
}

export function startMaintenanceScheduler(intervalMinutes = env.MAINTENANCE_INTERVAL_MINUTES || 60): void {
  if (env.NODE_ENV === 'test' || maintenanceTimer) return;

  const intervalMs = Math.max(60_000, intervalMinutes * 60 * 1000);
  maintenanceTimer = globalThis.setInterval(() => {
    void runMaintenanceCycle();
  }, intervalMs);
  // Ensure timer does not block Node process shutdown
  maintenanceTimer.unref?.();
}

export function stopMaintenanceScheduler(): void {
  if (maintenanceTimer) {
    globalThis.clearInterval(maintenanceTimer);
    maintenanceTimer = null;
  }
}
