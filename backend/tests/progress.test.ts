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
  ContentType,
} from '@prisma/client';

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

describe('Progress Tracking & Dashboard Data Services Suite', () => {
  const studentUser = {
    id: 'user-stud-prog-1',
    name: 'Progress Student',
    email: 'progressstudent@tgl.local',
    role: Role.STUDENT,
    accountStatus: AccountStatus.ACTIVE,
  };

  const instructorUser = {
    id: 'user-inst-prog-1',
    name: 'Progress Instructor',
    email: 'progressinstructor@tgl.local',
    role: Role.INSTRUCTOR,
    accountStatus: AccountStatus.ACTIVE,
  };

  const otherInstructorUser = {
    id: 'user-inst-prog-2',
    name: 'Other Instructor',
    email: 'otherinstructor@tgl.local',
    role: Role.INSTRUCTOR,
    accountStatus: AccountStatus.ACTIVE,
  };

  const adminUser = {
    id: 'user-admin-prog-1',
    name: 'Progress Admin',
    email: 'progressadmin@tgl.local',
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
    id: 'course-prog-1',
    title: 'Workplace Skills Mastery',
    description: 'Essential professional communication and collaboration.',
    instructorId: instructorUser.id,
    programmeId: 'prog-uuid-1',
    publicationStatus: PublicationStatus.PUBLISHED,
    instructor: instructorUser,
    modules: [
      {
        id: 'mod-1',
        title: 'Module 1: Foundations',
        ordering: 1,
        lessons: [
          {
            id: 'les-1',
            title: 'Lesson 1: Introduction',
            contentType: ContentType.ARTICLE,
            ordering: 1,
            publicationStatus: PublicationStatus.PUBLISHED,
          },
          {
            id: 'les-2',
            title: 'Lesson 2: Core Concept',
            contentType: ContentType.VIDEO,
            ordering: 2,
            publicationStatus: PublicationStatus.PUBLISHED,
          },
        ],
      },
    ],
    quizzes: [
      {
        id: 'quiz-1',
        title: 'Foundations Quiz',
        instructions: 'Test your understanding.',
        timeLimitMinutes: 20,
        maxAttempts: 3,
        publicationStatus: PublicationStatus.PUBLISHED,
        attempts: [],
      },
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

  // -------------------------------------------------------------
  // 1. Student Dashboard & Progress Tests
  // -------------------------------------------------------------
  describe('Student Dashboard & Course Progress (/api/v1/student)', () => {
    it('GET /api/v1/student/dashboard should return comprehensive student metrics, course progress, and recent activity', async () => {
      // 1 enrollment: 2 published lessons, 1 completed (50% progress)
      (prisma.enrollment.findMany as any).mockResolvedValue([
        {
          id: 'en-1',
          userId: studentUser.id,
          courseId: sampleCourse.id,
          status: EnrollmentStatus.ACTIVE,
          enrolledAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
          completedAt: null,
          course: sampleCourse,
        },
      ]);

      (prisma.lessonProgress.count as any)
        .mockResolvedValueOnce(1) // total across courses
        .mockResolvedValueOnce(1); // course-specific completed count

      (prisma.quizAttempt.findMany as any).mockResolvedValue([
        {
          id: 'att-1',
          quizId: 'quiz-1',
          studentId: studentUser.id,
          percentage: 80,
          status: AttemptStatus.EVALUATED,
          submittedAt: new Date(),
          quiz: {
            id: 'quiz-1',
            title: 'Foundations Quiz',
            courseId: sampleCourse.id,
          },
        },
      ]);

      (prisma.lessonProgress.findMany as any).mockResolvedValue([
        {
          id: 'lp-1',
          userId: studentUser.id,
          isCompleted: true,
          completedAt: new Date(),
          lesson: {
            id: 'les-1',
            title: 'Lesson 1: Introduction',
            contentType: ContentType.ARTICLE,
            module: {
              course: { id: sampleCourse.id, title: sampleCourse.title },
            },
          },
        },
      ]);

      const response = await request(app)
        .get('/api/v1/student/dashboard')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);

      const overview = response.body.data.overview;
      expect(overview.enrolledCoursesCount).toBe(1);
      expect(overview.inProgressCoursesCount).toBe(1);
      expect(overview.completedCoursesCount).toBe(0);
      expect(overview.totalLessonsCompleted).toBe(1);
      expect(overview.totalQuizzesAttempted).toBe(1);
      expect(overview.averageQuizScore).toBe(80);
      expect(overview.overallCompletionRate).toBe(50);

      const enrolledCourses = response.body.data.enrolledCourses;
      expect(enrolledCourses).toHaveLength(1);
      expect(enrolledCourses[0].courseId).toBe(sampleCourse.id);
      expect(enrolledCourses[0].totalLessons).toBe(2);
      expect(enrolledCourses[0].completedLessons).toBe(1);
      expect(enrolledCourses[0].progressPercentage).toBe(50);

      const recentActivity = response.body.data.recentActivity;
      expect(recentActivity.completedLessons).toHaveLength(1);
      expect(recentActivity.quizAttempts).toHaveLength(1);
      expect(recentActivity.quizAttempts[0].isPassed).toBe(true);

      const summary = response.body.data.summary;
      expect(summary.enrolledCoursesCount).toBe(1);
      expect(summary.overallCompletionRate).toBe(50);
      expect(summary.averageQuizScorePercentage).toBe(80);

      const courses = response.body.data.courses;
      expect(courses).toHaveLength(1);
      expect(courses[0].courseId).toBe(sampleCourse.id);
      expect(courses[0].completionPercentage).toBe(50);
      expect(courses[0].isCompleted).toBe(false);
    });

    it('GET /api/v1/student/dashboard should return clean empty states when student has no enrollments', async () => {
      (prisma.enrollment.findMany as any).mockResolvedValue([]);
      (prisma.lessonProgress.count as any).mockResolvedValue(0);
      (prisma.quizAttempt.findMany as any).mockResolvedValue([]);
      (prisma.lessonProgress.findMany as any).mockResolvedValue([]);

      const response = await request(app)
        .get('/api/v1/student/dashboard')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.overview.enrolledCoursesCount).toBe(0);
      expect(response.body.data.overview.totalLessonsCompleted).toBe(0);
      expect(response.body.data.summary.enrolledCoursesCount).toBe(0);
      expect(response.body.data.courses).toHaveLength(0);
      expect(response.body.data.enrolledCourses).toHaveLength(0);
      expect(response.body.data.overview.averageQuizScore).toBe(0);
      expect(response.body.data.overview.overallCompletionRate).toBe(0);
      expect(response.body.data.enrolledCourses).toHaveLength(0);
      expect(response.body.data.recentActivity.completedLessons).toHaveLength(0);
    });

    it('GET /api/v1/student/courses/:courseId/progress should return detailed syllabus progress and quiz history', async () => {
      (prisma.course.findUnique as any).mockResolvedValue(sampleCourse);
      (prisma.enrollment.findUnique as any).mockResolvedValue({
        id: 'en-1',
        userId: studentUser.id,
        courseId: sampleCourse.id,
        status: EnrollmentStatus.ACTIVE,
        enrolledAt: new Date(),
        completedAt: null,
      });

      // 1 out of 2 lessons completed
      (prisma.lessonProgress.findMany as any).mockResolvedValue([
        {
          lessonId: 'les-1',
          isCompleted: true,
          completedAt: new Date(),
        },
      ]);

      const response = await request(app)
        .get(`/api/v1/student/courses/${sampleCourse.id}/progress`)
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);

      const data = response.body.data;
      expect(data.course.id).toBe(sampleCourse.id);
      expect(data.metrics.totalLessons).toBe(2);
      expect(data.metrics.completedLessons).toBe(1);
      expect(data.metrics.progressPercentage).toBe(50);
      expect(data.metrics.isCompleted).toBe(false);

      expect(data.modules[0].lessons[0].isCompleted).toBe(true);
      expect(data.modules[0].lessons[1].isCompleted).toBe(false);
    });

    it('GET /api/v1/student/courses/:courseId/progress should accurately report 0% progress for empty course with 0 lessons', async () => {
      const emptyCourse = {
        ...sampleCourse,
        modules: [],
        quizzes: [],
      };

      (prisma.course.findUnique as any).mockResolvedValue(emptyCourse);
      (prisma.enrollment.findUnique as any).mockResolvedValue({
        id: 'en-1',
        userId: studentUser.id,
        courseId: sampleCourse.id,
        status: EnrollmentStatus.ACTIVE,
        enrolledAt: new Date(),
        completedAt: null,
      });
      (prisma.lessonProgress.findMany as any).mockResolvedValue([]);

      const response = await request(app)
        .get(`/api/v1/student/courses/${sampleCourse.id}/progress`)
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data.metrics.totalLessons).toBe(0);
      expect(response.body.data.metrics.completedLessons).toBe(0);
      expect(response.body.data.metrics.progressPercentage).toBe(0);
    });

    it('GET /api/v1/student/courses/:courseId/progress should reject non-enrolled student with 403 ENROLLMENT_REQUIRED', async () => {
      (prisma.course.findUnique as any).mockResolvedValue(sampleCourse);
      (prisma.enrollment.findUnique as any).mockResolvedValue(null); // Not enrolled

      const response = await request(app)
        .get(`/api/v1/student/courses/${sampleCourse.id}/progress`)
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(403);
      expect(response.body.error.code).toBe('ENROLLMENT_REQUIRED');
    });

    it('GET /api/v1/student/courses/:courseId/progress should return 404 when course does not exist', async () => {
      (prisma.course.findUnique as any).mockResolvedValue(null);

      const response = await request(app)
        .get('/api/v1/student/courses/non-existent-course/progress')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
    });
  });

  // -------------------------------------------------------------
  // 2. Instructor Dashboard & Course Roster Tests
  // -------------------------------------------------------------
  describe('Instructor Dashboard & Course Roster (/api/v1/instructor)', () => {
    it('GET /api/v1/instructor/dashboard should return instructor overview and flag learners needing support', async () => {
      (prisma.course.findMany as any).mockResolvedValue([
        {
          ...sampleCourse,
          _count: { enrollments: 2, modules: 1, quizzes: 1 },
        },
      ]);

      const studentOne = { ...studentUser, id: 's1', name: 'Student One' };
      const studentTwo = { ...studentUser, id: 's2', name: 'Student Two' };

      // Student 1: 10 days enrolled, 0 completed lessons (ZERO_PROGRESS)
      // Student 2: 4 days enrolled, 1 completed lesson (50% progress)
      (prisma.enrollment.findMany as any).mockResolvedValue([
        {
          id: 'en-1',
          userId: studentOne.id,
          courseId: sampleCourse.id,
          status: EnrollmentStatus.ACTIVE,
          enrolledAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
          completedAt: null,
          user: studentOne,
          course: sampleCourse,
        },
        {
          id: 'en-2',
          userId: studentTwo.id,
          courseId: sampleCourse.id,
          status: EnrollmentStatus.ACTIVE,
          enrolledAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000),
          completedAt: null,
          user: studentTwo,
          course: sampleCourse,
        },
      ]);

      (prisma.quizAttempt.findMany as any).mockResolvedValue([
        { percentage: 80, studentId: studentTwo.id, quizId: 'quiz-1' },
      ]);

      (prisma.lessonProgress.count as any)
        .mockResolvedValueOnce(0) // student 1 completed 0 lessons
        .mockResolvedValueOnce(1); // student 2 completed 1 lesson

      const response = await request(app)
        .get('/api/v1/instructor/dashboard')
        .set('Authorization', `Bearer ${instructorToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);

      const overview = response.body.data.overview;
      expect(overview.assignedCoursesCount).toBe(1);
      expect(overview.totalEnrollmentsCount).toBe(2);
      expect(overview.uniqueStudentsCount).toBe(2);
      expect(overview.classAverageQuizScore).toBe(80);

      // Verify transparent learners needing support alerts
      const learnersNeedingSupport = response.body.data.learnersNeedingSupport;
      expect(learnersNeedingSupport.length).toBeGreaterThanOrEqual(1);
      expect(learnersNeedingSupport[0].studentId).toBe(studentOne.id);
      expect(learnersNeedingSupport[0].reason).toContain('ZERO_PROGRESS');
    });

    it('GET /api/v1/instructor/dashboard should reject STUDENT with 403 Forbidden', async () => {
      const response = await request(app)
        .get('/api/v1/instructor/dashboard')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
    });

    it('GET /api/v1/instructor/courses/:courseId/progress should return paginated course student roster and support flags', async () => {
      (prisma.course.findUnique as any).mockResolvedValue(sampleCourse);
      (prisma.enrollment.count as any).mockResolvedValue(1);
      (prisma.enrollment.findMany as any)
        .mockResolvedValueOnce([
          {
            id: 'en-1',
            userId: studentUser.id,
            courseId: sampleCourse.id,
            status: EnrollmentStatus.ACTIVE,
            enrolledAt: new Date(),
            completedAt: null,
            user: studentUser,
          },
        ]) // paginated query
        .mockResolvedValueOnce([{ status: EnrollmentStatus.ACTIVE }]); // all enrollments for metrics

      (prisma.lessonProgress.count as any).mockResolvedValue(0); // 0 out of 2 lessons completed (< 50%)
      (prisma.quizAttempt.findMany as any).mockResolvedValue([]);

      const response = await request(app)
        .get(`/api/v1/instructor/courses/${sampleCourse.id}/progress?page=1&limit=20`)
        .set('Authorization', `Bearer ${instructorToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.course.id).toBe(sampleCourse.id);
      expect(response.body.data.pagination.total).toBe(1);

      const studentRecord = response.body.data.students[0];
      expect(studentRecord.studentId).toBe(studentUser.id);
      expect(studentRecord.progressPercentage).toBe(0);
      expect(studentRecord.needsSupport).toBe(true);
      expect(studentRecord.supportReason).toContain('Low course completion');
    });

    it('GET /api/v1/instructor/courses/:courseId/progress should reject cross-instructor with 403 FORBIDDEN_RESOURCE', async () => {
      (prisma.course.findUnique as any).mockResolvedValue(sampleCourse);

      const response = await request(app)
        .get(`/api/v1/instructor/courses/${sampleCourse.id}/progress`)
        .set('Authorization', `Bearer ${otherInstructorToken}`);

      expect(response.status).toBe(403);
      expect(response.body.error.code).toBe('FORBIDDEN_RESOURCE');
    });
  });

  // -------------------------------------------------------------
  // 3. Administrator Dashboard & Reports Tests
  // -------------------------------------------------------------
  describe('Administrator Global Dashboard & Reports (/api/v1/admin)', () => {
    it('GET /api/v1/admin/dashboard should return system-wide aggregate metrics', async () => {
      // Mock user counts
      (prisma.user.count as any)
        .mockResolvedValueOnce(50) // total
        .mockResolvedValueOnce(40) // students
        .mockResolvedValueOnce(8) // instructors
        .mockResolvedValueOnce(2); // admins

      // Mock programme counts
      (prisma.programme.count as any)
        .mockResolvedValueOnce(5)
        .mockResolvedValueOnce(4);

      // Mock course counts
      (prisma.course.count as any)
        .mockResolvedValueOnce(15)
        .mockResolvedValueOnce(10)
        .mockResolvedValueOnce(3)
        .mockResolvedValueOnce(2);

      // Mock enrollment counts
      (prisma.enrollment.count as any)
        .mockResolvedValueOnce(100)
        .mockResolvedValueOnce(70)
        .mockResolvedValueOnce(25)
        .mockResolvedValueOnce(5);

      // Mock quiz counts & attempts
      (prisma.quiz.count as any).mockResolvedValue(12);
      (prisma.quizAttempt.count as any).mockResolvedValue(200);
      (prisma.quizAttempt.findMany as any)
        .mockResolvedValueOnce([{ percentage: 80 }, { percentage: 90 }]) // evaluated attempts
        .mockResolvedValueOnce([]); // recent submissions

      (prisma.enrollment.findMany as any)
        .mockResolvedValueOnce([]) // recent enrollments
        .mockResolvedValueOnce([]); // recent completions

      const response = await request(app)
        .get('/api/v1/admin/dashboard')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);

      const data = response.body.data;
      expect(data.users.totalUsers).toBe(50);
      expect(data.courses.publishedCourses).toBe(10);
      expect(data.enrollments.globalCompletionRate).toBe(25); // 25 / 100 = 25%
      expect(data.assessments.averageAssessmentScore).toBe(85);
      expect(data.assessments.passRate).toBe(100);
    });

    it('GET /api/v1/admin/reports/enrollments should return paginated enrollments filterable by course and status', async () => {
      (prisma.enrollment.count as any)
        .mockResolvedValueOnce(1) // total
        .mockResolvedValueOnce(1) // active
        .mockResolvedValueOnce(0) // completed
        .mockResolvedValueOnce(0); // dropped

      (prisma.enrollment.findMany as any).mockResolvedValue([
        {
          id: 'en-1',
          enrolledAt: new Date(),
          status: EnrollmentStatus.ACTIVE,
          completedAt: null,
          user: studentUser,
          course: {
            id: sampleCourse.id,
            title: sampleCourse.title,
            programmeId: 'prog-1',
            programme: { id: 'prog-1', title: 'Graduate Trainee Programme' },
          },
        },
      ]);

      const response = await request(app)
        .get(`/api/v1/admin/reports/enrollments?courseId=${sampleCourse.id}&status=ACTIVE`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.summary.totalCount).toBe(1);
      expect(response.body.data.summary.statusBreakdown.ACTIVE).toBe(1);
      expect(response.body.data.items).toHaveLength(1);
      expect(response.body.data.items[0].course.title).toBe(sampleCourse.title);
    });

    it('GET /api/v1/admin/reports/completions should return course completions with average days to complete', async () => {
      (prisma.enrollment.count as any).mockResolvedValue(1);

      const enrolledDate = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
      const completedDate = new Date();

      (prisma.enrollment.findMany as any).mockResolvedValue([
        {
          id: 'en-comp-1',
          enrolledAt: enrolledDate,
          completedAt: completedDate,
          status: EnrollmentStatus.COMPLETED,
          user: studentUser,
          course: {
            id: sampleCourse.id,
            title: sampleCourse.title,
            programme: { id: 'prog-1', title: 'Graduate Trainee Programme' },
          },
        },
      ]);

      const response = await request(app)
        .get('/api/v1/admin/reports/completions')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.summary.totalCompletions).toBe(1);
      expect(response.body.data.summary.averageDaysToComplete).toBe(14);
      expect(response.body.data.items).toHaveLength(1);
    });

    it('GET /api/v1/admin/reports/assessments should return assessment attempts with pass rate and scores', async () => {
      (prisma.quizAttempt.count as any).mockResolvedValue(2);
      (prisma.quizAttempt.findMany as any)
        .mockResolvedValueOnce([
          { percentage: 80, status: AttemptStatus.EVALUATED },
          { percentage: 60, status: AttemptStatus.EVALUATED },
        ]) // matching attempts for summary
        .mockResolvedValueOnce([
          {
            id: 'att-1',
            quizId: 'quiz-1',
            attemptNumber: 1,
            status: AttemptStatus.EVALUATED,
            score: 16,
            maxScore: 20,
            percentage: 80,
            startedAt: new Date(),
            submittedAt: new Date(),
            student: studentUser,
            quiz: {
              id: 'quiz-1',
              title: 'Foundations Quiz',
              course: { id: sampleCourse.id, title: sampleCourse.title },
            },
          },
        ]); // paginated items

      const response = await request(app)
        .get('/api/v1/admin/reports/assessments')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.summary.totalAttempts).toBe(2);
      expect(response.body.data.summary.averageScore).toBe(70); // (80 + 60) / 2 = 70
      expect(response.body.data.summary.passedCount).toBe(1);
      expect(response.body.data.summary.passRate).toBe(50);
      expect(response.body.data.items).toHaveLength(1);
    });

    it('GET /api/v1/admin/dashboard should reject INSTRUCTOR and STUDENT with 403 Forbidden', async () => {
      const instructorRes = await request(app)
        .get('/api/v1/admin/dashboard')
        .set('Authorization', `Bearer ${instructorToken}`);

      expect(instructorRes.status).toBe(403);
      expect(instructorRes.body.success).toBe(false);

      const studentRes = await request(app)
        .get('/api/v1/admin/dashboard')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(studentRes.status).toBe(403);
      expect(studentRes.body.success).toBe(false);
    });
  });
});
