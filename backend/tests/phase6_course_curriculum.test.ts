import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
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

describe('Phase 6 Course & Curriculum Management E2E Suite', () => {
  let pglite: PGlite;
  let pgServer: ReturnType<typeof createServer>;
  let prismaClient: PrismaClient;

  let adminId: string;
  let adminToken: string;
  let instructorId: string;
  let instructorToken: string;
  let studentId: string;
  let studentToken: string;
  let programmeId: string;
  let legacyCourseId: string;
  let workflowCourseId: string;
  let moduleId: string;
  let lessonId: string;

  beforeAll(async () => {
    pglite = new PGlite();
    await pglite.waitReady;

    const migrationsDir = path.join(__dirname, '..', 'prisma', 'migrations');
    const migrationOrder = [
      '20261009183000_init',
      '20261201183000_phase1_stabilization_columns',
      '20261201190000_phase2_architecture_integrity',
      '20261205070000_phase5_organization_training_admin',
    ];
    for (const dir of migrationOrder) {
      await pglite.exec(fs.readFileSync(path.join(migrationsDir, dir, 'migration.sql'), 'utf8'));
    }

    const passwordHash = bcrypt.hashSync('Password123!', 10);
    adminId = '11111111-1111-4111-8111-111111116001';
    instructorId = '22222222-2222-4222-8222-222222226002';
    studentId = '33333333-3333-4333-8333-333333336003';
    programmeId = '66666666-6666-4666-8666-666666666001';
    legacyCourseId = '77777777-7777-4777-8777-777777776001';

    await pglite.query(
      'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "trainerApprovalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [adminId, 'Phase 6 Admin', 'admin.p6@tgl.local', passwordHash, 'ADMIN', 'ACTIVE', 'NONE']
    );
    await pglite.query(
      'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "trainerApprovalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [instructorId, 'Phase 6 Trainer', 'trainer.p6@tgl.local', passwordHash, 'INSTRUCTOR', 'ACTIVE', 'APPROVED']
    );
    await pglite.query(
      'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "trainerApprovalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [studentId, 'Phase 6 Student', 'student.p6@tgl.local', passwordHash, 'STUDENT', 'ACTIVE', 'NONE']
    );
    await pglite.query(
      'INSERT INTO "Programme" (id, title, description, "programmeType", status, "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW());',
      [programmeId, 'ESDP Track', 'Employability skills curriculum stream', 'ESDP', 'ACTIVE']
    );
    await pglite.query(
      'INSERT INTO "Course" (id, title, description, "programmeId", "instructorId", "publicationStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, NOW());',
      [
        legacyCourseId,
        'Legacy Published Course',
        'Pre-existing published course preserved during Phase 6 additive migration.',
        programmeId,
        instructorId,
        'PUBLISHED',
      ]
    );

    // Apply Phase 6 migration twice for idempotency check
    const p6Sql = fs.readFileSync(
      path.join(migrationsDir, '20261205080000_phase6_course_curriculum_management', 'migration.sql'),
      'utf8'
    );
    await pglite.exec(p6Sql);
    await pglite.exec(p6Sql);

    // Apply any subsequent additive migrations (e.g. Phase 7) so generated PrismaClient matches table columns
    const laterDirs = fs
      .readdirSync(migrationsDir, { withFileTypes: true })
      .filter((e) => e.isDirectory() && e.name > '20261205080000_phase6_course_curriculum_management')
      .map((e) => e.name)
      .sort();
    for (const dir of laterDirs) {
      const sqlFile = path.join(migrationsDir, dir, 'migration.sql');
      if (fs.existsSync(sqlFile)) {
        await pglite.exec(fs.readFileSync(sqlFile, 'utf8'));
      }
    }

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

    adminToken = tokenService.signAuthToken({ id: adminId, email: 'admin.p6@tgl.local', role: Role.ADMIN });
    instructorToken = tokenService.signAuthToken({
      id: instructorId,
      email: 'trainer.p6@tgl.local',
      role: Role.INSTRUCTOR,
    });
    studentToken = tokenService.signAuthToken({ id: studentId, email: 'student.p6@tgl.local', role: Role.STUDENT });
  }, 45000);

  afterAll(async () => {
    await prismaClient?.$disconnect().catch(() => {});
    if (pgServer) {
      await new Promise<void>((resolve) => pgServer.close(() => resolve()));
    }
    await pglite?.close().catch(() => {});
  });

  it('preserves existing published courses and backfills approvalStatus to APPROVED', async () => {
    const legacy = await prismaClient.course.findUnique({ where: { id: legacyCourseId } });
    expect(legacy).not.toBeNull();
    expect(legacy?.approvalStatus).toBe('APPROVED');
    expect(legacy?.difficultyLevel).toBe('BEGINNER');
    expect(legacy?.visibility).toBe('PUBLIC');
    expect(legacy?.enrollmentMode).toBe('SELF_ENROLL');
  });

  it('Trainer Workflow: create rich draft -> add module & lesson -> attach resource -> submit -> Admin feedback -> approve & publish + version snapshot', async () => {
    // 1. Trainer creates a rich draft course
    const createRes = await request(app)
      .post('/api/v1/courses')
      .set('Authorization', `Bearer ${instructorToken}`)
      .send({
        title: 'Enterprise Agile Delivery & Collaboration',
        description: 'End-to-end agile delivery habits, stakeholder demos, and team retros.',
        category: 'Project Delivery',
        learningObjectives: [
          'Run effective sprint planning and backlog refinement',
          'Facilitate actionable sprint retrospectives',
        ],
        prerequisites: 'Familiarity with software or operations project teams.',
        difficultyLevel: 'INTERMEDIATE',
        estimatedDurationMinutes: 240,
        visibility: 'PUBLIC',
        enrollmentMode: 'SELF_ENROLL',
        maxEnrollments: 50,
        programmeId,
        publicationStatus: 'DRAFT',
      });
    expect(createRes.status).toBe(201);
    workflowCourseId = createRes.body.data.course.id;
    expect(createRes.body.data.course.category).toBe('Project Delivery');
    expect(createRes.body.data.course.difficultyLevel).toBe('INTERMEDIATE');

    // 2. Add structured Module with objectives, estimated duration & completion rule
    const modRes = await request(app)
      .post(`/api/v1/courses/${workflowCourseId}/modules`)
      .set('Authorization', `Bearer ${instructorToken}`)
      .send({
        title: 'Module 1: Sprint Execution Foundations',
        description: 'Core rituals and daily collaboration cadence.',
        learningObjectives: ['Lead focused 15-minute daily standups'],
        estimatedDurationMinutes: 60,
        completionRequirement: 'ALL_LESSONS',
      });
    expect(modRes.status).toBe(201);
    moduleId = modRes.body.data.module.id;
    expect(modRes.body.data.module.completionRequirement).toBe('ALL_LESSONS');

    // 3. Add structured Lesson with description, activityType & completionRequirement
    const lesRes = await request(app)
      .post(`/api/v1/modules/${moduleId}/lessons`)
      .set('Authorization', `Bearer ${instructorToken}`)
      .send({
        title: 'Lesson 1.1: Running High-Value Retrospectives',
        description: 'Practical facilitation playbook for constructive team retrospectives.',
        learningObjectives: ['Convert retrospective action items into trackable owners'],
        activityType: 'EXERCISE',
        completionRequirement: 'VIEW_OR_MARK',
        contentType: 'ARTICLE',
        contentRef: 'Prepare a 3-column Start / Stop / Continue board before meeting with the team.',
        durationMinutes: 25,
      });
    expect(lesRes.status).toBe(201);
    lessonId = lesRes.body.data.lesson.id;
    expect(lesRes.body.data.lesson.activityType).toBe('EXERCISE');

    // 4. Attach supplementary learning resource & verify XSS/unsafe rejection
    const unsafeRes = await request(app)
      .post(`/api/v1/lessons/${lessonId}/resources`)
      .set('Authorization', `Bearer ${instructorToken}`)
      .send({
        title: 'Bad URL',
        resourceType: 'LINK',
        url: 'javascript:alert(1)',
      });
    expect(unsafeRes.status).toBe(400);

    const resAttach = await request(app)
      .post(`/api/v1/lessons/${lessonId}/resources`)
      .set('Authorization', `Bearer ${instructorToken}`)
      .send({
        title: 'Sprint Retrospective Facilitation Guide',
        resourceType: 'DOCUMENT',
        url: 'https://agilemanifesto.org/',
      });
    expect(resAttach.status).toBe(201);

    // 5. Link an assessment directly to the module
    const quizRes = await request(app)
      .post(`/api/v1/courses/${workflowCourseId}/quizzes`)
      .set('Authorization', `Bearer ${instructorToken}`)
      .send({
        title: 'Module 1 Agile Check',
        moduleId,
        timeLimitMinutes: 15,
        maxAttempts: 2,
        publicationStatus: 'PUBLISHED',
      });
    expect(quizRes.status).toBe(201);

    // 6. Trainer submits course for Administrator Approval
    const submitRes = await request(app)
      .post(`/api/v1/courses/${workflowCourseId}/submit-for-approval`)
      .set('Authorization', `Bearer ${instructorToken}`);
    expect(submitRes.status).toBe(200);
    expect(submitRes.body.data.course.approvalStatus).toBe('PENDING_REVIEW');

    // While PENDING_REVIEW, instructor cannot bypass approval and publish directly
    const bypassAttempt = await request(app)
      .post(`/api/v1/courses/${workflowCourseId}/publish`)
      .set('Authorization', `Bearer ${instructorToken}`);
    expect(bypassAttempt.status).toBe(403);
    expect(bypassAttempt.body.error.code).toBe('COURSE_APPROVAL_REQUIRED');

    // 7. Admin requests changes with feedback first
    const changesRes = await request(app)
      .post(`/api/v1/courses/${workflowCourseId}/review`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        decision: 'CHANGES_REQUESTED',
        feedback: 'Please clarify grading threshold in syllabus.',
        publishImmediately: false,
      });
    expect(changesRes.status).toBe(200);
    expect(changesRes.body.data.course.approvalStatus).toBe('CHANGES_REQUESTED');
    expect(changesRes.body.data.course.reviewFeedback).toContain('grading threshold');

    // 8. Admin approves and publishes immediately (creates Version 1 snapshot)
    const approveRes = await request(app)
      .post(`/api/v1/courses/${workflowCourseId}/review`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        decision: 'APPROVED',
        feedback: 'Approved for Q4 cohort rollout.',
        publishImmediately: true,
      });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.course.approvalStatus).toBe('APPROVED');
    expect(approveRes.body.data.course.publicationStatus).toBe('PUBLISHED');

    // Create an explicit v2 snapshot after minor update
    const snapRes = await request(app)
      .post(`/api/v1/courses/${workflowCourseId}/versions`)
      .set('Authorization', `Bearer ${instructorToken}`)
      .send({ summaryNote: 'Added retrospective board template' });
    expect(snapRes.status).toBe(201);
    expect(snapRes.body.data.version.versionNumber).toBe(2);

    const versionsRes = await request(app)
      .get(`/api/v1/courses/${workflowCourseId}/versions`)
      .set('Authorization', `Bearer ${instructorToken}`);
    expect(versionsRes.status).toBe(200);
    expect(versionsRes.body.data.versions.length).toBeGreaterThanOrEqual(2);
  });

  it('Enforces course visibility, enrollment mode settings, and Learning Path curriculum sequencing', async () => {
    // Approve student in the programme before enrolling in published SELF_ENROLL course
    await prismaClient.programmeEnrollment.upsert({
      where: { studentId_programmeId: { studentId, programmeId } },
      update: { status: 'APPROVED', approvedAt: new Date(), reviewedAt: new Date() },
      create: {
        studentId,
        programmeId,
        status: 'APPROVED',
        approvedAt: new Date(),
        reviewedAt: new Date(),
      },
    });

    // Student enrolls in published SELF_ENROLL course and fetches rich lesson resources
    const enrollOk = await request(app)
      .post(`/api/v1/courses/${workflowCourseId}/enroll`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({});
    expect([200, 201]).toContain(enrollOk.status);

    const lessonGet = await request(app)
      .get(`/api/v1/lessons/${lessonId}`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(lessonGet.status).toBe(200);
    expect(lessonGet.body.data.lesson.activityType).toBe('EXERCISE');
    expect(lessonGet.body.data.lesson.resources).toHaveLength(1);

    // Restrict legacyCourseId to ADMIN_ONLY enrollment
    await request(app)
      .patch(`/api/v1/courses/${legacyCourseId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ enrollmentMode: 'ADMIN_ONLY' });

    const restrictedEnroll = await request(app)
      .post(`/api/v1/courses/${legacyCourseId}/enroll`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({});
    expect(restrictedEnroll.status).toBe(403);
    expect(restrictedEnroll.body.error.code).toBe('ENROLLMENT_ADMIN_ONLY');

    // Admin creates structured Learning Path combining both courses cleanly
    const lpCreate = await request(app)
      .post('/api/v1/learning-paths')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Structured Workplace Readiness & Agile Track',
        description: 'Ordered curriculum progression from foundational communication to agile project leadership.',
        programmeId,
        difficultyLevel: 'INTERMEDIATE',
        estimatedHours: 6,
        isDemo: true,
        courses: [
          { courseId: legacyCourseId, stepOrder: 1, isRequired: true },
          { courseId: workflowCourseId, stepOrder: 2, isRequired: true },
        ],
      });
    expect(lpCreate.status).toBe(201);
    expect(lpCreate.body.data.learningPath.courses).toHaveLength(2);

    const lpList = await request(app)
      .get('/api/v1/learning-paths')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(lpList.status).toBe(200);
    expect(lpList.body.data.learningPaths.length).toBeGreaterThanOrEqual(1);
  });
});
