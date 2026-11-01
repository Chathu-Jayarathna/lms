import request from 'supertest';
import { app } from '../app.js';
import { tokenService } from '../services/tokenService.js';
import { Role } from '@prisma/client';

export interface LatencyStats {
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  errorRatePercentage: number;
  durationSeconds: number;
  requestsPerSecond: number;
  minMs: number;
  meanMs: number;
  p50Ms: number;
  p90Ms: number;
  p95Ms: number;
  p99Ms: number;
  maxMs: number;
}

export function computePercentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const index = Math.ceil((p / 100) * sorted.length) - 1;
  return sorted[Math.max(0, Math.min(index, sorted.length - 1))] ?? 0;
}

/**
 * Runs a deterministic representative load test against the API in test/benchmark mode.
 */
export async function runLoadBenchmark(options?: {
  concurrency?: number;
  totalRequests?: number;
}): Promise<LatencyStats> {
  const concurrency = options?.concurrency || 10;
  const totalRequests = options?.totalRequests || 100;

  const studentToken = tokenService.signAuthToken({
    id: 'stud-benchmark-1',
    email: 'bench@tgl.local',
    role: Role.STUDENT,
  });

  const endpoints = [
    { method: 'GET', path: '/api/v1/health/live', auth: false },
    { method: 'GET', path: '/api/v1/health', auth: false },
    { method: 'GET', path: '/api/v1/courses', auth: false },
    { method: 'GET', path: '/api/v1/student/dashboard', auth: true },
  ];

  const latencies: number[] = [];
  let successfulRequests = 0;
  let failedRequests = 0;

  const startTime = Date.now();
  let completedCount = 0;

  async function executeWorker(_workerId: number): Promise<void> {
    while (completedCount < totalRequests) {
      completedCount++;
      const ep = endpoints[completedCount % endpoints.length]!;
      const reqStart = Date.now();

      try {
        let reqBuilder = request(app).get(ep.path);
        if (ep.auth) {
          reqBuilder = reqBuilder.set('Authorization', `Bearer ${studentToken}`);
        }

        const res = await reqBuilder;
        const latency = Date.now() - reqStart;
        latencies.push(latency);

        if (res.status >= 200 && res.status < 400) {
          successfulRequests++;
        } else {
          failedRequests++;
        }
      } catch {
        const latency = Date.now() - reqStart;
        latencies.push(latency);
        failedRequests++;
      }
    }
  }

  // Run workers concurrently
  const workers: Promise<void>[] = [];
  for (let i = 0; i < concurrency; i++) {
    workers.push(executeWorker(i));
  }

  await Promise.all(workers);
  const totalDurationMs = Date.now() - startTime;
  const durationSeconds = Number((totalDurationMs / 1000).toFixed(2));

  latencies.sort((a, b) => a - b);
  const sum = latencies.reduce((acc, l) => acc + l, 0);
  const meanMs = latencies.length > 0 ? Number((sum / latencies.length).toFixed(2)) : 0;
  const requestsPerSecond =
    durationSeconds > 0 ? Number((latencies.length / durationSeconds).toFixed(2)) : latencies.length;

  const stats: LatencyStats = {
    totalRequests: latencies.length,
    successfulRequests,
    failedRequests,
    errorRatePercentage: Number(((failedRequests / (latencies.length || 1)) * 100).toFixed(2)),
    durationSeconds,
    requestsPerSecond,
    minMs: latencies[0] ?? 0,
    meanMs,
    p50Ms: computePercentile(latencies, 50),
    p90Ms: computePercentile(latencies, 90),
    p95Ms: computePercentile(latencies, 95),
    p99Ms: computePercentile(latencies, 99),
    maxMs: latencies[latencies.length - 1] ?? 0,
  };

  return stats;
}

// CLI entrypoint
if (process.argv[1] && process.argv[1].endsWith('loadTest.ts')) {
  console.log('[Load Test] Starting representative load test benchmark...');
  runLoadBenchmark({ concurrency: 10, totalRequests: 100 })
    .then((stats) => {
      console.log('---------------------------------------------------------');
      console.log('              TGL LMS LOAD TEST BENCHMARK RESULTS         ');
      console.log('---------------------------------------------------------');
      console.log(`Total Requests:         ${stats.totalRequests}`);
      console.log(`Successful Requests:    ${stats.successfulRequests}`);
      console.log(`Failed Requests:        ${stats.failedRequests}`);
      console.log(`Error Rate:             ${stats.errorRatePercentage}%`);
      console.log(`Total Duration:         ${stats.durationSeconds}s`);
      console.log(`Throughput:             ${stats.requestsPerSecond} req/sec`);
      console.log(`Latency Min:            ${stats.minMs}ms`);
      console.log(`Latency Mean:           ${stats.meanMs}ms`);
      console.log(`Latency p50 (Median):   ${stats.p50Ms}ms`);
      console.log(`Latency p90:            ${stats.p90Ms}ms`);
      console.log(`Latency p95:            ${stats.p95Ms}ms`);
      console.log(`Latency p99:            ${stats.p99Ms}ms`);
      console.log(`Latency Max:            ${stats.maxMs}ms`);
      console.log('---------------------------------------------------------');
      process.exit(0);
    })
    .catch((err) => {
      console.error('[Load Test] Benchmark failed:', err);
      process.exit(1);
    });
}
