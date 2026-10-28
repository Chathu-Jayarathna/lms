import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { tokenService } from '../src/services/tokenService.js';
import {
  Role,
  AccountStatus,
  PublicationStatus,
  AttemptStatus,
  EnrollmentStatus,
} from '@prisma/client';
import { sanitizeCsvField, parseDateRange } from '../src/controllers/reportController.js';

// Mock the Prisma database client
vi.mock('../src/lib/prisma.js', () => {
  return {
    prisma: {
      user: {
        count: vi.fn(),
        findUnique: vi.fn(),
      },
      programme: {
        count: vi.fn(),
      },
      course: {
        count: vi.fn(),
        findMany: vi.fn(),
        findUnique: vi.fn(),
      },
      module: {
        findMany: vi.fn(),
      },
      lesson: {
        count: vi.fn(),
        findMany: vi.fn(),
      },
      lessonProgress: {
        count: vi.fn(),
        findMany: vi.fn(),
      },
      enrollment: {
        count: vi.fn(),
        findMany: vi.fn(),
        findUnique: vi.fn(),
      },
      quiz: {
        count: vi.fn(),
        findMany: vi.fn(),
        findUnique: vi.fn(),
      },
      quizAttempt: {
        count: vi.fn(),
        findMany: vi.fn(),
        findUnique: vi.fn(),
      },
      auditLog: {
        create: vi.fn().mockResolvedValue({ id: 'audit-uuid' }),
      },
    },
    checkDatabaseConnection: vi.fn().mockResolvedValue({ isConnected: true, latencyMs: 2 }),
  };
});

