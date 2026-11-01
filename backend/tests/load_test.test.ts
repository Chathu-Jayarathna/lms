import { describe, it, expect, vi, beforeEach } from 'vitest';
import { runLoadBenchmark } from '../src/scripts/loadTest.js';
import { PublicationStatus, Role, AccountStatus } from '@prisma/client';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/postgres?schema=public';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_jwt_secret_must_be_at_least_32_characters_long';

// Mock prisma for deterministic load test execution
vi.mock('../src/lib/prisma.js', () => {
  return {
    prisma: {
      user: {
        findUnique: vi.fn().mockImplementation(({ where }) => {
          if (where.id === 'stud-benchmark-1') {
            return Promise.resolve({
              id: 'stud-benchmark-1',
              name: 'Benchmark Student',
              email: 'bench@tgl.local',
              role: 'STUDENT',
              accountStatus: 'ACTIVE',
            });
          }
          return Promise.resolve(null);
        }),
      },
      course: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: 'crs-bench-1',
            title: 'Principled Negotiation',
            description: 'Core negotiation skills',
            publicationStatus: 'PUBLISHED',
            instructorId: 'inst-1',
            programmeId: null,
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        ]),
        count: vi.fn().mockResolvedValue(1),
      },
      enrollment: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: 'enr-bench-1',
            userId: 'stud-benchmark-1',
            courseId: 'crs-bench-1',
            status: 'ACTIVE',
            enrolledAt: new Date(),
            completedAt: null,
            course: {
              id: 'crs-bench-1',
              title: 'Principled Negotiation',
              instructor: { name: 'Dr. Instructor' },
              modules: [
                {
                  id: 'mod-1',
                  lessons: [{ id: 'les-1', ordering: 1 }],
                },
              ],
            },
          },
        ]),
        count: vi.fn().mockResolvedValue(1),
      },
      lessonProgress: {
        findMany: vi.fn().mockResolvedValue([]),
        count: vi.fn().mockResolvedValue(0),
      },
      quizAttempt: {
        findMany: vi.fn().mockResolvedValue([]),
        count: vi.fn().mockResolvedValue(0),
        aggregate: vi.fn().mockResolvedValue({ _avg: { score: 100 } }),
      },
    },
    checkDatabaseConnection: vi.fn().mockResolvedValue({ isConnected: true, latencyMs: 1 }),
  };
});

describe('System Performance & Representative Load Benchmark Suite', () => {
  it('should execute 100 concurrent requests across health, catalogue, and dashboard endpoints with 0% error rate', async () => {
    const stats = await runLoadBenchmark({
      concurrency: 10,
      totalRequests: 100,
    });

    console.log('[Benchmark Metrics]', JSON.stringify(stats));

    expect(stats.totalRequests).toBe(100);
    expect(stats.failedRequests).toBe(0);
    expect(stats.errorRatePercentage).toBe(0.0);
    expect(stats.successfulRequests).toBe(100);
    expect(stats.p50Ms).toBeGreaterThanOrEqual(0);
    expect(stats.p95Ms).toBeLessThan(500); // p95 latency under 500ms
    expect(stats.requestsPerSecond).toBeGreaterThan(0);
  });
});
