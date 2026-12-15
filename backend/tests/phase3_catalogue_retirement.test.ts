import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import { PGlite } from '@electric-sql/pglite';
import { createServer } from 'pglite-server';
import {
  AssignmentStatus,
  AttemptStatus,
  ContentType,
  CourseApprovalStatus,
  CourseVisibility,
  EnrollmentStatus,
  PrismaClient,
  ProgrammeStatus,
  ProgrammeType,
  PublicationStatus,
  QuestionType,
  Role,
  SubmissionStatus,
  TrainerApprovalStatus,
  AccountStatus,
} from '@prisma/client';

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
import { seedMicrosoftCertificationProgrammes } from '../prisma/microsoftProgrammesSeed.js';
import { seedMicrosoftCourseCatalogue } from '../prisma/microsoftCoursesSeed.js';

describe('Phase 3 Legacy Course Retirement & Microsoft Certification Catalogue Acceptance Suite', () => {
  let pglite: PGlite;
  let pgServer: ReturnType<typeof createServer>;
  let prismaClient: PrismaClient;

  let adminId: string;
  let cloudTrainerId: string;
  let bizTrainerId: string;
  let studentId: string;
  let adminToken: string;
  let studentToken: string;

  let legacyPublishedCourseId: string;
  let legacyDraftCourseId: string;
  let legacyQuizId: string;
  let legacyCertificateNumber: string;

  beforeAll(async () => {
    pglite = new PGlite();
    await pglite.waitReady;

    const migrationsDir = path.resolve(process.cwd(), 'prisma/migrations');
    const migrationDirs = fs
      .readdirSync(migrationsDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();

    for (const dir of migrationDirs) {
      const sqlFile = path.join(migrationsDir, dir, 'migration.sql');
      if (!fs.existsSync(sqlFile)) continue;
      let sql = fs.readFileSync(sqlFile, 'utf8');
      if (sql.charCodeAt(0) === 0xfeff) sql = sql.slice(1);
      await pglite.exec(sql);
    }

    pgServer = createServer(pglite);
    await new Promise<void>((resolve) => {
      pgServer.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = pgServer.address();
    const port = typeof addr === 'object' && addr ? addr.port : 5432;
    const url = `postgresql://postgres:postgres@127.0.0.1:${port}/postgres?schema=public`;

    prismaClient = new PrismaClient({ datasourceUrl: url });
    await prismaClient.$connect();
    pgState.client = prismaClient;

    const hash = bcrypt.hashSync('Password123!', 10);
    adminId = '11111111-1111-4111-8111-111111110301';
    cloudTrainerId = '22222222-2222-4222-8222-222222220301';
    bizTrainerId = '22222222-2222-4222-8222-222222220302';
    studentId = '33333333-3333-4333-8333-333333330301';

    await prismaClient.user.createMany({
      data: [
        {
          id: adminId,
          name: 'Phase 3 Admin',
          email: 'p3.admin@test.tgl.local',
          passwordHash: hash,
          role: Role.ADMIN,
          accountStatus: AccountStatus.ACTIVE,
        },
        {
          id: cloudTrainerId,
          name: 'Cloud Trainer',
          email: 'p3.cloud@test.tgl.local',
          passwordHash: hash,
          role: Role.INSTRUCTOR,
          accountStatus: AccountStatus.ACTIVE,
          trainerApprovalStatus: TrainerApprovalStatus.APPROVED,
        },
        {
          id: bizTrainerId,
          name: 'Business Security Trainer',
          email: 'p3.bizsec@test.tgl.local',
          passwordHash: hash,
          role: Role.INSTRUCTOR,
          accountStatus: AccountStatus.ACTIVE,
          trainerApprovalStatus: TrainerApprovalStatus.APPROVED,
        },
        {
          id: studentId,
          name: 'Historical Learner',
          email: 'p3.student@test.tgl.local',
          passwordHash: hash,
          role: Role.STUDENT,
          accountStatus: AccountStatus.ACTIVE,
        },
      ],
    });

    adminToken = tokenService.signAuthToken({ id: adminId, email: 'p3.admin@test.tgl.local', role: Role.ADMIN });
    studentToken = tokenService.signAuthToken({ id: studentId, email: 'p3.student@test.tgl.local', role: Role.STUDENT });

    // Create historical legacy programme & courses WITH real enrollment, progress, quiz grade, submission, and certificate
    const legacyProg = await prismaClient.programme.create({
      data: {
        id: '66666666-6666-4666-8666-666666666661',
        title: 'Employability Skills Acceleration Programme (ESDP)',
        description: 'Legacy employability programme.',
        programmeType: ProgrammeType.ESDP,
        status: ProgrammeStatus.ACTIVE,
      },
    });

    const legacyPub = await prismaClient.course.create({
      data: {
        id: '77777777-7777-4777-8777-777777777771',
        title: 'Workplace Critical Thinking & Problem Solving',
        description: 'Legacy non-Microsoft employability course with student history.',
        category: 'Employability',
        programmeId: legacyProg.id,
        instructorId: cloudTrainerId,
        publicationStatus: PublicationStatus.PUBLISHED,
        approvalStatus: CourseApprovalStatus.APPROVED,
        visibility: CourseVisibility.PUBLIC,
        isDemo: true,
      },
    });
    legacyPublishedCourseId = legacyPub.id;

    const legacyDraft = await prismaClient.course.create({
      data: {
        title: 'Test Course Draft Unrelated',
        description: 'Legacy draft QA course.',
        programmeId: legacyProg.id,
        instructorId: cloudTrainerId,
        publicationStatus: PublicationStatus.DRAFT,
        approvalStatus: CourseApprovalStatus.PENDING_REVIEW,
      },
    });
    legacyDraftCourseId = legacyDraft.id;

    const mod = await prismaClient.module.create({
      data: {
        courseId: legacyPublishedCourseId,
        title: 'Legacy Module 1',
        ordering: 1,
        publicationStatus: PublicationStatus.PUBLISHED,
      },
    });

    const lesson = await prismaClient.lesson.create({
      data: {
        moduleId: mod.id,
        title: 'Legacy Lesson 1.1',
        contentType: ContentType.ARTICLE,
        contentRef: '<p>Legacy historical content preserved.</p>',
        ordering: 1,
        publicationStatus: PublicationStatus.PUBLISHED,
      },
    });

    await prismaClient.enrollment.create({
      data: {
        userId: studentId,
        courseId: legacyPublishedCourseId,
        status: EnrollmentStatus.COMPLETED,
        completedAt: new Date(),
      },
    });

    await prismaClient.lessonProgress.create({
      data: {
        userId: studentId,
        lessonId: lesson.id,
        isCompleted: true,
        completedAt: new Date(),
      },
    });

    const quiz = await prismaClient.quiz.create({
      data: {
        courseId: legacyPublishedCourseId,
        moduleId: mod.id,
        title: 'Legacy Problem Solving Assessment',
        passingPercentage: 70,
        publicationStatus: PublicationStatus.PUBLISHED,
      },
    });
    legacyQuizId = quiz.id;

    await prismaClient.question.create({
      data: {
        quizId: quiz.id,
        questionText: 'What is 5 Whys used for?',
        questionType: QuestionType.MULTIPLE_CHOICE,
        answerConfig: JSON.stringify({ options: ['Root cause analysis', 'Typing speed'], correctAnswer: 'Root cause analysis' }),
        marks: 10,
        ordering: 1,
      },
    });

    await prismaClient.quizAttempt.create({
      data: {
        quizId: quiz.id,
        studentId,
        attemptNumber: 1,
        status: AttemptStatus.EVALUATED,
        score: 10,
        maxScore: 10,
        percentage: 100,
        submittedAt: new Date(),
      },
    });

    const assignment = await prismaClient.assignment.create({
      data: {
        courseId: legacyPublishedCourseId,
        createdById: cloudTrainerId,
        title: 'Legacy Root Cause Reflection',
        instructions: 'Write a 200-word summary applying 5 Whys.',
        status: AssignmentStatus.PUBLISHED,
      },
    });

    await prismaClient.assignmentSubmission.create({
      data: {
        assignmentId: assignment.id,
        studentId,
        submissionText: 'Preserved student reflection response.',
        status: SubmissionStatus.GRADED,
        score: 92,
        feedback: 'Well reasoned.',
        gradedById: cloudTrainerId,
        gradedAt: new Date(),
      },
    });

    legacyCertificateNumber = 'TGL-CERT-LEGACY-2026-0001';
    await prismaClient.certificate.create({
      data: {
        certificateNumber: legacyCertificateNumber,
        verificationCode: 'VERIFY-LEGACY-0001',
        studentId,
        courseId: legacyPublishedCourseId,
        programmeId: legacyProg.id,
        issuedById: adminId,
        recipientName: 'Historical Learner',
        courseTitle: 'Workplace Critical Thinking & Problem Solving',
        programmeTitle: 'Employability Skills Acceleration Programme (ESDP)',
        completionPercentage: 100,
        assessmentAverage: 100,
      },
    });

    // Run Phase 2 Programmes seed + Phase 3 Retirement & Microsoft Catalogue Seed
    await seedMicrosoftCertificationProgrammes(prismaClient, adminId);
    await seedMicrosoftCourseCatalogue(prismaClient, {
      adminId,
      cloudTrainerId,
      businessSecurityTrainerId: bizTrainerId,
    });
  }, 60000);

  afterAll(async () => {
    await prismaClient?.$disconnect();
    pgServer?.close();
    await pglite?.close();
  });

  it('retires all legacy courses safely while displaying strictly 53 approved Microsoft courses in student discovery', async () => {
    const legacyPub = await prismaClient.course.findUnique({ where: { id: legacyPublishedCourseId } });
    const legacyDraft = await prismaClient.course.findUnique({ where: { id: legacyDraftCourseId } });
    expect(legacyPub?.publicationStatus).toBe(PublicationStatus.ARCHIVED);
    expect(legacyPub?.retiredReason).toContain('Phase 3');
    expect(legacyDraft?.publicationStatus).toBe(PublicationStatus.ARCHIVED);

    // Student catalogue shows all 53 approved Microsoft courses and zero legacy courses
    const res = await request(app)
      .get('/api/v1/courses?limit=100&approvedOnly=true')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(res.status).toBe(200);
    const items = res.body.data.items;
    expect(items).toHaveLength(53);
    expect(res.body.data.pagination.total).toBe(53);

    const titles = items.map((c: any) => c.title);
    expect(titles).not.toContain('Workplace Critical Thinking & Problem Solving');
    expect(titles).not.toContain('Test Course Draft Unrelated');

    // Verify metadata fields on AZ-900 card payload
    const az900 = items.find((c: any) => c.examCode === 'AZ-900');
    expect(az900).toBeTruthy();
    expect(az900.programme?.code).toBe('MS-CLOUD-AI-FUND');
    expect(az900.certificationTitle).toBe('Azure Fundamentals');
    expect(az900.learningObjectives.length).toBeGreaterThanOrEqual(3);
    expect(az900.skillsCovered.length).toBeGreaterThanOrEqual(3);
    expect(az900.estimatedDurationMinutes).toBe(600);
    expect(az900._count?.modules).toBe(6);
    expect(az900.totalLessons).toBe(6);

    // Ensure no duplicate examCodes
    const uniqueExamCodes = new Set(items.map((c: any) => c.examCode));
    expect(uniqueExamCodes.size).toBe(53);
  });

  it('hides draft, pending_review, rejected, and archived courses from student discovery', async () => {
    // Create temporary non-approved Microsoft-like courses to confirm filtering
    await prismaClient.course.createMany({
      data: [
        {
          title: 'AZ-999 Pending Review Course',
          description: 'Awaiting admin review',
          instructorId: cloudTrainerId,
          publicationStatus: PublicationStatus.PUBLISHED,
          approvalStatus: CourseApprovalStatus.PENDING_REVIEW,
          visibility: CourseVisibility.PUBLIC,
        },
        {
          title: 'AZ-998 Rejected Course',
          description: 'Rejected course',
          instructorId: cloudTrainerId,
          publicationStatus: PublicationStatus.PUBLISHED,
          approvalStatus: CourseApprovalStatus.REJECTED,
          visibility: CourseVisibility.PUBLIC,
        },
        {
          title: 'AZ-997 Draft Course',
          description: 'Draft course',
          instructorId: cloudTrainerId,
          publicationStatus: PublicationStatus.DRAFT,
          approvalStatus: CourseApprovalStatus.NONE,
          visibility: CourseVisibility.PUBLIC,
        },
      ],
    });

    const studentSearch = await request(app)
      .get('/api/v1/courses?search=AZ-99&approvedOnly=true')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(studentSearch.status).toBe(200);
    expect(studentSearch.body.data.items).toHaveLength(0);

    // Also without approvedOnly=true, pending/rejected/draft must stay hidden from students
    const defaultStudentSearch = await request(app)
      .get('/api/v1/courses?search=AZ-99')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(defaultStudentSearch.status).toBe(200);
    expect(defaultStudentSearch.body.data.items).toHaveLength(0);
  });

  it('supports search by examCode, programme/category/level filters, pagination, and course detail access', async () => {
    const searchRes = await request(app).get('/api/v1/courses?search=SC-200&approvedOnly=true');
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data.items).toHaveLength(1);
    expect(searchRes.body.data.items[0].examCode).toBe('SC-200');

    const secFilter = await request(app).get('/api/v1/courses?category=Security&approvedOnly=true&limit=20');
    expect(secFilter.status).toBe(200);
    expect(secFilter.body.data.items).toHaveLength(7);

    const businessTier = await request(app).get('/api/v1/courses?certificationLevel=Business&approvedOnly=true');
    expect(businessTier.status).toBe(200);
    expect(businessTier.body.data.items).toHaveLength(2);

    const page1 = await request(app).get('/api/v1/courses?page=1&limit=9&approvedOnly=true&sortBy=examCode');
    const page6 = await request(app).get('/api/v1/courses?page=6&limit=9&approvedOnly=true&sortBy=examCode');
    expect(page1.body.data.items).toHaveLength(9);
    expect(page6.body.data.items).toHaveLength(8);
    expect(page1.body.data.pagination.totalPages).toBe(6);

    const detailRes = await request(app).get(`/api/v1/courses/${searchRes.body.data.items[0].id}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.course.modules).toHaveLength(6);
    expect(detailRes.body.data.course.programme.title).toContain('Security');
  });

  it('preserves historical enrollments, grades, submissions, trainer ownership, and public certificate verification', async () => {
    // Enrolled historical learner retains access to their retired/archived course details & quiz results
    const histCourseRes = await request(app)
      .get(`/api/v1/courses/${legacyPublishedCourseId}`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(histCourseRes.status).toBe(200);
    expect(histCourseRes.body.data.course.isReadOnlyArchive).toBe(true);
    expect(histCourseRes.body.data.course.enrollment.status).toBe('COMPLETED');

    const myCoursesRes = await request(app)
      .get('/api/v1/student/courses')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(myCoursesRes.status).toBe(200);
    const enrolledList = myCoursesRes.body.data.courses || myCoursesRes.body.data.enrollments || myCoursesRes.body.data.items || [];
    const legacyEnrollmentEntry = enrolledList.find((c: any) => (c.course?.id || c.courseId || c.id) === legacyPublishedCourseId);
    expect(legacyEnrollmentEntry).toBeTruthy();
    expect(legacyEnrollmentEntry.course.isArchived).toBe(true);

    const quizHistRes = await request(app)
      .get('/api/v1/student/quiz-attempts')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(quizHistRes.status).toBe(200);
    const attemptList = quizHistRes.body.data.attempts || [];
    const legacyAttempt = attemptList.find((a: any) => a.quizId === legacyQuizId || a.quiz?.id === legacyQuizId);
    expect(legacyAttempt).toBeTruthy();
    expect(legacyAttempt.percentage).toBe(100);

    const assignmentsRes = await request(app)
      .get('/api/v1/student/assignments')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(assignmentsRes.status).toBe(200);
    const assignmentList = assignmentsRes.body.data.assignments || [];
    const legacyAssign = assignmentList.find((a: any) => a.courseId === legacyPublishedCourseId);
    expect(legacyAssign).toBeTruthy();
    expect(legacyAssign.mySubmission?.score).toBe(92);

    // Public certificate verification & personal certificate list remain valid for retired legacy course
    const certVerify = await request(app).get('/api/v1/certificates/verify/VERIFY-LEGACY-0001');
    expect(certVerify.status).toBe(200);
    expect(certVerify.body.data.verification.certificateNumber).toBe(legacyCertificateNumber);

    const myCerts = await request(app)
      .get('/api/v1/certificates/my')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(myCerts.status).toBe(200);
    expect(myCerts.body.data.certificates.some((c: any) => c.certificateNumber === legacyCertificateNumber)).toBe(true);

    // Trainer ownership & Admin oversight still see retired course cleanly
    const adminCourses = await request(app)
      .get('/api/v1/courses?publicationStatus=ARCHIVED&limit=50')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminCourses.status).toBe(200);
    expect(adminCourses.body.data.items.some((c: any) => c.id === legacyPublishedCourseId)).toBe(true);

    // Re-running catalogue seed is completely idempotent (no duplicates created)
    await seedMicrosoftCourseCatalogue(prismaClient, {
      adminId,
      cloudTrainerId,
      businessSecurityTrainerId: bizTrainerId,
    });
    expect(await prismaClient.course.count({ where: { isMicrosoftAligned: true } })).toBe(53);
  });
});
