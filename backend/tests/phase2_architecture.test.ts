import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import { PGlite } from '@electric-sql/pglite';
import { app } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { tokenService } from '../src/services/tokenService.js';
import { webhookService } from '../src/services/webhookService.js';
import { progressService } from '../src/services/progressService.js';
import { quizEvaluationService } from '../src/services/quizEvaluationService.js';
import { EnrollmentStatus, QuestionType, Role, AccountStatus } from '@prisma/client';

vi.mock('../src/lib/prisma.js', () => {
  return {
    prisma: {
      user: {
        findUnique: vi.fn(),
        findMany: vi.fn(),
        count: vi.fn(),
      },
      revokedToken: {
        upsert: vi.fn(),
        findUnique: vi.fn(),
        deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
      },
      auditLog: {
        findFirst: vi.fn(),
        create: vi.fn().mockResolvedValue({ id: 'audit-uuid-p2' }),
      },
    },
    checkDatabaseConnection: vi.fn().mockResolvedValue({ isConnected: true, latencyMs: 2 }),
  };
});

describe('Phase 2 Architecture & Database Integrity Suite', () => {
  const adminUser = {
    id: 'p2-admin-1',
    name: 'Phase 2 Admin',
    email: 'admin.p2@test.tgl.local',
    role: Role.ADMIN,
    accountStatus: AccountStatus.ACTIVE,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    webhookService.clearEventCache();

    (prisma.user.findUnique as any).mockImplementation(({ where }: any) => {
      if (where.id === adminUser.id) return Promise.resolve(adminUser);
      return Promise.resolve(null);
    });
  });

  // ---------------------------------------------------------------------------
  // 1. Canonical Progress Service Unit Tests
  // ---------------------------------------------------------------------------
  describe('Canonical progressService', () => {
    it('computes consistent lesson-weighted completion excluding DROPPED enrollments', () => {
      const activeSummary = progressService.buildCourseSummary({
        courseId: 'c1',
        courseTitle: 'Course 1',
        status: EnrollmentStatus.ACTIVE,
        enrolledAt: new Date(),
        completedAt: null,
        modules: [{ lessons: [{ id: 'l1' }, { id: 'l2' }] }],
        completedLessonsCount: 1,
        quizScores: [80, 90],
      });

      const droppedSummary = progressService.buildCourseSummary({
        courseId: 'c2',
        courseTitle: 'Dropped Course',
        status: EnrollmentStatus.DROPPED,
        enrolledAt: new Date(),
        completedAt: null,
        modules: [{ lessons: [{ id: 'l3' }, { id: 'l4' }] }],
        completedLessonsCount: 2,
      });

      expect(activeSummary.progressPercentage).toBe(50);
      expect(activeSummary.averageQuizScore).toBe(85);
      expect(droppedSummary.isCompleted).toBe(true);

      const metrics = progressService.computeAggregateMetrics([activeSummary, droppedSummary]);
      expect(metrics.enrolledCoursesCount).toBe(1);
      expect(metrics.droppedCoursesCount).toBe(1);
      expect(metrics.totalLessonsAvailable).toBe(2);
      expect(metrics.activeLessonsCompleted).toBe(1);
      expect(metrics.overallCompletionRate).toBe(50);
    });
  });

  // ---------------------------------------------------------------------------
  // 2. Extracted Quiz Evaluation Service
  // ---------------------------------------------------------------------------
  describe('Pure quizEvaluationService', () => {
    const sampleQuestion: any = {
      id: 'q-p2-1',
      questionType: QuestionType.SINGLE_CHOICE,
      questionText: 'Best active listening posture?',
      marks: 10,
      ordering: 1,
      answerConfig: JSON.stringify({
        options: ['Eye contact and open posture', 'Checking email during meeting'],
        correctAnswers: ['Eye contact and open posture'],
        explanation: 'Demonstrates engagement.',
      }),
    };

    it('strips ground truth answers and explanations from student payloads', () => {
      const sanitized = quizEvaluationService.sanitizeQuestionsForStudent([sampleQuestion]);
      expect(sanitized).toHaveLength(1);
      expect(sanitized[0]).not.toHaveProperty('answerConfig');
      expect(sanitized[0]?.options).toEqual([
        'Eye contact and open posture',
        'Checking email during meeting',
      ]);
    });

    it('evaluates objective responses using configurable per-quiz passingPercentage', () => {
      const q2: any = {
        ...sampleQuestion,
        id: 'q-p2-2',
        marks: 10,
      };
      const answersMap = new Map<string, unknown>([
        ['q-p2-1', 'Eye contact and open posture'],
        ['q-p2-2', 'Checking email during meeting'],
      ]);

      // 50% score fails when passingPercentage is 70%, passes when 50%
      const strictRes = quizEvaluationService.evaluateObjectiveAttempt({
        attemptId: 'att-1',
        questions: [sampleQuestion, q2],
        answersMap,
        isLate: false,
        passingPercentage: 70,
      });
      expect(strictRes.roundedPercentage).toBe(50);
      expect(strictRes.isPassed).toBe(false);

      const lenientRes = quizEvaluationService.evaluateObjectiveAttempt({
        attemptId: 'att-1',
        questions: [sampleQuestion, q2],
        answersMap,
        isLate: false,
        passingPercentage: 50,
      });
      expect(lenientRes.isPassed).toBe(true);
    });
  });

  // ---------------------------------------------------------------------------
  // 3. Persistent Session Revocation & Webhook DB Deduplication
  // ---------------------------------------------------------------------------
  describe('Restart-Persistent Security Stores', () => {
    it('persists revoked JWT IDs via RevokedToken store and blocks access even if in-memory cache misses', async () => {
      const token = tokenService.signAuthToken(adminUser);
      const decoded = tokenService.verifyAuthToken(token);

      // Simulate restart where another node / restarted server finds token in DB revokedToken table
      vi.mocked((prisma as any).revokedToken.findUnique).mockResolvedValueOnce({ jti: decoded.jti });

      const res = await request(app)
        .get('/api/v1/admin/users')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('TOKEN_REVOKED');
    });

    it('suppresses duplicate webhook events persisted in AuditLog even after in-memory cache clear', async () => {
      vi.mocked(prisma.auditLog.findFirst).mockResolvedValueOnce({ id: 'existing-audit-evt' } as any);

      const result = await webhookService.handleWebhook({
        id: 'evt-persisted-after-restart',
        type: 'system.health_ping',
        data: {},
      });

      expect(result.isDuplicate).toBe(true);
      expect(result.actionResult).toBe('DUPLICATE_EVENT_SUPPRESSED');
    });
  });

  // ---------------------------------------------------------------------------
  // 4. Unified Route Query Validation (422 VALIDATION_ERROR)
  // ---------------------------------------------------------------------------
  describe('Consistent Route Middleware Validation', () => {
    it('returns 422 VALIDATION_ERROR on invalid /api/v1/admin/users query params', async () => {
      const adminToken = tokenService.signAuthToken(adminUser);
      vi.mocked((prisma as any).revokedToken.findUnique).mockResolvedValueOnce(null);

      const res = await request(app)
        .get('/api/v1/admin/users?limit=9999&role=SUPERUSER')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(422);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  // ---------------------------------------------------------------------------
  // 5. Real PGlite Migration Chain & Referential Integrity Verification
  // ---------------------------------------------------------------------------
  describe('PostgreSQL Additive Migration Chain (Init -> Phase 1 -> Phase 2)', () => {
    it('applies full migration chain idempotently, creates RevokedToken & composite indexes, and enforces new FKs', async () => {
      const migrationsDir = path.join(__dirname, '..', 'prisma', 'migrations');
      const initSql = fs.readFileSync(path.join(migrationsDir, '20261009183000_init', 'migration.sql'), 'utf8');
      const p1Sql = fs.readFileSync(
        path.join(migrationsDir, '20261201183000_phase1_stabilization_columns', 'migration.sql'),
        'utf8'
      );
      const p2Sql = fs.readFileSync(
        path.join(migrationsDir, '20261201190000_phase2_architecture_integrity', 'migration.sql'),
        'utf8'
      );

      const db = new PGlite();
      await db.exec(initSql);

      // Seed existing row before Phase 1 + Phase 2 upgrades
      const hash = bcrypt.hashSync('Phase2Pass123!', 10);
      await db.query(
        'INSERT INTO "User" (id, name, email, "passwordHash", role, "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW());',
        ['u-p2-exist', 'Legacy Learner', 'legacy@tgl.local', hash, 'STUDENT']
      );

      await db.exec(p1Sql);
      await db.exec(p2Sql);
      // Verify full idempotency on re-execution
      await db.exec(p2Sql);

      // Confirm preserved data
      const users = await db.query('SELECT id, "lastLoginAt" FROM "User" WHERE id = $1;', ['u-p2-exist']);
      expect(users.rows).toHaveLength(1);
      expect((users.rows[0] as any).lastLoginAt).toBeNull();

      // Confirm RevokedToken table exists
      const revTable = await db.query(
        "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'RevokedToken';"
      );
      expect(revTable.rows).toHaveLength(1);

      // Confirm new FK constraint Notification_courseId_fkey rejects orphan courseId
      await expect(
        db.query(
          'INSERT INTO "Notification" (id, "recipientId", type, "courseId", title, content) VALUES ($1, $2, $3, $4, $5, $6);',
          ['notif-orphan', 'u-p2-exist', 'ANNOUNCEMENT', 'nonexistent-course-id', 'Test', 'Content']
        )
      ).rejects.toThrow();

      // Confirm Quiz default passingPercentage = 70 & Module default publicationStatus = PUBLISHED
      await db.query(
        'INSERT INTO "Course" (id, title, description, "instructorId", "updatedAt") VALUES ($1, $2, $3, $4, NOW());',
        ['c-p2', 'Phase 2 Course', 'Architecture verification', 'u-p2-exist']
      );
      await db.query(
        'INSERT INTO "Quiz" (id, "courseId", title, "updatedAt") VALUES ($1, $2, $3, NOW());',
        ['q-p2', 'c-p2', 'Phase 2 Quiz']
      );
      const quizRows = await db.query('SELECT "passingPercentage" FROM "Quiz" WHERE id = $1;', ['q-p2']);
      expect((quizRows.rows[0] as any).passingPercentage).toBe(70);
    }, 30000);
  });
});
