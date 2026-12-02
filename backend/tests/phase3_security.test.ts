import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { app } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { env } from '../src/config/env.js';
import { tokenService } from '../src/services/tokenService.js';
import { storageService } from '../src/services/storageService.js';
import {
  Role,
  AccountStatus,
  PublicationStatus,
  EnrollmentStatus,
  AttemptStatus,
} from '@prisma/client';

vi.mock('../src/lib/prisma.js', () => {
  return {
    prisma: {
      user: {
        findUnique: vi.fn(),
        findMany: vi.fn(),
        count: vi.fn(),
        update: vi.fn(),
      },
      course: {
        findUnique: vi.fn(),
        findMany: vi.fn(),
        count: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      module: {
        findUnique: vi.fn(),
        findMany: vi.fn(),
      },
      lesson: {
        findUnique: vi.fn(),
      },
      enrollment: {
        findUnique: vi.fn(),
        findMany: vi.fn(),
        update: vi.fn(),
      },
      lessonProgress: {
        findMany: vi.fn(),
        count: vi.fn(),
        upsert: vi.fn(),
      },
      quiz: {
        findUnique: vi.fn(),
        findMany: vi.fn(),
      },
      quizAttempt: {
        findUnique: vi.fn(),
        findMany: vi.fn(),
        update: vi.fn(),
      },
      quizAnswer: {
        findMany: vi.fn(),
        updateMany: vi.fn(),
      },
      aIConversation: {
        findUnique: vi.fn(),
        findMany: vi.fn(),
        delete: vi.fn(),
      },
      notification: {
        findFirst: vi.fn(),
        findMany: vi.fn(),
        count: vi.fn(),
      },
      revokedToken: {
        upsert: vi.fn().mockResolvedValue({}),
        findUnique: vi.fn().mockResolvedValue(null),
        deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
      },
      auditLog: {
        create: vi.fn().mockResolvedValue({ id: 'audit-p3-1' }),
        findMany: vi.fn().mockResolvedValue([]),
        count: vi.fn().mockResolvedValue(0),
      },
      $transaction: vi.fn(async (fn: any) => fn(prisma)),
    },
    checkDatabaseConnection: vi.fn().mockResolvedValue({ isConnected: true, latencyMs: 1 }),
  };
});

describe('Phase 3 Authentication, Authorization & Security Hardening Verification', () => {
  const studentA = {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Alice Student',
    email: 'alice.p3@student.tgl.local',
    role: Role.STUDENT,
    accountStatus: AccountStatus.ACTIVE,
  };

  const studentB = {
    id: '22222222-2222-4222-8222-222222222222',
    name: 'Bob Student',
    email: 'bob.p3@student.tgl.local',
    role: Role.STUDENT,
    accountStatus: AccountStatus.ACTIVE,
  };

  const instructorA = {
    id: '33333333-3333-4333-8333-333333333333',
    name: 'Trainer Ada',
    email: 'ada.p3@trainer.tgl.local',
    role: Role.INSTRUCTOR,
    accountStatus: AccountStatus.ACTIVE,
  };

  const instructorB = {
    id: '44444444-4444-4444-8444-444444444444',
    name: 'Trainer Intruder',
    email: 'intruder.p3@trainer.tgl.local',
    role: Role.INSTRUCTOR,
    accountStatus: AccountStatus.ACTIVE,
  };

  const adminUser = {
    id: '55555555-5555-4555-8555-555555555555',
    name: 'System Admin',
    email: 'admin.p3@tgl.local',
    role: Role.ADMIN,
    accountStatus: AccountStatus.ACTIVE,
  };

  let mutableUsers: Record<string, any>;
  let studentAToken: string;
  let studentBToken: string;
  let instructorAToken: string;
  let instructorBToken: string;
  let adminToken: string;

  beforeEach(() => {
    vi.clearAllMocks();
    (prisma.revokedToken.findUnique as any).mockReset().mockResolvedValue(null);
    (prisma.revokedToken.upsert as any).mockResolvedValue({});

    mutableUsers = {
      [studentA.id]: { ...studentA },
      [studentB.id]: { ...studentB },
      [instructorA.id]: { ...instructorA },
      [instructorB.id]: { ...instructorB },
      [adminUser.id]: { ...adminUser },
    };

    studentAToken = tokenService.signAuthToken(studentA);
    studentBToken = tokenService.signAuthToken(studentB);
    instructorAToken = tokenService.signAuthToken(instructorA);
    instructorBToken = tokenService.signAuthToken(instructorB);
    adminToken = tokenService.signAuthToken(adminUser);

    (prisma.user.findUnique as any).mockImplementation(({ where }: { where: { id?: string; email?: string } }) => {
      if (where.id && mutableUsers[where.id]) {
        return Promise.resolve(mutableUsers[where.id]);
      }
      if (where.email) {
        const match = Object.values(mutableUsers).find((u) => u.email === where.email);
        return Promise.resolve(match || null);
      }
      return Promise.resolve(null);
    });
  });

  // -------------------------------------------------------------------------
  // 1. Unauthenticated Access Across Every Portal & Resource
  // -------------------------------------------------------------------------
  describe('Scenario 1: Unauthenticated Access Prevention', () => {
    it('rejects unauthenticated callers on student, instructor, admin, AI, assessment, and upload endpoints', async () => {
      const checks = [
        request(app).get('/api/auth/me'),
        request(app).get('/api/v1/student/dashboard'),
        request(app).get('/api/v1/student/progress'),
        request(app).get('/api/v1/instructor/courses'),
        request(app).get('/api/v1/admin/users'),
        request(app).get('/api/v1/admin/reports/enrollments'),
        request(app).get('/api/v1/ai/conversations'),
        request(app).post('/api/v1/courses').send({ title: 'Unauth Course' }),
        request(app).patch('/api/v1/attempts/attempt-1/grade').send({ totalScore: 10 }),
      ];

      const responses = await Promise.all(checks);
      for (const res of responses) {
        expect(res.status).toBe(401);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('UNAUTHORIZED');
      }
    });
  });

  // -------------------------------------------------------------------------
  // 2. Student Accessing Another Student's Records (Cross-Student IDOR)
  // -------------------------------------------------------------------------
  describe('Scenario 2: Student Cross-Account Record Isolation', () => {
    it('blocks Student B from reading or deleting Student A AI conversations', async () => {
      (prisma.aIConversation.findUnique as any).mockResolvedValue({
        id: 'conv-alice-1',
        userId: studentA.id,
        title: 'Private Interview Prep',
        messages: [],
      });

      const readRes = await request(app)
        .get('/api/v1/ai/conversations/conv-alice-1')
        .set('Authorization', `Bearer ${studentBToken}`);

      expect(readRes.status).toBe(403);
      expect(readRes.body.error.code).toBe('FORBIDDEN');

      const delRes = await request(app)
        .delete('/api/v1/ai/conversations/conv-alice-1')
        .set('Authorization', `Bearer ${studentBToken}`);

      expect(delRes.status).toBe(403);
    });

    it('blocks Student B from viewing, editing answers, or submitting Student A quiz attempt', async () => {
      (prisma.quizAttempt.findUnique as any).mockResolvedValue({
        id: 'attempt-alice-1',
        studentId: studentA.id,
        status: AttemptStatus.IN_PROGRESS,
        quiz: { courseId: 'course-1', course: { instructorId: instructorA.id } },
      });

      const getRes = await request(app)
        .get('/api/v1/attempts/attempt-alice-1')
        .set('Authorization', `Bearer ${studentBToken}`);
      expect(getRes.status).toBe(403);

      const putRes = await request(app)
        .put('/api/v1/attempts/attempt-alice-1/answers')
        .set('Authorization', `Bearer ${studentBToken}`)
        .send({ answers: [{ questionId: '99999999-9999-4999-8999-999999999991', submittedAnswer: ['A'] }] });
      expect(putRes.status).toBe(403);

      const submitRes = await request(app)
        .post('/api/v1/attempts/attempt-alice-1/submit')
        .set('Authorization', `Bearer ${studentBToken}`)
        .send({});
      expect(submitRes.status).toBe(403);
    });

    it('hides DRAFT course modules from students and blocks marking DRAFT lessons complete', async () => {
      (prisma.course.findUnique as any).mockResolvedValue({
        id: 'course-draft-1',
        title: 'Unpublished Course',
        instructorId: instructorA.id,
        publicationStatus: PublicationStatus.DRAFT,
      });

      const modulesRes = await request(app)
        .get('/api/v1/courses/course-draft-1/modules')
        .set('Authorization', `Bearer ${studentAToken}`);
      expect(modulesRes.status).toBe(404);

      (prisma.lesson.findUnique as any).mockResolvedValue({
        id: 'lesson-draft-1',
        publicationStatus: PublicationStatus.DRAFT,
        module: { id: 'mod-1', courseId: 'course-pub-1' },
      });

      const completeRes = await request(app)
        .post('/api/v1/courses/course-pub-1/lessons/lesson-draft-1/complete')
        .set('Authorization', `Bearer ${studentAToken}`);
      expect(completeRes.status).toBe(403);
      expect(completeRes.body.error.code).toBe('LESSON_UNPUBLISHED');
    });
  });

  // -------------------------------------------------------------------------
  // 3. Trainer (Instructor) Accessing Unauthorized Courses & Student Portal
  // -------------------------------------------------------------------------
  describe('Scenario 3: Trainer Ownership Enforcement & Least Privilege', () => {
    it('blocks Instructor B from viewing, editing, publishing, archiving, or posting announcements on Instructor A course', async () => {
      (prisma.course.findUnique as any).mockResolvedValue({
        id: 'course-ada-1',
        title: 'Ada Employability Course',
        instructorId: instructorA.id,
        publicationStatus: PublicationStatus.PUBLISHED,
        modules: [],
      });

      const ops = [
        request(app)
          .put('/api/v1/courses/course-ada-1')
          .set('Authorization', `Bearer ${instructorBToken}`)
          .send({ title: 'Hijacked Title' }),
        request(app)
          .delete('/api/v1/courses/course-ada-1')
          .set('Authorization', `Bearer ${instructorBToken}`),
        request(app)
          .post('/api/v1/courses/course-ada-1/publish')
          .set('Authorization', `Bearer ${instructorBToken}`),
        request(app)
          .post('/api/v1/courses/course-ada-1/archive')
          .set('Authorization', `Bearer ${instructorBToken}`),
        request(app)
          .get('/api/v1/courses/course-ada-1/enrollments')
          .set('Authorization', `Bearer ${instructorBToken}`),
        request(app)
          .post('/api/v1/courses/course-ada-1/announcements')
          .set('Authorization', `Bearer ${instructorBToken}`)
          .send({ title: 'Fake Notice', content: 'Unauthorized broadcast message' }),
      ];

      const results = await Promise.all(ops);
      for (const res of results) {
        expect(res.status).toBe(403);
        expect(res.body.success).toBe(false);
      }
    });

    it('rejects INSTRUCTOR role on strictly Student Portal routes with 403 FORBIDDEN', async () => {
      const res = await request(app)
        .get('/api/v1/student/dashboard')
        .set('Authorization', `Bearer ${instructorAToken}`);

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });
  });

  // -------------------------------------------------------------------------
  // 4. Student Attempting Administrative & Trainer Operations
  // -------------------------------------------------------------------------
  describe('Scenario 4: Student Attempting Admin & Trainer Operations', () => {
    it('blocks Student A from admin user/role/report/audit/system endpoints and trainer course/upload mutations', async () => {
      const blockedRequests = [
        request(app).get('/api/v1/admin/dashboard').set('Authorization', `Bearer ${studentAToken}`),
        request(app)
          .post('/api/v1/admin/users')
          .set('Authorization', `Bearer ${studentAToken}`)
          .send({ name: 'Rogue', email: 'rogue@tgl.local', password: 'Password123!', role: Role.ADMIN }),
        request(app)
          .patch(`/api/v1/admin/users/${studentA.id}/role`)
          .set('Authorization', `Bearer ${studentAToken}`)
          .send({ role: Role.ADMIN }),
        request(app)
          .patch(`/api/v1/admin/users/${studentB.id}/status`)
          .set('Authorization', `Bearer ${studentAToken}`)
          .send({ status: AccountStatus.SUSPENDED, reason: 'Abuse' }),
        request(app)
          .get('/api/v1/admin/audit-logs')
          .set('Authorization', `Bearer ${studentAToken}`),
        request(app)
          .get('/api/v1/admin/reports/assessments')
          .set('Authorization', `Bearer ${studentAToken}`),
        request(app)
          .post('/api/v1/programmes')
          .set('Authorization', `Bearer ${studentAToken}`)
          .send({ title: 'Rogue Prog', description: 'Unauthorized programme test', programmeType: 'ESDP' }),
        request(app)
          .post('/api/v1/courses')
          .set('Authorization', `Bearer ${studentAToken}`)
          .send({ title: 'Rogue Course', description: 'Unauthorized course creation', programmeId: 'prog-1' }),
        request(app)
          .post('/api/v1/uploads/materials')
          .set('Authorization', `Bearer ${studentAToken}`)
          .attach('file', Buffer.from('%PDF-1.4 Test'), 'notes.pdf'),
      ];

      const responses = await Promise.all(blockedRequests);
      for (const res of responses) {
        expect(res.status).toBe(403);
        expect(res.body.error.code).toBe('FORBIDDEN');
      }
    });
  });

  // -------------------------------------------------------------------------
  // 5. Unauthorized Grading
  // -------------------------------------------------------------------------
  describe('Scenario 5: Unauthorized Assessment Grading', () => {
    it('blocks students and unassigned instructors from grading quiz attempts', async () => {
      (prisma.quizAttempt.findUnique as any).mockResolvedValue({
        id: 'attempt-grade-1',
        studentId: studentA.id,
        status: AttemptStatus.SUBMITTED,
        quiz: {
          id: 'quiz-1',
          courseId: 'course-ada-1',
          passingPercentage: 70,
          course: { id: 'course-ada-1', title: 'Ada Course', instructorId: instructorA.id },
          questions: [],
        },
        answers: [],
      });

      const studentGradeRes = await request(app)
        .patch('/api/v1/attempts/attempt-grade-1/grade')
        .set('Authorization', `Bearer ${studentAToken}`)
        .send({ grades: [{ questionId: '99999999-9999-4999-8999-999999999991', awardedMarks: 10 }] });
      expect(studentGradeRes.status).toBe(403);

      const intruderGradeRes = await request(app)
        .patch('/api/v1/attempts/attempt-grade-1/grade')
        .set('Authorization', `Bearer ${instructorBToken}`)
        .send({ grades: [{ questionId: '99999999-9999-4999-8999-999999999991', awardedMarks: 10 }] });
      expect(intruderGradeRes.status).toBe(403);
    });
  });

  // -------------------------------------------------------------------------
  // 6. Suspended Account Access (Mid-Session Immediate Enforcement)
  // -------------------------------------------------------------------------
  describe('Scenario 6: Suspended Account Immediate Termination', () => {
    it('immediately blocks active JWT once account is suspended in database', async () => {
      const beforeSuspend = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${studentAToken}`);
      expect(beforeSuspend.status).toBe(200);

      // Admin suspends studentA in database
      mutableUsers[studentA.id].accountStatus = AccountStatus.SUSPENDED;

      const afterSuspend = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${studentAToken}`);
      expect(afterSuspend.status).toBe(403);
      expect(afterSuspend.body.error.code).toBe('ACCOUNT_DISABLED');

      const portalAfterSuspend = await request(app)
        .get('/api/v1/student/dashboard')
        .set('Authorization', `Bearer ${studentAToken}`);
      expect(portalAfterSuspend.status).toBe(403);
      expect(portalAfterSuspend.body.error.code).toBe('ACCOUNT_DISABLED');
    });
  });

  // -------------------------------------------------------------------------
  // 7. Session Expiration & Token Revocation
  // -------------------------------------------------------------------------
  describe('Scenario 7: Session Expiration & Logout Token Revocation', () => {
    it('rejects expired JWT with 401 TOKEN_EXPIRED and tampered JWT with 401 INVALID_TOKEN', async () => {
      const expiredToken = jwt.sign(
        { userId: studentA.id, email: studentA.email, role: studentA.role, jti: 'expired-jti-1' },
        env.JWT_SECRET,
        { expiresIn: -10 }
      );

      const expiredRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${expiredToken}`);
      expect(expiredRes.status).toBe(401);
      expect(expiredRes.body.error.code).toBe('TOKEN_EXPIRED');

      const tamperedRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${studentAToken}tampered`);
      expect(tamperedRes.status).toBe(401);
      expect(tamperedRes.body.error.code).toBe('INVALID_TOKEN');
    });

    it('persists token revocation across memory clears using PostgreSQL RevokedToken store', async () => {
      const freshToken = tokenService.signAuthToken(studentB);
      const payload = tokenService.verifyAuthToken(freshToken);

      const logoutRes = await request(app)
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${freshToken}`);
      expect(logoutRes.status).toBe(200);
      expect(prisma.revokedToken.upsert).toHaveBeenCalledWith(
        expect.objectContaining({ where: { jti: payload.jti } })
      );

      // Simulate another server worker / restarted process whose memory cache does not hold a DB-revoked jti
      const restartedToken = tokenService.signAuthToken(studentB);
      const restartedPayload = tokenService.verifyAuthToken(restartedToken);
      (prisma.revokedToken.findUnique as any).mockResolvedValueOnce({
        jti: restartedPayload.jti,
        expiresAt: new Date(Date.now() + 60000),
      });

      const postRestartRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${restartedToken}`);
      expect(postRestartRes.status).toBe(401);
      expect(postRestartRes.body.error.code).toBe('TOKEN_REVOKED');
    });
  });

  // -------------------------------------------------------------------------
  // 8. Live Role Change Enforcement & Hardened File / CSRF Controls
  // -------------------------------------------------------------------------
  describe('Scenario 8: Live Role Demotion, Unscoped File Isolation & CSRF Origin Guard', () => {
    it('enforces live database role demotion immediately on existing pre-demotion JWTs', async () => {
      // Initially instructorA can create/list instructor courses
      (prisma.course.findMany as any).mockResolvedValue([]);
      (prisma.course.count as any).mockResolvedValue(0);
      const beforeDemotion = await request(app)
        .get('/api/v1/instructor/courses')
        .set('Authorization', `Bearer ${instructorAToken}`);
      expect(beforeDemotion.status).toBe(200);

      // Role changed in DB from INSTRUCTOR to STUDENT while token still claims INSTRUCTOR
      mutableUsers[instructorA.id].role = Role.STUDENT;

      const afterDemotion = await request(app)
        .get('/api/v1/instructor/courses')
        .set('Authorization', `Bearer ${instructorAToken}`);
      expect(afterDemotion.status).toBe(403);
      expect(afterDemotion.body.error.code).toBe('FORBIDDEN');

      // Similarly demote adminUser -> STUDENT and verify admin endpoints fail immediately
      mutableUsers[adminUser.id].role = Role.STUDENT;
      const adminAfterDemotion = await request(app)
        .get('/api/v1/admin/users')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminAfterDemotion.status).toBe(403);
    });

    it('protects standalone uploaded files (without courseId) from anonymous or cross-user download', async () => {
      vi.spyOn(storageService, 'getFile').mockResolvedValue({
        buffer: Buffer.from('%PDF-1.4 Private Upload'),
        metadata: {
          fileId: 'unscoped-file-1',
          originalName: 'instructor-private-draft.pdf',
          sanitizedName: 'unscoped-file-1.pdf',
          mimeType: 'application/pdf',
          sizeBytes: 23,
          uploaderId: instructorA.id,
          courseId: undefined,
          downloadUrl: '/api/v1/uploads/files/unscoped-file-1/download',
          createdAt: new Date(),
        },
      });

      const unauthDownload = await request(app).get('/api/v1/uploads/files/unscoped-file-1/download');
      expect(unauthDownload.status).toBe(401);

      const intruderDownload = await request(app)
        .get('/api/v1/uploads/files/unscoped-file-1/download')
        .set('Authorization', `Bearer ${instructorBToken}`);
      expect(intruderDownload.status).toBe(403);
      expect(intruderDownload.body.error.code).toBe('FORBIDDEN_RESOURCE');

      const intruderSignedUrl = await request(app)
        .post('/api/v1/uploads/files/unscoped-file-1/signed-url')
        .set('Authorization', `Bearer ${studentAToken}`);
      expect(intruderSignedUrl.status).toBe(403);

      const ownerDownload = await request(app)
        .get('/api/v1/uploads/files/unscoped-file-1/download')
        .set('Authorization', `Bearer ${instructorAToken}`);
      expect(ownerDownload.status).toBe(200);
      expect(ownerDownload.headers['content-disposition']).toContain('attachment');
    });

    it('blocks cross-origin and cross-site cookie-authenticated state changes with 403', async () => {
      const evilOriginRes = await request(app)
        .post('/api/v1/notifications/read-all')
        .set('Cookie', `access_token=${studentAToken}`)
        .set('Origin', 'https://evil-attacker.example');

      expect(evilOriginRes.status).toBe(403);
      expect(evilOriginRes.body.error.code).toBe('CORS_ORIGIN_BLOCKED');

      const evilRefererRes = await request(app)
        .post('/api/v1/notifications/read-all')
        .set('Cookie', `access_token=${studentAToken}`)
        .set('Referer', 'https://evil-attacker.example/csrf.html');

      expect(evilRefererRes.status).toBe(403);
      expect(evilRefererRes.body.error.code).toBe('CSRF_ORIGIN_MISMATCH');

      const crossSiteFetchRes = await request(app)
        .post('/api/v1/notifications/read-all')
        .set('Cookie', `access_token=${studentAToken}`)
        .set('Sec-Fetch-Site', 'cross-site');

      expect(crossSiteFetchRes.status).toBe(403);
      expect(crossSiteFetchRes.body.error.code).toBe('CSRF_ORIGIN_MISMATCH');
    });
  });
});
