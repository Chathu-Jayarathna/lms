import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import fs from 'fs';
import path from 'path';
import { PGlite } from '@electric-sql/pglite';
import { Buffer } from 'node:buffer';
import { app } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { tokenService } from '../src/services/tokenService.js';
import { storageService } from '../src/services/storageService.js';
import { emailService } from '../src/services/emailService.js';
import { env } from '../src/config/env.js';
import {
  Role,
  AccountStatus,
  PublicationStatus,
  EnrollmentStatus,
  ContentType,
} from '@prisma/client';

vi.mock('../src/lib/prisma.js', () => {
  return {
    prisma: {
      user: {
        findUnique: vi.fn(),
        findFirst: vi.fn(),
        update: vi.fn(),
      },
      course: {
        findUnique: vi.fn(),
        findMany: vi.fn(),
      },
      enrollment: {
        findUnique: vi.fn(),
        findMany: vi.fn(),
      },
      lessonProgress: {
        count: vi.fn(),
        findMany: vi.fn(),
      },
      quizAttempt: {
        findMany: vi.fn(),
      },
      notification: {
        count: vi.fn(),
        findMany: vi.fn(),
      },
      auditLog: {
        create: vi.fn().mockResolvedValue({ id: 'audit-uuid' }),
      },
    },
    checkDatabaseConnection: vi.fn().mockResolvedValue({ isConnected: true, latencyMs: 2 }),
  };
});

