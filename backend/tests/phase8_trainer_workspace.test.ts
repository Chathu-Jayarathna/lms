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
import { storageService } from '../src/services/storageService.js';

describe('Phase 8 Complete Trainer & Instructor Workspace E2E Suite', () => {
  let pglite: PGlite;
  let pgServer: ReturnType<typeof createServer>;
  let prismaClient: PrismaClient;

  let trainer1Id: string;
  let trainer2Id: string;
  let student1Id: string;
  let student2Id: string;
  let outsiderStudentId: string;
  let programmeId: string;
  let legacyCourseId: string;

  let adminId: string;
  let adminToken: string;
  let trainer1Token: string;
  let trainer2Token: string;
  let student1Token: string;
  let student2Token: string;

  const uploadedIds: string[] = [];

  beforeAll(async () => {
    pglite = new PGlite();
    await pglite.waitReady;

    const migrationsDir = path.resolve(process.cwd(), 'prisma/migrations');
    const prePhase8Migrations = [
      '20261009183000_init',
      '20261201183000_phase1_stabilization_columns',
      '20261201190000_phase2_architecture_integrity',
      '20261205070000_phase5_organization_training_admin',
      '20261205080000_phase6_course_curriculum_management',
      '20261205090000_phase7_student_learning_experience',
    ];
    for (const dir of prePhase8Migrations) {
      await pglite.exec(fs.readFileSync(path.join(migrationsDir, dir, 'migration.sql'), 'utf8'));
    }

    const passwordHash = bcrypt.hashSync('Password123!', 10);
    adminId = '00000000-0000-4000-8000-000000008000';
    trainer1Id = '11111111-1111-4111-8111-111111118001';
    trainer2Id = '22222222-2222-4222-8222-222222228002';
    student1Id = '33333333-3333-4333-8333-333333338003';
    student2Id = '44444444-4444-4444-8444-444444448004';
    outsiderStudentId = '55555555-5555-4555-8555-555555558005';
    programmeId = '66666666-6666-4666-8666-666666668001';
    legacyCourseId = '77777777-7777-4777-8777-777777778001';

    await pglite.query(
      'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "trainerApprovalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [adminId, 'Phase 8 Admin', 'admin.p8@tgl.local', passwordHash, 'ADMIN', 'ACTIVE', 'NONE']
    );
    await pglite.query(
      'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "trainerApprovalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [trainer1Id, 'Primary Trainer', 'trainer1.p8@tgl.local', passwordHash, 'INSTRUCTOR', 'ACTIVE', 'APPROVED']
    );
    await pglite.query(
      'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "trainerApprovalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [trainer2Id, 'Other Trainer', 'trainer2.p8@tgl.local', passwordHash, 'INSTRUCTOR', 'ACTIVE', 'APPROVED']
    );
    await pglite.query(
      'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "trainerApprovalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [student1Id, 'Alice Learner', 'alice.p8@tgl.local', passwordHash, 'STUDENT', 'ACTIVE', 'NONE']
    );
    await pglite.query(
      'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "trainerApprovalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [student2Id, 'Bob Peer', 'bob.p8@tgl.local', passwordHash, 'STUDENT', 'ACTIVE', 'NONE']
    );
    await pglite.query(
      'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "trainerApprovalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [outsiderStudentId, 'Unenrolled Outsider', 'outsider.p8@tgl.local', passwordHash, 'STUDENT', 'ACTIVE', 'NONE']
    );
    await pglite.query(
      'INSERT INTO "Programme" (id, title, description, "programmeType", status, "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW());',
      [programmeId, 'Phase 8 Career Accelerator', 'Training track', 'ESDP', 'ACTIVE']
    );
    await pglite.query(
      'INSERT INTO "Course" (id, title, description, "programmeId", "instructorId", "publicationStatus", "approvalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [
        legacyCourseId,
        'Legacy Course Before Phase 8',
        'Pre-existing course preserved during additive Phase 8 migration.',
        programmeId,
        trainer1Id,
        'PUBLISHED',
        'APPROVED',
      ]
    );

    // Apply Phase 8 migration TWICE to confirm idempotency
    const p8Sql = fs.readFileSync(
      path.join(migrationsDir, '20261205100000_phase8_trainer_workspace', 'migration.sql'),
      'utf8'
    );
    await pglite.exec(p8Sql);
    await pglite.exec(p8Sql);

    // Apply any subsequent additive migrations so generated PrismaClient matches all columns
    const laterDirs = fs
      .readdirSync(migrationsDir, { withFileTypes: true })
      .filter((e) => e.isDirectory() && e.name > '20261205100000_phase8_trainer_workspace')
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

    adminToken = tokenService.signAuthToken({
      id: adminId,
      email: 'admin.p8@tgl.local',
      role: Role.ADMIN,
    });
    trainer1Token = tokenService.signAuthToken({
      id: trainer1Id,
      email: 'trainer1.p8@tgl.local',
      role: Role.INSTRUCTOR,
    });
    trainer2Token = tokenService.signAuthToken({
      id: trainer2Id,
      email: 'trainer2.p8@tgl.local',
      role: Role.INSTRUCTOR,
    });
    student1Token = tokenService.signAuthToken({
      id: student1Id,
      email: 'alice.p8@tgl.local',
      role: Role.STUDENT,
    });
    student2Token = tokenService.signAuthToken({
      id: student2Id,
      email: 'bob.p8@tgl.local',
      role: Role.STUDENT,
    });
  }, 60000);

  afterAll(async () => {
    for (const fid of uploadedIds) {
      await storageService.deleteFile(fid);
    }
    if (prismaClient) {
      await prismaClient.$disconnect();
    }
    if (pgServer) {
      await new Promise<void>((resolve) => pgServer.close(() => resolve()));
    }
    if (pglite) {
      await pglite.close();
    }
  });

  it('preserves pre-existing courses & users cleanly across idempotent Phase 8 additive migration', async () => {
    const legacyCourse = await prismaClient.course.findUnique({ where: { id: legacyCourseId } });
    expect(legacyCourse?.title).toBe('Legacy Course Before Phase 8');
  });

  it('executes full trainer-to-student workflow with strict trainer/course/student isolation', async () => {
    // 1. Trainer creates & edits a course
    const createCourseRes = await request(app)
      .post('/api/v1/courses')
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({
        title: 'Professional Interview Mastery',
        description: 'Prepare learners for behavioral and technical job interviews.',
        programmeId,
        category: 'Employability',
        difficultyLevel: 'INTERMEDIATE',
      });
    expect(createCourseRes.status).toBe(201);
    const courseId = createCourseRes.body.data.course.id as string;

    const editCourseRes = await request(app)
      .patch(`/api/v1/courses/${courseId}`)
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({
        description: 'Prepare learners for behavioral, coding, and panel job interviews.',
        estimatedDurationMinutes: 180,
      });
    expect(editCourseRes.status).toBe(200);

    // 2. Trainer adds module & lesson
    const modRes = await request(app)
      .post(`/api/v1/courses/${courseId}/modules`)
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({ title: 'Module 1: STAR Method', ordering: 1 });
    expect(modRes.status).toBe(201);
    const moduleId = modRes.body.data.module.id as string;

    const lessonRes = await request(app)
      .post(`/api/v1/courses/${courseId}/modules/${moduleId}/lessons`)
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({
        title: 'Lesson 1: Structuring Answers',
        contentType: 'ARTICLE',
        contentRef: 'Use Situation, Task, Action, and Result clearly.',
        ordering: 1,
        durationMinutes: 20,
      });
    expect(lessonRes.status).toBe(201);
    const lessonId = lessonRes.body.data.lesson.id as string;

    // 3. Trainer uploads learning resource & attaches it + publishes course
    const guidePdf = Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n');
    const uploadMatRes = await request(app)
      .post('/api/v1/uploads/materials')
      .set('Authorization', `Bearer ${trainer1Token}`)
      .field('courseId', courseId)
      .attach('file', guidePdf, { filename: 'star-guide.pdf', contentType: 'application/pdf' });
    expect(uploadMatRes.status).toBe(201);
    const materialFileId = uploadMatRes.body.data.file.fileId as string;
    const materialUrl = uploadMatRes.body.data.file.downloadUrl as string;
    uploadedIds.push(materialFileId);

    const attachRes = await request(app)
      .post(`/api/v1/lessons/${lessonId}/resources`)
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({ title: 'STAR Guide PDF', resourceType: 'DOCUMENT', url: materialUrl });
    expect(attachRes.status).toBe(201);

    const submitApprovalRes = await request(app)
      .post(`/api/v1/courses/${courseId}/submit-for-approval`)
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({});
    expect(submitApprovalRes.status).toBe(200);

    const publishRes = await request(app)
      .post(`/api/v1/courses/${courseId}/review`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ decision: 'APPROVED', feedback: 'Approved for learners.', publishImmediately: true });
    expect(publishRes.status).toBe(200);

    // 4. Students obtain programme approval, enroll & Trainer views enrolled roster + course progress
    await prismaClient.programmeEnrollment.createMany({
      data: [
        { studentId: student1Id, programmeId, status: 'APPROVED', approvedAt: new Date(), reviewedAt: new Date() },
        { studentId: student2Id, programmeId, status: 'APPROVED', approvedAt: new Date(), reviewedAt: new Date() },
      ],
    });

    const enroll1 = await request(app)
      .post(`/api/v1/courses/${courseId}/enroll`)
      .set('Authorization', `Bearer ${student1Token}`);
    expect(enroll1.status).toBe(201);

    const enroll2 = await request(app)
      .post(`/api/v1/courses/${courseId}/enroll`)
      .set('Authorization', `Bearer ${student2Token}`);
    expect(enroll2.status).toBe(201);

    const rosterRes = await request(app)
      .get(`/api/v1/courses/${courseId}/enrollments`)
      .set('Authorization', `Bearer ${trainer1Token}`);
    expect(rosterRes.status).toBe(200);
    expect(rosterRes.body.data.enrollments).toHaveLength(2);

    // 5. Trainer creates grading rubric & assignment linked to rubric
    const rubricRes = await request(app)
      .post(`/api/v1/courses/${courseId}/rubrics`)
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({
        title: 'STAR Response Rubric',
        criteria: [
          { title: 'Clarity of Situation & Task', maxPoints: 40 },
          { title: 'Measurable Action & Result', maxPoints: 60 },
        ],
      });
    expect(rubricRes.status).toBe(201);
    const rubric = rubricRes.body.data.rubric;
    expect(rubric.maxScore).toBe(100);

    const assignmentRes = await request(app)
      .post(`/api/v1/courses/${courseId}/assignments`)
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({
        title: 'Write Two STAR Interview Stories',
        instructions: 'Submit two workplace conflict stories following the STAR structure.',
        moduleId,
        rubricId: rubric.id,
        status: 'PUBLISHED',
      });
    expect(assignmentRes.status).toBe(201);
    const assignmentId = assignmentRes.body.data.assignment.id as string;

    // 6. Student 1 uploads private assignment submission & submits work
    const subPdf = Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n');
    const uploadSubRes = await request(app)
      .post('/api/v1/uploads/submissions')
      .set('Authorization', `Bearer ${student1Token}`)
      .field('courseId', courseId)
      .attach('file', subPdf, { filename: 'alice-star-stories.pdf', contentType: 'application/pdf' });
    expect(uploadSubRes.status).toBe(201);
    const subFileId = uploadSubRes.body.data.file.fileId as string;
    uploadedIds.push(subFileId);

    const submitRes = await request(app)
      .post(`/api/v1/courses/${courseId}/assignments/${assignmentId}/submit`)
      .set('Authorization', `Bearer ${student1Token}`)
      .send({
        submissionText: 'Situation: Production deploy alert. Task: Stabilize API...',
        attachmentFileId: subFileId,
      });
    expect(submitRes.status).toBe(201);

    // Security Check: Enrolled Peer Student 2 CANNOT download Student 1's private submission!
    const peerSignSub = await request(app)
      .post(`/api/v1/uploads/files/${subFileId}/signed-url`)
      .set('Authorization', `Bearer ${student2Token}`);
    expect(peerSignSub.status).toBe(403);

    // Authorized Trainer 1 CAN sign & download Student 1's submission
    const trainerSignSub = await request(app)
      .post(`/api/v1/uploads/files/${subFileId}/signed-url`)
      .set('Authorization', `Bearer ${trainer1Token}`);
    expect(trainerSignSub.status).toBe(200);
    const dlSubRes = await request(app).get(trainerSignSub.body.data.signedUrl);
    expect(dlSubRes.status).toBe(200);

    // 7. Trainer reviews submission & grades work with rubric breakdown + feedback
    const subsListRes = await request(app)
      .get(`/api/v1/instructor/assignments/${assignmentId}/submissions`)
      .set('Authorization', `Bearer ${trainer1Token}`);
    expect(subsListRes.status).toBe(200);
    expect(subsListRes.body.data.submissions).toHaveLength(1);
    const submissionId = subsListRes.body.data.submissions[0].id as string;

    const gradeRes = await request(app)
      .patch(`/api/v1/instructor/submissions/${submissionId}/grade`)
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({
        rubricScores: [
          { criterionId: rubric.criteria[0].id, title: rubric.criteria[0].title, pointsAwarded: 36 },
          { criterionId: rubric.criteria[1].id, title: rubric.criteria[1].title, pointsAwarded: 55 },
        ],
        feedback: 'Strong measurable outcomes in Story #1. Add metrics to Story #2.',
        status: 'GRADED',
      });
    expect(gradeRes.status).toBe(200);
    expect(gradeRes.body.data.submission.score).toBe(91);

    // 8. Student sees resulting grade and feedback in course & student assignments & notifications
    const studentCourseAssignments = await request(app)
      .get(`/api/v1/courses/${courseId}/assignments`)
      .set('Authorization', `Bearer ${student1Token}`);
    expect(studentCourseAssignments.status).toBe(200);
    const myAss = studentCourseAssignments.body.data.assignments.find((a: any) => a.id === assignmentId);
    expect(myAss.mySubmission.status).toBe('GRADED');
    expect(myAss.mySubmission.score).toBe(91);
    expect(myAss.mySubmission.feedback).toContain('Strong measurable outcomes');

    const studentAllAss = await request(app)
      .get('/api/v1/student/assignments')
      .set('Authorization', `Bearer ${student1Token}`);
    expect(studentAllAss.status).toBe(200);
    expect(studentAllAss.body.data.assignments[0].mySubmission.score).toBe(91);

    // 9. Discussions, Schedules & Attendance, and Individual Student Report
    const postThread = await request(app)
      .post(`/api/v1/courses/${courseId}/discussions`)
      .set('Authorization', `Bearer ${student1Token}`)
      .send({ title: 'Panel Interviews Question', content: 'How long should answers be?' });
    expect(postThread.status).toBe(201);
    const threadId = postThread.body.data.post.id as string;

    const trainerReply = await request(app)
      .post(`/api/v1/courses/${courseId}/discussions`)
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({ parentId: threadId, content: 'Aim for 90-120 seconds with concrete metrics.' });
    expect(trainerReply.status).toBe(201);

    const modThread = await request(app)
      .patch(`/api/v1/courses/${courseId}/discussions/${threadId}/moderate`)
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({ isPinned: true, isResolved: true });
    expect(modThread.status).toBe(200);

    const sessionRes = await request(app)
      .post(`/api/v1/courses/${courseId}/sessions`)
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({
        title: 'Mock Panel Workshop',
        scheduledStart: '2026-12-10T10:00:00.000Z',
        scheduledEnd: '2026-12-10T11:30:00.000Z',
        location: 'Training Room A',
      });
    expect(sessionRes.status).toBe(201);
    const sessionId = sessionRes.body.data.session.id as string;

    const attRes = await request(app)
      .put(`/api/v1/courses/${courseId}/sessions/${sessionId}/attendance`)
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({
        records: [
          { studentId: student1Id, status: 'PRESENT', notes: 'Active participant' },
          { studentId: student2Id, status: 'LATE', notes: 'Joined 10 mins in' },
        ],
      });
    expect(attRes.status).toBe(200);

    const reportRes = await request(app)
      .get(`/api/v1/instructor/courses/${courseId}/students/${student1Id}/report`)
      .set('Authorization', `Bearer ${trainer1Token}`);
    expect(reportRes.status).toBe(200);
    expect(reportRes.body.data.report.assignmentSubmissions[0].score).toBe(91);
    expect(reportRes.body.data.report.summary.presentCount).toBe(1);

    const csvRes = await request(app)
      .get(`/api/v1/instructor/courses/${courseId}/students/${student1Id}/report?format=csv`)
      .set('Authorization', `Bearer ${trainer1Token}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.text).toContain('Alice Learner');

    // 10. STRICT AUTHORIZATION BOUNDARIES: Unauthorized Trainer 2 is blocked from ALL resources of Course 1
    const unauthCourseEdit = await request(app)
      .patch(`/api/v1/courses/${courseId}`)
      .set('Authorization', `Bearer ${trainer2Token}`)
      .send({ title: 'Hijacked Course' });
    expect(unauthCourseEdit.status).toBe(403);

    const unauthRoster = await request(app)
      .get(`/api/v1/courses/${courseId}/enrollments`)
      .set('Authorization', `Bearer ${trainer2Token}`);
    expect(unauthRoster.status).toBe(403);

    const unauthSubmissions = await request(app)
      .get(`/api/v1/instructor/assignments/${assignmentId}/submissions`)
      .set('Authorization', `Bearer ${trainer2Token}`);
    expect(unauthSubmissions.status).toBe(403);

    const unauthGrade = await request(app)
      .patch(`/api/v1/instructor/submissions/${submissionId}/grade`)
      .set('Authorization', `Bearer ${trainer2Token}`)
      .send({ score: 10, feedback: 'Tampered' });
    expect(unauthGrade.status).toBe(403);

    const unauthReport = await request(app)
      .get(`/api/v1/instructor/courses/${courseId}/students/${student1Id}/report`)
      .set('Authorization', `Bearer ${trainer2Token}`);
    expect(unauthReport.status).toBe(403);

    // Trainer 1 also CANNOT access an individual report for a student NOT enrolled in Trainer 1's course
    const nonEnrolledReport = await request(app)
      .get(`/api/v1/instructor/courses/${courseId}/students/${outsiderStudentId}/report`)
      .set('Authorization', `Bearer ${trainer1Token}`);
    expect(nonEnrolledReport.status).toBe(404);
  });
});
