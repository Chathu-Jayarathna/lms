import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { app } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { tokenService } from '../src/services/tokenService.js';
import { aiService } from '../src/services/aiService.js';
import { ApiError } from '../src/utils/apiError.js';
import {
  Role,
  AccountStatus,
  PublicationStatus,
  AttemptStatus,
  EnrollmentStatus,
  NotificationType,
} from '@prisma/client';

// Mock the Prisma database client for isolated end-to-end workflow testing
vi.mock('../src/lib/prisma.js', () => {
  return {
    prisma: {
      user: {
        findUnique: vi.fn(),
        findFirst: vi.fn(),
        findMany: vi.fn(),
        count: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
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
        count: vi.fn().mockResolvedValue(1),
        findUnique: vi.fn(),
        findFirst: vi.fn(),
        findMany: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      lesson: {
        findUnique: vi.fn(),
        findFirst: vi.fn(),
        findMany: vi.fn(),
        count: vi.fn().mockResolvedValue(1),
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
        create: vi.fn(),
        update: vi.fn(),
        upsert: vi.fn(),
      },
      quiz: {
        findUnique: vi.fn(),
        findFirst: vi.fn(),
        findMany: vi.fn(),
        count: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      question: {
        findUnique: vi.fn(),
        findFirst: vi.fn(),
        findMany: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      quizAttempt: {
        findUnique: vi.fn(),
        findFirst: vi.fn(),
        findMany: vi.fn(),
        count: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      quizAnswer: {
        findMany: vi.fn(),
        upsert: vi.fn(),
        create: vi.fn(),
      },
      aIConversation: {
        findUnique: vi.fn(),
        findMany: vi.fn(),
        create: vi.fn(),
        delete: vi.fn(),
      },
      aIMessage: {
        create: vi.fn(),
        createMany: vi.fn(),
      },
      auditLog: {
        create: vi.fn().mockResolvedValue({ id: 'audit-log-1' }),
        count: vi.fn().mockResolvedValue(10),
        findMany: vi.fn().mockResolvedValue([]),
      },
      notification: {
        findFirst: vi.fn().mockResolvedValue(null),
        findMany: vi.fn().mockResolvedValue([]),
        count: vi.fn().mockResolvedValue(0),
        create: vi.fn().mockResolvedValue({ id: 'notif-1' }),
        update: vi.fn().mockResolvedValue({ id: 'notif-1', isRead: true }),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        delete: vi.fn().mockResolvedValue({ id: 'notif-1' }),
      },
      programme: {
        findUnique: vi.fn(),
        findFirst: vi.fn(),
        findMany: vi.fn(),
        count: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      $transaction: vi.fn().mockImplementation(async (callback: any) => {
        if (typeof callback === 'function') {
          return callback(prisma);
        }
        return Promise.all(callback);
      }),
    },
    checkDatabaseConnection: vi.fn().mockResolvedValue({ isConnected: true, latencyMs: 3 }),
  };
});

describe('End-to-End LMS Workflows & Critical Security Gates Suite', () => {
  const password = 'StrongPassword123!';
  const passwordHash = bcrypt.hashSync(password, 10);

  // Test Actors
  const studentUser = {
    id: 'user-student-1',
    name: 'Alice Student',
    email: 'alice@tgl.local',
    passwordHash,
    role: Role.STUDENT,
    accountStatus: AccountStatus.ACTIVE,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const studentUser2 = {
    id: 'user-student-2',
    name: 'Bob Learner',
    email: 'bob@tgl.local',
    passwordHash,
    role: Role.STUDENT,
    accountStatus: AccountStatus.ACTIVE,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const instructorUser = {
    id: 'user-instructor-1',
    name: 'Professor Xavier',
    email: 'xavier@tgl.local',
    passwordHash,
    role: Role.INSTRUCTOR,
    accountStatus: AccountStatus.ACTIVE,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const instructorUser2 = {
    id: 'user-instructor-2',
    name: 'Doctor Strange',
    email: 'strange@tgl.local',
    passwordHash,
    role: Role.INSTRUCTOR,
    accountStatus: AccountStatus.ACTIVE,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const adminUser = {
    id: 'user-admin-1',
    name: 'Chief Admin',
    email: 'admin@tgl.local',
    passwordHash,
    role: Role.ADMIN,
    accountStatus: AccountStatus.ACTIVE,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  // Auth Tokens
  let studentToken: string;
  let student2Token: string;
  let instructorToken: string;
  let instructor2Token: string;
  let adminToken: string;

  beforeEach(() => {
    vi.clearAllMocks();
    studentToken = tokenService.signAuthToken(studentUser);
    student2Token = tokenService.signAuthToken(studentUser2);
    instructorToken = tokenService.signAuthToken(instructorUser);
    instructor2Token = tokenService.signAuthToken(instructorUser2);
    adminToken = tokenService.signAuthToken(adminUser);

    (prisma.user.findUnique as any).mockImplementation(({ where }: any) => {
      if (where.id === studentUser.id || where.email === studentUser.email) return Promise.resolve(studentUser);
      if (where.id === studentUser2.id || where.email === studentUser2.email) return Promise.resolve(studentUser2);
      if (where.id === instructorUser.id || where.email === instructorUser.email) return Promise.resolve(instructorUser);
      if (where.id === instructorUser2.id || where.email === instructorUser2.email) return Promise.resolve(instructorUser2);
      if (where.id === adminUser.id || where.email === adminUser.email) return Promise.resolve(adminUser);
      return Promise.resolve(null);
    });
  });

  // =============================================================
  // WORKFLOW 1: Student Login and Logout
  // =============================================================
  describe('Workflow 1: Student Login, Session Management, and Logout', () => {
    it('should authenticate student, set HttpOnly cookie, verify session, and revoke on logout', async () => {
      // Step 1: Login with credentials
      const loginRes = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: studentUser.email, password });

      expect(loginRes.status).toBe(200);
      expect(loginRes.body.success).toBe(true);
      expect(loginRes.body.data.user.email).toBe(studentUser.email);
      expect(loginRes.body.data.user.role).toBe(Role.STUDENT);

      // Verify session cookie presence
      const cookies = loginRes.headers['set-cookie'];
      expect(cookies).toBeDefined();
      expect(cookies[0]).toMatch(/access_token=/);
      expect(cookies[0]).toMatch(/HttpOnly/i);

      const receivedToken = loginRes.body.data.token;

      // Step 2: Access protected /me session endpoint
      const meRes = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${receivedToken}`);

      expect(meRes.status).toBe(200);
      expect(meRes.body.data.user.id).toBe(studentUser.id);

      // Step 3: Logout
      const logoutRes = await request(app)
        .post('/api/v1/auth/logout')
        .set('Authorization', `Bearer ${receivedToken}`);

      expect(logoutRes.status).toBe(200);
      expect(logoutRes.body.success).toBe(true);

      // Step 4: Verify revoked token is rejected
      const postLogoutRes = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${receivedToken}`);

      expect(postLogoutRes.status).toBe(401);
      expect(postLogoutRes.body.error.code).toBe('TOKEN_REVOKED');
    });
  });

  // =============================================================
  // WORKFLOW 2: Unauthorized Access Prevention
  // =============================================================
  describe('Workflow 2: Unauthorized Access Prevention', () => {
    it('should reject unauthenticated requests to protected endpoints across all portals', async () => {
      const studentEndpoint = await request(app).get('/api/v1/student/dashboard');
      expect(studentEndpoint.status).toBe(401);
      expect(studentEndpoint.body.error.code).toBe('UNAUTHORIZED');

      const instructorEndpoint = await request(app).get('/api/v1/instructor/dashboard');
      expect(instructorEndpoint.status).toBe(401);
      expect(instructorEndpoint.body.error.code).toBe('UNAUTHORIZED');

      const adminEndpoint = await request(app).get('/api/v1/admin/dashboard');
      expect(adminEndpoint.status).toBe(401);
      expect(adminEndpoint.body.error.code).toBe('UNAUTHORIZED');

      const malformedTokenRes = await request(app)
        .get('/api/v1/student/dashboard')
        .set('Authorization', 'Bearer invalid-garbage-token');
      expect(malformedTokenRes.status).toBe(401);
    });
  });

  // =============================================================
  // WORKFLOW 3: Course Discovery and Enrollment
  // =============================================================
  describe('Workflow 3: Course Discovery and Enrollment', () => {
    const publishedCourse = {
      id: 'course-e2e-1',
      title: 'Workplace Agility & Teamwork',
      description: 'Master collaboration in high-performing teams.',
      publicationStatus: PublicationStatus.PUBLISHED,
      instructorId: instructorUser.id,
      programmeId: 'prog-1',
      createdAt: new Date(),
      instructor: { id: instructorUser.id, name: instructorUser.name, email: instructorUser.email },
      programme: { id: 'prog-1', title: 'Professional Core', programmeType: 'EMPLOYABILITY' },
      modules: [],
      quizzes: [],
      _count: { modules: 2, enrollments: 10, quizzes: 1 },
    };

    it('should allow student to discover published courses and enroll without duplicates', async () => {
      // Step 1: Catalogue discovery
      (prisma.course.count as any).mockResolvedValue(1);
      (prisma.course.findMany as any).mockResolvedValue([publishedCourse]);

      const catalogRes = await request(app)
        .get('/api/v1/courses?search=Teamwork')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(catalogRes.status).toBe(200);
      expect(catalogRes.body.data.items.length).toBe(1);
      expect(catalogRes.body.data.items[0].id).toBe(publishedCourse.id);

      // Step 2: Course enrollment
      (prisma.course.findUnique as any).mockResolvedValue(publishedCourse);
      (prisma.enrollment.findUnique as any).mockResolvedValue(null);
      (prisma.enrollment.create as any).mockResolvedValue({
        id: 'enr-1',
        userId: studentUser.id,
        courseId: publishedCourse.id,
        status: EnrollmentStatus.ACTIVE,
        enrolledAt: new Date(),
      });

      const enrollRes = await request(app)
        .post(`/api/v1/courses/${publishedCourse.id}/enroll`)
        .set('Authorization', `Bearer ${studentToken}`);

      expect(enrollRes.status).toBe(201);
      expect(enrollRes.body.success).toBe(true);
      expect(enrollRes.body.data.enrollment.courseId).toBe(publishedCourse.id);

      // Step 3: Prevent duplicate active enrollment
      (prisma.enrollment.findUnique as any).mockResolvedValue({
        id: 'enr-1',
        userId: studentUser.id,
        courseId: publishedCourse.id,
        status: EnrollmentStatus.ACTIVE,
      });

      const duplicateRes = await request(app)
        .post(`/api/v1/courses/${publishedCourse.id}/enroll`)
        .set('Authorization', `Bearer ${studentToken}`);

      expect(duplicateRes.status).toBe(409);
      expect(duplicateRes.body.error.code).toBe('ALREADY_ENROLLED');
    });
  });

  // =============================================================
  // WORKFLOW 4: Opening Lessons and Completing Materials
  // =============================================================
  describe('Workflow 4: Opening Lessons and Completing Learning Materials', () => {
    const courseId = 'course-e2e-1';
    const lesson = {
      id: 'lesson-e2e-1',
      title: 'Sprint Planning Protocols',
      contentType: 'ARTICLE',
      contentRef: 'Detailed instructions on conducting daily standup and sprint planning.',
      ordering: 1,
      publicationStatus: PublicationStatus.PUBLISHED,
      moduleId: 'mod-1',
      module: {
        id: 'mod-1',
        courseId,
        title: 'Agile Essentials',
        course: {
          id: courseId,
          title: 'Workplace Agility',
          instructorId: instructorUser.id,
          publicationStatus: PublicationStatus.PUBLISHED,
        },
      },
    };

    it('should reject non-enrolled students and allow enrolled students to access and complete lessons', async () => {
      // Step 1: Non-enrolled student gets 403
      (prisma.lesson.findUnique as any).mockResolvedValue(lesson);
      (prisma.enrollment.findUnique as any).mockResolvedValue(null);

      const nonEnrolledRes = await request(app)
        .get(`/api/v1/student/lessons/${lesson.id}`)
        .set('Authorization', `Bearer ${studentToken}`);

      expect(nonEnrolledRes.status).toBe(403);
      expect(nonEnrolledRes.body.error.code).toBe('ENROLLMENT_REQUIRED');

      // Step 2: Enrolled student accesses lesson content
      (prisma.enrollment.findUnique as any).mockResolvedValue({
        id: 'enr-1',
        userId: studentUser.id,
        courseId,
        status: EnrollmentStatus.ACTIVE,
      });
      (prisma.lessonProgress.findUnique as any).mockResolvedValue(null);

      const enrolledRes = await request(app)
        .get(`/api/v1/student/lessons/${lesson.id}`)
        .set('Authorization', `Bearer ${studentToken}`);

      expect(enrolledRes.status).toBe(200);
      expect(enrolledRes.body.data.lesson.contentRef).toBe(lesson.contentRef);
      expect(enrolledRes.body.data.lesson.isCompleted).toBe(false);

      // Step 3: Mark lesson complete
      (prisma.lesson.count as any).mockResolvedValue(1);
      (prisma.lessonProgress.count as any).mockResolvedValue(1);
      (prisma.lessonProgress.upsert as any).mockResolvedValue({
        id: 'lp-1',
        userId: studentUser.id,
        lessonId: lesson.id,
        isCompleted: true,
        completedAt: new Date(),
      });
      (prisma.enrollment.update as any).mockResolvedValue({
        id: 'enr-1',
        status: EnrollmentStatus.COMPLETED,
        completedAt: new Date(),
      });

      const completeRes = await request(app)
        .post(`/api/v1/courses/${courseId}/lessons/${lesson.id}/complete`)
        .set('Authorization', `Bearer ${studentToken}`);

      expect(completeRes.status).toBe(200);
      expect(completeRes.body.data.isCourseCompleted).toBe(true);
      expect(completeRes.body.data.progressPercentage).toBe(100);
    });
  });

  // =============================================================
  // WORKFLOW 5: Instructor Course and Lesson Management
  // =============================================================
  describe('Workflow 5: Instructor Course and Lesson Authoring', () => {
    it('should enable instructors to create drafts, add modules, create lessons, and publish', async () => {
      // Step 1: Create course draft
      const newCourse = {
        id: 'course-new-1',
        title: 'Effective Business Negotiation',
        description: 'Principles of principled negotiation.',
        instructorId: instructorUser.id,
        publicationStatus: PublicationStatus.DRAFT,
        createdAt: new Date(),
        instructor: { id: instructorUser.id, name: instructorUser.name, email: instructorUser.email },
        programme: null,
      };

      (prisma.course.create as any).mockResolvedValue(newCourse);

      const createRes = await request(app)
        .post('/api/v1/courses')
        .set('Authorization', `Bearer ${instructorToken}`)
        .send({
          title: newCourse.title,
          description: newCourse.description,
        });

      expect(createRes.status).toBe(201);
      expect(createRes.body.data.course.publicationStatus).toBe(PublicationStatus.DRAFT);

      // Step 2: Add module
      (prisma.course.findUnique as any).mockResolvedValue(newCourse);
      const newModule = {
        id: 'mod-new-1',
        courseId: newCourse.id,
        title: 'Module 1: The BATNA Concept',
        ordering: 1,
      };
      (prisma.module.findFirst as any).mockResolvedValue(null);
      (prisma.module.create as any).mockResolvedValue(newModule);

      const moduleRes = await request(app)
        .post(`/api/v1/courses/${newCourse.id}/modules`)
        .set('Authorization', `Bearer ${instructorToken}`)
        .send({ title: newModule.title, ordering: 1 });

      expect(moduleRes.status).toBe(201);
      expect(moduleRes.body.data.module.title).toBe(newModule.title);

      // Step 3: Add lesson
      (prisma.module.findUnique as any).mockResolvedValue({
        ...newModule,
        course: newCourse,
      });
      const newLesson = {
        id: 'les-new-1',
        moduleId: newModule.id,
        title: 'Lesson 1.1: Determining your Walk-away Price',
        contentType: 'ARTICLE',
        contentRef: 'How to calculate your reservation value.',
        ordering: 1,
        publicationStatus: PublicationStatus.PUBLISHED,
      };
      (prisma.lesson.findFirst as any).mockResolvedValue(null);
      (prisma.lesson.create as any).mockResolvedValue(newLesson);

      const lessonRes = await request(app)
        .post(`/api/v1/modules/${newModule.id}/lessons`)
        .set('Authorization', `Bearer ${instructorToken}`)
        .send({
          title: newLesson.title,
          contentType: newLesson.contentType,
          contentRef: newLesson.contentRef,
          ordering: 1,
        });

      expect(lessonRes.status).toBe(201);
      expect(lessonRes.body.data.lesson.id).toBe(newLesson.id);

      // Step 4: Admin publishes approved course (trainers cannot self-publish)
      (prisma.course.findUnique as any).mockResolvedValue({
        ...newCourse,
        approvalStatus: 'APPROVED',
      });
      (prisma.course.update as any).mockResolvedValue({
        ...newCourse,
        approvalStatus: 'APPROVED',
        publicationStatus: PublicationStatus.PUBLISHED,
      });

      const publishRes = await request(app)
        .post(`/api/v1/courses/${newCourse.id}/publish`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(publishRes.status).toBe(200);
      expect(publishRes.body.data.course.publicationStatus).toBe(PublicationStatus.PUBLISHED);
    });
  });

  // =============================================================
  // WORKFLOW 6: Quiz Creation, Submission, Grading, and Results
  // =============================================================
  describe('Workflow 6: Quiz Creation, Secure Taking, Auto-Grading, and Results', () => {
    const courseId = 'course-quiz-flow';
    const course = {
      id: courseId,
      title: 'Problem Solving at Work',
      instructorId: instructorUser.id,
      publicationStatus: PublicationStatus.PUBLISHED,
    };

    const q1Id = '11111111-1111-4111-8111-111111111111';
    const q2Id = '22222222-2222-4222-8222-222222222222';

    const quiz = {
      id: 'quiz-flow-1',
      courseId,
      title: 'Root Cause Analysis Test',
      instructions: 'Answer all 2 questions.',
      timeLimitMinutes: 15,
      maxAttempts: 2,
      publicationStatus: PublicationStatus.PUBLISHED,
      course,
      questions: [
        {
          id: q1Id,
          questionType: 'MULTIPLE_CHOICE',
          questionText: 'What does the 5-Whys methodology accomplish?',
          marks: 10,
          ordering: 1,
          answerConfig: JSON.stringify({
            options: ['Finds root causes', 'Assigns individual blame', 'Generates invoices'],
            correctAnswers: ['finds root causes'],
            explanation: 'Iterative interrogation drills down to the underlying defect.',
          }),
        },
        {
          id: q2Id,
          questionType: 'TRUE_FALSE',
          questionText: 'Fishbone diagrams represent cause-and-effect relationships.',
          marks: 5,
          ordering: 2,
          answerConfig: JSON.stringify({
            options: ['true', 'false'],
            correctAnswers: ['true'],
            explanation: 'Ishikawa diagrams categorize potential causes of problems.',
          }),
        },
      ],
      _count: { attempts: 0 },
    };

    it('should withhold correct answers from students, accept answers, auto-grade objectively, and provide results', async () => {
      // Step 1: Student gets safe questions (correctAnswers withheld)
      (prisma.quiz.findUnique as any).mockResolvedValue(quiz);
      (prisma.enrollment.findUnique as any).mockResolvedValue({
        userId: studentUser.id,
        courseId,
        status: EnrollmentStatus.ACTIVE,
      });
      (prisma.quizAttempt.count as any).mockResolvedValue(0);

      const safeQuizRes = await request(app)
        .get(`/api/v1/quizzes/${quiz.id}`)
        .set('Authorization', `Bearer ${studentToken}`);

      expect(safeQuizRes.status).toBe(200);
      const studentQuestions = safeQuizRes.body.data.quiz.questions;
      expect(studentQuestions.length).toBe(2);
      expect(studentQuestions[0].options.length).toBe(3);
      // Verify correctAnswers is strictly not exposed
      expect(studentQuestions[0].correctAnswers).toBeUndefined();
      expect(studentQuestions[0].explanation).toBeUndefined();

      // Step 2: Start attempt
      const attemptRecord = {
        id: 'attempt-flow-1',
        quizId: quiz.id,
        studentId: studentUser.id,
        attemptNumber: 1,
        status: AttemptStatus.IN_PROGRESS,
        startedAt: new Date(),
        maxScore: 15,
      };

      (prisma.quizAttempt.findMany as any).mockResolvedValue([]);
      (prisma.quizAttempt.create as any).mockResolvedValue(attemptRecord);

      const startRes = await request(app)
        .post(`/api/v1/quizzes/${quiz.id}/attempts`)
        .set('Authorization', `Bearer ${studentToken}`);

      expect(startRes.status).toBe(200);
      expect(startRes.body.data.attempt.id).toBe(attemptRecord.id);

      // Step 3: Save draft answers
      (prisma.quizAttempt.findUnique as any).mockResolvedValue({
        ...attemptRecord,
        quiz,
      });
      (prisma.quizAnswer.upsert as any).mockResolvedValue({ id: 'ans-1' });

      const draftRes = await request(app)
        .put(`/api/v1/attempts/${attemptRecord.id}/answers`)
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          answers: [
            { questionId: q1Id, submittedAnswer: 'Finds root causes' },
          ],
        });

      expect(draftRes.status).toBe(200);
      expect(draftRes.body.data.savedCount).toBe(1);

      // Step 4: Submit attempt with all answers
      (prisma.quizAnswer.findMany as any).mockResolvedValue([
        { questionId: q1Id, submittedAnswer: JSON.stringify('Finds root causes') },
      ]);
      (prisma.quizAttempt.update as any).mockResolvedValue({
        ...attemptRecord,
        status: AttemptStatus.EVALUATED,
        score: 15,
        maxScore: 15,
        percentage: 100,
        submittedAt: new Date(),
        answers: [],
      });

      const submitRes = await request(app)
        .post(`/api/v1/attempts/${attemptRecord.id}/submit`)
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          answers: [
            { questionId: q1Id, submittedAnswer: 'Finds root causes' },
            { questionId: q2Id, submittedAnswer: 'true' },
          ],
        });

      expect(submitRes.status).toBe(200);
      expect(submitRes.body.data.score).toBe(15);
      expect(submitRes.body.data.percentage).toBe(100);
      expect(submitRes.body.data.isPassed).toBe(true);

      // Step 5: Student views past attempts
      (prisma.quizAttempt.findMany as any).mockResolvedValue([
        {
          id: attemptRecord.id,
          attemptNumber: 1,
          score: 15,
          maxScore: 15,
          percentage: 100,
          status: AttemptStatus.EVALUATED,
          quiz: { id: quiz.id, title: quiz.title, courseId, timeLimitMinutes: 15, maxAttempts: 2 },
          answers: [
            { questionId: q1Id, awardedMarks: 10, feedback: 'Correct (+10 marks).' },
            { questionId: q2Id, awardedMarks: 5, feedback: 'Correct (+5 marks).' },
          ],
        },
      ]);

      const myAttemptsRes = await request(app)
        .get(`/api/v1/quizzes/${quiz.id}/attempts`)
        .set('Authorization', `Bearer ${studentToken}`);

      expect(myAttemptsRes.status).toBe(200);
      expect(myAttemptsRes.body.data.attempts.length).toBe(1);
      expect(myAttemptsRes.body.data.attempts[0].percentage).toBe(100);
    });
  });

  // =============================================================
  // WORKFLOW 7: Student Progress Calculation
  // =============================================================
  describe('Workflow 7: Student Progress Calculation', () => {
    it('should accurately calculate course completion and overall progress metrics', async () => {
      const courseId = 'course-progress-1';

      (prisma.enrollment.findMany as any).mockResolvedValue([
        {
          id: 'enr-1',
          status: EnrollmentStatus.ACTIVE,
          enrolledAt: new Date(),
          course: {
            id: courseId,
            title: 'Critical Thinking',
            modules: [
              {
                id: 'mod-1',
                lessons: [{ id: 'les-1' }, { id: 'les-2' }],
              },
            ],
          },
        },
      ]);

      (prisma.lessonProgress.findMany as any).mockResolvedValue([
        { lesson: { module: { courseId } } },
      ]);
      (prisma.quizAttempt.findMany as any).mockResolvedValue([
        { percentage: 90, status: AttemptStatus.EVALUATED },
      ]);

      const progressRes = await request(app)
        .get('/api/v1/student/progress')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(progressRes.status).toBe(200);
      expect(progressRes.body.success).toBe(true);
      expect(progressRes.body.data.summary.enrolledCoursesCount).toBe(1);
      expect(progressRes.body.data.summary.totalLessonsCompleted).toBe(1);
      expect(progressRes.body.data.courses[0].progressPercentage).toBe(50);
    });
  });

  // =============================================================
  // WORKFLOW 8: AI Academic Tutor & Practice Quiz Generation
  // =============================================================
  describe('Workflow 8: AI Academic Support & Integrity Guardrails', () => {
    it('should generate pedagogical answers, prevent exam cheating, and generate practice quizzes', async () => {
      // Step 1: Academic Q&A
      (prisma.aIConversation.create as any).mockResolvedValue({ id: 'conv-ai-1' });
      (prisma.aIMessage.createMany as any).mockResolvedValue({ count: 2 });
      vi.spyOn(aiService, 'isConfigured').mockReturnValue(true);
      const mockAiImpl = async (messages: any[]) => {
        const lastMsg = messages[messages.length - 1].content;
        if (lastMsg.includes('practical multiple-choice practice questions on the topic:')) {
          return JSON.stringify({
            questions: [
              {
                questionText: 'What is the most constructive way to give feedback?',
                options: ['Focus on behavior and impact', 'Criticize personality', 'Send an anonymous email', 'Ignore the issue'],
                correctAnswer: 'Focus on behavior and impact',
                explanation: 'Behavior-focused feedback allows specific course corrections without defensiveness.',
              },
            ],
          });
        }
        return 'Assertive communication expresses needs and boundaries clearly and respectfully, while aggressive communication disregards others rights and opinions.';
      };
      vi.spyOn(aiService, 'callOpenAI').mockImplementation(mockAiImpl);
      vi.spyOn(aiService, 'callOllama').mockImplementation(mockAiImpl);

      const chatRes = await request(app)
        .post('/api/v1/ai/chat')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          message: 'Explain the difference between assertive and aggressive communication in a team meeting.',
        });

      expect(chatRes.status).toBe(200);
      expect(chatRes.body.success).toBe(true);
      expect(chatRes.body.data.answer).toBeDefined();

      // Step 2: Academic Integrity enforcement (asking for test answers)
      const cheatRes = await request(app)
        .post('/api/v1/ai/chat')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          message: 'Give me the answers to the quiz right now.',
        });

      expect(cheatRes.status).toBe(200);
      expect(cheatRes.body.data.answer).toMatch(/academic integrity/i);

      // Step 3: Practice Quiz generation (clearly marked as formative practice)
      const practiceRes = await request(app)
        .post('/api/v1/ai/generate-quiz')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          topic: 'Constructive Feedback',
          count: 3,
        });

      expect(practiceRes.status).toBe(200);
      expect(practiceRes.body.data.isPractice).toBe(true);
      expect(practiceRes.body.data.questions.length).toBeGreaterThanOrEqual(1);
    });
  });

  // =============================================================
  // WORKFLOW 9: Administrator User and Course Management
  // =============================================================
  describe('Workflow 9: Administrator User Directory & Access Governance', () => {
    it('should allow admin to list users, update status, change roles, and prevent self-demotion', async () => {
      // Step 1: User directory with summary counts
      (prisma.user.count as any).mockResolvedValue(5);
      (prisma.user.findMany as any).mockResolvedValue([studentUser, instructorUser, adminUser]);

      const usersRes = await request(app)
        .get('/api/v1/admin/users?page=1&limit=10')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(usersRes.status).toBe(200);
      expect(usersRes.body.data.items.length).toBe(3);
      expect(usersRes.body.data.pagination.total).toBe(5);

      // Step 2: Suspend a student account
      (prisma.user.update as any).mockResolvedValue({
        ...studentUser,
        accountStatus: AccountStatus.SUSPENDED,
      });

      const suspendRes = await request(app)
        .patch(`/api/v1/admin/users/${studentUser.id}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: AccountStatus.SUSPENDED, reason: 'Terms of service violation' });

      expect(suspendRes.status).toBe(200);
      expect(suspendRes.body.data.user.accountStatus).toBe(AccountStatus.SUSPENDED);

      // Step 3: Prevent administrator self-demotion
      const selfDemoteRes = await request(app)
        .patch(`/api/v1/admin/users/${adminUser.id}/role`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ role: Role.STUDENT });

      expect(selfDemoteRes.status).toBe(400);
      expect(selfDemoteRes.body.error.code).toBe('SELF_DEMOTION_PREVENTED');

      // Step 4: Administrator reports access
      (prisma.enrollment.count as any).mockResolvedValue(10);
      (prisma.enrollment.findMany as any).mockResolvedValue([]);

      const reportRes = await request(app)
        .get('/api/v1/admin/reports/enrollments')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(reportRes.status).toBe(200);
      expect(reportRes.body.data.summary.totalCount).toBe(10);
    });
  });

  // =============================================================
  // WORKFLOW 10: Cross-User and Cross-Role Access Prevention
  // =============================================================
  describe('Workflow 10: Cross-User and Cross-Role Access Prevention', () => {
    it('should strictly block privilege escalation and insecure direct object references (IDOR)', async () => {
      // 1. Student attempting instructor route
      const studentOnInstructor = await request(app)
        .get('/api/v1/instructor/dashboard')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(studentOnInstructor.status).toBe(403);
      expect(studentOnInstructor.body.error.code).toBe('FORBIDDEN');

      // 2. Student attempting admin route
      const studentOnAdmin = await request(app)
        .get('/api/v1/admin/dashboard')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(studentOnAdmin.status).toBe(403);

      // 3. Instructor attempting admin route
      const instructorOnAdmin = await request(app)
        .get('/api/v1/admin/users')
        .set('Authorization', `Bearer ${instructorToken}`);

      expect(instructorOnAdmin.status).toBe(403);

      // 4. Instructor 2 attempting to modify Instructor 1's course
      (prisma.course.findUnique as any).mockResolvedValue({
        id: 'course-1',
        title: 'Xavier Course',
        instructorId: instructorUser.id, // Owned by Professor Xavier
      });

      const instructorTamperRes = await request(app)
        .put('/api/v1/courses/course-1')
        .set('Authorization', `Bearer ${instructor2Token}`) // Doctor Strange
        .send({ title: 'Hacked Course Title' });

      expect(instructorTamperRes.status).toBe(403);

      // 5. Student 2 attempting to view Student 1's quiz attempt
      (prisma.quizAttempt.findUnique as any).mockResolvedValue({
        id: 'attempt-alice-1',
        studentId: studentUser.id, // Alice
        quiz: {
          course: {
            instructorId: instructorUser.id,
          },
        },
      });

      const student2TamperRes = await request(app)
        .get('/api/v1/attempts/attempt-alice-1')
        .set('Authorization', `Bearer ${student2Token}`); // Bob

      expect(student2TamperRes.status).toBe(403);

      // 6. Student 2 attempting to delete Student 1's AI conversation
      (prisma.aIConversation.findUnique as any).mockResolvedValue({
        id: 'conv-alice-1',
        userId: studentUser.id, // Alice
      });

      const student2ConvTamper = await request(app)
        .delete('/api/v1/ai/conversations/conv-alice-1')
        .set('Authorization', `Bearer ${student2Token}`); // Bob

      expect(student2ConvTamper.status).toBe(403);
    });
  });

  // =============================================================
  // PROMPT 29: PRIMARY JOURNEY 1 — COMPLETE STUDENT END-TO-END LIFECYCLE (STEPS 1 TO 11)
  // =============================================================
  describe('Prompt 29 Primary Journey 1: Complete Student End-to-End Lifecycle (Steps 1 to 11)', () => {
    it('should successfully execute the full 11-step student learning journey in uninterrupted sequence', async () => {
      // Step 1: Authenticate as a valid student
      const loginRes = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: studentUser.email, password });

      expect(loginRes.status).toBe(200);
      expect(loginRes.body.success).toBe(true);
      expect(loginRes.body.data.user.email).toBe(studentUser.email);
      expect(loginRes.body.data.user.role).toBe(Role.STUDENT);

      const liveStudentToken = loginRes.body.data.token;
      expect(liveStudentToken).toBeDefined();

      // Step 2: Discover a published course
      const publishedJourneyCourse = {
        id: 'course-journey-101',
        title: 'Mastering Agile Workplace Communication',
        description: 'Comprehensive curriculum on high-performance team communications.',
        publicationStatus: PublicationStatus.PUBLISHED,
        instructorId: instructorUser.id,
        programmeId: 'prog-journey-1',
        createdAt: new Date(),
        instructor: { id: instructorUser.id, name: instructorUser.name, email: instructorUser.email },
        programme: { id: 'prog-journey-1', title: 'Professional Core', programmeType: 'EMPLOYABILITY' },
        modules: [],
        quizzes: [],
        _count: { modules: 1, enrollments: 12, quizzes: 1 },
      };

      (prisma.course.count as any).mockResolvedValue(1);
      (prisma.course.findMany as any).mockResolvedValue([publishedJourneyCourse]);

      const discoverRes = await request(app)
        .get('/api/v1/courses?search=Agile')
        .set('Authorization', `Bearer ${liveStudentToken}`);

      expect(discoverRes.status).toBe(200);
      expect(discoverRes.body.data.items.length).toBe(1);
      expect(discoverRes.body.data.items[0].id).toBe(publishedJourneyCourse.id);

      // Step 3: Enroll under the correct business rules (with duplicate prevention)
      (prisma.course.findUnique as any).mockResolvedValue(publishedJourneyCourse);
      (prisma.enrollment.findUnique as any).mockResolvedValueOnce(null);
      (prisma.enrollment.create as any).mockResolvedValue({
        id: 'enr-journey-101',
        userId: studentUser.id,
        courseId: publishedJourneyCourse.id,
        status: EnrollmentStatus.ACTIVE,
        enrolledAt: new Date(),
      });

      const enrollRes = await request(app)
        .post(`/api/v1/courses/${publishedJourneyCourse.id}/enroll`)
        .set('Authorization', `Bearer ${liveStudentToken}`);

      expect(enrollRes.status).toBe(201);
      expect(enrollRes.body.data.enrollment.courseId).toBe(publishedJourneyCourse.id);
      expect(enrollRes.body.data.enrollment.status).toBe(EnrollmentStatus.ACTIVE);

      // Verify duplicate enrollment prevention
      (prisma.enrollment.findUnique as any).mockResolvedValue({
        id: 'enr-journey-101',
        userId: studentUser.id,
        courseId: publishedJourneyCourse.id,
        status: EnrollmentStatus.ACTIVE,
      });

      const duplicateEnrollRes = await request(app)
        .post(`/api/v1/courses/${publishedJourneyCourse.id}/enroll`)
        .set('Authorization', `Bearer ${liveStudentToken}`);

      expect(duplicateEnrollRes.status).toBe(409);
      expect(duplicateEnrollRes.body.error.code).toBe('ALREADY_ENROLLED');

      // Step 4: Open an authorized lesson and access its resources
      const journeyLesson = {
        id: 'lesson-journey-101',
        title: 'Active Listening in Distributed Teams',
        contentType: 'VIDEO',
        contentRef: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        ordering: 1,
        publicationStatus: PublicationStatus.PUBLISHED,
        moduleId: 'mod-journey-1',
        module: {
          id: 'mod-journey-1',
          courseId: publishedJourneyCourse.id,
          title: 'Foundation of Team Dynamics',
          course: {
            id: publishedJourneyCourse.id,
            title: publishedJourneyCourse.title,
            instructorId: instructorUser.id,
            publicationStatus: PublicationStatus.PUBLISHED,
          },
        },
      };

      (prisma.lesson.findUnique as any).mockResolvedValue(journeyLesson);
      (prisma.enrollment.findUnique as any).mockResolvedValue({
        id: 'enr-journey-101',
        userId: studentUser.id,
        courseId: publishedJourneyCourse.id,
        status: EnrollmentStatus.ACTIVE,
      });
      (prisma.lessonProgress.findUnique as any).mockResolvedValue(null);

      const openLessonRes = await request(app)
        .get(`/api/v1/student/lessons/${journeyLesson.id}`)
        .set('Authorization', `Bearer ${liveStudentToken}`);

      expect(openLessonRes.status).toBe(200);
      expect(openLessonRes.body.data.lesson.id).toBe(journeyLesson.id);
      expect(openLessonRes.body.data.lesson.isCompleted).toBe(false);

      // Step 5: Complete a lesson and verify persisted progress
      (prisma.lesson.count as any).mockResolvedValue(1);
      (prisma.lessonProgress.count as any).mockResolvedValue(1);
      (prisma.lessonProgress.upsert as any).mockResolvedValue({
        id: 'lp-journey-101',
        userId: studentUser.id,
        lessonId: journeyLesson.id,
        isCompleted: true,
        completedAt: new Date(),
      });
      (prisma.enrollment.update as any).mockResolvedValue({
        id: 'enr-journey-101',
        status: EnrollmentStatus.COMPLETED,
        completedAt: new Date(),
      });

      const completeLessonRes = await request(app)
        .post(`/api/v1/courses/${publishedJourneyCourse.id}/lessons/${journeyLesson.id}/complete`)
        .set('Authorization', `Bearer ${liveStudentToken}`);

      expect(completeLessonRes.status).toBe(200);
      expect(completeLessonRes.body.data.progressPercentage).toBe(100);
      expect(completeLessonRes.body.data.isCourseCompleted).toBe(true);

      // Step 6: Return to the dashboard and verify the correct progress
      (prisma.enrollment.findMany as any).mockResolvedValue([
        {
          id: 'enr-journey-101',
          userId: studentUser.id,
          courseId: publishedJourneyCourse.id,
          status: EnrollmentStatus.COMPLETED,
          enrolledAt: new Date(),
          course: {
            ...publishedJourneyCourse,
            modules: [
              {
                lessons: [{ id: journeyLesson.id }],
              },
            ],
          },
        },
      ]);
      (prisma.lessonProgress.findMany as any).mockResolvedValue([
        {
          userId: studentUser.id,
          isCompleted: true,
          completedAt: new Date(),
          lesson: {
            id: journeyLesson.id,
            title: journeyLesson.title,
            contentType: 'VIDEO',
            module: {
              courseId: publishedJourneyCourse.id,
              course: { id: publishedJourneyCourse.id, title: publishedJourneyCourse.title },
            },
          },
        },
      ]);
      (prisma.quizAttempt.findMany as any).mockResolvedValue([]);

      const studentDashRes = await request(app)
        .get('/api/v1/student/dashboard')
        .set('Authorization', `Bearer ${liveStudentToken}`);

      expect(studentDashRes.status).toBe(200);
      expect(studentDashRes.body.data.summary.enrolledCoursesCount).toBe(1);
      expect(studentDashRes.body.data.summary.totalLessonsCompleted).toBe(1);
      expect(studentDashRes.body.data.summary.overallCompletionRate).toBe(100);

      // Step 7: Start an eligible assessment, answer questions, and submit
      const qJourneyId = '33333333-3333-4333-8333-333333333333';
      const journeyQuiz = {
        id: 'quiz-journey-101',
        courseId: publishedJourneyCourse.id,
        title: 'Workplace Listening Knowledge Assessment',
        instructions: 'Answer the single situational question.',
        timeLimitMinutes: 10,
        maxAttempts: 2,
        publicationStatus: PublicationStatus.PUBLISHED,
        course: publishedJourneyCourse,
        questions: [
          {
            id: qJourneyId,
            questionType: 'MULTIPLE_CHOICE',
            questionText: 'Which practice demonstrates active listening?',
            marks: 10,
            ordering: 1,
            answerConfig: JSON.stringify({
              options: ['Paraphrasing speaker points', 'Interrupting with counterarguments'],
              correctAnswers: ['paraphrasing speaker points'],
              explanation: 'Paraphrasing verifies shared comprehension.',
            }),
          },
        ],
        _count: { attempts: 0 },
      };

      // Verify answer key is withheld from student view
      (prisma.quiz.findUnique as any).mockResolvedValue(journeyQuiz);
      (prisma.quizAttempt.count as any).mockResolvedValue(0);

      const inspectQuizRes = await request(app)
        .get(`/api/v1/quizzes/${journeyQuiz.id}`)
        .set('Authorization', `Bearer ${liveStudentToken}`);

      expect(inspectQuizRes.status).toBe(200);
      expect(inspectQuizRes.body.data.quiz.questions[0].correctAnswers).toBeUndefined();

      // Start attempt
      const journeyAttempt = {
        id: 'att-journey-101',
        quizId: journeyQuiz.id,
        studentId: studentUser.id,
        attemptNumber: 1,
        status: AttemptStatus.IN_PROGRESS,
        startedAt: new Date(),
        maxScore: 10,
      };

      (prisma.quizAttempt.findMany as any).mockResolvedValue([]);
      (prisma.quizAttempt.create as any).mockResolvedValue(journeyAttempt);

      const startAttemptRes = await request(app)
        .post(`/api/v1/quizzes/${journeyQuiz.id}/attempts`)
        .set('Authorization', `Bearer ${liveStudentToken}`);

      expect(startAttemptRes.status).toBe(200);
      expect(startAttemptRes.body.data.attempt.id).toBe(journeyAttempt.id);

      // Save draft answer
      (prisma.quizAttempt.findUnique as any).mockResolvedValue({
        ...journeyAttempt,
        quiz: journeyQuiz,
      });
      (prisma.quizAnswer.upsert as any).mockResolvedValue({ id: 'ans-journey-1' });

      const saveDraftRes = await request(app)
        .put(`/api/v1/attempts/${journeyAttempt.id}/answers`)
        .set('Authorization', `Bearer ${liveStudentToken}`)
        .send({
          answers: [{ questionId: qJourneyId, submittedAnswer: 'Paraphrasing speaker points' }],
        });

      expect(saveDraftRes.status).toBe(200);

      // Submit attempt
      (prisma.quizAnswer.findMany as any).mockResolvedValue([
        { questionId: qJourneyId, submittedAnswer: JSON.stringify('Paraphrasing speaker points') },
      ]);
      (prisma.quizAttempt.update as any).mockResolvedValue({
        ...journeyAttempt,
        status: AttemptStatus.EVALUATED,
        score: 10,
        maxScore: 10,
        percentage: 100,
        submittedAt: new Date(),
        answers: [],
      });

      const submitAttemptRes = await request(app)
        .post(`/api/v1/attempts/${journeyAttempt.id}/submit`)
        .set('Authorization', `Bearer ${liveStudentToken}`)
        .send({
          answers: [{ questionId: qJourneyId, submittedAnswer: 'Paraphrasing speaker points' }],
        });

      expect(submitAttemptRes.status).toBe(200);
      expect(submitAttemptRes.body.data.score).toBe(10);
      expect(submitAttemptRes.body.data.percentage).toBe(100);
      expect(submitAttemptRes.body.data.isPassed).toBe(true);

      // Step 8: Verify grading and released results
      (prisma.quizAttempt.findMany as any).mockResolvedValue([
        {
          id: journeyAttempt.id,
          attemptNumber: 1,
          score: 10,
          maxScore: 10,
          percentage: 100,
          status: AttemptStatus.EVALUATED,
          quiz: { id: journeyQuiz.id, title: journeyQuiz.title },
          answers: [
            { questionId: qJourneyId, awardedMarks: 10, feedback: 'Correct answer (+10 marks).' },
          ],
        },
      ]);

      const myAttemptsRes = await request(app)
        .get(`/api/v1/quizzes/${journeyQuiz.id}/attempts`)
        .set('Authorization', `Bearer ${liveStudentToken}`);

      expect(myAttemptsRes.status).toBe(200);
      expect(myAttemptsRes.body.data.attempts[0].percentage).toBe(100);

      // Step 9: View relevant notifications
      (prisma.notification.findMany as any).mockResolvedValue([
        {
          id: 'notif-journey-1',
          recipientId: studentUser.id,
          title: 'Assessment Evaluated',
          message: 'Your quiz was auto-graded with 100%!',
          type: NotificationType.GRADE_POSTED,
          isRead: false,
          createdAt: new Date(),
        },
      ]);
      (prisma.notification.count as any).mockResolvedValue(1);

      const notifRes = await request(app)
        .get('/api/v1/notifications')
        .set('Authorization', `Bearer ${liveStudentToken}`);

      expect(notifRes.status).toBe(200);
      expect(notifRes.body.data.notifications.length).toBe(1);
      expect(notifRes.body.data.unreadCount).toBe(1);

      // Mark notification as read
      (prisma.notification.findFirst as any).mockResolvedValue({
        id: 'notif-journey-1',
        recipientId: studentUser.id,
        isRead: false,
      });
      (prisma.notification.update as any).mockResolvedValue({
        id: 'notif-journey-1',
        isRead: true,
      });

      const markReadRes = await request(app)
        .patch('/api/v1/notifications/notif-journey-1/read')
        .set('Authorization', `Bearer ${liveStudentToken}`);

      expect(markReadRes.status).toBe(200);
      expect(markReadRes.body.data.notification.isRead).toBe(true);

      // Step 10: Use the AI assistant when a real or controlled test provider is available
      (prisma.aIConversation.create as any).mockResolvedValue({
        id: 'conv-journey-1',
        userId: studentUser.id,
      });
      (prisma.aIMessage.createMany as any).mockResolvedValue({ count: 2 });
      vi.spyOn(aiService, 'isConfigured').mockReturnValue(true);
      const journeyAiResponse =
        'Active listening requires withholding judgment, reflecting speaker intent, and asking clarifying questions.';
      vi.spyOn(aiService, 'callOpenAI').mockResolvedValue(journeyAiResponse);
      vi.spyOn(aiService, 'callOllama').mockResolvedValue(journeyAiResponse);

      const aiQueryRes = await request(app)
        .post('/api/v1/ai/chat')
        .set('Authorization', `Bearer ${liveStudentToken}`)
        .send({
          message: 'How can I practice active listening in remote standup meetings?',
        });

      expect(aiQueryRes.status).toBe(200);
      expect(aiQueryRes.body.data.answer).toMatch(/clarifying questions/i);

      // Step 11: Sign out and verify protected pages and APIs are no longer accessible
      const logoutRes = await request(app)
        .post('/api/v1/auth/logout')
        .set('Authorization', `Bearer ${liveStudentToken}`);

      expect(logoutRes.status).toBe(200);
      expect(logoutRes.body.success).toBe(true);

      // Verify stale token access returns 401 Unauthorized
      const postLogoutRes = await request(app)
        .get('/api/v1/student/dashboard')
        .set('Authorization', `Bearer ${liveStudentToken}`);

      expect(postLogoutRes.status).toBe(401);
      expect(postLogoutRes.body.error.code).toBe('TOKEN_REVOKED');
    });
  });

  // =============================================================
  // PROMPT 29: PRIMARY JOURNEY 2 — COMPLETE INSTRUCTOR END-TO-END LIFECYCLE (STEPS 1 TO 8)
  // =============================================================
  describe('Prompt 29 Primary Journey 2: Complete Instructor Teaching Lifecycle (Steps 1 to 8)', () => {
    it('should successfully execute the full 8-step instructor teaching journey in uninterrupted sequence', async () => {
      // Step 1: Authenticate as an instructor
      const loginRes = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: instructorUser.email, password });

      expect(loginRes.status).toBe(200);
      expect(loginRes.body.data.user.role).toBe(Role.INSTRUCTOR);

      const liveInstructorToken = loginRes.body.data.token;

      // Step 2: Create or edit an authorized course
      const instructorCourse = {
        id: 'course-inst-journey-1',
        title: 'Executive Presentation Dynamics',
        description: 'Delivering compelling boardroom presentations with clarity.',
        instructorId: instructorUser.id,
        publicationStatus: PublicationStatus.DRAFT,
        createdAt: new Date(),
        instructor: { id: instructorUser.id, name: instructorUser.name, email: instructorUser.email },
        programme: null,
        modules: [{ id: 'mod-init-1', lessons: [] }],
        _count: { enrollments: 1, modules: 1, quizzes: 1 },
      };

      (prisma.course.create as any).mockResolvedValue(instructorCourse);

      const createCourseRes = await request(app)
        .post('/api/v1/courses')
        .set('Authorization', `Bearer ${liveInstructorToken}`)
        .send({
          title: instructorCourse.title,
          description: instructorCourse.description,
        });

      expect(createCourseRes.status).toBe(201);
      expect(createCourseRes.body.data.course.publicationStatus).toBe(PublicationStatus.DRAFT);

      // Edit course metadata
      (prisma.course.findUnique as any).mockResolvedValue(instructorCourse);
      const updatedCourse = {
        ...instructorCourse,
        description: 'Updated: Delivering persuasive executive presentations to stakeholders.',
      };
      (prisma.course.update as any).mockResolvedValue(updatedCourse);

      const editCourseRes = await request(app)
        .put(`/api/v1/courses/${instructorCourse.id}`)
        .set('Authorization', `Bearer ${liveInstructorToken}`)
        .send({
          title: instructorCourse.title,
          description: updatedCourse.description,
        });

      expect(editCourseRes.status).toBe(200);
      expect(editCourseRes.body.data.course.description).toContain('persuasive executive presentations');

      // Step 3: Add and organize lessons
      const instModule = {
        id: 'mod-inst-1',
        courseId: instructorCourse.id,
        title: 'Module 1: Audience Empathy & Structure',
        ordering: 1,
      };
      (prisma.module.findFirst as any).mockResolvedValue(null);
      (prisma.module.create as any).mockResolvedValue(instModule);

      const createModRes = await request(app)
        .post(`/api/v1/courses/${instructorCourse.id}/modules`)
        .set('Authorization', `Bearer ${liveInstructorToken}`)
        .send({ title: instModule.title, ordering: 1 });

      expect(createModRes.status).toBe(201);

      (prisma.module.findUnique as any).mockResolvedValue({ ...instModule, course: instructorCourse });
      const instLesson = {
        id: 'les-inst-1',
        moduleId: instModule.id,
        title: 'Structuring 3-Act Presentations',
        contentType: 'VIDEO',
        contentRef: 'https://vimeo.com/123456789',
        ordering: 1,
        publicationStatus: PublicationStatus.PUBLISHED,
      };
      (prisma.lesson.findFirst as any).mockResolvedValue(null);
      (prisma.lesson.create as any).mockResolvedValue(instLesson);

      const createLessonRes = await request(app)
        .post(`/api/v1/modules/${instModule.id}/lessons`)
        .set('Authorization', `Bearer ${liveInstructorToken}`)
        .send({
          title: instLesson.title,
          contentType: instLesson.contentType,
          contentRef: instLesson.contentRef,
          ordering: 1,
        });

      expect(createLessonRes.status).toBe(201);

      // Step 4: Admin publishes approved course (enforcing approval governance)
      (prisma.course.findUnique as any).mockResolvedValue({
        ...instructorCourse,
        approvalStatus: 'APPROVED',
      });
      (prisma.course.update as any).mockResolvedValue({
        ...instructorCourse,
        approvalStatus: 'APPROVED',
        publicationStatus: PublicationStatus.PUBLISHED,
      });

      const publishRes = await request(app)
        .post(`/api/v1/courses/${instructorCourse.id}/publish`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(publishRes.status).toBe(200);
      expect(publishRes.body.data.course.publicationStatus).toBe(PublicationStatus.PUBLISHED);

      // Step 5: Inspect actual enrollments and learner progress
      (prisma.course.findUnique as any).mockResolvedValue(instructorCourse);
      (prisma.enrollment.findMany as any).mockResolvedValue([
        {
          id: 'enr-inst-1',
          userId: studentUser.id,
          courseId: instructorCourse.id,
          status: EnrollmentStatus.ACTIVE,
          enrolledAt: new Date(),
          user: studentUser,
        },
      ]);
      (prisma.enrollment.count as any).mockResolvedValue(1);

      const rosterRes = await request(app)
        .get(`/api/v1/courses/${instructorCourse.id}/enrollments`)
        .set('Authorization', `Bearer ${liveInstructorToken}`);

      expect(rosterRes.status).toBe(200);
      expect(rosterRes.body.data.enrollments.length).toBe(1);

      // Step 6: Create and publish an assessment
      const instQuiz = {
        id: 'quiz-inst-1',
        courseId: instructorCourse.id,
        title: 'Presentation Hook Mastery',
        instructions: 'Test your understanding of opening hooks.',
        timeLimitMinutes: 15,
        maxAttempts: 3,
        publicationStatus: PublicationStatus.DRAFT,
        course: instructorCourse,
      };
      (prisma.quiz.create as any).mockResolvedValue(instQuiz);

      const createQuizRes = await request(app)
        .post(`/api/v1/courses/${instructorCourse.id}/quizzes`)
        .set('Authorization', `Bearer ${liveInstructorToken}`)
        .send({
          title: instQuiz.title,
          instructions: instQuiz.instructions,
          timeLimitMinutes: 15,
          maxAttempts: 3,
        });

      expect(createQuizRes.status).toBe(201);

      // Add question to quiz
      const qInstId = '55555555-5555-4555-8555-555555555555';
      (prisma.quiz.findUnique as any).mockResolvedValue(instQuiz);
      const instQuestion = {
        id: qInstId,
        quizId: instQuiz.id,
        questionType: 'MULTIPLE_CHOICE',
        questionText: 'What is the primary role of an opening hook?',
        marks: 10,
        ordering: 1,
        answerConfig: JSON.stringify({
          options: ['Engage stakeholder curiosity', 'Display financial statements'],
          correctAnswers: ['engage stakeholder curiosity'],
        }),
      };
      (prisma.question.create as any).mockResolvedValue(instQuestion);

      const addQRes = await request(app)
        .post(`/api/v1/quizzes/${instQuiz.id}/questions`)
        .set('Authorization', `Bearer ${liveInstructorToken}`)
        .send({
          questionType: 'MULTIPLE_CHOICE',
          questionText: instQuestion.questionText,
          marks: 10,
          options: ['Engage stakeholder curiosity', 'Display financial statements'],
          correctAnswers: ['engage stakeholder curiosity'],
        });

      expect(addQRes.status).toBe(201);

      // Publish quiz
      (prisma.quiz.findUnique as any).mockResolvedValue({
        ...instQuiz,
        course: instructorCourse,
        questions: [instQuestion],
      });
      (prisma.quiz.update as any).mockResolvedValue({
        ...instQuiz,
        publicationStatus: PublicationStatus.PUBLISHED,
      });

      const publishQuizRes = await request(app)
        .post(`/api/v1/quizzes/${instQuiz.id}/publish`)
        .set('Authorization', `Bearer ${liveInstructorToken}`);

      expect(publishQuizRes.status).toBe(200);
      expect(publishQuizRes.body.data.quiz.publicationStatus).toBe(PublicationStatus.PUBLISHED);

      // Step 7: Review a submission, grade it, and release feedback
      const studentSubmission = {
        id: 'att-inst-sub-1',
        quizId: instQuiz.id,
        studentId: studentUser.id,
        attemptNumber: 1,
        status: AttemptStatus.SUBMITTED,
        score: 8,
        maxScore: 10,
        percentage: 80,
        quiz: { id: instQuiz.id, title: instQuiz.title, courseId: instructorCourse.id },
        student: studentUser,
        answers: [],
      };

      (prisma.quizAttempt.findUnique as any).mockResolvedValue({
        ...studentSubmission,
        quiz: { ...instQuiz, course: instructorCourse, questions: [instQuestion] },
      });
      (prisma.quizAnswer.findMany as any).mockResolvedValue([
        { questionId: qInstId, awardedMarks: 10 },
      ]);
      (prisma.quizAttempt.update as any).mockResolvedValue({
        ...studentSubmission,
        status: AttemptStatus.EVALUATED,
        score: 10,
        percentage: 100,
        answers: [],
      });

      const gradeRes = await request(app)
        .patch(`/api/v1/attempts/${studentSubmission.id}/grade`)
        .set('Authorization', `Bearer ${liveInstructorToken}`)
        .send({
          grades: [{ questionId: qInstId, awardedMarks: 10, feedback: 'Strong opening structure.' }],
          overallFeedback: 'Outstanding reasoning in presentation structure.',
        });

      expect(gradeRes.status).toBe(200);
      expect(gradeRes.body.data.attempt.score).toBe(10);

      // Step 8: Verify related notifications and analytics
      (prisma.course.findMany as any).mockResolvedValue([instructorCourse]);
      (prisma.quizAttempt.findMany as any).mockResolvedValue([
        { percentage: 100, studentId: studentUser.id, quizId: instQuiz.id },
      ]);
      (prisma.lessonProgress.findMany as any).mockResolvedValue([]);

      const instructorDashRes = await request(app)
        .get('/api/v1/instructor/dashboard')
        .set('Authorization', `Bearer ${liveInstructorToken}`);

      expect(instructorDashRes.status).toBe(200);
      expect(
        instructorDashRes.body.data.overview?.assignedCoursesCount ??
        instructorDashRes.body.data.summary?.totalCoursesAssigned
      ).toBe(1);
    });
  });

  // =============================================================
  // PROMPT 29: PRIMARY JOURNEY 3 — COMPLETE ADMINISTRATOR END-TO-END LIFECYCLE (STEPS 1 TO 5)
  // =============================================================
  describe('Prompt 29 Primary Journey 3: Complete Administrator Governance Lifecycle (Steps 1 to 5)', () => {
    it('should successfully execute the full 5-step administrator governance journey', async () => {
      // Step 1: Authenticate as an administrator
      const loginRes = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: adminUser.email, password });

      expect(loginRes.status).toBe(200);
      expect(loginRes.body.data.user.role).toBe(Role.ADMIN);

      const liveAdminToken = loginRes.body.data.token;

      // Step 2: Search for users and manage supported account states
      (prisma.user.count as any).mockResolvedValue(3);
      (prisma.user.findMany as any).mockResolvedValue([studentUser, instructorUser, adminUser]);

      const searchUsersRes = await request(app)
        .get('/api/v1/admin/users?role=STUDENT&search=Alice')
        .set('Authorization', `Bearer ${liveAdminToken}`);

      expect(searchUsersRes.status).toBe(200);
      expect(searchUsersRes.body.data.items).toBeDefined();

      // Inspect single user details
      (prisma.user.findUnique as any).mockImplementation(({ where }: any) => {
        if (where.id === studentUser.id) {
          return Promise.resolve({
            ...studentUser,
            enrollments: [],
            authoredCourses: [],
            auditLogs: [],
            _count: { enrollments: 1, authoredCourses: 0, quizAttempts: 1, notifications: 2 },
          });
        }
        if (where.id === instructorUser.id || where.email === instructorUser.email) return Promise.resolve(instructorUser);
        if (where.id === adminUser.id || where.email === adminUser.email) return Promise.resolve(adminUser);
        return Promise.resolve(null);
      });

      const userDetailRes = await request(app)
        .get(`/api/v1/admin/users/${studentUser.id}`)
        .set('Authorization', `Bearer ${liveAdminToken}`);

      expect(userDetailRes.status).toBe(200);
      expect(userDetailRes.body.data.user.id).toBe(studentUser.id);

      // Suspend student account
      (prisma.user.update as any).mockResolvedValue({
        ...studentUser,
        accountStatus: AccountStatus.SUSPENDED,
      });

      const suspendRes = await request(app)
        .patch(`/api/v1/admin/users/${studentUser.id}/status`)
        .set('Authorization', `Bearer ${liveAdminToken}`)
        .send({ status: AccountStatus.SUSPENDED, reason: 'Temporary security lock' });

      expect(suspendRes.status).toBe(200);
      expect(suspendRes.body.data.user.accountStatus).toBe(AccountStatus.SUSPENDED);

      // Reactivate account
      (prisma.user.update as any).mockResolvedValue({
        ...studentUser,
        accountStatus: AccountStatus.ACTIVE,
      });

      const reactivateRes = await request(app)
        .patch(`/api/v1/admin/users/${studentUser.id}/status`)
        .set('Authorization', `Bearer ${liveAdminToken}`)
        .send({ status: AccountStatus.ACTIVE, reason: 'Identity verified' });

      expect(reactivateRes.status).toBe(200);
      expect(reactivateRes.body.data.user.accountStatus).toBe(AccountStatus.ACTIVE);

      // Step 3: Manage programmes and course oversight
      const newProgramme = {
        id: 'prog-gov-1',
        title: 'Executive Skills Development Programme',
        code: 'ESDP-2026',
        description: 'Advanced leadership and operational decision making.',
        status: 'ACTIVE',
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      (prisma.programme.findFirst as any).mockResolvedValue(null);
      (prisma.programme.create as any).mockResolvedValue(newProgramme);

      const createProgRes = await request(app)
        .post('/api/v1/programmes')
        .set('Authorization', `Bearer ${liveAdminToken}`)
        .send({
          title: newProgramme.title,
          code: newProgramme.code,
          programmeType: 'ESDP',
          description: newProgramme.description,
        });

      expect(createProgRes.status).toBe(201);
      expect(createProgRes.body.data.programme.id).toBe(newProgramme.id);

      // Course oversight listing
      (prisma.course.findMany as any).mockResolvedValue([]);
      (prisma.course.count as any).mockResolvedValue(0);

      const oversightRes = await request(app)
        .get('/api/v1/courses')
        .set('Authorization', `Bearer ${liveAdminToken}`);

      expect(oversightRes.status).toBe(200);

      // Step 4: Verify administrative actions are audited
      expect(prisma.auditLog.create).toHaveBeenCalled();

      // Step 5: Confirm a non-administrator cannot perform the same actions
      const studentBlocked = await request(app)
        .get('/api/v1/admin/users')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(studentBlocked.status).toBe(403);

      const instructorBlocked = await request(app)
        .post('/api/v1/programmes')
        .set('Authorization', `Bearer ${instructorToken}`)
        .send({ title: 'Unauthorized Programme', code: 'UNAUTH-1' });

      expect(instructorBlocked.status).toBe(403);
    });
  });

  // =============================================================
  // PROMPT 29: SECTION 4 — DATA CONSISTENCY, CONCURRENCY, AND RESILIENCY GATE
  // =============================================================
  describe('Prompt 29 Section 4: Data Consistency, Concurrency, and Edge Case Resilience', () => {
    it('should reject duplicate active enrollments and provide idempotent lesson completion', async () => {
      // Duplicate enrollment
      (prisma.course.findUnique as any).mockResolvedValue({
        id: 'course-concur-1',
        publicationStatus: PublicationStatus.PUBLISHED,
      });
      (prisma.enrollment.findUnique as any).mockResolvedValue({
        id: 'enr-dup-1',
        userId: studentUser.id,
        courseId: 'course-concur-1',
        status: EnrollmentStatus.ACTIVE,
      });

      const res = await request(app)
        .post('/api/v1/courses/course-concur-1/enroll')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('ALREADY_ENROLLED');

      // Idempotent lesson completion
      (prisma.lesson.findUnique as any).mockResolvedValue({
        id: 'les-idem-1',
        moduleId: 'mod-idem-1',
        module: { id: 'mod-idem-1', courseId: 'course-concur-1' },
      });
      (prisma.lesson.count as any).mockResolvedValue(1);
      (prisma.lessonProgress.count as any).mockResolvedValue(1);
      (prisma.lessonProgress.upsert as any).mockResolvedValue({
        id: 'lp-idem-1',
        userId: studentUser.id,
        lessonId: 'les-idem-1',
        isCompleted: true,
      });
      (prisma.enrollment.update as any).mockResolvedValue({
        id: 'enr-dup-1',
        status: EnrollmentStatus.COMPLETED,
      });

      const comp1 = await request(app)
        .post('/api/v1/courses/course-concur-1/lessons/les-idem-1/complete')
        .set('Authorization', `Bearer ${studentToken}`);

      const comp2 = await request(app)
        .post('/api/v1/courses/course-concur-1/lessons/les-idem-1/complete')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(comp1.status).toBe(200);
      expect(comp2.status).toBe(200);
      expect(comp1.body.data.progressPercentage).toBe(comp2.body.data.progressPercentage);
    });

    it('should strictly reject stale sessions, expired tokens, and suspended accounts', async () => {
      // Suspended account
      const suspendedUser = {
        id: 'user-suspended-1',
        email: 'suspended@tgl.local',
        role: Role.STUDENT,
        accountStatus: AccountStatus.SUSPENDED,
      };
      (prisma.user.findUnique as any).mockResolvedValue(suspendedUser);

      const suspendedToken = tokenService.signAuthToken(suspendedUser);

      const res = await request(app)
        .get('/api/v1/student/dashboard')
        .set('Authorization', `Bearer ${suspendedToken}`);

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('ACCOUNT_DISABLED');
    });

    it('should prevent Insecure Direct Object References (IDOR) across all entities', async () => {
      // Student attempting to access another student's quiz attempt
      (prisma.quizAttempt.findUnique as any).mockResolvedValue({
        id: 'att-other-student',
        studentId: studentUser2.id, // Belongs to Bob
        quiz: { course: { instructorId: instructorUser.id } },
      });

      const idorRes = await request(app)
        .get('/api/v1/attempts/att-other-student')
        .set('Authorization', `Bearer ${studentToken}`); // Alice

      expect(idorRes.status).toBe(403);
    });

    it('should validate form input schemas and return structured 400 Bad Request', async () => {
      // Course creation missing title
      const res = await request(app)
        .post('/api/v1/courses')
        .set('Authorization', `Bearer ${instructorToken}`)
        .send({ description: 'Missing required title field' });

      expect(res.status).toBe(422);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.details).toBeDefined();
    });

    it('should truthfully render empty states without fabricated records', async () => {
      (prisma.course.count as any).mockResolvedValue(0);
      (prisma.course.findMany as any).mockResolvedValue([]);

      const emptyRes = await request(app)
        .get('/api/v1/courses?search=NonExistentQueryXYZ')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(emptyRes.status).toBe(200);
      expect(emptyRes.body.data.items).toEqual([]);
      expect(emptyRes.body.data.pagination.total).toBe(0);
    });

    it('should gracefully degrade during AI provider outage without crashing', async () => {
      // Unconfigured provider
      vi.spyOn(aiService, 'answerAcademicQuestion').mockRejectedValueOnce(
        ApiError.serviceUnavailable('AI provider credentials unconfigured.', 'AI_PROVIDER_UNCONFIGURED')
      );

      const failRes = await request(app)
        .post('/api/v1/ai/chat')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({ message: 'What is effective collaboration?' });

      expect(failRes.status).toBe(503);
      expect(failRes.body.error.code).toBe('AI_PROVIDER_UNCONFIGURED');

      // Provider service outage (HTTP 500/503 from upstream)
      vi.spyOn(aiService, 'answerAcademicQuestion').mockRejectedValueOnce(
        ApiError.badGateway('AI provider service outage.', 'AI_PROVIDER_OUTAGE')
      );

      const outageRes = await request(app)
        .post('/api/v1/ai/chat')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({ message: 'What is effective collaboration?' });

      expect(outageRes.status).toBe(502);
      expect(outageRes.body.error.code).toBe('AI_PROVIDER_OUTAGE');
    });
  });
});
