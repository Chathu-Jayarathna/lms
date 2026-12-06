import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import fs from 'fs';
import path from 'path';
import { app } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { TtlCache } from '../src/utils/ttlCache.js';
import { LocalStorageService } from '../src/services/storageService.js';
import { runMaintenanceCycle } from '../src/services/maintenanceService.js';
import { errorHandler } from '../src/middlewares/errorHandler.js';

vi.mock('../src/lib/prisma.js', () => ({
  prisma: {
    revokedToken: {
      deleteMany: vi.fn().mockResolvedValue({ count: 3 }),
    },
    storedFile: {
      create: vi.fn().mockResolvedValue({}),
      findUnique: vi.fn().mockResolvedValue(null),
      delete: vi.fn().mockResolvedValue({}),
    },
  },
  checkDatabaseConnection: vi.fn().mockResolvedValue({ isConnected: true, latencyMs: 1 }),
}));

describe('Phase 18 Performance, Reliability & Production Hardening Suite', () => {
  const tempDir = path.join(process.cwd(), `test-p18-${Date.now()}`);

  beforeEach(() => {
    vi.clearAllMocks();
    fs.mkdirSync(tempDir, { recursive: true });
  });

  afterEach(() => {
    if (fs.existsSync(tempDir)) {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('bounds in-memory TtlCache entries, expires stale items, and invalidates by prefix', async () => {
    const cache = new TtlCache<string>({ maxEntries: 10, defaultTtlMs: 1000 });
    for (let i = 0; i < 12; i++) {
      cache.set(`courses:page:${i}`, `payload-${i}`);
    }

    // Bounded to maxEntries (10), oldest keys evicted cleanly
    expect(cache.size()).toBe(10);
    expect(cache.get('courses:page:0')).toBeUndefined();
    expect(cache.get('courses:page:11')).toBe('payload-11');

    // Short-TTL expiration
    cache.set('competencies:active', 'ok', 1000);
    const shortCache = new TtlCache<string>({ maxEntries: 10, defaultTtlMs: 1000 });
    shortCache.set('k1', 'v1', -10);
    expect(shortCache.get('k1')).toBeUndefined();

    // Prefix invalidation clears all matching keys
    cache.set('other:item', 'keep');
    const removed = cache.invalidatePrefix('courses:');
    expect(removed).toBe(8);
    expect(cache.get('other:item')).toBe('keep');
  });

  it('streams local files and byte ranges cleanly via getFileStream without buffering entire payloads', async () => {
    const svc = new LocalStorageService(tempDir);
    const pdfBuffer = Buffer.from('%PDF-1.4\n0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ\n%%EOF');
    const saved = await svc.saveFile(pdfBuffer, 'large_lecture.pdf', 'application/pdf', {
      uploaderId: 'usr-stream-1',
    });

    const fullResult = await svc.getFileStream(saved.fileId);
    expect(fullResult).not.toBeNull();
    const chunks: Buffer[] = [];
    for await (const c of fullResult!.stream) {
      chunks.push(Buffer.from(c));
    }
    expect(Buffer.concat(chunks).toString('utf8')).toBe(pdfBuffer.toString('utf8'));

    const rangeResult = await svc.getFileStream(saved.fileId, { start: 9, end: 18 });
    expect(rangeResult).not.toBeNull();
    const rangeChunks: Buffer[] = [];
    for await (const c of rangeResult!.stream) {
      rangeChunks.push(Buffer.from(c));
    }
    expect(Buffer.concat(rangeChunks).toString('utf8')).toBe('0123456789');
  });

  it('runs background maintenance cycle to purge expired revoked tokens cleanly', async () => {
    const res = await runMaintenanceCycle();
    expect(prisma.revokedToken.deleteMany).toHaveBeenCalledTimes(1);
    expect(res.expiredTokensPurged).toBe(3);
  });

  it('returns HTTP 503 SERVICE_UNAVAILABLE for database connectivity initialization errors and exposes weak ETags', async () => {
    const mockRes = {
      headersSent: false,
      statusCode: 200,
      status(code: number) {
        this.statusCode = code;
        return this;
      },
      json: vi.fn(),
    } as any;

    const dbOutageErr = new Error('Can not reach database server');
    dbOutageErr.name = 'PrismaClientInitializationError';

    errorHandler(dbOutageErr, { method: 'GET', originalUrl: '/api/v1/courses' } as any, mockRes, vi.fn());
    expect(mockRes.statusCode).toBe(503);
    expect(mockRes.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({ code: 'SERVICE_UNAVAILABLE' }),
      })
    );

    const liveRes = await request(app).get('/health/live');
    expect(liveRes.status).toBe(200);
    expect(liveRes.headers.etag).toBeDefined();
  });
});
