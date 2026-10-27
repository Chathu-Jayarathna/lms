import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { tokenService } from '../src/services/tokenService.js';
import {
  Role,
  AccountStatus,
  PublicationStatus,
  QuestionType,
  AttemptStatus,
  EnrollmentStatus,
} from '@prisma/client';

// Mock the Prisma database client
vi.mock('../src/lib/prisma.js', () => {
  return {
    prisma: {
      user: {
        findUnique: vi.fn(),
      },
      course: {
        count: vi.fn(),
        findMany: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      module: {
        count: vi.fn().mockResolvedValue(1),
        findMany: vi.fn(),
        create: vi.fn(),
      },
      lesson: {
        findMany: vi.fn(),
        create: vi.fn(),
      },
      quiz: {
        count: vi.fn(),
        findMany: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
      },
      question: {
        findMany: vi.fn(),
        create: vi.fn(),
      },
      quizAttempt: {
        count: vi.fn(),
        findMany: vi.fn(),
        findUnique: vi.fn(),
        update: vi.fn(),
      },
      quizAnswer: {
        findMany: vi.fn(),
        upsert: vi.fn(),
      },
      enrollment: {
        count: vi.fn(),
        findMany: vi.fn(),
        findUnique: vi.fn(),
      },
      lessonProgress: {
        count: vi.fn(),
        findMany: vi.fn(),
      },
      notification: {
        findFirst: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue({ id: 'notif-uuid' }),
        createMany: vi.fn().mockResolvedValue({ count: 2 }),
      },
      auditLog: {
        create: vi.fn().mockResolvedValue({ id: 'audit-log-uuid' }),
      },
      $transaction: vi.fn(async (cb: any) => {
        if (typeof cb === 'function') {
          return cb(prisma);
        }
        return Promise.all(cb);
      }),
    },
    checkDatabaseConnection: vi.fn().mockResolvedValue({ isConnected: true, latencyMs: 2 }),
  };
});

describe('Instructor Workspace & Teaching Operations API Suite', () => {
  const instructor1 = {
    id: 'user-inst-alpha',
    name: 'Dr. Sarah Connor',
    email: 'sarah.connor@tgl.local',
    role: Role.INSTRUCTOR,
    accountStatus: AccountStatus.ACTIVE,
  };

  const instructor2 = {
    id: 'user-inst-beta',
    name: 'Prof. John Smith',
    email: 'john.smith@tgl.local',
    role: Role.INSTRUCTOR,
    accountStatus: AccountStatus.ACTIVE,
  };

  const studentUser = {
    id: 'user-student-alpha',
    name: 'Alex Mercer',
    email: 'alex.mercer@tgl.local',
    role: Role.STUDENT,
    accountStatus: AccountStatus.ACTIVE,
  };

  const adminUser = {
    id: 'user-admin-root',
    name: 'Admin Lead',
    email: 'admin.lead@tgl.local',
    role: Role.ADMIN,
    accountStatus: AccountStatus.ACTIVE,
  };

  let inst1Token: string;
  let inst2Token: string;
  let studentToken: string;
  let adminToken: string;

  beforeEach(() => {
    vi.clearAllMocks();

    inst1Token = tokenService.signAuthToken({
      id: instructor1.id,
      email: instructor1.email,
      role: instructor1.role,
    });

    inst2Token = tokenService.signAuthToken({
      id: instructor2.id,
      email: instructor2.email,
      role: instructor2.role,
    });

    studentToken = tokenService.signAuthToken({
      id: studentUser.id,
      email: studentUser.email,
      role: studentUser.role,
    });

    adminToken = tokenService.signAuthToken({
      id: adminUser.id,
      email: adminUser.email,
      role: adminUser.role,
    });

    // Default mock user lookup
    vi.mocked(prisma.user.findUnique).mockImplementation(async (args: any) => {
      const id = args.where.id;
      if (id === instructor1.id) return instructor1 as any;
      if (id === instructor2.id) return instructor2 as any;
      if (id === studentUser.id) return studentUser as any;
      if (id === adminUser.id) return adminUser as any;
      return null;
    });
  });

  // --------------------------------------------------------------------------
  // 1. Instructor Dashboard Metrics & Scoping
  // --------------------------------------------------------------------------
  describe('GET /api/v1/instructor/dashboard', () => {
    it('returns database-backed metrics, pending grading count, and recent activity scoped to instructor', async () => {
      const mockCourses = [
        {
          id: 'course-101',
          title: 'Full Stack Web Engineering',
          publicationStatus: PublicationStatus.PUBLISHED,
          instructorId: instructor1.id,
          _count: { enrollments: 2, modules: 2, quizzes: 1 },
          modules: [
            {
              lessons: [{ id: 'lesson-1' }, { id: 'lesson-2' }],
            },
          ],
        },
      ];

      const mockEnrollments = [
        {
          id: 'enr-1',
          userId: studentUser.id,
          courseId: 'course-101',
          status: EnrollmentStatus.ACTIVE,
          enrolledAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
          completedAt: null,
          user: { id: studentUser.id, name: studentUser.name, email: studentUser.email },
          course: { id: 'course-101', title: 'Full Stack Web Engineering' },
        },
      ];

      const mockEvaluatedAttempts = [
        {
          percentage: 85,
          studentId: studentUser.id,
          quizId: 'quiz-101',
        },
      ];

      const mockRecentSubmissions = [
        {
          id: 'att-recent-1',
          percentage: 85,
          score: 17,
          maxScore: 20,
          status: AttemptStatus.EVALUATED,
          startedAt: new Date(),
          submittedAt: new Date(),
          student: { id: studentUser.id, name: studentUser.name, email: studentUser.email },
          quiz: {
            id: 'quiz-101',
            title: 'Frontend Basics Quiz',
            course: { id: 'course-101', title: 'Full Stack Web Engineering' },
          },
        },
      ];

      vi.mocked(prisma.course.findMany).mockResolvedValueOnce(mockCourses as any);
      vi.mocked(prisma.enrollment.findMany)
        .mockResolvedValueOnce(mockEnrollments as any) // Dashboard enrollments query
        .mockResolvedValueOnce(mockEnrollments as any); // Recent enrollments query
      vi.mocked(prisma.quizAttempt.findMany)
        .mockResolvedValueOnce(mockEvaluatedAttempts as any) // Dashboard evaluated attempts query
        .mockResolvedValueOnce(mockRecentSubmissions as any); // Recent submissions query
      vi.mocked(prisma.lessonProgress.findMany).mockResolvedValueOnce([
        {
          userId: studentUser.id,
          lesson: { module: { courseId: 'course-101' } },
        },
      ] as any);
      vi.mocked(prisma.quizAttempt.count).mockResolvedValueOnce(1); // pendingGradingCount

      const res = await request(app)
        .get('/api/v1/instructor/dashboard')
        .set('Authorization', `Bearer ${inst1Token}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.overview).toMatchObject({
        assignedCoursesCount: 1,
        totalEnrollmentsCount: 1,
        uniqueStudentsCount: 1,
        activeEnrollmentsCount: 1,
        completedEnrollmentsCount: 0,
        averageCourseCompletion: 50,
        classAverageQuizScore: 85,
        pendingGradingCount: 1,
      });
      expect(res.body.data.courses).toHaveLength(1);
      expect(res.body.data.recentActivity).toBeDefined();
      expect(res.body.data.recentActivity.recentEnrollments).toHaveLength(1);
      expect(res.body.data.recentActivity.recentSubmissions).toHaveLength(1);
    });

    it('honestly returns zeroes and empty arrays when an instructor has no assigned courses', async () => {
      vi.mocked(prisma.course.findMany).mockResolvedValueOnce([]);
      vi.mocked(prisma.enrollment.findMany).mockResolvedValueOnce([]);
      vi.mocked(prisma.quizAttempt.findMany).mockResolvedValueOnce([]);
      vi.mocked(prisma.lessonProgress.findMany).mockResolvedValueOnce([]);

      const res = await request(app)
        .get('/api/v1/instructor/dashboard')
        .set('Authorization', `Bearer ${inst2Token}`);

      expect(res.status).toBe(200);
      expect(res.body.data.overview).toMatchObject({
        assignedCoursesCount: 0,
        totalEnrollmentsCount: 0,
        uniqueStudentsCount: 0,
        averageCourseCompletion: 0,
        classAverageQuizScore: 0,
        pendingGradingCount: 0,
      });
      expect(res.body.data.courses).toEqual([]);
      expect(res.body.data.learnersNeedingSupport).toEqual([]);
      expect(res.body.data.recentActivity.recentEnrollments).toEqual([]);
      expect(res.body.data.recentActivity.recentSubmissions).toEqual([]);
    });

    it('rejects student role with 403 Forbidden', async () => {
      const res = await request(app)
        .get('/api/v1/instructor/dashboard')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(res.status).toBe(403);
    });
  });

  // --------------------------------------------------------------------------
  // 2. Instructor Assigned Course Portfolio
  // --------------------------------------------------------------------------
  describe('GET /api/v1/instructor/courses', () => {
    it('scopes course list strictly to authenticated instructor', async () => {
      vi.mocked(prisma.course.count).mockResolvedValueOnce(1);
      vi.mocked(prisma.course.findMany).mockResolvedValueOnce([
        {
          id: 'course-101',
          title: 'Full Stack Web Engineering',
          instructorId: instructor1.id,
          publicationStatus: PublicationStatus.PUBLISHED,
          instructor: { id: instructor1.id, name: instructor1.name, email: instructor1.email },
          programme: { id: 'prog-1', title: 'Tech Skills', programmeType: 'VOCATIONAL' },
          _count: { modules: 2, enrollments: 5, quizzes: 2 },
        },
      ] as any);

      const res = await request(app)
        .get('/api/v1/instructor/courses')
        .set('Authorization', `Bearer ${inst1Token}`);

      expect(res.status).toBe(200);
      expect(res.body.data.items).toHaveLength(1);
      expect(res.body.data.items[0].id).toBe('course-101');
      // Verifies prisma was queried with instructorId
      expect(vi.mocked(prisma.course.findMany)).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ instructorId: instructor1.id }),
        })
      );
    });

    it('rejects unauthenticated requests with 401', async () => {
      const res = await request(app).get('/api/v1/instructor/courses');
      expect(res.status).toBe(401);
    });
  });

  // --------------------------------------------------------------------------
  // 3. Course Roster & Cross-Instructor Authorization
  // --------------------------------------------------------------------------
  describe('GET /api/v1/courses/:id/enrollments', () => {
    it('allows authoring instructor to inspect course roster and progress', async () => {
      vi.mocked(prisma.course.findUnique).mockResolvedValueOnce({
        id: 'course-101',
        title: 'Full Stack Web Engineering',
        instructorId: instructor1.id,
        modules: [
          {
            lessons: [{ id: 'l-1' }, { id: 'l-2' }],
          },
        ],
      } as any);

      vi.mocked(prisma.enrollment.findMany).mockResolvedValueOnce([
        {
          id: 'enr-1',
          userId: studentUser.id,
          courseId: 'course-101',
          status: EnrollmentStatus.ACTIVE,
          enrolledAt: new Date(),
          completedAt: null,
          user: {
            id: studentUser.id,
            name: studentUser.name,
            email: studentUser.email,
            accountStatus: AccountStatus.ACTIVE,
          },
        },
      ] as any);

      vi.mocked(prisma.lessonProgress.findMany).mockResolvedValueOnce([
        { userId: studentUser.id },
      ] as any);

      const res = await request(app)
        .get('/api/v1/courses/course-101/enrollments')
        .set('Authorization', `Bearer ${inst1Token}`);

      expect(res.status).toBe(200);
      expect(res.body.data.courseTitle).toBe('Full Stack Web Engineering');
      expect(res.body.data.enrollments).toHaveLength(1);
      expect(res.body.data.enrollments[0].progressPercentage).toBe(50);
    });

    it('denies access (403) to an instructor trying to view enrollments of another instructor course', async () => {
      vi.mocked(prisma.course.findUnique).mockResolvedValueOnce({
        id: 'course-101',
        title: 'Full Stack Web Engineering',
        instructorId: instructor1.id, // Owned by instructor 1
        modules: [],
      } as any);

      // Instructor 2 attempts to access instructor 1's course roster
      const res = await request(app)
        .get('/api/v1/courses/course-101/enrollments')
        .set('Authorization', `Bearer ${inst2Token}`);

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });
  });

  // --------------------------------------------------------------------------
  // 4. Course Announcements Broadcast
  // --------------------------------------------------------------------------
  describe('POST /api/v1/courses/:id/announcements', () => {
    it('allows authoring instructor to broadcast announcement to enrolled learners', async () => {
      // Mock returns course for both controller check and notificationService lookup
      vi.mocked(prisma.course.findUnique).mockResolvedValue({
        id: 'course-101',
        title: 'Full Stack Web Engineering',
        instructorId: instructor1.id,
      } as any);

      vi.mocked(prisma.enrollment.findMany).mockResolvedValueOnce([
        { userId: studentUser.id },
      ] as any);

      const res = await request(app)
        .post('/api/v1/courses/course-101/announcements')
        .set('Authorization', `Bearer ${inst1Token}`)
        .send({
          title: 'Workshop Session Tomorrow at 10 AM',
          content: 'Please ensure you have completed the prerequisite readings for module 2.',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.courseId).toBe('course-101');
      expect(res.body.data.title).toBe('Workshop Session Tomorrow at 10 AM');
      expect(prisma.notification.createMany).toHaveBeenCalled();
    });

    it('denies announcement broadcast from unauthorized instructors (403)', async () => {
      vi.mocked(prisma.course.findUnique).mockResolvedValueOnce({
        id: 'course-101',
        title: 'Full Stack Web Engineering',
        instructorId: instructor1.id, // Owned by Sarah Connor
      } as any);

      const res = await request(app)
        .post('/api/v1/courses/course-101/announcements')
        .set('Authorization', `Bearer ${inst2Token}`) // Attempted by John Smith
        .send({
          title: 'Unauthorized Message',
          content: 'This should be blocked.',
        });

      expect(res.status).toBe(403);
    });

    it('validates required title and content fields (400)', async () => {
      const res = await request(app)
        .post('/api/v1/courses/course-101/announcements')
        .set('Authorization', `Bearer ${inst1Token}`)
        .send({});

      expect(res.status).toBe(400);
    });
  });

  // --------------------------------------------------------------------------
  // 5. Quiz Results & Cross-Instructor Authorization
  // --------------------------------------------------------------------------
  describe('GET /api/v1/instructor/quizzes/:quizId/results', () => {
    it('returns pass rates, average scores, and attempt audit for authorized instructor', async () => {
      vi.mocked(prisma.quiz.findUnique).mockResolvedValueOnce({
        id: 'quiz-101',
        title: 'Full Stack Checkpoint',
        courseId: 'course-101',
        timeLimitMinutes: 30,
        maxAttempts: 3,
        course: { id: 'course-101', title: 'Full Stack Web Engineering', instructorId: instructor1.id },
      } as any);

      vi.mocked(prisma.quizAttempt.findMany).mockResolvedValueOnce([
        {
          id: 'att-101',
          quizId: 'quiz-101',
          studentId: studentUser.id,
          attemptNumber: 1,
          status: AttemptStatus.EVALUATED,
          percentage: 80,
          score: 16,
          maxScore: 20,
          startedAt: new Date(),
          submittedAt: new Date(),
          student: { id: studentUser.id, name: studentUser.name, email: studentUser.email },
          answers: [{ questionId: '22222222-2222-2222-2222-222222222221', awardedMarks: 16, feedback: 'Well done' }],
        },
      ] as any);

      const res = await request(app)
        .get('/api/v1/instructor/quizzes/quiz-101/results')
        .set('Authorization', `Bearer ${inst1Token}`);

      expect(res.status).toBe(200);
      expect(res.body.data.quiz.title).toBe('Full Stack Checkpoint');
      expect(res.body.data.analytics).toMatchObject({
        totalAttempts: 1,
        evaluatedCount: 1,
        averageScore: 80,
        passedCount: 1,
        passRate: 100,
      });
      expect(res.body.data.attempts).toHaveLength(1);
    });

    it('rejects unassigned instructor with 403 Forbidden', async () => {
      vi.mocked(prisma.quiz.findUnique).mockResolvedValueOnce({
        id: 'quiz-101',
        title: 'Full Stack Checkpoint',
        courseId: 'course-101',
        course: { id: 'course-101', title: 'Full Stack Web Engineering', instructorId: instructor1.id },
      } as any);

      const res = await request(app)
        .get('/api/v1/instructor/quizzes/quiz-101/results')
        .set('Authorization', `Bearer ${inst2Token}`);

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN_RESOURCE');
    });
  });

  // --------------------------------------------------------------------------
  // 6. Manual Grading, Qualitative Feedback & Audit Log Persistence
  // --------------------------------------------------------------------------
  describe('PATCH /api/v1/attempts/:attemptId/grade', () => {
    const attemptUuid = '11111111-1111-1111-1111-111111111111';
    const q1Uuid = '22222222-2222-2222-2222-222222222221';
    const q2Uuid = '22222222-2222-2222-2222-222222222222';

    const mockAttempt = {
      id: attemptUuid,
      quizId: 'quiz-101',
      studentId: studentUser.id,
      attemptNumber: 1,
      score: 10,
      maxScore: 20,
      percentage: 50,
      status: AttemptStatus.SUBMITTED,
      startedAt: new Date(),
      submittedAt: new Date(),
      quiz: {
        id: 'quiz-101',
        title: 'Full Stack Checkpoint',
        course: {
          id: 'course-101',
          title: 'Full Stack Web Engineering',
          instructorId: instructor1.id,
        },
        questions: [
          { id: q1Uuid, marks: 10 },
          { id: q2Uuid, marks: 10 },
        ],
      },
      answers: [],
    };

    it('persists manual grade adjustments, qualitative feedback, and audit log', async () => {
      vi.mocked(prisma.quizAttempt.findUnique).mockResolvedValueOnce(mockAttempt as any);

      vi.mocked(prisma.quizAnswer.findMany).mockResolvedValueOnce([
        { attemptId: mockAttempt.id, questionId: q1Uuid, awardedMarks: 10, feedback: 'Thorough answer' },
        { attemptId: mockAttempt.id, questionId: q2Uuid, awardedMarks: 8, feedback: 'Good explanation' },
      ] as any);

      const updatedAttempt = {
        ...mockAttempt,
        status: AttemptStatus.EVALUATED,
        score: 18,
        percentage: 90,
      };

      vi.mocked(prisma.quizAttempt.update).mockResolvedValueOnce(updatedAttempt as any);

      const res = await request(app)
        .patch(`/api/v1/attempts/${mockAttempt.id}/grade`)
        .set('Authorization', `Bearer ${inst1Token}`)
        .send({
          grades: [
            { questionId: q1Uuid, awardedMarks: 10, feedback: 'Thorough answer' },
            { questionId: q2Uuid, awardedMarks: 8, feedback: 'Good explanation' },
          ],
          overallFeedback: 'Excellent improvement on your short answer responses!',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.attempt.score).toBe(18);
      expect(res.body.data.attempt.percentage).toBe(90);

      // Verifies audit log was created with GRADE_ASSESSMENT_ATTEMPT
      expect(prisma.auditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            actorId: instructor1.id,
            action: 'GRADE_ASSESSMENT_ATTEMPT',
            entityType: 'QuizAttempt',
            entityId: mockAttempt.id,
          }),
        })
      );

      // Verifies student received review notification
      expect(prisma.notification.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            recipientId: studentUser.id,
            type: 'QUIZ',
          }),
        })
      );
    });

    it('denies unassigned instructor from grading attempt (403)', async () => {
      vi.mocked(prisma.quizAttempt.findUnique).mockResolvedValueOnce(mockAttempt as any);

      const res = await request(app)
        .patch(`/api/v1/attempts/${mockAttempt.id}/grade`)
        .set('Authorization', `Bearer ${inst2Token}`) // Instructor 2
        .send({
          grades: [{ questionId: q1Uuid, awardedMarks: 8 }],
        });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN_RESOURCE');
    });

    it('rejects awarded marks that exceed question maximum marks (400)', async () => {
      vi.mocked(prisma.quizAttempt.findUnique).mockResolvedValueOnce(mockAttempt as any);

      const res = await request(app)
        .patch(`/api/v1/attempts/${mockAttempt.id}/grade`)
        .set('Authorization', `Bearer ${inst1Token}`)
        .send({
          grades: [{ questionId: q1Uuid, awardedMarks: 15 }], // Max is 10
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('AWARDED_MARKS_EXCEEDS_MAX');
    });
  });

  // --------------------------------------------------------------------------
  // 7. Canonical and Alias Attempt Inspection Endpoints
  // --------------------------------------------------------------------------
  describe('Attempt Inspection Endpoints', () => {
    const inspectAttemptUuid = '33333333-3333-3333-3333-333333333333';
    const inspectQuestionUuid = '44444444-4444-4444-4444-444444444444';

    const mockAttemptDetail = {
      id: inspectAttemptUuid,
      quizId: 'quiz-101',
      studentId: studentUser.id,
      attemptNumber: 1,
      status: AttemptStatus.EVALUATED,
      score: 18,
      maxScore: 20,
      percentage: 90,
      quiz: {
        id: 'quiz-101',
        title: 'Full Stack Checkpoint',
        course: { id: 'course-101', title: 'Web Eng', instructorId: instructor1.id },
        questions: [{ id: inspectQuestionUuid, questionText: 'What is DOM?', marks: 10, answerConfig: '{"options":["A","B"]}' }],
      },
      answers: [{ questionId: inspectQuestionUuid, submittedAnswer: '"A"', awardedMarks: 10, feedback: 'Correct' }],
      student: { id: studentUser.id, name: studentUser.name, email: studentUser.email },
    };

    it('supports canonical /api/v1/attempts/:attemptId', async () => {
      vi.mocked(prisma.quizAttempt.findUnique).mockResolvedValueOnce(mockAttemptDetail as any);

      const res = await request(app)
        .get(`/api/v1/attempts/${inspectAttemptUuid}`)
        .set('Authorization', `Bearer ${inst1Token}`);

      expect(res.status).toBe(200);
      expect(res.body.data.attempt.id).toBe(inspectAttemptUuid);
    });

    it('supports alias /api/v1/quizzes/attempts/:attemptId', async () => {
      vi.mocked(prisma.quizAttempt.findUnique).mockResolvedValueOnce(mockAttemptDetail as any);

      const res = await request(app)
        .get(`/api/v1/quizzes/attempts/${inspectAttemptUuid}`)
        .set('Authorization', `Bearer ${inst1Token}`);

      expect(res.status).toBe(200);
      expect(res.body.data.attempt.id).toBe(inspectAttemptUuid);
    });
  });
});
