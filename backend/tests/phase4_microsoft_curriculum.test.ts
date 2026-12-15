import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import { PGlite } from '@electric-sql/pglite';
import { createServer } from 'pglite-server';
import {
  AccountStatus,
  AssignmentStatus,
  CourseApprovalStatus,
  CourseVisibility,
  EnrollmentStatus,
  PrismaClient,
  PublicationStatus,
  Role,
  TrainerApprovalStatus,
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
import {
  PHASE4_CURRICULUM_SPECS,
  PHASE4_FLAGSHIP_EXAM_CODES,
  seedMicrosoftPhase4Curriculum,
} from '../prisma/microsoftPhase4Seed.js';

describe('Phase 4 Microsoft Certification Curriculum Quality, Security & Acceptance Suite', () => {
  let pglite: PGlite;
  let pgServer: ReturnType<typeof createServer>;
  let prismaClient: PrismaClient;

  let adminId: string;
  let cloudTrainerId: string;
  let bizTrainerId: string;
  let studentId: string;
  let adminToken: string;
  let studentToken: string;
  let legacyCourseId: string;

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
    await new Promise<void>((resolve) => pgServer.listen(0, '127.0.0.1', () => resolve()));
    const address = pgServer.address();
    if (!address || typeof address === 'string') {
      throw new Error('Failed to bind PGlite server');
    }

    const dbUrl = `postgresql://postgres:postgres@127.0.0.1:${address.port}/postgres`;
    prismaClient = new PrismaClient({ datasources: { db: { url: dbUrl } } });
    await prismaClient.$connect();
    pgState.client = prismaClient;

    const passwordHash = await bcrypt.hash('TestPass123!', 4);

    const admin = await prismaClient.user.create({
      data: {
        name: 'Phase 4 Admin',
        email: 'admin.phase4@tgl.test',
        passwordHash,
        role: Role.ADMIN,
        accountStatus: AccountStatus.ACTIVE,
        trainerApprovalStatus: TrainerApprovalStatus.NOT_APPLICABLE,
      },
    });
    const cloudTrainer = await prismaClient.user.create({
      data: {
        name: 'Marcus Cloud Trainer',
        email: 'marcus.phase4@tgl.test',
        passwordHash,
        role: Role.INSTRUCTOR,
        accountStatus: AccountStatus.ACTIVE,
        trainerApprovalStatus: TrainerApprovalStatus.APPROVED,
      },
    });
    const bizTrainer = await prismaClient.user.create({
      data: {
        name: 'Elena Business Security Trainer',
        email: 'elena.phase4@tgl.test',
        passwordHash,
        role: Role.INSTRUCTOR,
        accountStatus: AccountStatus.ACTIVE,
        trainerApprovalStatus: TrainerApprovalStatus.APPROVED,
      },
    });
    const student = await prismaClient.user.create({
      data: {
        name: 'Samir Phase 4 Student',
        email: 'student.phase4@tgl.test',
        passwordHash,
        role: Role.STUDENT,
        accountStatus: AccountStatus.ACTIVE,
        trainerApprovalStatus: TrainerApprovalStatus.NOT_APPLICABLE,
      },
    });

    adminId = admin.id;
    cloudTrainerId = cloudTrainer.id;
    bizTrainerId = bizTrainer.id;
    studentId = student.id;

    adminToken = tokenService.signAuthToken({
      id: admin.id,
      email: admin.email,
      role: admin.role,
    });
    studentToken = tokenService.signAuthToken({
      id: student.id,
      email: student.email,
      role: student.role,
    });

    // Seed one legacy historical course + enrollment to verify Phase 3/4 preservation
    const legacyCourse = await prismaClient.course.create({
      data: {
        code: 'LEGACY-P4-CHECK',
        title: 'Legacy Workplace Skills Course',
        description: 'Historical legacy record that must remain archived without losing student history.',
        category: 'Employability',
        instructorId: bizTrainerId,
        visibility: CourseVisibility.PUBLIC,
        approvalStatus: CourseApprovalStatus.APPROVED,
        publicationStatus: PublicationStatus.PUBLISHED,
        isMicrosoftAligned: false,
      },
    });
    legacyCourseId = legacyCourse.id;
    await prismaClient.enrollment.create({
      data: {
        userId: studentId,
        courseId: legacyCourseId,
        status: EnrollmentStatus.COMPLETED,
        completedAt: new Date(),
      },
    });

    // Execute Phase 2 -> Phase 3 -> Phase 4 seeding pipeline
    await seedMicrosoftCertificationProgrammes(prismaClient, adminId);
    await seedMicrosoftCourseCatalogue(prismaClient, {
      adminId,
      cloudTrainerId,
      businessSecurityTrainerId: bizTrainerId,
    });
    const firstRun = await seedMicrosoftPhase4Curriculum(prismaClient, { adminId });
    expect(firstRun.upgradedFlagshipCount).toBe(16);
    expect(firstRun.gatedStarterDraftCount).toBe(37);
  }, 60000);

  afterAll(async () => {
    await prismaClient?.$disconnect();
    await new Promise<void>((resolve) => pgServer.close(() => resolve()));
    await pglite?.close();
  });

  it('publishes 16 complete Flagship Microsoft courses across all 9 active Programmes and safely holds 37 un-expanded tracks as DRAFT', async () => {
    const activeProgrammes = await prismaClient.programme.findMany({
      where: { status: 'ACTIVE', code: { startsWith: 'MS-' } },
      select: { id: true, code: true, title: true },
    });
    expect(activeProgrammes).toHaveLength(9);

    const publishedCourses = await prismaClient.course.findMany({
      where: { publicationStatus: PublicationStatus.PUBLISHED, isMicrosoftAligned: true },
      select: { id: true, examCode: true, programmeId: true, approvalStatus: true },
    });
    expect(publishedCourses).toHaveLength(16);

    const publishedCodes = new Set(publishedCourses.map((c) => c.examCode));
    for (const code of PHASE4_FLAGSHIP_EXAM_CODES) {
      expect(publishedCodes.has(code)).toBe(true);
    }

    // Verify all 9 active Programmes have at least 1 complete published course
    for (const prog of activeProgrammes) {
      const hasCourse = publishedCourses.some((c) => c.programmeId === prog.id);
      expect(hasCourse).toBe(true);
    }

    // Verify the remaining 37 starter tracks sit cleanly in DRAFT (quality gate)
    const draftMicrosoft = await prismaClient.course.findMany({
      where: { publicationStatus: PublicationStatus.DRAFT, isMicrosoftAligned: true },
      select: { id: true, examCode: true, retiredReason: true, approvalStatus: true },
    });
    expect(draftMicrosoft).toHaveLength(37);
    for (const draft of draftMicrosoft) {
      expect(draft.approvalStatus).toBe(CourseApprovalStatus.NONE);
      expect(draft.retiredReason).toContain('Phase 4 quality gate');
    }

    // Verify legacy course remained ARCHIVED with enrollment history intact
    const legacy = await prismaClient.course.findUnique({
      where: { id: legacyCourseId },
      select: { publicationStatus: true, enrollments: { select: { status: true } } },
    });
    expect(legacy?.publicationStatus).toBe(PublicationStatus.ARCHIVED);
    expect(legacy?.enrollments[0]?.status).toBe(EnrollmentStatus.COMPLETED);
  });

  it('verifies substantive content quality (6 modules, 12 non-HTML deep lessons, Learn/GitHub resources, 2 quizzes, 1 assignment, competencies) across all 16 Flagship courses', async () => {
    for (const spec of PHASE4_CURRICULUM_SPECS) {
      const course = await prismaClient.course.findUnique({
        where: { code: spec.examCode },
        include: {
          modules: {
            orderBy: { ordering: 'asc' },
            include: {
              lessons: {
                orderBy: { ordering: 'asc' },
                include: { resources: true },
              },
            },
          },
          quizzes: { include: { questions: true } },
          assignments: true,
          competencyMappings: true,
        },
      });

      expect(course).not.toBeNull();
      expect(course!.modules).toHaveLength(6);

      let resourceCount = 0;
      for (const mod of course!.modules) {
        expect(mod.learningObjectives.length).toBeGreaterThanOrEqual(1);
        expect(mod.estimatedDurationMinutes).toBeGreaterThan(0);
        expect(mod.lessons).toHaveLength(2);

        for (const lesson of mod.lessons) {
          expect(lesson.contentRef.length).toBeGreaterThanOrEqual(350);
          // Plain-text formatting rule: must NOT contain raw HTML tags since CourseLearningPage uses whitespace-pre-line
          expect(lesson.contentRef).not.toMatch(/<\/?(h1|p|div|span)>/i);
          expect(lesson.learningObjectives.length).toBeGreaterThanOrEqual(1);
          expect(lesson.durationMinutes).toBeGreaterThan(0);
          resourceCount += lesson.resources.length;

          for (const res of lesson.resources) {
            expect(res.url).toMatch(/^https:\/\/(learn\.microsoft\.com|docs\.github\.com)\//);
          }
        }
      }

      expect(resourceCount).toBeGreaterThanOrEqual(1);
      expect(course!.quizzes).toHaveLength(2);
      for (const quiz of course!.quizzes) {
        expect(quiz.publicationStatus).toBe(PublicationStatus.PUBLISHED);
        expect(quiz.questions.length).toBeGreaterThanOrEqual(4);
        for (const q of quiz.questions) {
          const parsed = JSON.parse(q.answerConfig);
          expect(Array.isArray(parsed.options)).toBe(true);
          expect(Array.isArray(parsed.correctAnswers)).toBe(true);
          expect(parsed.correctAnswers.length).toBeGreaterThanOrEqual(1);
          expect(typeof parsed.explanation).toBe('string');
          expect(parsed.explanation.length).toBeGreaterThan(10);
        }
      }

      expect(course!.assignments).toHaveLength(1);
      expect(course!.assignments[0]!.status).toBe(AssignmentStatus.PUBLISHED);
      expect(course!.competencyMappings.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('student catalogue API returns ONLY the 16 approved Flagship courses and hides all 37 draft tracks', async () => {
    const res = await request(app)
      .get('/api/v1/courses?approvedOnly=true&limit=60')
      .set('Authorization', `Bearer ${studentToken}`);

    expect(res.status).toBe(200);
    const items = res.body.data.items;
    expect(items).toHaveLength(16);
    expect(res.body.data.pagination.total).toBe(16);
    expect(items.every((c: any) => c.publicationStatus === 'PUBLISHED')).toBe(true);
    expect(items.every((c: any) => Number(c.totalLessons) === 12)).toBe(true);

    // Admin filter can inspect the 37 quality-gated draft tracks explicitly
    const adminDraftRes = await request(app)
      .get('/api/v1/courses?publicationStatus=DRAFT&limit=60')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(adminDraftRes.status).toBe(200);
    expect(adminDraftRes.body.data.items).toHaveLength(37);
  });

  it('protects lesson contentRef before enrollment, exposes detail/competencies/assignments, strips quiz answers before submit, and grades accurately on submit', async () => {
    const sc200 = await prismaClient.course.findUnique({
      where: { code: 'SC-200' },
      select: { id: true, programmeId: true },
    });
    expect(sc200).not.toBeNull();

    // Approve student in SC-200's parent programme before course discovery/enrollment
    if (sc200!.programmeId) {
      await prismaClient.programmeEnrollment.upsert({
        where: { studentId_programmeId: { studentId, programmeId: sc200!.programmeId } },
        update: { status: 'APPROVED', approvedAt: new Date(), reviewedAt: new Date() },
        create: {
          studentId,
          programmeId: sc200!.programmeId,
          status: 'APPROVED',
          approvedAt: new Date(),
          reviewedAt: new Date(),
        },
      });
    }

    // 1. Before enrollment: course detail exposes structure/metadata, assignments, competencies, but hides lesson contentRef
    const preEnrollRes = await request(app)
      .get(`/api/v1/courses/${sc200!.id}`)
      .set('Authorization', `Bearer ${studentToken}`);

    expect(preEnrollRes.status).toBe(200);
    const preCourse = preEnrollRes.body.data.course;
    expect(preCourse.modules).toHaveLength(6);
    expect(preCourse.modules[0].lessons).toHaveLength(2);
    expect(preCourse.modules[0].lessons[0].contentRef).toBeNull();
    expect(preCourse.modules[0].lessons[0].activityType).toBe('READING');
    expect(preCourse.assignments).toHaveLength(1);
    expect(preCourse.competencyMappings.length).toBeGreaterThanOrEqual(2);
    expect(preCourse.quizzes).toHaveLength(2);

    // 2. Enroll student into SC-200
    const enrollRes = await request(app)
      .post(`/api/v1/courses/${sc200!.id}/enroll`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({});
    expect([200, 201]).toContain(enrollRes.status);

    // 3. Post-enrollment: full lesson body + official links load cleanly
    const postEnrollRes = await request(app)
      .get(`/api/v1/courses/${sc200!.id}`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(postEnrollRes.status).toBe(200);
    const postCourse = postEnrollRes.body.data.course;
    expect(postCourse.modules[0].lessons[0].contentRef).toContain('MITRE ATT&CK');

    // 4. Quiz security: start checkpoint quiz and confirm correctAnswers & explanation are stripped from student attempt
    const checkpointQuizId = postCourse.quizzes.find((q: any) => q.assessmentType === 'PRACTICE').id;
    const startAttemptRes = await request(app)
      .post(`/api/v1/quizzes/${checkpointQuizId}/attempts`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect([200, 201]).toContain(startAttemptRes.status);

    const attempt = startAttemptRes.body.data.attempt;
    const returnedQuestions = startAttemptRes.body.data.questions;
    expect(returnedQuestions.length).toBe(4);
    for (const q of returnedQuestions) {
      const serialized = JSON.stringify(q);
      expect(serialized).not.toContain('correctAnswers');
      expect(serialized).not.toContain('explanation');
      expect(serialized).not.toContain('answerConfig');
      expect(Array.isArray(q.options)).toBe(true);
      expect(q.options.length).toBeGreaterThanOrEqual(2);
    }

    // 5. Look up true answers server-side (simulating student mastery) and submit attempt -> 100% score + explanations revealed
    const dbQuestions = await prismaClient.question.findMany({
      where: { quizId: checkpointQuizId },
      orderBy: { ordering: 'asc' },
    });
    const answersPayload = dbQuestions.map((q) => {
      const cfg = JSON.parse(q.answerConfig);
      return {
        questionId: q.id,
        submittedAnswer: cfg.correctAnswers[0],
      };
    });

    const submitRes = await request(app)
      .post(`/api/v1/quizzes/${checkpointQuizId}/submit`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ attemptId: attempt.id, answers: answersPayload });

    expect(submitRes.status).toBe(200);
    expect(submitRes.body.data.percentage).toBe(100);
    expect(submitRes.body.data.isPassed).toBe(true);
    expect(submitRes.body.data.status).toBe('EVALUATED');
    expect(submitRes.body.data.breakdown).toHaveLength(4);

    // 6. Verify attempt review endpoint reveals explanations cleanly post-evaluation
    const reviewRes = await request(app)
      .get(`/api/v1/quizzes/attempts/${attempt.id}`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(reviewRes.status).toBe(200);
    expect(JSON.stringify(reviewRes.body.data)).toContain('explanation');
  });

  it('is idempotent when seedMicrosoftPhase4Curriculum runs repeatedly', async () => {
    const secondRun = await seedMicrosoftPhase4Curriculum(prismaClient, { adminId });
    expect(secondRun.upgradedFlagshipCount).toBe(0);
    expect(secondRun.gatedStarterDraftCount).toBe(0);

    const az900 = await prismaClient.course.findUnique({
      where: { code: 'AZ-900' },
      select: { _count: { select: { quizzes: true, assignments: true, competencyMappings: true } } },
    });
    expect(az900?._count.quizzes).toBe(2);
    expect(az900?._count.assignments).toBe(1);
    expect(az900?._count.competencyMappings).toBe(3);
  });
});
