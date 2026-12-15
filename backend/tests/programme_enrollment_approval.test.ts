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

describe('Programme Enrollment & Admin Approval Workflow (Tests A–E + Security)', () => {
  let pglite: PGlite;
  let pgServer: ReturnType<typeof createServer>;
  let prismaClient: PrismaClient;

  let adminId: string;
  let trainerId: string;
  let legacyStudentId: string;
  let progAId: string;
  let progBId: string;
  let draftProgId: string;
  let courseAId: string;
  let courseBId: string;
  let moduleAId: string;
  let lessonAId: string;
  let quizAId: string;
  let storedFileId: string;

  let adminToken: string;
  let trainerToken: string;
  let legacyStudentToken: string;

  let newStudent1Id: string;
  let newStudent1Token: string;
  let newStudent2Id: string;
  let newStudent2Token: string;
  let request1Id: string;
  let request2Id: string;

  beforeAll(async () => {
    pglite = new PGlite();
    await pglite.waitReady;

    const migrationsDir = path.resolve(process.cwd(), 'prisma/migrations');
    const priorDirs = fs
      .readdirSync(migrationsDir, { withFileTypes: true })
      .filter((e) => e.isDirectory() && e.name < '20261215150000_programme_enrollment_approval')
      .map((e) => e.name)
      .sort();

    for (const dir of priorDirs) {
      const sqlPath = path.join(migrationsDir, dir, 'migration.sql');
      if (fs.existsSync(sqlPath)) {
        await pglite.exec(fs.readFileSync(sqlPath, 'utf8'));
      }
    }

    const passwordHash = bcrypt.hashSync('Password123!', 10);
    adminId = '10000000-0000-4000-8000-000000009001';
    trainerId = '11111111-1111-4111-8111-111111119001';
    legacyStudentId = '33333333-3333-4333-8333-333333339001';

    progAId = '44444444-4444-4444-8444-444444449001';
    progBId = '44444444-4444-4444-8444-444444449002';
    draftProgId = '44444444-4444-4444-8444-444444449003';

    courseAId = '55555555-5555-4555-8555-555555559001';
    courseBId = '55555555-5555-4555-8555-555555559002';
    moduleAId = '55555555-5555-4555-8555-555555559010';
    lessonAId = '55555555-5555-4555-8555-555555559020';
    quizAId = '66666666-6666-4666-8666-666666669001';
    storedFileId = 'stored-file-9001';

    await pglite.query(
      'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "trainerApprovalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [adminId, 'Enrollment Admin', 'admin.enr@tgl.local', passwordHash, 'ADMIN', 'ACTIVE', 'NONE']
    );
    await pglite.query(
      'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "trainerApprovalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [trainerId, 'Cloud Trainer', 'trainer.enr@tgl.local', passwordHash, 'INSTRUCTOR', 'ACTIVE', 'APPROVED']
    );
    await pglite.query(
      'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "trainerApprovalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [legacyStudentId, 'Legacy Student', 'legacy.enr@tgl.local', passwordHash, 'STUDENT', 'ACTIVE', 'NONE']
    );

    await pglite.query(
      'INSERT INTO "Programme" (id, code, title, description, "programmeType", "certificationCategory", "certificationLevel", status, "displayOrder", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 1, NOW());',
      [
        progAId,
        'MS-AZ-FUND',
        'Azure Cloud Fundamentals Pathway',
        'Certification pathway covering core Microsoft Azure cloud services and governance.',
        'PROFESSIONAL',
        'Cloud & AI Platforms',
        'Fundamentals',
        'ACTIVE',
      ]
    );
    await pglite.query(
      'INSERT INTO "Programme" (id, code, title, description, "programmeType", "certificationCategory", "certificationLevel", status, "displayOrder", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 2, NOW());',
      [
        progBId,
        'MS-SEC-OPS',
        'Security Operations Specialist Pathway',
        'Restricted cybersecurity pathway covering Microsoft Sentinel and threat hunting.',
        'PROFESSIONAL',
        'Security',
        'Role-based',
        'ACTIVE',
      ]
    );
    await pglite.query(
      'INSERT INTO "Programme" (id, code, title, description, "programmeType", "certificationCategory", "certificationLevel", status, "displayOrder", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 3, NOW());',
      [
        draftProgId,
        'MS-DRAFT-01',
        'Unpublished Draft Programme',
        'Draft pathway not yet open to learners.',
        'PROFESSIONAL',
        'Security',
        'Specialty',
        'DRAFT',
      ]
    );

    await pglite.query(
      'INSERT INTO "Course" (id, title, description, "programmeId", "instructorId", "publicationStatus", "approvalStatus", visibility, "enrollmentMode", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW());',
      [
        courseAId,
        'AZ-900 Cloud Architecture Foundations',
        'Foundational Azure course aligned with Azure Cloud Fundamentals Pathway.',
        progAId,
        trainerId,
        'PUBLISHED',
        'APPROVED',
        'PUBLIC',
        'SELF_ENROLL',
      ]
    );
    await pglite.query(
      'INSERT INTO "Course" (id, title, description, "programmeId", "instructorId", "publicationStatus", "approvalStatus", visibility, "enrollmentMode", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW());',
      [
        courseBId,
        'SC-200 Security Operations Lab',
        'Security Operations course in Programme B.',
        progBId,
        trainerId,
        'PUBLISHED',
        'APPROVED',
        'PUBLIC',
        'SELF_ENROLL',
      ]
    );

    await pglite.query(
      'INSERT INTO "Module" (id, "courseId", title, ordering, "publicationStatus", "updatedAt") VALUES ($1, $2, $3, 1, $4, NOW());',
      [moduleAId, courseAId, 'Module 1: Azure Core Architectural Components', 'PUBLISHED']
    );
    await pglite.query(
      'INSERT INTO "Lesson" (id, "moduleId", title, "contentType", "contentRef", ordering, "publicationStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, 1, $6, NOW());',
      [
        lessonAId,
        moduleAId,
        'Regions, Availability Zones & Subscriptions',
        'ARTICLE',
        'Protected detailed curriculum text: Azure regions pair across geographies.',
        'PUBLISHED',
      ]
    );
    await pglite.query(
      'INSERT INTO "Quiz" (id, "courseId", "moduleId", title, "timeLimitMinutes", "passingPercentage", "publicationStatus", "updatedAt") VALUES ($1, $2, $3, $4, 15, 70, $5, NOW());',
      [quizAId, courseAId, moduleAId, 'AZ-900 Module 1 Check', 'PUBLISHED']
    );
    await pglite.query(
      'INSERT INTO "Question" (id, "quizId", "questionText", "questionType", "answerConfig", marks, ordering, "updatedAt") VALUES ($1, $2, $3, $4, $5, 5, 1, NOW());',
      [
        '66666666-6666-4666-8666-666666669101',
        quizAId,
        'Which Azure hierarchy scope holds billing and access boundaries above resource groups?',
        'MULTIPLE_CHOICE',
        JSON.stringify({ options: ['Subscription', 'Resource', 'Subnet', 'Tag'], correctAnswer: 'Subscription' }),
      ]
    );
    await pglite.query(
      'INSERT INTO "Assignment" (id, "courseId", "moduleId", "createdById", title, instructions, "maxScore", status, "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, 100, $7, NOW());',
      [
        '77777777-7777-4777-8777-777777779201',
        courseAId,
        moduleAId,
        trainerId,
        'Azure Governance Design Brief',
        'Draft a governance structure for a multi-region workload.',
        'PUBLISHED',
      ]
    );

    // Pre-existing historical enrollment for legacyStudent BEFORE running migration backfill
    await pglite.query(
      'INSERT INTO "Enrollment" (id, "userId", "courseId", status) VALUES ($1, $2, $3, $4);',
      ['77777777-7777-4777-8777-777777779001', legacyStudentId, courseAId, 'ACTIVE']
    );

    // Apply Programme Enrollment migration TWICE to verify idempotency and historical backfill
    const migrationSql = fs.readFileSync(
      path.join(migrationsDir, '20261215150000_programme_enrollment_approval', 'migration.sql'),
      'utf8'
    );
    await pglite.exec(migrationSql);
    await pglite.exec(migrationSql);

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

    adminToken = tokenService.signAuthToken({ id: adminId, email: 'admin.enr@tgl.local', role: Role.ADMIN });
    trainerToken = tokenService.signAuthToken({ id: trainerId, email: 'trainer.enr@tgl.local', role: Role.INSTRUCTOR });
    legacyStudentToken = tokenService.signAuthToken({ id: legacyStudentId, email: 'legacy.enr@tgl.local', role: Role.STUDENT });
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
  });

  it('Test E (Historical Compatibility): preserves pre-existing learners with APPROVED ProgrammeEnrollment backfill', async () => {
    const backfilled = await prismaClient.programmeEnrollment.findUnique({
      where: { studentId_programmeId: { studentId: legacyStudentId, programmeId: progAId } },
      include: { history: true },
    });
    expect(backfilled).not.toBeNull();
    expect(backfilled!.status).toBe('APPROVED');
    expect(backfilled!.history.some((h) => h.action === 'HISTORICAL_BACKFILL')).toBe(true);

    const legacyLesson = await request(app)
      .get(`/api/v1/lessons/${lessonAId}`)
      .set('Authorization', `Bearer ${legacyStudentToken}`);
    expect(legacyLesson.status).toBe(200);
    expect(legacyLesson.body.data.lesson.contentRef).toContain('Azure regions pair');
  });

  it('Test A: new student registration starts with NOT_ENROLLED, blocks course/lesson/quiz/assignment access, submits request, prevents duplicates, and notifies Admins', async () => {
    const uploadRes = await request(app)
      .post('/api/v1/uploads/materials')
      .set('Authorization', `Bearer ${trainerToken}`)
      .field('courseId', courseAId)
      .field('lessonId', lessonAId)
      .attach('file', Buffer.from('Azure architecture study reference material', 'utf8'), {
        filename: 'azure-architecture-guide.txt',
        contentType: 'text/plain',
      });
    expect(uploadRes.status).toBe(201);
    storedFileId = uploadRes.body.data.file.fileId;

    const regRes = await request(app).post('/api/auth/register').send({
      name: 'First Time Student',
      email: 'newstudent1@tgl.local',
      password: 'Password123!',
    });
    expect(regRes.status).toBe(201);
    expect(regRes.body.data.user.role).toBe('STUDENT');
    newStudent1Id = regRes.body.data.user.id;
    newStudent1Token = regRes.body.data.token;

    // Can browse published programmes & details cleanly
    const listRes = await request(app)
      .get('/api/v1/programmes')
      .set('Authorization', `Bearer ${newStudent1Token}`);
    expect(listRes.status).toBe(200);
    const listedProgA = listRes.body.data.programmes.find((p: any) => p.id === progAId);
    expect(listedProgA).toBeDefined();
    expect(listedProgA.myEnrollmentStatus).toBe('NOT_ENROLLED');

    const detailBefore = await request(app)
      .get(`/api/v1/programmes/${progAId}`)
      .set('Authorization', `Bearer ${newStudent1Token}`);
    expect(detailBefore.status).toBe(200);
    expect(detailBefore.body.data.programme.myEnrollment.status).toBe('NOT_ENROLLED');
    expect(detailBefore.body.data.programme.myEnrollment.statusLabel).toBe('Not Enrolled');
    expect(detailBefore.body.data.programme.isLockedByProgramme).toBe(true);

    // Dashboard shows zero approved programmes
    const dashRes = await request(app)
      .get('/api/v1/student/dashboard')
      .set('Authorization', `Bearer ${newStudent1Token}`);
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.data.programmeEnrollmentSummary.hasApprovedProgramme).toBe(false);

    // Before approval: blocked from enrolling in course, modules, lessons, quizzes, assignments, downloads, AI context
    const enrollBlock = await request(app)
      .post(`/api/v1/courses/${courseAId}/enroll`)
      .set('Authorization', `Bearer ${newStudent1Token}`);
    expect(enrollBlock.status).toBe(403);
    expect(enrollBlock.body.error.code).toBe('PROGRAMME_APPROVAL_REQUIRED');

    const courseDetailBlock = await request(app)
      .get(`/api/v1/courses/${courseAId}`)
      .set('Authorization', `Bearer ${newStudent1Token}`);
    expect(courseDetailBlock.status).toBe(200);
    expect(courseDetailBlock.body.data.course.programmeApprovalRequired).toBe(true);
    expect(courseDetailBlock.body.data.course.modules).toEqual([]);
    expect(courseDetailBlock.body.data.course.quizzes).toEqual([]);

    const modulesBlock = await request(app)
      .get(`/api/v1/courses/${courseAId}/modules`)
      .set('Authorization', `Bearer ${newStudent1Token}`);
    expect(modulesBlock.status).toBe(403);
    expect(modulesBlock.body.error.code).toBe('PROGRAMME_APPROVAL_REQUIRED');

    const lessonBlock = await request(app)
      .get(`/api/v1/lessons/${lessonAId}`)
      .set('Authorization', `Bearer ${newStudent1Token}`);
    expect(lessonBlock.status).toBe(403);
    expect(lessonBlock.body.error.code).toBe('PROGRAMME_APPROVAL_REQUIRED');

    const quizBlock = await request(app)
      .post(`/api/v1/quizzes/${quizAId}/attempts`)
      .set('Authorization', `Bearer ${newStudent1Token}`);
    expect(quizBlock.status).toBe(403);
    expect(quizBlock.body.error.code).toBe('PROGRAMME_APPROVAL_REQUIRED');

    const dlBlock = await request(app)
      .get(`/api/v1/uploads/files/${storedFileId}/download`)
      .set('Authorization', `Bearer ${newStudent1Token}`);
    expect(dlBlock.status).toBe(403);

    const assBlock = await request(app)
      .get(`/api/v1/courses/${courseAId}/assignments`)
      .set('Authorization', `Bearer ${newStudent1Token}`);
    expect(assBlock.status).toBe(403);

    const aiBlock = await request(app)
      .post('/api/v1/ai/chat')
      .set('Authorization', `Bearer ${newStudent1Token}`)
      .send({ courseId: courseAId, message: 'Explain Azure subscriptions.' });
    expect(aiBlock.status).toBe(403);

    // Submit programme enrollment request
    const reqSubmit = await request(app)
      .post(`/api/v1/programmes/${progAId}/enroll-request`)
      .set('Authorization', `Bearer ${newStudent1Token}`)
      .send({ requestNotes: 'Preparing for Azure Fundamentals.' });
    expect(reqSubmit.status).toBe(201);
    expect(reqSubmit.body.data.enrollmentRequest.status).toBe('PENDING');
    expect(reqSubmit.body.data.enrollmentRequest.statusLabel).toBe('Pending Approval');
    request1Id = reqSubmit.body.data.enrollmentRequest.id;

    // Duplicate pending request is rejected with 409 and does NOT duplicate notifications
    const dupSubmit = await request(app)
      .post(`/api/v1/programmes/${progAId}/enroll-request`)
      .set('Authorization', `Bearer ${newStudent1Token}`)
      .send({});
    expect(dupSubmit.status).toBe(409);
    expect(dupSubmit.body.error.code).toBe('PROGRAMME_ENROLLMENT_ALREADY_PENDING');

    // Admin received exactly 1 notification referencing the student & programme & /admin/enrollments link
    const adminNotifs = await prismaClient.notification.findMany({
      where: { recipientId: adminId },
    });
    expect(adminNotifs).toHaveLength(1);
    expect(adminNotifs[0].title).toContain('Azure Cloud Fundamentals Pathway');
    expect(adminNotifs[0].content).toContain('First Time Student');
    expect(adminNotifs[0].actionUrl).toContain(`/admin/enrollments?status=PENDING&requestId=${request1Id}`);

    // While PENDING, student is still strictly blocked from course enrollment and lessons
    const stillPendingLesson = await request(app)
      .get(`/api/v1/lessons/${lessonAId}`)
      .set('Authorization', `Bearer ${newStudent1Token}`);
    expect(stillPendingLesson.status).toBe(403);
  });

  it('Test B: Admin approves request atomically, notifies student, unlocks ONLY approved programme, and blocks duplicate approval', async () => {
    const queueRes = await request(app)
      .get('/api/v1/admin/programme-enrollments?status=PENDING&search=First%20Time')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(queueRes.status).toBe(200);
    expect(queueRes.body.data.requests).toHaveLength(1);
    expect(queueRes.body.data.requests[0].id).toBe(request1Id);
    expect(queueRes.body.data.summary.pending).toBe(1);

    const approveRes = await request(app)
      .post(`/api/v1/admin/programme-enrollments/${request1Id}/approve`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.request.status).toBe('APPROVED');
    expect(approveRes.body.data.request.reviewedById).toBe(adminId);

    // Duplicate approval must fail atomically with 409
    const dupApprove = await request(app)
      .post(`/api/v1/admin/programme-enrollments/${request1Id}/approve`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(dupApprove.status).toBe(409);
    expect(dupApprove.body.error.code).toBe('REQUEST_ALREADY_PROCESSED');

    // Student receives approval notification
    const studentNotifs = await prismaClient.notification.findMany({
      where: { recipientId: newStudent1Id },
      orderBy: { createdAt: 'desc' },
    });
    expect(studentNotifs.some((n) => n.title.includes('Programme Enrollment Approved'))).toBe(true);

    // Approved student cannot submit another unnecessary request for Programme A
    const extraReq = await request(app)
      .post(`/api/v1/programmes/${progAId}/enroll-request`)
      .set('Authorization', `Bearer ${newStudent1Token}`)
      .send({});
    expect(extraReq.status).toBe(409);
    expect(extraReq.body.error.code).toBe('PROGRAMME_ALREADY_APPROVED');

    // Approved student CAN now enroll in Course A (under Programme A) and access modules/lessons/quizzes
    const enrollOk = await request(app)
      .post(`/api/v1/courses/${courseAId}/enroll`)
      .set('Authorization', `Bearer ${newStudent1Token}`);
    expect(enrollOk.status).toBe(201);

    const lessonOk = await request(app)
      .get(`/api/v1/lessons/${lessonAId}`)
      .set('Authorization', `Bearer ${newStudent1Token}`);
    expect(lessonOk.status).toBe(200);
    expect(lessonOk.body.data.lesson.contentRef).toContain('Azure regions pair');

    const quizStartOk = await request(app)
      .post(`/api/v1/quizzes/${quizAId}/attempts`)
      .set('Authorization', `Bearer ${newStudent1Token}`);
    expect([200, 201]).toContain(quizStartOk.status);

    // CRITICAL ISOLATION: Same student CANNOT access or enroll in Course B (belongs to Programme B, NOT approved)
    const crossProgEnroll = await request(app)
      .post(`/api/v1/courses/${courseBId}/enroll`)
      .set('Authorization', `Bearer ${newStudent1Token}`);
    expect(crossProgEnroll.status).toBe(403);
    expect(crossProgEnroll.body.error.code).toBe('PROGRAMME_APPROVAL_REQUIRED');
  });

  it('Test C: Admin rejects request with reason, notifies student, keeps learning locked, and allows controlled resubmission', async () => {
    const reg2 = await request(app).post('/api/auth/register').send({
      name: 'Second Student',
      email: 'newstudent2@tgl.local',
      password: 'Password123!',
    });
    expect(reg2.status).toBe(201);
    newStudent2Id = reg2.body.data.user.id;
    newStudent2Token = reg2.body.data.token;

    const req2 = await request(app)
      .post(`/api/v1/programmes/${progBId}/enroll-request`)
      .set('Authorization', `Bearer ${newStudent2Token}`)
      .send({ requestNotes: 'Interested in SecOps.' });
    expect(req2.status).toBe(201);
    request2Id = req2.body.data.enrollmentRequest.id;

    const rejectRes = await request(app)
      .post(`/api/v1/admin/programme-enrollments/${request2Id}/reject`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Please complete Cloud Fundamentals (AZ-900) prerequisite first.' });
    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.data.request.status).toBe('REJECTED');
    expect(rejectRes.body.data.request.rejectionReason).toContain('AZ-900');

    // Rejection notification persisted with reason
    const stu2Notifs = await prismaClient.notification.findMany({
      where: { recipientId: newStudent2Id },
      orderBy: { createdAt: 'desc' },
    });
    expect(stu2Notifs[0].content).toContain('AZ-900');

    // Rejected student remains blocked from Course B enrollment & modules
    const blockedCourseB = await request(app)
      .post(`/api/v1/courses/${courseBId}/enroll`)
      .set('Authorization', `Bearer ${newStudent2Token}`);
    expect(blockedCourseB.status).toBe(403);
    expect(blockedCourseB.body.error.code).toBe('PROGRAMME_APPROVAL_REQUIRED');

    // Controlled resubmission sets status back to PENDING and increments submissionCount
    const resubmit = await request(app)
      .post(`/api/v1/programmes/${progBId}/enroll-request`)
      .set('Authorization', `Bearer ${newStudent2Token}`)
      .send({ requestNotes: 'Prerequisite completed; requesting re-evaluation.' });
    expect(resubmit.status).toBe(200);
    expect(resubmit.body.data.enrollmentRequest.status).toBe('PENDING');
    expect(resubmit.body.data.enrollmentRequest.submissionCount).toBe(2);

    // Decision history records SUBMITTED -> REJECTED -> RESUBMITTED chronologically
    const detailHist = await request(app)
      .get(`/api/v1/admin/programme-enrollments/${request2Id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(detailHist.status).toBe(200);
    const actions = detailHist.body.data.request.history.map((h: any) => h.action);
    expect(actions).toEqual(['RESUBMITTED', 'REJECTED', 'SUBMITTED']);
  });

  it('Test D: enforces role boundaries, rejects unauthenticated/draft requests, and blocks payload tampering & IDOR', async () => {
    // 1. Unauthenticated request blocked
    const anonReq = await request(app)
      .post(`/api/v1/programmes/${progAId}/enroll-request`)
      .send({});
    expect(anonReq.status).toBe(401);

    // 2. Draft programme request blocked
    const draftReq = await request(app)
      .post(`/api/v1/programmes/${draftProgId}/enroll-request`)
      .set('Authorization', `Bearer ${newStudent2Token}`)
      .send({});
    expect(draftReq.status).toBe(400);
    expect(draftReq.body.error.code).toBe('PROGRAMME_NOT_AVAILABLE');

    // 3. Student & Trainer cannot access Admin enrollment endpoints or approve requests
    const stuAdminList = await request(app)
      .get('/api/v1/admin/programme-enrollments')
      .set('Authorization', `Bearer ${newStudent1Token}`);
    expect(stuAdminList.status).toBe(403);

    const trainerApprove = await request(app)
      .post(`/api/v1/admin/programme-enrollments/${request2Id}/approve`)
      .set('Authorization', `Bearer ${trainerToken}`);
    expect(trainerApprove.status).toBe(403);

    const stuSelfApprove = await request(app)
      .post(`/api/v1/admin/programme-enrollments/${request2Id}/approve`)
      .set('Authorization', `Bearer ${newStudent2Token}`);
    expect(stuSelfApprove.status).toBe(403);

    // 4. Payload tampering attempting to forge status or another studentId is rejected
    const tamperRes = await request(app)
      .post(`/api/v1/programmes/${progAId}/enroll-request`)
      .set('Authorization', `Bearer ${newStudent2Token}`)
      .send({ status: 'APPROVED', studentId: newStudent1Id });
    expect([400, 422]).toContain(tamperRes.status);

    // Confirm Student 2 still cannot enroll in Programme A courses after tamper attempt
    const stu2CourseABlock = await request(app)
      .post(`/api/v1/courses/${courseAId}/enroll`)
      .set('Authorization', `Bearer ${newStudent2Token}`);
    expect(stu2CourseABlock.status).toBe(403);
    expect(stu2CourseABlock.body.error.code).toBe('PROGRAMME_APPROVAL_REQUIRED');
  });
});