describe('Phase 1 Application Stabilization Regression Suite', () => {
  const passwordHash = bcrypt.hashSync('StrongPass123!', 10);
  const demoPasswordHash = bcrypt.hashSync('Password123!', 10);

  const studentUser = {
    id: 'p1-stud-1',
    name: 'Alex Mercer',
    email: 'alex.mercer@test.tgl.local',
    passwordHash,
    role: Role.STUDENT,
    accountStatus: AccountStatus.ACTIVE,
  };

  const ownerInstructor = {
    id: 'p1-inst-owner',
    name: 'Course Owner',
    email: 'owner@test.tgl.local',
    passwordHash,
    role: Role.INSTRUCTOR,
    accountStatus: AccountStatus.ACTIVE,
  };

  const otherInstructor = {
    id: 'p1-inst-other',
    name: 'Other Instructor',
    email: 'other@test.tgl.local',
    passwordHash,
    role: Role.INSTRUCTOR,
    accountStatus: AccountStatus.ACTIVE,
  };

  const studentToken = tokenService.signAuthToken(studentUser);
  const ownerToken = tokenService.signAuthToken(ownerInstructor);
  const otherToken = tokenService.signAuthToken(otherInstructor);

  beforeEach(() => {
    vi.clearAllMocks();
    emailService.clearSentEmails();

    (prisma.user.findUnique as any).mockImplementation(({ where }: any) => {
      if (where.id === studentUser.id) return Promise.resolve(studentUser);
      if (where.id === ownerInstructor.id) return Promise.resolve(ownerInstructor);
      if (where.id === otherInstructor.id) return Promise.resolve(otherInstructor);
      return Promise.resolve(null);
    });
  });

  // ---------------------------------------------------------------------------
  // 1. Auth Hardening Regressions (SEC-01)
  // ---------------------------------------------------------------------------
  describe('Authentication Hardening', () => {
    it('rejects ambiguous partial-name login input instead of substring matching User.name', async () => {
      vi.mocked(prisma.user.findFirst).mockResolvedValueOnce(null);
      vi.mocked(prisma.user.findUnique).mockResolvedValue(null);

      const res = await request(app).post('/api/v1/auth/login').send({
        email: 'a',
        password: 'StrongPass123!',
      });

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
      // Verify findFirst was only queried for exact email candidates, never name substring contains
      for (const call of vi.mocked(prisma.user.findFirst).mock.calls) {
        const serialized = JSON.stringify(call[0]);
        expect(serialized).not.toContain('"contains"');
      }
    });

    it('rejects hardcoded demo password shortcut when NODE_ENV=development and ALLOW_DEMO_LOGIN_SHORTCUT is false', async () => {
      const prevNodeEnv = env.NODE_ENV;
      const prevShortcut = env.ALLOW_DEMO_LOGIN_SHORTCUT;
      (env as any).NODE_ENV = 'development';
      (env as any).ALLOW_DEMO_LOGIN_SHORTCUT = false;

      try {
        vi.mocked(prisma.user.findFirst).mockResolvedValueOnce({
          ...studentUser,
          email: 'student@tgl.local',
          passwordHash: demoPasswordHash,
        } as any);

        const res = await request(app).post('/api/v1/auth/login').send({
          email: 'student@tgl.local',
          password: 'DevDemoPassword123!',
        });

        expect(res.status).toBe(401);
        expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
      } finally {
        (env as any).NODE_ENV = prevNodeEnv;
        (env as any).ALLOW_DEMO_LOGIN_SHORTCUT = prevShortcut;
      }
    });

    it('does not expose devResetToken in non-test environments', async () => {
      const prevNodeEnv = env.NODE_ENV;
      (env as any).NODE_ENV = 'development';

      try {
        vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(studentUser as any);

        const res = await request(app)
          .post('/api/v1/auth/forgot-password')
          .send({ email: studentUser.email });

        expect(res.status).toBe(200);
        expect(res.body.data.devResetToken).toBeUndefined();
      } finally {
        (env as any).NODE_ENV = prevNodeEnv;
      }
    });
  });

  // ---------------------------------------------------------------------------
  // 2. Cross-Instructor Upload IDOR & Range Attachment Fix (SEC-02)
  // ---------------------------------------------------------------------------
  describe('Upload Ownership & Download Header Protection', () => {
    let savedFileId: string;
    const ownedCourse = {
      id: 'course-owned-1',
      title: 'Owned Course',
      instructorId: ownerInstructor.id,
      publicationStatus: PublicationStatus.PUBLISHED,
    };

    beforeEach(async () => {
      const pdfBuffer = Buffer.from('%PDF-1.4\nOwned Course Private File Content\n%%EOF');
      const saved = await storageService.saveFile(pdfBuffer, 'private_notes.pdf', 'application/pdf', {
        uploaderId: ownerInstructor.id,
        courseId: ownedCourse.id,
      });
      savedFileId = saved.fileId;

      vi.mocked(prisma.course.findUnique).mockResolvedValue(ownedCourse as any);
    });

    it('rejects another instructor attempting to download course material (403 FORBIDDEN_RESOURCE)', async () => {
      const res = await request(app)
        .get(`/api/v1/uploads/files/${savedFileId}/download`)
        .set('Authorization', `Bearer ${otherToken}`);

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN_RESOURCE');
    });

    it('rejects another instructor attempting to generate a signed URL (403 FORBIDDEN_RESOURCE)', async () => {
      const res = await request(app)
        .post(`/api/v1/uploads/files/${savedFileId}/signed-url`)
        .set('Authorization', `Bearer ${otherToken}`);

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN_RESOURCE');
    });

    it('allows owning instructor to download and preserves Content-Disposition: attachment on 206 Range requests', async () => {
      const res = await request(app)
        .get(`/api/v1/uploads/files/${savedFileId}/download`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .set('Range', 'bytes=0-7');

      expect(res.status).toBe(206);
      expect(res.headers['content-disposition']).toContain('attachment');
      expect(res.headers['x-content-type-options']).toBe('nosniff');
    });
  });

  // ---------------------------------------------------------------------------
  // 3. Dropped Enrollment & Progress Consistency Fixes
  // ---------------------------------------------------------------------------
  describe('Course Content Lock & Progress Metrics Consistency', () => {
    it('treats DROPPED enrollments as not enrolled and hides contentRef on GET /api/v1/courses/:id', async () => {
      vi.mocked(prisma.course.findUnique).mockResolvedValue({
        id: 'course-dropped-1',
        title: 'Communication Essentials',
        description: 'Protected curriculum',
        instructorId: ownerInstructor.id,
        publicationStatus: PublicationStatus.PUBLISHED,
        instructor: ownerInstructor,
        programme: null,
        modules: [
          {
            id: 'mod-1',
            title: 'Module 1',
            ordering: 1,
            lessons: [
              {
                id: 'les-secret',
                moduleId: 'mod-1',
                title: 'Secret Lesson',
                contentType: ContentType.ARTICLE,
                contentRef: 'CONFIDENTIAL_LESSON_BODY',
                ordering: 1,
                publicationStatus: PublicationStatus.PUBLISHED,
              },
            ],
          },
        ],
        quizzes: [],
        _count: { enrollments: 1 },
      } as any);

      vi.mocked(prisma.enrollment.findUnique).mockResolvedValue({
        userId: studentUser.id,
        courseId: 'course-dropped-1',
        status: EnrollmentStatus.DROPPED,
      } as any);

      const res = await request(app)
        .get('/api/v1/courses/course-dropped-1')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.course.enrollment.isEnrolled).toBe(false);
      expect(res.body.data.course.enrollment.hasContentAccess).toBe(false);
      expect(res.body.data.course.modules[0].lessons[0].contentRef).toBeNull();
    });

    it('excludes completed lessons from DROPPED courses in student progress overallCompletionRate', async () => {
      vi.mocked(prisma.enrollment.findMany).mockResolvedValue([
        {
          id: 'en-active',
          status: EnrollmentStatus.ACTIVE,
          enrolledAt: new Date(),
          completedAt: null,
          course: {
            id: 'c-active',
            title: 'Active Course',
            programme: { title: 'ESDP' },
            modules: [{ lessons: [{ id: 'l-1' }, { id: 'l-2' }] }],
          },
        },
        {
          id: 'en-dropped',
          status: EnrollmentStatus.DROPPED,
          enrolledAt: new Date(),
          completedAt: null,
          course: {
            id: 'c-dropped',
            title: 'Dropped Course',
            programme: { title: 'ESDP' },
            modules: [{ lessons: [{ id: 'l-old-1' }, { id: 'l-old-2' }] }],
          },
        },
      ] as any);

      // Simulate historical total count including 2 lessons completed inside DROPPED course
      vi.mocked(prisma.lessonProgress.count).mockResolvedValueOnce(2);
      vi.mocked(prisma.quizAttempt.findMany).mockResolvedValueOnce([]);
      vi.mocked(prisma.lessonProgress.findMany).mockResolvedValueOnce([
        { lesson: { module: { courseId: 'c-dropped' } } },
        { lesson: { module: { courseId: 'c-dropped' } } },
      ] as any);

      const res = await request(app)
        .get('/api/v1/student/progress')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.enrolledCoursesCount).toBe(1);
      // Active course has 0 completed lessons out of 2 -> must be 0%, NOT 100%!
      expect(res.body.data.overallCompletionRate).toBe(0);
    });
  });

  // ---------------------------------------------------------------------------
  // 4. Raw Webhook Signature, Honest Email Telemetry & Real PGlite Migration
  // ---------------------------------------------------------------------------
  describe('Webhooks, Email Honesty & Additive Migration Parity', () => {
    it('verifies inbound webhook HMAC signature against exact wire rawBody with arbitrary formatting', async () => {
      const wireBody = '{\n  "id":   "evt-rawbody-1",\n  "type": "course.sync"\n}';
      const sig = crypto.createHmac('sha256', env.WEBHOOK_SECRET).update(wireBody).digest('hex');

      const res = await request(app)
        .post('/api/v1/webhooks')
        .set('Content-Type', 'application/json')
        .set('X-Webhook-Signature', sig)
        .send(wireBody);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('reports FAILED instead of fake ACCEPTED when SMTP configured without an active mail transport', async () => {
      const prevNodeEnv = env.NODE_ENV;
      const prevProvider = env.EMAIL_PROVIDER;
      const prevHost = env.SMTP_HOST;
      const prevUser = env.SMTP_USER;
      const prevPass = env.SMTP_PASS;

      (env as any).NODE_ENV = 'production';
      (env as any).EMAIL_PROVIDER = 'smtp';
      (env as any).SMTP_HOST = 'smtp.example.com';
      (env as any).SMTP_USER = 'mailer';
      (env as any).SMTP_PASS = 'secret';

      try {
        const record = await emailService.sendEmail({
          to: 'learner@example.com',
          subject: 'Phase 1 Honest Email Test',
          html: '<p>Test</p>',
          text: 'Test',
          template: 'SYSTEM_ALERT',
          idempotencyKey: `honest-email-${Date.now()}`,
        });

        expect(record.status).toBe('FAILED');
        expect(record.error).toContain('not enabled');
      } finally {
        (env as any).NODE_ENV = prevNodeEnv;
        (env as any).EMAIL_PROVIDER = prevProvider;
        (env as any).SMTP_HOST = prevHost;
        (env as any).SMTP_USER = prevUser;
        (env as any).SMTP_PASS = prevPass;
      }
    });

    it('applies 20261201183000_phase1_stabilization_columns migration idempotently on PGlite without losing data', async () => {
      const initSql = fs.readFileSync(
        path.join(__dirname, '..', 'prisma', 'migrations', '20261009183000_init', 'migration.sql'),
        'utf8'
      );
      const p1Sql = fs.readFileSync(
        path.join(
          __dirname,
          '..',
          'prisma',
          'migrations',
          '20261201183000_phase1_stabilization_columns',
          'migration.sql'
        ),
        'utf8'
      );

      const db = new PGlite();
      await db.exec(initSql);

      // Seed existing row before applying Phase 1 additive migration
      await db.query(
        'INSERT INTO "User" (id, name, email, "passwordHash", role, "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW());',
        ['u-p1', 'Existing User', 'existing@tgl.local', passwordHash, 'STUDENT']
      );

      await db.exec(p1Sql);
      // Verify idempotency when executed twice
      await db.exec(p1Sql);

      const cols = await db.query(
        `SELECT table_name, column_name FROM information_schema.columns
         WHERE table_schema = 'public' AND (
           (table_name = 'Lesson' AND column_name = 'durationMinutes') OR
           (table_name = 'QuizAttempt' AND column_name IN ('overallFeedback', 'gradedById', 'gradedAt')) OR
           (table_name = 'Notification' AND column_name = 'courseId')
         );`
      );
      expect(cols.rows).toHaveLength(5);

      const users = await db.query('SELECT id, email FROM "User" WHERE id = $1;', ['u-p1']);
      expect(users.rows).toHaveLength(1);
    }, 30000);
  });
});