describe('Database-Backed Analytics, Reporting & CSV Security Suite (Prompt 27)', () => {
  const studentUser = {
    id: 'user-stud-analytics-1',
    name: '=CMD|calc!A0', // Test formula injection neutralization
    email: 'analystudent@tgl.local',
    role: Role.STUDENT,
    accountStatus: AccountStatus.ACTIVE,
  };

  const studentUser2 = {
    id: 'user-stud-analytics-2',
    name: '+FormulaStudent',
    email: 'formula@tgl.local',
    role: Role.STUDENT,
    accountStatus: AccountStatus.ACTIVE,
  };

  const instructorUser = {
    id: 'user-inst-analytics-1',
    name: 'Analytics Instructor',
    email: 'analyticsinstructor@tgl.local',
    role: Role.INSTRUCTOR,
    accountStatus: AccountStatus.ACTIVE,
  };

  const otherInstructorUser = {
    id: 'user-inst-analytics-2',
    name: 'Other Instructor',
    email: 'otherinstructor@tgl.local',
    role: Role.INSTRUCTOR,
    accountStatus: AccountStatus.ACTIVE,
  };

  const adminUser = {
    id: 'user-admin-analytics-1',
    name: 'Analytics Admin',
    email: 'analyticsadmin@tgl.local',
    role: Role.ADMIN,
    accountStatus: AccountStatus.ACTIVE,
  };

  const studentToken = tokenService.signAuthToken({
    id: studentUser.id,
    email: studentUser.email,
    role: studentUser.role,
  });

  const instructorToken = tokenService.signAuthToken({
    id: instructorUser.id,
    email: instructorUser.email,
    role: instructorUser.role,
  });

  const otherInstructorToken = tokenService.signAuthToken({
    id: otherInstructorUser.id,
    email: otherInstructorUser.email,
    role: otherInstructorUser.role,
  });

  const adminToken = tokenService.signAuthToken({
    id: adminUser.id,
    email: adminUser.email,
    role: adminUser.role,
  });

  const sampleCourse = {
    id: 'course-analytics-1',
    title: '@ExcelFormula Course',
    description: 'Course with formula-like title to test CSV escaping',
    instructorId: instructorUser.id,
    programmeId: 'prog-uuid-1',
    publicationStatus: PublicationStatus.PUBLISHED,
    instructor: instructorUser,
    programme: { id: 'prog-uuid-1', title: 'Technology & Leadership Programme' },
    modules: [
      {
        id: 'mod-1',
        title: 'Module 1',
        lessons: [
          { id: 'les-1', publicationStatus: PublicationStatus.PUBLISHED },
          { id: 'les-2', publicationStatus: PublicationStatus.PUBLISHED },
        ],
      },
    ],
    quizzes: [
      { id: 'quiz-1', title: 'Module 1 Quiz', courseId: 'course-analytics-1' },
    ],
  };

  beforeEach(() => {
    vi.clearAllMocks();

    (prisma.user.findUnique as any).mockImplementation(({ where }: { where: { id: string } }) => {
      if (where.id === studentUser.id) return Promise.resolve(studentUser);
      if (where.id === instructorUser.id) return Promise.resolve(instructorUser);
      if (where.id === otherInstructorUser.id) return Promise.resolve(otherInstructorUser);
      if (where.id === adminUser.id) return Promise.resolve(adminUser);
      return Promise.resolve(null);
    });
  });

  // =========================================================================
  // 1. Utility Tests: Formula Injection & Date Boundary Logic
  // =========================================================================
  describe('Utility: sanitizeCsvField & parseDateRange', () => {
    it('should prefix dangerous formula starters (=, +, -, @, \\t, \\r) with single quote and wrap in quotes', () => {
      expect(sanitizeCsvField('=SUM(A1:B2)')).toBe('"\'=SUM(A1:B2)"');
      expect(sanitizeCsvField('+12345')).toBe('"\'+12345"');
      expect(sanitizeCsvField('-5+5')).toBe('"\'-5+5"');
      expect(sanitizeCsvField('@HYPERLINK("http://evil.com")')).toBe('"\'@HYPERLINK(""http://evil.com"")"');
      expect(sanitizeCsvField('  =SPACED_FORMULA')).toBe('"\'=SPACED_FORMULA"');
    });

    it('should properly escape standard text with internal quotes and handle null/undefined', () => {
      expect(sanitizeCsvField('Normal Text')).toBe('"Normal Text"');
      expect(sanitizeCsvField('Text with "quotes"')).toBe('"Text with ""quotes"""');
      expect(sanitizeCsvField(null)).toBe('""');
      expect(sanitizeCsvField(undefined)).toBe('""');
      expect(sanitizeCsvField(100)).toBe('"100"');
    });

    it('should expand YYYY-MM-DD end date to end-of-day 23:59:59.999Z in parseDateRange', () => {
      const parsed = parseDateRange('2026-10-01', '2026-10-15');
      expect(parsed).toBeDefined();
      expect(parsed?.gte?.toISOString()).toBe(new Date('2026-10-01').toISOString());
      expect(parsed?.lte?.toISOString()).toBe('2026-10-15T23:59:59.999Z');
    });

    it('should return undefined if no valid dates provided', () => {
      expect(parseDateRange(undefined, undefined)).toBeUndefined();
      expect(parseDateRange('invalid-date', 'also-invalid')).toBeUndefined();
    });
  });

  // =========================================================================
  // 2. Student Progress Summary & Dashboard Analytics
  // =========================================================================
  describe('Student Analytics & Progress Summary (analyticsController & dashboardController)', () => {
    it('GET /api/v1/student/progress should return unified schema and exclude DROPPED courses from completion denominator', async () => {
      // 1 active course (2 lessons, 1 completed), 1 completed course (2 lessons, 2 completed), 1 dropped course (5 lessons, 0 completed)
      (prisma.enrollment.findMany as any).mockResolvedValue([
        {
          id: 'en-1',
          status: EnrollmentStatus.ACTIVE,
          enrolledAt: new Date(),
          completedAt: null,
          course: {
            id: 'c-active',
            title: 'Active Course',
            programme: { title: 'Prog A' },
            modules: [{ lessons: [{ id: 'l1' }, { id: 'l2' }] }],
          },
        },
        {
          id: 'en-2',
          status: EnrollmentStatus.COMPLETED,
          enrolledAt: new Date(),
          completedAt: new Date(),
          course: {
            id: 'c-completed',
            title: 'Completed Course',
            programme: { title: 'Prog A' },
            modules: [{ lessons: [{ id: 'l3' }, { id: 'l4' }] }],
          },
        },
        {
          id: 'en-3',
          status: EnrollmentStatus.DROPPED,
          enrolledAt: new Date(),
          completedAt: null,
          course: {
            id: 'c-dropped',
            title: 'Dropped Course',
            programme: { title: 'Prog B' },
            modules: [{ lessons: [{ id: 'l5' }, { id: 'l6' }, { id: 'l7' }, { id: 'l8' }, { id: 'l9' }] }],
          },
        },
      ]);

      // Total published lessons completed across all active courses = 3 (1 in active + 2 in completed)
      (prisma.lessonProgress.count as any).mockResolvedValue(3);

      // Quiz attempts: 2 evaluated attempts (80% and 90% -> avg 85%)
      (prisma.quizAttempt.findMany as any).mockResolvedValue([
        { percentage: 80, score: 8, maxScore: 10, quiz: { courseId: 'c-active' } },
        { percentage: 90, score: 9, maxScore: 10, quiz: { courseId: 'c-completed' } },
      ]);

      // Batch lesson progress mock
      (prisma.lessonProgress.findMany as any).mockResolvedValue([
        { lesson: { module: { courseId: 'c-active' } } },
        { lesson: { module: { courseId: 'c-completed' } } },
        { lesson: { module: { courseId: 'c-completed' } } },
      ]);

      const res = await request(app)
        .get('/api/v1/student/progress')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const data = res.body.data;
      // Top-level unified fields expected by StudentProgressPage
      expect(data.enrolledCoursesCount).toBe(2); // Only active & completed (dropped excluded)
      expect(data.completedCoursesCount).toBe(1);
      expect(data.inProgressCoursesCount).toBe(1);
      expect(data.totalLessonsCompleted).toBe(3);
      expect(data.totalLessonsAvailable).toBe(4); // 2 + 2 = 4 (dropped course's 5 lessons excluded)
      expect(data.overallCompletionRate).toBe(75); // 3 / 4 = 75%
      expect(data.quizzesAttemptedCount).toBe(2);
      expect(data.averageQuizScore).toBe(85);
      expect(Array.isArray(data.courseProgress)).toBe(true);
      expect(data.courseProgress).toHaveLength(3);

      // Backward compatibility wrappers present
      expect(data.summary).toBeDefined();
      expect(data.summary.overallCompletionRate).toBe(75);
      expect(data.courses).toBeDefined();
    });

    it('GET /api/v1/student/progress/summary should also route correctly via alias', async () => {
      (prisma.enrollment.findMany as any).mockResolvedValue([]);
      (prisma.lessonProgress.count as any).mockResolvedValue(0);
      (prisma.quizAttempt.findMany as any).mockResolvedValue([]);
      (prisma.lessonProgress.findMany as any).mockResolvedValue([]);

      const res = await request(app)
        .get('/api/v1/student/progress/summary')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.overallCompletionRate).toBe(0);
    });

    it('GET /api/v1/student/progress should safeguard against division by zero when 0 lessons or 0 attempts exist', async () => {
      // Course with 0 lessons
      (prisma.enrollment.findMany as any).mockResolvedValue([
        {
          id: 'en-empty',
          status: EnrollmentStatus.ACTIVE,
          enrolledAt: new Date(),
          completedAt: null,
          course: {
            id: 'c-empty',
            title: 'Empty Course',
            programme: null,
            modules: [],
          },
        },
      ]);

      (prisma.lessonProgress.count as any).mockResolvedValue(0);
      (prisma.quizAttempt.findMany as any).mockResolvedValue([]);
      (prisma.lessonProgress.findMany as any).mockResolvedValue([]);

      const res = await request(app)
        .get('/api/v1/student/progress')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.overallCompletionRate).toBe(0); // Not NaN
      expect(res.body.data.averageQuizScore).toBe(0); // Not NaN
      expect(res.body.data.totalLessonsAvailable).toBe(0);
      expect(res.body.data.quizzesAttemptedCount).toBe(0);
    });

    it('GET /api/v1/student/dashboard should report accurate course status counts including droppedCoursesCount', async () => {
      (prisma.enrollment.findMany as any).mockResolvedValue([
        {
          id: 'en-1',
          status: EnrollmentStatus.ACTIVE,
          enrolledAt: new Date(),
          course: {
            id: 'c-1',
            title: 'Course 1',
            instructor: { id: 'inst-1', name: 'Instructor', email: 'inst@tgl.local' },
            modules: [{ lessons: [{ id: 'l1' }] }],
          },
        },
        {
          id: 'en-2',
          status: EnrollmentStatus.DROPPED,
          enrolledAt: new Date(),
          course: {
            id: 'c-2',
            title: 'Course 2',
            instructor: { id: 'inst-1', name: 'Instructor', email: 'inst@tgl.local' },
            modules: [{ lessons: [{ id: 'l2' }] }],
          },
        },
      ]);

      (prisma.lessonProgress.count as any).mockResolvedValue(1);
      (prisma.quizAttempt.findMany as any).mockResolvedValue([]);
      (prisma.lessonProgress.findMany as any).mockResolvedValue([]);

      const res = await request(app)
        .get('/api/v1/student/dashboard')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.summary.enrolledCoursesCount).toBe(1); // Dropped excluded
      expect(res.body.data.summary.droppedCoursesCount).toBe(1);
      expect(res.body.data.summary.inProgressCoursesCount).toBe(1);
    });
  });

  // =========================================================================
  // 3. Instructor Dashboard & Course Progress Scoping
  // =========================================================================
  describe('Instructor Analytics & Authorization Scoping (dashboardController)', () => {
    it('GET /api/v1/instructor/dashboard should return scoped instructor overview and courses', async () => {
      (prisma.course.findMany as any).mockResolvedValue([
        {
          id: sampleCourse.id,
          title: sampleCourse.title,
          modules: sampleCourse.modules,
          _count: { quizzes: 1 },
        },
      ]);

      (prisma.enrollment.findMany as any).mockResolvedValue([
        {
          id: 'en-1',
          userId: studentUser.id,
          courseId: sampleCourse.id,
          status: EnrollmentStatus.ACTIVE,
          enrolledAt: new Date(),
          user: studentUser,
        },
      ]);

      (prisma.quizAttempt.findMany as any).mockResolvedValue([
        { percentage: 85 },
      ]);

      (prisma.lessonProgress.findMany as any).mockResolvedValue([
        { userId: studentUser.id, lesson: { module: { courseId: sampleCourse.id } } },
      ]);

      (prisma.quizAttempt.count as any).mockResolvedValue(0);

      const res = await request(app)
        .get('/api/v1/instructor/dashboard')
        .set('Authorization', `Bearer ${instructorToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.overview.assignedCoursesCount).toBe(1);
      expect(res.body.data.overview.totalEnrollmentsCount).toBe(1);
      expect(res.body.data.overview.uniqueStudentsCount).toBe(1);
      expect(res.body.data.courses).toHaveLength(1);
    });

    it('GET /api/v1/instructor/courses/:courseId/progress should return pagination with total and totalCount', async () => {
      (prisma.course.findUnique as any).mockResolvedValue({
        id: sampleCourse.id,
        title: sampleCourse.title,
        instructorId: instructorUser.id,
        modules: sampleCourse.modules,
        quizzes: sampleCourse.quizzes,
      });

      (prisma.enrollment.count as any).mockResolvedValue(1);
      (prisma.enrollment.findMany as any)
        .mockResolvedValueOnce([
          {
            id: 'en-1',
            userId: studentUser.id,
            status: EnrollmentStatus.ACTIVE,
            enrolledAt: new Date(),
            completedAt: null,
            user: studentUser,
          },
        ])
        .mockResolvedValueOnce([
          { status: EnrollmentStatus.ACTIVE },
        ]);

      (prisma.lessonProgress.findMany as any).mockResolvedValue([
        { userId: studentUser.id },
      ]);

      (prisma.quizAttempt.findMany as any).mockResolvedValue([
        { studentId: studentUser.id, quizId: 'quiz-1', percentage: 95 },
      ]);

      const res = await request(app)
        .get(`/api/v1/instructor/courses/${sampleCourse.id}/progress`)
        .set('Authorization', `Bearer ${instructorToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.pagination).toBeDefined();
      expect(res.body.data.pagination.total).toBe(1);
      expect(res.body.data.pagination.totalCount).toBe(1);
      expect(res.body.data.students).toHaveLength(1);
      expect(res.body.data.students[0].progressPercentage).toBe(50); // 1 / 2 lessons
    });

    it('GET /api/v1/instructor/courses/:courseId/progress should reject unauthorized instructor with 403', async () => {
      (prisma.course.findUnique as any).mockResolvedValue({
        id: sampleCourse.id,
        title: sampleCourse.title,
        instructorId: instructorUser.id, // assigned to instructorUser
        modules: sampleCourse.modules,
        quizzes: sampleCourse.quizzes,
      });

      const res = await request(app)
        .get(`/api/v1/instructor/courses/${sampleCourse.id}/progress`)
        .set('Authorization', `Bearer ${otherInstructorToken}`);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('FORBIDDEN_RESOURCE');
    });
  });

  // =========================================================================
  // 4. Admin Reports & Formula-Protected CSV Exports
  // =========================================================================
  describe('Admin Reports & CSV Export Security (reportController)', () => {
    it('GET /api/v1/admin/reports/enrollments should expand YYYY-MM-DD end date to 23:59:59.999Z in database query', async () => {
      (prisma.enrollment.count as any).mockResolvedValue(1);
      (prisma.enrollment.findMany as any).mockResolvedValue([
        {
          id: 'en-1',
          status: EnrollmentStatus.ACTIVE,
          enrolledAt: new Date('2026-10-15T12:00:00Z'),
          completedAt: null,
          user: studentUser,
          course: {
            id: sampleCourse.id,
            title: sampleCourse.title,
            programmeId: 'prog-uuid-1',
            programme: { id: 'prog-uuid-1', title: 'Technology & Leadership Programme' },
          },
        },
      ]);

      const res = await request(app)
        .get('/api/v1/admin/reports/enrollments?startDate=2026-10-01&endDate=2026-10-15')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(prisma.enrollment.count).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            enrolledAt: expect.objectContaining({
              gte: expect.any(Date),
              lte: new Date('2026-10-15T23:59:59.999Z'),
            }),
          }),
        })
      );
    });

    it('GET /api/v1/admin/reports/enrollments/export should return CSV with neutralized formula injection characters', async () => {
      (prisma.enrollment.findMany as any).mockResolvedValue([
        {
          id: 'en-csv-1',
          status: EnrollmentStatus.ACTIVE,
          enrolledAt: new Date('2026-10-01T10:00:00Z'),
          completedAt: null,
          user: studentUser, // name: '=CMD|calc!A0'
          course: {
            id: sampleCourse.id,
            title: sampleCourse.title, // '@ExcelFormula Course'
            programmeId: 'prog-uuid-1',
            programme: { id: 'prog-uuid-1', title: 'Technology & Leadership Programme' },
          },
        },
        {
          id: 'en-csv-2',
          status: EnrollmentStatus.COMPLETED,
          enrolledAt: new Date('2026-10-02T10:00:00Z'),
          completedAt: new Date('2026-10-10T10:00:00Z'),
          user: studentUser2, // name: '+FormulaStudent'
          course: {
            id: sampleCourse.id,
            title: sampleCourse.title,
            programmeId: 'prog-uuid-1',
            programme: { id: 'prog-uuid-1', title: 'Technology & Leadership Programme' },
          },
        },
      ]);

      const res = await request(app)
        .get('/api/v1/admin/reports/enrollments/export')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('text/csv');
      expect(res.headers['content-disposition']).toContain('attachment; filename="enrollment_report.csv"');

      const csv = res.text;
      // Formula chars =, +, @ MUST be neutralized with leading single quote inside quotes
      expect(csv).toContain('"\'=CMD|calc!A0"');
      expect(csv).toContain('"\'+FormulaStudent"');
      expect(csv).toContain('"\'@ExcelFormula Course"');
    });

    it('GET /api/v1/admin/reports/enrollments?format=csv should also trigger CSV export format', async () => {
      (prisma.enrollment.findMany as any).mockResolvedValue([]);

      const res = await request(app)
        .get('/api/v1/admin/reports/enrollments?format=csv')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('text/csv');
      expect(res.headers['content-disposition']).toContain('attachment; filename="enrollment_report.csv"');
    });

    it('GET /api/v1/admin/reports/completions/export should export completions CSV with neutralized fields', async () => {
      (prisma.enrollment.findMany as any).mockResolvedValue([
        {
          id: 'comp-1',
          status: EnrollmentStatus.COMPLETED,
          enrolledAt: new Date('2026-10-01T00:00:00Z'),
          completedAt: new Date('2026-10-15T00:00:00Z'),
          user: studentUser,
          course: {
            id: sampleCourse.id,
            title: sampleCourse.title,
            programme: { id: 'prog-uuid-1', title: 'Technology & Leadership Programme' },
          },
        },
      ]);

      const res = await request(app)
        .get('/api/v1/admin/reports/completions/export')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('text/csv');
      expect(res.headers['content-disposition']).toContain('attachment; filename="completion_report.csv"');
      expect(res.text).toContain('"\'=CMD|calc!A0"');
      expect(res.text).toContain('"14"'); // 14 days to complete
    });

    it('GET /api/v1/admin/reports/assessments/export should export assessments CSV with neutralized fields', async () => {
      (prisma.quizAttempt.findMany as any).mockResolvedValue([
        {
          id: 'att-csv-1',
          attemptNumber: 1,
          status: AttemptStatus.EVALUATED,
          score: 18,
          maxScore: 20,
          percentage: 90,
          startedAt: new Date('2026-10-10T10:00:00Z'),
          submittedAt: new Date('2026-10-10T10:30:00Z'),
          student: studentUser,
          quiz: {
            id: 'quiz-1',
            title: '=HYPERLINK("http://evil.com")',
            course: sampleCourse,
          },
        },
      ]);

      const res = await request(app)
        .get('/api/v1/admin/reports/assessments/export')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('text/csv');
      expect(res.headers['content-disposition']).toContain('attachment; filename="assessment_report.csv"');
      expect(res.text).toContain('"\'=CMD|calc!A0"');
      expect(res.text).toContain('"\'=HYPERLINK(""http://evil.com"")"');
      expect(res.text).toContain('"90%"');
      expect(res.text).toContain('"PASSED"');
    });
  });

  // =========================================================================
  // 5. RBAC & Security Boundary Tests
  // =========================================================================
  describe('RBAC & Access Control Enforcement for Reports', () => {
    it('should reject STUDENT attempting to access admin reports with 403 Forbidden', async () => {
      const endpoints = [
        '/api/v1/admin/reports/enrollments',
        '/api/v1/admin/reports/enrollments/export',
        '/api/v1/admin/reports/completions',
        '/api/v1/admin/reports/completions/export',
        '/api/v1/admin/reports/assessments',
        '/api/v1/admin/reports/assessments/export',
      ];

      for (const ep of endpoints) {
        const res = await request(app)
          .get(ep)
          .set('Authorization', `Bearer ${studentToken}`);

        expect(res.status).toBe(403);
        expect(res.body.success).toBe(false);
      }
    });

    it('should reject INSTRUCTOR attempting to access admin reports with 403 Forbidden', async () => {
      const endpoints = [
        '/api/v1/admin/reports/enrollments',
        '/api/v1/admin/reports/enrollments/export',
        '/api/v1/admin/reports/completions',
        '/api/v1/admin/reports/completions/export',
        '/api/v1/admin/reports/assessments',
        '/api/v1/admin/reports/assessments/export',
      ];

      for (const ep of endpoints) {
        const res = await request(app)
          .get(ep)
          .set('Authorization', `Bearer ${instructorToken}`);

        expect(res.status).toBe(403);
        expect(res.body.success).toBe(false);
      }
    });

    it('should reject unauthenticated requests with 401 Unauthorized', async () => {
      const res = await request(app).get('/api/v1/admin/reports/enrollments');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });
  });
});
