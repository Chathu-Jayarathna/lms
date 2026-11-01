import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';

describe('Backend Health Check API', () => {
  it('should return 200 OK and healthy status structure with X-Request-ID header', async () => {
    const res = await request(app).get('/api/v1/health');

    expect(res.status).toBe(200);
    expect(res.headers).toHaveProperty('x-request-id');
    expect(res.body).toHaveProperty('success', true);
    expect(res.body).toHaveProperty('data');
    expect(['healthy', 'degraded']).toContain(res.body.data.status);
    expect(res.body.data).toHaveProperty('service', 'tgl-lms-backend');
    expect(res.body.data).toHaveProperty('environment');
    expect(res.body.data).toHaveProperty('uptime');
    expect(res.body.data).toHaveProperty('timestamp');
    expect(res.body.data).toHaveProperty('version', '1.0.0');
    expect(res.body.data).toHaveProperty('database');
  });

  it('should preserve custom incoming X-Request-ID in response header', async () => {
    const customRequestId = 'req-trace-test-12345';
    const res = await request(app)
      .get('/api/v1/health')
      .set('X-Request-ID', customRequestId);

    expect(res.status).toBe(200);
    expect(res.headers['x-request-id']).toBe(customRequestId);
  });

  it('should return 200 OK on liveness probe /health/live', async () => {
    const res = await request(app).get('/api/v1/health/live');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('alive');
    expect(res.body.data).toHaveProperty('uptime');
  });

  it('should return readiness probe /health/ready reflecting database status', async () => {
    const res = await request(app).get('/api/v1/health/ready');

    expect([200, 503]).toContain(res.status);
    if (res.status === 200) {
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('ready');
      expect(res.body.data.database.connected).toBe(true);
    } else {
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('SERVICE_UNAVAILABLE');
      expect(res.body.data.status).toBe('unready');
    }
  });

  it('should return 404 for unknown endpoints', async () => {
    const res = await request(app).get('/api/v1/non-existent-route');

    expect(res.status).toBe(404);
    expect(res.body).toHaveProperty('success', false);
    expect(res.body.error).toHaveProperty('code', 'NOT_FOUND');
  });
});
