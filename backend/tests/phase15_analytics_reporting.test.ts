import { describe, it, expect, vi, beforeAll, afterAll, afterEach } from 'vitest';
import request from 'supertest';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import { PGlite } from '@electric-sql/pglite';
import { createServer } from 'pglite-server';
import { PrismaClient, Role } from '@prisma/client';

const pgState = vi.hoisted(() => ({
  client: null as PrismaClient | null,
}));

vi.mock('../src/lib/prisma.js', () => ({
  prisma: new Proxy(
    {},
    {
      get(_target, prop) {
        if (!pgState.client) {
          throw new Error('Test Prisma client accessed before PGlite setup completed.');
        }
        return (pgState.client as any)[prop];
      },
    }
  ),
  checkDatabaseConnection: vi.fn().mockResolvedValue({ isConnected: true, latencyMs: 2 }),
}));

import { app } from '../src/app.js';
import { tokenService } from '../src/services/tokenService.js';

describe('Phase 15 Real-Time LMS Analytics & Reporting E2E Suite', () => {
  let pglite: PGlite;
  let pgServer: ReturnType<typeof createServer>;
  let prismaClient: PrismaClient;

  let adminId: string;
  let trainer1Id: string;
  let trainer2Id: string;
  let pendingTrainerId: string;
  let student1Id: string;
  let emptyStudentId: string;
  let programmeId: string;
  let course1Id: string;
  let course2Id: string;
  let module1Id: string;
  let lesson1Id: string;
  let lesson2Id: string;
  let quiz1Id: string;
  let assignment1Id: string;
  let compCommId: string;

  let adminToken: string;
  let trainer1Token: string;
  let trainer2Token: string;
  let student1Token: string;
  let emptyStudentToken: string;

  beforeAll(async () => {
    pglite = new PGlite();
    await pglite.waitReady;

    const migrationsDir = path.resolve(process.cwd(), 'prisma/migrations');
    const migrationDirs = fs
      .readdirSync(migrationsDir, { withFileTypes: true })
      .filter((e) => e.isDirectory())
      .map((e) => e.name)
      .sort();

    for (const dir of migrationDirs) {
      const sqlFile = path.join(migrationsDir, dir, 'migration.sql');
      if (fs.existsSync(sqlFile)) {
        await pglite.exec(fs.readFileSync(sqlFile, 'utf8'));
      }
    }

    const passwordHash = bcrypt.hashSync('Password123!', 10);
    adminId = '10000000-0000-4000-8000-000000005001';
    trainer1Id = '11111111-1111-4111-8111-111111115001';
    trainer2Id = '22222222-2222-4222-8222-222222225002';
    pendingTrainerId = '22222222-2222-4222-8222-222222225003';
    student1Id = '33333333-3333-4333-8333-333333335001';
    emptyStudentId = '33333333-3333-4333-8333-333333335002';
    programmeId = '44444444-4444-4444-8444-444444445001';
    course1Id = '55555555-5555-4555-8555-555555555001';
    course2Id = '55555555-5555-4555-8555-555555555002';
    module1Id = '55555555-5555-4555-8555-555555555010';
    lesson1Id = '55555555-5555-4555-8555-555555555020';
    lesson2Id = '55555555-5555-4555-8555-555555555021';
    quiz1Id = '66666666-6666-4666-8666-666666665001';
    assignment1Id = '66666666-6666-4666-8666-666666665002';

    await pglite.query(
      'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "trainerApprovalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [adminId, 'Analytics Admin', 'admin.p15@tgl.local', passwordHash, 'ADMIN', 'ACTIVE', 'NONE']
    );
    await pglite.query(
      'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "trainerApprovalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [trainer1Id, 'Active Trainer One', 'trainer1.p15@tgl.local', passwordHash, 'INSTRUCTOR', 'ACTIVE', 'APPROVED']
    );
    await pglite.query(
      'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "trainerApprovalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [trainer2Id, 'Empty Trainer Two', 'trainer2.p15@tgl.local', passwordHash, 'INSTRUCTOR', 'ACTIVE', 'APPROVED']
    );
    await pglite.query(
      'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "trainerApprovalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [pendingTrainerId, 'Pending Trainer Three', 'trainer3.p15@tgl.local', passwordHash, 'INSTRUCTOR', 'ACTIVE', 'PENDING']
    );
    await pglite.query(
      'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "trainerApprovalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [student1Id, 'Analytics Student One', 'student1.p15@tgl.local', passwordHash, 'STUDENT', 'ACTIVE', 'NONE']
    );
    await pglite.query(
      'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "trainerApprovalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [emptyStudentId, 'Zero History Student', 'student2.p15@tgl.local', passwordHash, 'STUDENT', 'ACTIVE', 'NONE']
    );

    await pglite.query(
      'INSERT INTO "Programme" (id, title, description, "programmeType", status, "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW());',
      [programmeId, 'Data & Communication Track', 'Analytical workplace curriculum.', 'ESDP', 'ACTIVE']
    );

    await pglite.query(
      'INSERT INTO "Course" (id, title, description, "programmeId", "instructorId", "publicationStatus", "approvalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [course1Id, 'Operational Analytics 101', 'Live analytics course.', programmeId, trainer1Id, 'PUBLISHED', 'APPROVED']
    );
    await pglite.query(
      'INSERT INTO "Course" (id, title, description, "programmeId", "instructorId", "publicationStatus", "approvalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [course2Id, 'Draft Internal Workshop', 'Unpublished course.', programmeId, trainer1Id, 'DRAFT', 'NONE']
    );

    await pglite.query(
      'INSERT INTO "Module" (id, "courseId", title, ordering, "updatedAt") VALUES ($1, $2, $3, $4, NOW());',
      [module1Id, course1Id, 'Module 1: Core Metrics', 1]
    );
    await pglite.query(
      'INSERT INTO "Lesson" (id, "moduleId", title, "contentType", "contentRef", ordering, "publicationStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [lesson1Id, module1Id, 'Lesson 1: KPI Design', 'ARTICLE', 'KPI design text', 1, 'PUBLISHED']
    );
    await pglite.query(
      'INSERT INTO "Lesson" (id, "moduleId", title, "contentType", "contentRef", ordering, "publicationStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [lesson2Id, module1Id, 'Lesson 2: Cohort Metrics', 'ARTICLE', 'Cohort metrics text', 2, 'PUBLISHED']
    );

    // Enroll Student 1 in Course 1 on 2026-10-15 and complete Lesson 1 + Lesson 2 on 2026-11-10
    await pglite.query(
      'INSERT INTO "Enrollment" (id, "userId", "courseId", status, "enrolledAt", "completedAt") VALUES ($1, $2, $3, $4, $5, $6);',
      ['77777777-7777-4777-8777-777777775001', student1Id, course1Id, 'COMPLETED', '2026-10-15T10:00:00Z', '2026-11-10T15:00:00Z']
    );
    await pglite.query(
      'INSERT INTO "LessonProgress" (id, "userId", "lessonId", "isCompleted", "completedAt", "updatedAt") VALUES ($1, $2, $3, true, $4, NOW());',
      ['77777777-7777-4777-8777-777777775011', student1Id, lesson1Id, '2026-11-05T10:00:00Z']
    );
    await pglite.query(
      'INSERT INTO "LessonProgress" (id, "userId", "lessonId", "isCompleted", "completedAt", "updatedAt") VALUES ($1, $2, $3, true, $4, NOW());',
      ['77777777-7777-4777-8777-777777775012', student1Id, lesson2Id, '2026-11-10T14:00:00Z']
    );

    // Quiz with 1 EVALUATED (85%) and 1 SUBMITTED pending grading (for trainer workload test)
    await pglite.query(
      'INSERT INTO "Quiz" (id, "courseId", title, "timeLimitMinutes", "maxAttempts", "passingPercentage", "publicationStatus", "resultsReleased", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, true, NOW());',
      [quiz1Id, course1Id, 'Analytics Check', 20, 3, 70, 'PUBLISHED']
    );
    await pglite.query(
      'INSERT INTO "QuizAttempt" (id, "quizId", "studentId", "attemptNumber", status, score, "maxScore", percentage, "startedAt", "submittedAt") VALUES ($1, $2, $3, $4, $5::"AttemptStatus", $6, $7, $8, $9, $10);',
      ['66666666-6666-4666-8666-666666665101', quiz1Id, student1Id, 1, 'EVALUATED', 85, 100, 85, '2026-11-06T09:00:00Z', '2026-11-06T09:15:00Z']
    );
    await pglite.query(
      'INSERT INTO "QuizAttempt" (id, "quizId", "studentId", "attemptNumber", status, score, "maxScore", percentage, "startedAt", "submittedAt") VALUES ($1, $2, $3, $4, $5::"AttemptStatus", $6, $7, $8, $9, $10);',
      ['66666666-6666-4666-8666-666666665102', quiz1Id, student1Id, 2, 'SUBMITTED', 0, 100, 0, '2026-11-08T09:00:00Z', '2026-11-08T09:15:00Z']
    );

    // Assignment + 1 SUBMITTED ungraded submission (trainer workload test)
    await pglite.query(
      'INSERT INTO "Assignment" (id, "courseId", "createdById", title, instructions, "maxScore", status, "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7::"AssignmentStatus", NOW());',
      [assignment1Id, course1Id, trainer1Id, 'Analytics Capstone Memo', 'Submit your analysis.', 100, 'PUBLISHED']
    );
    await pglite.query(
      'INSERT INTO "AssignmentSubmission" (id, "assignmentId", "studentId", "submissionText", status, "submittedAt", "updatedAt") VALUES ($1, $2, $3, $4, $5::"SubmissionStatus", $6, NOW());',
      ['66666666-6666-4666-8666-666666665201', assignment1Id, student1Id, 'Capstone text', 'SUBMITTED', '2026-11-09T11:00:00Z']
    );

    // LearningActivity, Discussion, SessionAttendance, Competency, Certificate, LearningGoal
    await pglite.query(
      'INSERT INTO "LearningActivity" (id, "userId", "courseId", "lessonId", "activityType", title, "createdAt") VALUES ($1, $2, $3, $4, $5::"LearningActivityEvent", $6, $7);',
      ['88888888-8888-4888-8888-888888885001', student1Id, course1Id, lesson1Id, 'LESSON_COMPLETED', 'Completed KPI Design', '2026-11-05T10:05:00Z']
    );
    await pglite.query(
      'INSERT INTO "CourseDiscussion" (id, "courseId", "authorId", title, content, "createdAt", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, NOW());',
      ['88888888-8888-4888-8888-888888885010', course1Id, student1Id, 'KPI Clarity Question', 'How is pass rate computed?', '2026-11-07T10:00:00Z']
    );
    await pglite.query(
      'INSERT INTO "TrainingSession" (id, "courseId", "instructorId", title, "scheduledStart", "scheduledEnd", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, NOW());',
      ['88888888-8888-4888-8888-888888885020', course1Id, trainer1Id, 'Live Analytics Clinic', '2026-11-04T10:00:00Z', '2026-11-04T11:00:00Z']
    );
    await pglite.query(
      'INSERT INTO "SessionAttendance" (id, "sessionId", "studentId", status, "markedById") VALUES ($1, $2, $3, $4::"AttendanceStatus", $5);',
      ['88888888-8888-4888-8888-888888885021', '88888888-8888-4888-8888-888888885020', student1Id, 'PRESENT', trainer1Id]
    );

    const commRows = await pglite.query('SELECT id FROM "Competency" WHERE code = $1;', ['COMP-COMM']);
    compCommId = (commRows.rows[0] as { id: string }).id;
    await pglite.query(
      'INSERT INTO "StudentCompetencyProfile" (id, "studentId", "competencyId", status, "proficiencyScore", "evidenceCount", "updatedAt") VALUES ($1, $2, $3, $4::"CompetencyStatus", $5, $6, NOW());',
      ['88888888-8888-4888-8888-888888885030', student1Id, compCommId, 'DEMONSTRATED', 88, 1]
    );

    await pglite.query(
      'INSERT INTO "Certificate" (id, "certificateNumber", "verificationCode", "targetType", status, "studentId", "courseId", "programmeId", "recipientName", "courseTitle", "completionPercentage", "issuedAt") VALUES ($1, $2, $3, $4::"CertificateTargetType", $5::"CertificateStatus", $6, $7, $8, $9, $10, $11, $12);',
      ['88888888-8888-4888-8888-888888885040', 'TGL-2026-AN5001', 'VRF-AN5001AA', 'COURSE', 'ISSUED', student1Id, course1Id, programmeId, 'Analytics Student One', 'Operational Analytics 101', 100, '2026-11-10T16:00:00Z']
    );
    await pglite.query(
      'INSERT INTO "LearningGoal" (id, "studentId", title, "goalType", "targetCourseId", "targetValue", status, "updatedAt") VALUES ($1, $2, $3, $4::"LearningGoalType", $5, $6, $7::"LearningGoalStatus", NOW());',
      ['88888888-8888-4888-8888-888888885050', student1Id, 'Master Operational Analytics', 'COURSE_COMPLETION', course1Id, 100, 'COMPLETED']
    );

    pgServer = createServer(pglite);
    const port = await new Promise<number>((resolve) => {
      pgServer.listen(0, '127.0.0.1', () => {
        resolve((pgServer.address() as { port: number }).port);
      });
    });

    prismaClient = new PrismaClient({
      datasources: {
        db: { url: `postgresql://postgres:postgres@127.0.0.1:${port}/postgres?schema=public` },
      },
    });
    await prismaClient.$connect();
    pgState.client = prismaClient;

    adminToken = tokenService.signAuthToken({ id: adminId, email: 'admin.p15@tgl.local', role: Role.ADMIN });
    trainer1Token = tokenService.signAuthToken({ id: trainer1Id, email: 'trainer1.p15@tgl.local', role: Role.INSTRUCTOR });
    trainer2Token = tokenService.signAuthToken({ id: trainer2Id, email: 'trainer2.p15@tgl.local', role: Role.INSTRUCTOR });
    student1Token = tokenService.signAuthToken({ id: student1Id, email: 'student1.p15@tgl.local', role: Role.STUDENT });
    emptyStudentToken = tokenService.signAuthToken({ id: emptyStudentId, email: 'student2.p15@tgl.local', role: Role.STUDENT });
  }, 30000);

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    pgState.client = null;
    if (prismaClient) await prismaClient.$disconnect();
    if (pgServer) {
      await new Promise<void>((resolve) => pgServer.close(() => resolve()));
    }
    if (pglite) await pglite.close();
  });

  it('returns clean empty datasets without errors for users or date ranges with no records', async () => {
    const emptyStudentRes = await request(app)
      .get('/api/v1/student/analytics')
      .set('Authorization', `Bearer ${emptyStudentToken}`);
    expect(emptyStudentRes.status).toBe(200);
    expect(emptyStudentRes.body.data.summary.enrolledCoursesCount).toBe(0);
    expect(emptyStudentRes.body.data.summary.overallCompletionRate).toBe(0);
    expect(emptyStudentRes.body.data.activityTrend).toEqual([]);

    const emptyTrainerRes = await request(app)
      .get('/api/v1/instructor/analytics')
      .set('Authorization', `Bearer ${trainer2Token}`);
    expect(emptyTrainerRes.status).toBe(200);
    expect(emptyTrainerRes.body.data.overview.coursesCount).toBe(0);
    expect(emptyTrainerRes.body.data.overview.totalPendingGradingWorkload).toBe(0);
    expect(emptyTrainerRes.body.data.courseBreakdown).toEqual([]);

    const futureAdminRes = await request(app)
      .get('/api/v1/admin/analytics?startDate=2099-01-01&endDate=2099-12-31')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(futureAdminRes.status).toBe(200);
    expect(futureAdminRes.body.data.overview.totalEnrollments).toBe(0);
    expect(futureAdminRes.body.data.enrollmentTrends).toEqual([]);
  });

  it('computes real student analytics with date filters, CSV export, and role boundaries', async () => {
    const res = await request(app)
      .get('/api/v1/student/analytics?startDate=2026-11-01&endDate=2026-11-30')
      .set('Authorization', `Bearer ${student1Token}`);
    expect(res.status).toBe(200);

    const s = res.body.data.summary;
    expect(s.enrolledCoursesCount).toBe(1);
    expect(s.completedCoursesCount).toBe(1);
    expect(s.overallCompletionRate).toBe(100);
    expect(s.lessonsCompletedInRange).toBe(2);
    expect(s.evaluatedQuizzesCount).toBe(1);
    expect(s.averageQuizScore).toBe(85);
    expect(s.competenciesDemonstrated).toBe(1);
    expect(s.certificatesIssued).toBe(1);
    expect(s.achievedLearningGoals).toBe(1);
    expect(s.learningActivitiesCount).toBe(1);

    // Date range excluding November reduces in-range completions & activities to 0
    const octRes = await request(app)
      .get('/api/v1/student/analytics?startDate=2026-10-01&endDate=2026-10-31')
      .set('Authorization', `Bearer ${student1Token}`);
    expect(octRes.status).toBe(200);
    expect(octRes.body.data.summary.lessonsCompletedInRange).toBe(0);
    expect(octRes.body.data.summary.learningActivitiesCount).toBe(0);

    const csvRes = await request(app)
      .get('/api/v1/student/analytics?format=csv')
      .set('Authorization', `Bearer ${student1Token}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.text).toContain('Operational Analytics 101');

    // Students cannot access trainer or admin analytics
    const forbidTrainer = await request(app)
      .get('/api/v1/instructor/analytics')
      .set('Authorization', `Bearer ${student1Token}`);
    expect(forbidTrainer.status).toBe(403);

    const forbidAdmin = await request(app)
      .get('/api/v1/admin/analytics')
      .set('Authorization', `Bearer ${student1Token}`);
    expect(forbidAdmin.status).toBe(403);
  });

  it('computes real trainer analytics, grading workload, participation, and enforces course ownership', async () => {
    const res = await request(app)
      .get(`/api/v1/instructor/analytics?courseId=${course1Id}`)
      .set('Authorization', `Bearer ${trainer1Token}`);
    expect(res.status).toBe(200);

    const ov = res.body.data.overview;
    expect(ov.coursesCount).toBe(1);
    expect(ov.totalEnrollments).toBe(1);
    expect(ov.completedEnrollments).toBe(1);
    expect(ov.averageCourseCompletion).toBe(100);
    expect(ov.participationEvents).toBe(1);
    expect(ov.discussionPostsCount).toBe(1);
    expect(ov.attendancePresentCount).toBe(1);
    expect(ov.pendingQuizGradingCount).toBe(1);
    expect(ov.pendingAssignmentGradingCount).toBe(1);
    expect(ov.totalPendingGradingWorkload).toBe(2);
    expect(ov.averageQuizScore).toBe(85);
    expect(ov.competencyDemonstratedCount).toBe(1);
    expect(ov.certificatesIssuedCount).toBe(1);

    // Trainer 2 CANNOT inspect Trainer 1's course analytics
    const crossRes = await request(app)
      .get(`/api/v1/instructor/analytics?courseId=${course1Id}`)
      .set('Authorization', `Bearer ${trainer2Token}`);
    expect(crossRes.status).toBe(403);

    const csvRes = await request(app)
      .get('/api/v1/instructor/analytics?format=csv')
      .set('Authorization', `Bearer ${trainer1Token}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.text).toContain('Operational Analytics 101');
  });

  it('computes real admin platform analytics, trends, competency distribution, and date-filtered reports', async () => {
    const res = await request(app)
      .get(`/api/v1/admin/analytics?programmeId=${programmeId}&startDate=2026-10-01&endDate=2026-11-30`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);

    const ov = res.body.data.overview;
    expect(ov.totalStudents).toBe(2);
    expect(ov.activeTrainers).toBe(2); // trainer1 & trainer2 APPROVED; pendingTrainer excluded
    expect(ov.publishedCourses).toBe(1);
    expect(ov.draftCourses).toBe(1);
    expect(ov.totalEnrollments).toBe(1);
    expect(ov.completedEnrollments).toBe(1);
    expect(ov.completionRate).toBe(100);
    expect(ov.averageAssessmentScore).toBe(85);
    expect(ov.assessmentPassRate).toBe(100);
    expect(ov.certificatesIssuedCount).toBe(1);
    expect(ov.engagementEventsTotal).toBe(1);
    expect(ov.lessonsCompletedInPeriod).toBe(2);
    expect(ov.discussionPostsInPeriod).toBe(1);

    expect(res.body.data.enrollmentTrends.length).toBeGreaterThanOrEqual(1);
    expect(
      res.body.data.programmePerformance.some(
        (p: any) => p.programmeId === programmeId && p.completionRate === 100
      )
    ).toBe(true);
    expect(
      res.body.data.competencyDistribution.some(
        (c: any) => c.code === 'COMP-COMM' && c.demonstrated === 1
      )
    ).toBe(true);

    // Admin CSV export
    const csvRes = await request(app)
      .get('/api/v1/admin/analytics/export')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.text).toContain('Data & Communication Track');

    // Optimized admin reports endpoints also verify cleanly with YYYY-MM-DD filters
    const enrReport = await request(app)
      .get('/api/v1/admin/reports/enrollments?startDate=2026-10-01&endDate=2026-10-31')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(enrReport.status).toBe(200);
    expect(enrReport.body.data.summary.totalCount).toBe(1);

    const assReport = await request(app)
      .get('/api/v1/admin/reports/assessments?startDate=2026-11-01&endDate=2026-11-30')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(assReport.status).toBe(200);
    expect(assReport.body.data.summary.averageScore).toBe(85);
  });
});
