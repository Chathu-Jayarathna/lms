process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/postgres?schema=public';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_jwt_secret_must_be_at_least_32_characters_long';

import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { envSchema } from '../src/config/env.js';
import { seedDatabase } from '../prisma/seed.js';

describe('Production Deployment & Operational Readiness Test Suite', () => {
  describe('1. Environment Separation & Configuration Integrity', () => {
    const validProductionBase = {
      NODE_ENV: 'production',
      PORT: '5000',
      HOST: '0.0.0.0',
      DATABASE_URL: 'postgresql://lms_user:StrongSecretPass12345@db.tgl.edu:5432/tgl_lms?schema=public',
      JWT_SECRET: 'super_secure_jwt_signing_key_32_characters_minimum_length',
      WEBHOOK_SECRET: 'super_secure_webhook_signing_key_32_characters_minimum',
      CORS_ORIGIN: 'https://lms.tgl.edu',
      EMAIL_PROVIDER: 'smtp',
      SMTP_HOST: 'smtp.mailgun.org',
      SMTP_PORT: '587',
      EMAIL_FROM: 'Thakral Global Learning <no-reply@tgl.edu>',
    };

    it('should validate and parse a valid production configuration', () => {
      const parsed = envSchema.safeParse(validProductionBase);
      expect(parsed.success).toBe(true);
      if (parsed.success) {
        expect(parsed.data.NODE_ENV).toBe('production');
        expect(parsed.data.PORT).toBe(5000);
        expect(parsed.data.HOST).toBe('0.0.0.0');
        expect(parsed.data.CORS_ORIGIN).toBe('https://lms.tgl.edu');
      }
    });

    it('should accept staging as a valid deployment environment', () => {
      const parsed = envSchema.safeParse({
        ...validProductionBase,
        NODE_ENV: 'staging',
        CORS_ORIGIN: 'https://staging-lms.tgl.edu',
      });
      expect(parsed.success).toBe(true);
    });

    it('should reject production configuration when JWT_SECRET is less than 32 characters', () => {
      const parsed = envSchema.safeParse({
        ...validProductionBase,
        JWT_SECRET: 'short_secret_20chars',
      });
      expect(parsed.success).toBe(false);
      if (!parsed.success) {
        const errorMessages = parsed.error.issues.map((i) => i.message);
        expect(errorMessages.some((msg) => msg.includes('at least 32 characters'))).toBe(true);
      }
    });

    it('should reject production configuration when JWT_SECRET contains placeholder keywords', () => {
      const parsed = envSchema.safeParse({
        ...validProductionBase,
        JWT_SECRET: 'replace_with_a_real_production_secret_32_characters_long',
      });
      expect(parsed.success).toBe(false);
      if (!parsed.success) {
        const errorMessages = parsed.error.issues.map((i) => i.message);
        expect(errorMessages.some((msg) => msg.includes('default or placeholder'))).toBe(true);
      }
    });

    it('should reject wildcard CORS_ORIGIN in production', () => {
      const parsed = envSchema.safeParse({
        ...validProductionBase,
        CORS_ORIGIN: '*',
      });
      expect(parsed.success).toBe(false);
      if (!parsed.success) {
        const errorMessages = parsed.error.issues.map((i) => i.message);
        expect(errorMessages.some((msg) => msg.includes('cannot be wildcard'))).toBe(true);
      }
    });

    it('should reject non-postgresql DATABASE_URL in production', () => {
      const parsed = envSchema.safeParse({
        ...validProductionBase,
        DATABASE_URL: 'mysql://root:pass@localhost:3306/lms',
      });
      expect(parsed.success).toBe(false);
      if (!parsed.success) {
        const errorMessages = parsed.error.issues.map((i) => i.message);
        expect(errorMessages.some((msg) => msg.includes('valid PostgreSQL'))).toBe(true);
      }
    });

    it('should reject default development WEBHOOK_SECRET in production', () => {
      const parsed = envSchema.safeParse({
        ...validProductionBase,
        WEBHOOK_SECRET: 'dev-webhook-secret-key-12345',
      });
      expect(parsed.success).toBe(false);
      if (!parsed.success) {
        const errorMessages = parsed.error.issues.map((i) => i.message);
        expect(errorMessages.some((msg) => msg.includes('WEBHOOK_SECRET'))).toBe(true);
      }
    });

    it('should reject EMAIL_PROVIDER="test" in production', () => {
      const parsed = envSchema.safeParse({
        ...validProductionBase,
        EMAIL_PROVIDER: 'test',
      });
      expect(parsed.success).toBe(false);
      if (!parsed.success) {
        const errorMessages = parsed.error.issues.map((i) => i.message);
        expect(errorMessages.some((msg) => msg.includes('cannot be "test"'))).toBe(true);
      }
    });

    it('should reject EMAIL_PROVIDER="smtp" if SMTP_HOST is omitted in production', () => {
      const parsed = envSchema.safeParse({
        ...validProductionBase,
        EMAIL_PROVIDER: 'smtp',
        SMTP_HOST: '',
      });
      expect(parsed.success).toBe(false);
      if (!parsed.success) {
        const errorMessages = parsed.error.issues.map((i) => i.message);
        expect(errorMessages.some((msg) => msg.includes('SMTP_HOST must be provided'))).toBe(true);
      }
    });
  });

  describe('2. Production Safe Seeding Enforcement', () => {
    it('should strictly throw a critical error if database seeding is attempted in production', async () => {
      const previousEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';

      try {
        await expect(seedDatabase()).rejects.toThrow(/strictly forbidden in production/i);
      } finally {
        process.env.NODE_ENV = previousEnv;
      }
    });
  });

  describe('3. Operational Health & Probing Endpoints', () => {
    it('GET /health/live should return 200 OK immediately for container liveness probe', async () => {
      const res = await request(app).get('/health/live');

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('success', true);
      expect(res.body.data).toHaveProperty('status', 'alive');
      expect(res.body.data).toHaveProperty('service', 'tgl-lms-backend');
      expect(res.body.data).toHaveProperty('uptime');
    });

    it('GET /health/ready should return structured readiness probe for ingress traffic routing', async () => {
      const res = await request(app).get('/health/ready');

      expect([200, 503]).toContain(res.status);
      if (res.status === 200) {
        expect(res.body.success).toBe(true);
        expect(res.body.data.status).toBe('ready');
        expect(res.body.data.database.connected).toBe(true);
      } else {
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('SERVICE_UNAVAILABLE');
        expect(res.body.data.status).toBe('unready');
        expect(res.body.data.database.connected).toBe(false);
      }
    });

    it('should attach request correlation ID (X-Request-ID) to every HTTP response', async () => {
      const res = await request(app).get('/health');
      expect(res.headers).toHaveProperty('x-request-id');
      expect(res.headers['x-request-id']).toMatch(/^[a-f0-9-]+$/);
    });
  });
});
