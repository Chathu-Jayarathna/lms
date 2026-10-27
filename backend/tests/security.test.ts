import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { tokenService } from '../src/services/tokenService.js';
import { storageService } from '../src/services/storageService.js';
import { Role, AccountStatus, PublicationStatus, AttemptStatus, EnrollmentStatus } from '@prisma/client';

// Mock the Prisma database client for isolated security unit and integration tests
vi.mock('../src/lib/prisma.js', () => {
  return {
    prisma: {
      user: {
        findUnique: vi.fn(),
        findMany: vi.fn(),
        count: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      course: {
        findUnique: vi.fn(),
        findMany: vi.fn(),
        count: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      module: {
        findUnique: vi.fn(),
        findMany: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      lesson: {
        findUnique: vi.fn(),
        findMany: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      enrollment: {
        findUnique: vi.fn(),
        findMany: vi.fn(),
        count: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      lessonProgress: {
        findUnique: vi.fn(),
        findMany: vi.fn(),
        count: vi.fn(),
        upsert: vi.fn(),
      },
      quiz: {
        findUnique: vi.fn(),
        findMany: vi.fn(),
        count: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      question: {
        findUnique: vi.fn(),
        findMany: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      quizAttempt: {
        findUnique: vi.fn(),
        findMany: vi.fn(),
        count: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      quizAnswer: {
        findMany: vi.fn(),
        upsert: vi.fn(),
      },
      aIConversation: {
        findUnique: vi.fn(),
        findMany: vi.fn(),
        create: vi.fn(),
        delete: vi.fn(),
      },
      notification: {
        findFirst: vi.fn(),
        findUnique: vi.fn(),
        findMany: vi.fn(),
        count: vi.fn(),
        update: vi.fn(),
        updateMany: vi.fn(),
      },
      auditLog: {
        create: vi.fn().mockResolvedValue({ id: 'audit-log-uuid' }),
        findMany: vi.fn().mockResolvedValue([]),
        count: vi.fn().mockResolvedValue(0),
      },
    },
    checkDatabaseConnection: vi.fn().mockResolvedValue({ isConnected: true, latencyMs: 2 }),
  };
});

describe('LMS Security Foundations, Authorization & Penetration Defense Suite', () => {
  // Test identity fixtures
  const studentAlice = {
    id: 'a0000000-0000-4000-8000-000000000001',
    name: 'Alice Learner',
    email: 'alice@student.tgl.edu',
    role: Role.STUDENT,
    accountStatus: AccountStatus.ACTIVE,
  };

  const studentBob = {
    id: 'a0000000-0000-4000-8000-000000000002',
    name: 'Bob Malicious',
    email: 'bob@student.tgl.edu',
    role: Role.STUDENT,
    accountStatus: AccountStatus.ACTIVE,
  };

  const suspendedStudent = {
    id: 'a0000000-0000-4000-8000-000000000003',
    name: 'Suspended Sam',
    email: 'sam@student.tgl.edu',
    role: Role.STUDENT,
    accountStatus: AccountStatus.SUSPENDED,
  };

  const instructorXavier = {
    id: 'b0000000-0000-4000-8000-000000000001',
    name: 'Prof Xavier',
    email: 'xavier@instructor.tgl.edu',
    role: Role.INSTRUCTOR,
    accountStatus: AccountStatus.ACTIVE,
  };

  const instructorStrange = {
    id: 'b0000000-0000-4000-8000-000000000002',
    name: 'Dr Strange',
    email: 'strange@instructor.tgl.edu',
    role: Role.INSTRUCTOR,
    accountStatus: AccountStatus.ACTIVE,
  };

  const administrator = {
    id: 'c0000000-0000-4000-8000-000000000001',
    name: 'Chief Admin',
    email: 'admin@tgl.edu',
    role: Role.ADMIN,
    accountStatus: AccountStatus.ACTIVE,
  };

  let aliceToken: string;
  let bobToken: string;
  let suspendedToken: string;
  let xavierToken: string;
  let strangeToken: string;
  let adminToken: string;

  beforeEach(() => {
    vi.clearAllMocks();

    aliceToken = tokenService.signAuthToken(studentAlice);
    bobToken = tokenService.signAuthToken(studentBob);
    suspendedToken = tokenService.signAuthToken(suspendedStudent);
    xavierToken = tokenService.signAuthToken(instructorXavier);
    strangeToken = tokenService.signAuthToken(instructorStrange);
    adminToken = tokenService.signAuthToken(administrator);

    // Default authenticateUser user lookup mock
    (prisma.user.findUnique as any).mockImplementation(({ where }: { where: { id?: string; email?: string } }) => {
      if (where.id === studentAlice.id || where.email === studentAlice.email) return Promise.resolve(studentAlice);
      if (where.id === studentBob.id || where.email === studentBob.email) return Promise.resolve(studentBob);
      if (where.id === suspendedStudent.id || where.email === suspendedStudent.email) return Promise.resolve(suspendedStudent);
      if (where.id === instructorXavier.id || where.email === instructorXavier.email) return Promise.resolve(instructorXavier);
      if (where.id === instructorStrange.id || where.email === instructorStrange.email) return Promise.resolve(instructorStrange);
      if (where.id === administrator.id || where.email === administrator.email) return Promise.resolve(administrator);
      return Promise.resolve(null);
    });
  });

  // =============================================================
  // 1. Unauthenticated Access Controls
  // =============================================================
  describe('Gate 1: Unauthenticated Access Prevention', () => {
    it('should reject unauthenticated request to administrator dashboard with 401 Unauthorized', async () => {
      const res = await request(app).get('/api/v1/admin/dashboard');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('should reject unauthenticated request to instructor dashboard with 401 Unauthorized', async () => {
      const res = await request(app).get('/api/v1/instructor/dashboard');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('should reject unauthenticated request to student personal progress with 401 Unauthorized', async () => {
      const res = await request(app).get('/api/v1/student/progress');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('should reject unauthenticated request to notification inbox with 401 Unauthorized', async () => {
      const res = await request(app).get('/api/v1/notifications');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });
  });

  // =============================================================
  // 2. Privilege Escalation Defense
  // =============================================================
  describe('Gate 2: Role Escalation Defense', () => {
    it('should block public registration payload requesting ADMIN or INSTRUCTOR role with 422', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Escalation Attempt',
          email: 'escalation@test.local',
          password: 'ValidPassword123!',
          role: 'ADMIN',
        });

      expect(res.status).toBe(422);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should reject student attempting to access administrator user directory with 403 Forbidden', async () => {
      const res = await request(app)
        .get('/api/v1/admin/users')
        .set('Authorization', `Bearer ${aliceToken}`);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('should reject instructor attempting to modify user roles with 403 Forbidden', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/users/${studentAlice.id}/role`)
        .set('Authorization', `Bearer ${xavierToken}`)
        .send({ role: Role.ADMIN });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it('should prevent administrator from demoting their own administrative role', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/users/${administrator.id}/role`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ role: Role.STUDENT });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('SELF_DEMOTION_PREVENTED');
    });

    it('should prevent administrator from deactivating their own active account', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/users/${administrator.id}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: AccountStatus.SUSPENDED, reason: 'Accidental self-lockout' });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('SELF_DEACTIVATION_PREVENTED');
    });
  });

  // =============================================================
  // 3. Insecure Direct Object References (IDOR) & Cross-User Isolation
  // =============================================================
  describe('Gate 3: Cross-User Isolation & IDOR Defenses', () => {
    it('should prevent Student Bob from inspecting Student Alice private quiz attempt', async () => {
      (prisma.quizAttempt.findUnique as any).mockResolvedValue({
        id: 'attempt-alice-99',
        studentId: studentAlice.id,
        quiz: {
          course: { instructorId: instructorXavier.id },
        },
      });

      const res = await request(app)
        .get('/api/v1/attempts/attempt-alice-99')
        .set('Authorization', `Bearer ${bobToken}`);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it('should prevent Instructor Strange from updating Instructor Xavier course', async () => {
      (prisma.course.findUnique as any).mockResolvedValue({
        id: 'course-xavier-1',
        title: 'Python for Employability',
        instructorId: instructorXavier.id,
      });

      const res = await request(app)
        .put('/api/v1/courses/course-xavier-1')
        .set('Authorization', `Bearer ${strangeToken}`)
        .send({ title: 'Tampered Title' });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it('should prevent Instructor Strange from adding questions to Instructor Xavier quiz', async () => {
      (prisma.quiz.findUnique as any).mockResolvedValue({
        id: 'quiz-xavier-1',
        courseId: 'course-xavier-1',
        course: { instructorId: instructorXavier.id },
      });

      const res = await request(app)
        .post('/api/v1/quizzes/quiz-xavier-1/questions')
        .set('Authorization', `Bearer ${strangeToken}`)
        .send({
          questionText: 'Unauthorized question?',
          questionType: 'MULTIPLE_CHOICE',
          marks: 5,
          options: ['A', 'B'],
          correctAnswers: ['A'],
        });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it('should prevent Student Bob from marking Student Alice notification as read', async () => {
      (prisma.notification.findFirst as any).mockResolvedValue(null);

      const res = await request(app)
        .patch('/api/v1/notifications/notif-alice-1/read')
        .set('Authorization', `Bearer ${bobToken}`);

      // Controller checks notification with recipientId: userId -> not found
      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });
  });

  // =============================================================
  // 4. Assessment Answer Leakage Prevention
  // =============================================================
  describe('Gate 4: Assessment Integrity & Answer Concealment', () => {
    it('should strictly strip correctAnswers and explanations when a student fetches quiz details', async () => {
      const mockQuestion = {
        id: 'q-leak-test-1',
        quizId: 'quiz-pub-1',
        questionText: 'What is the primary key of the User table?',
        questionType: 'MULTIPLE_CHOICE',
        marks: 5,
        ordering: 1,
        answerConfig: JSON.stringify({
          options: ['UUID', 'Auto-increment Integer', 'Email address'],
          correctAnswers: ['UUID'],
          explanation: 'All primary entities in TGL LMS utilize random UUIDs.',
        }),
      };

      (prisma.quiz.findUnique as any).mockResolvedValue({
        id: 'quiz-pub-1',
        courseId: 'course-pub-1',
        title: 'Database Architecture Exam',
        publicationStatus: PublicationStatus.PUBLISHED,
        timeLimitMinutes: 30,
        maxAttempts: 3,
        course: { id: 'course-pub-1', title: 'DB 101', instructorId: instructorXavier.id },
        questions: [mockQuestion],
        _count: { attempts: 0 },
      });

      // Alice is actively enrolled
      (prisma.enrollment.findUnique as any).mockResolvedValue({
        id: 'enr-alice-1',
        userId: studentAlice.id,
        courseId: 'course-pub-1',
        status: EnrollmentStatus.ACTIVE,
      });

      const res = await request(app)
        .get('/api/v1/quizzes/quiz-pub-1')
        .set('Authorization', `Bearer ${aliceToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.quiz.questions).toHaveLength(1);

      const returnedQuestion = res.body.data.quiz.questions[0];
      expect(returnedQuestion.options).toEqual(['UUID', 'Auto-increment Integer', 'Email address']);
      // Critical security check: answer keys and explanations must not leak to student
      expect(returnedQuestion.correctAnswers).toBeUndefined();
      expect(returnedQuestion.explanation).toBeUndefined();
      expect(returnedQuestion.answerConfig).toBeUndefined();
    });

    it('should reject non-enrolled student from accessing quiz questions with 403 ENROLLMENT_REQUIRED', async () => {
      (prisma.quiz.findUnique as any).mockResolvedValue({
        id: 'quiz-pub-1',
        courseId: 'course-pub-1',
        publicationStatus: PublicationStatus.PUBLISHED,
        course: { id: 'course-pub-1', instructorId: instructorXavier.id },
      });

      // Bob is NOT enrolled
      (prisma.enrollment.findUnique as any).mockResolvedValue(null);

      const res = await request(app)
        .get('/api/v1/quizzes/quiz-pub-1')
        .set('Authorization', `Bearer ${bobToken}`);

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('ENROLLMENT_REQUIRED');
    });
  });

  // =============================================================
  // 5. File Upload & Download Security
  // =============================================================
  describe('Gate 5: File Upload & Download Authorization', () => {
    it('should reject upload of dangerous executable scripts (.sh, .exe, .bat, .php)', async () => {
      const dangerousScript = Buffer.from('#!/bin/bash\necho "Malicious Script"');

      const res = await request(app)
        .post('/api/v1/uploads/materials')
        .set('Authorization', `Bearer ${xavierToken}`)
        .attach('file', dangerousScript, 'exploit.sh');

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.message).toContain('strictly prohibited');
    });

    it('should reject download of course learning material by non-enrolled user with 403', async () => {
      // Mock storage service to return a file tied to course-1
      const mockFileRecord = {
        fileId: 'file-doc-12345',
        originalName: 'Course_Syllabus.pdf',
        sanitizedName: 'file-doc-12345.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 1024,
        uploaderId: instructorXavier.id,
        courseId: 'course-restricted-1',
        downloadUrl: '/api/v1/uploads/files/file-doc-12345/download',
        createdAt: new Date(),
      };

      vi.spyOn(storageService, 'getFile').mockResolvedValue({
        buffer: Buffer.from('%PDF-1.4 Mock'),
        metadata: mockFileRecord,
      });

      // Bob is NOT enrolled in course-restricted-1
      (prisma.enrollment.findUnique as any).mockResolvedValue(null);

      const res = await request(app)
        .get('/api/v1/uploads/files/file-doc-12345/download')
        .set('Authorization', `Bearer ${bobToken}`);

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('ENROLLMENT_REQUIRED');
    });

    it('should reject file download request with path traversal fileId format with 400 Bad Request', async () => {
      const res = await request(app)
        .get('/api/v1/uploads/files/..%2f..%2fetc%2fpasswd/download')
        .set('Authorization', `Bearer ${aliceToken}`);

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_FILE_ID');
    });
  });

  // =============================================================
  // 6. Token Revocation & Deactivated Account Lifecycle
  // =============================================================
  describe('Gate 6: Session Revocation & Account Status Revocation', () => {
    it('should immediately reject requests from a deactivated or suspended account with 403 ACCOUNT_DISABLED', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${suspendedToken}`);

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('ACCOUNT_DISABLED');
    });

    it('should invalidate JWT token upon user logout and reject subsequent requests with 401 TOKEN_REVOKED', async () => {
      // Step 1: User logs out
      const logoutRes = await request(app)
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${aliceToken}`);

      expect(logoutRes.status).toBe(200);

      // Step 2: Attempting to use the same token on a protected route
      const postLogoutRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${aliceToken}`);

      expect(postLogoutRes.status).toBe(401);
      expect(postLogoutRes.body.error.code).toBe('TOKEN_REVOKED');
    });
  });

  // =============================================================
  // 7. Positive Authorization Verifications
  // =============================================================
  describe('Gate 7: Positive Authorized Operations', () => {
    it('should allow actively enrolled student to view their own enrolled courses', async () => {
      (prisma.enrollment.findMany as any).mockResolvedValue([
        {
          id: 'enr-alice-1',
          userId: studentAlice.id,
          courseId: 'course-1',
          status: EnrollmentStatus.ACTIVE,
          course: { id: 'course-1', title: 'Node.js Security', modules: [] },
        },
      ]);

      const res = await request(app)
        .get('/api/v1/student/courses')
        .set('Authorization', `Bearer ${aliceToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.enrollments).toHaveLength(1);
    });

    it('should allow author instructor to view their assigned course analytics', async () => {
      (prisma.course.findUnique as any).mockResolvedValue({
        id: 'course-xavier-1',
        title: 'Python for Employability',
        instructorId: instructorXavier.id,
        modules: [],
        quizzes: [],
      });
      (prisma.enrollment.findMany as any).mockResolvedValue([]);

      const res = await request(app)
        .get('/api/v1/courses/course-xavier-1/analytics')
        .set('Authorization', `Bearer ${xavierToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.courseId).toBe('course-xavier-1');
    });
  });
});
