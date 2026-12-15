import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import { PGlite } from '@electric-sql/pglite';
import { createServer } from 'pglite-server';
import {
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
  checkDatabaseConnection: vi.fn().mockResolvedValue({ isConnected: true, latencyMs: 1 }),
}));

import { app } from '../src/app.js';
import { tokenService } from '../src/services/tokenService.js';
import { storageService } from '../src/services/storageService.js';

describe('Course Access & Authorization Permanent Repair E2E Suite', () => {
  let pglite: PGlite;
  let pgServer: ReturnType<typeof createServer>;
  let prismaClient: PrismaClient;

  const adminId = '90000000-0000-4000-8000-000000000001';
  const ownerTrainerId = '90000000-0000-4000-8000-000000000002';
  const assignedTrainerId = '90000000-0000-4000-8000-000000000003';
  const unassignedTrainerId = '90000000-0000-4000-8000-000000000004';
  const enrolledStudentId = '90000000-0000-4000-8000-000000000005';
  const cohortStudentId = '90000000-0000-4000-8000-000000000006';
  const outsiderStudentId = '90000000-0000-4000-8000-000000000007';

  const programmeId = '91000000-0000-4000-8000-000000000001';
  const cohortId = '91000000-0000-4000-8000-000000000002';

  // Exact reported archived IDs + full matrix courses
  const archivedCourse1Id = 'd88b5143-c34f-469b-8527-37914feb318d';
  const archivedCourse2Id = '4e546f8d-b603-40aa-93b5-a76d7f9cc321';
  const publishedPublicId = '92000000-0000-4000-8000-000000000001';
  const publishedPrivateId = '92000000-0000-4000-8000-000000000002';
  const publishedCohortId = '92000000-0000-4000-8000-000000000003';
  const draftCourseId = '92000000-0000-4000-8000-000000000004';

  let archivedLesson1Id: string;
  let draftLessonId: string;
  let storedFileId: string;

  let adminToken: string;
  let ownerTrainerToken: string;
  let assignedTrainerToken: string;
  let unassignedTrainerToken: string;
  let enrolledStudentToken: string;
  let cohortStudentToken: string;
  let outsiderStudentToken: string;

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
      if (fs.existsSync(sqlFile)) {
        await pglite.exec(fs.readFileSync(sqlFile, 'utf8'));
      }
    }

    pgServer = createServer(pglite);
    const port = await new Promise<number>((resolve) => {
      pgServer.listen(0, '127.0.0.1', () => {
        const addr = pgServer.address();
        resolve(typeof addr === 'object' && addr ? addr.port : 5432);
      });
    });

    prismaClient = new PrismaClient({
      datasources: {
        db: { url: `postgresql://postgres:postgres@127.0.0.1:${port}/postgres?schema=public` },
      },
    });
    pgState.client = prismaClient;

    const passwordHash = bcrypt.hashSync('Password123!', 10);
    await prismaClient.user.createMany({
      data: [
        { id: adminId, name: 'Admin', email: 'repair.admin@tgl.local', passwordHash, role: Role.ADMIN },
        {
          id: ownerTrainerId,
          name: 'Owner Trainer',
          email: 'repair.owner@tgl.local',
          passwordHash,
          role: Role.INSTRUCTOR,
          trainerApprovalStatus: TrainerApprovalStatus.APPROVED,
        },
        {
          id: assignedTrainerId,
          name: 'Assigned Programme Trainer',
          email: 'repair.assigned@tgl.local',
          passwordHash,
          role: Role.INSTRUCTOR,
          trainerApprovalStatus: TrainerApprovalStatus.APPROVED,
        },
        {
          id: unassignedTrainerId,
          name: 'Other Trainer',
          email: 'repair.other@tgl.local',
          passwordHash,
          role: Role.INSTRUCTOR,
          trainerApprovalStatus: TrainerApprovalStatus.APPROVED,
        },
        { id: enrolledStudentId, name: 'Enrolled Student', email: 'repair.enrolled@tgl.local', passwordHash, role: Role.STUDENT },
        { id: cohortStudentId, name: 'Cohort Student', email: 'repair.cohort@tgl.local', passwordHash, role: Role.STUDENT },
        { id: outsiderStudentId, name: 'Outsider Student', email: 'repair.outsider@tgl.local', passwordHash, role: Role.STUDENT },
      ],
    });

    await prismaClient.programme.create({
      data: {
        id: programmeId,
        title: 'Repair Verification Programme',
        description: 'Programme for access repair tests',
        programmeType: 'ESDP',
        status: 'ACTIVE',
      },
    });

    await prismaClient.programmeTrainer.create({
      data: {
        programmeId,
        trainerId: assignedTrainerId,
        assignmentRole: 'CO_TRAINER',
      },
    });

    await prismaClient.cohort.create({
      data: {
        id: cohortId,
        programmeId,
        name: 'Repair Cohort A',
        status: 'ACTIVE',
      },
    });

    await prismaClient.cohortMember.create({
      data: {
        cohortId,
        userId: cohortStudentId,
        status: 'ACTIVE',
      },
    });

    await prismaClient.course.createMany({
      data: [
        {
          id: archivedCourse1Id,
          title: 'Regression Test Course 1796147381150',
          description: 'Completed archived course 1',
          programmeId,
          instructorId: ownerTrainerId,
          publicationStatus: PublicationStatus.ARCHIVED,
          visibility: CourseVisibility.PUBLIC,
        },
        {
          id: archivedCourse2Id,
          title: 'Regression Test Course 1796143738243',
          description: 'Completed archived course 2',
          programmeId,
          instructorId: ownerTrainerId,
          publicationStatus: PublicationStatus.ARCHIVED,
          visibility: CourseVisibility.PUBLIC,
        },
        {
          id: publishedPublicId,
          title: 'Published Public Employability Course',
          description: 'Open public course',
          programmeId,
          instructorId: ownerTrainerId,
          publicationStatus: PublicationStatus.PUBLISHED,
          visibility: CourseVisibility.PUBLIC,
        },
        {
          id: publishedPrivateId,
          title: 'Published Private Executive Course',
          description: 'Restricted private course',
          programmeId,
          instructorId: ownerTrainerId,
          publicationStatus: PublicationStatus.PUBLISHED,
          visibility: CourseVisibility.PRIVATE,
        },
        {
          id: publishedCohortId,
          title: 'Published Cohort Seminar',
          description: 'Cohort restricted course',
          programmeId,
          instructorId: ownerTrainerId,
          publicationStatus: PublicationStatus.PUBLISHED,
          visibility: CourseVisibility.COHORT_ONLY,
        },
        {
          id: draftCourseId,
          title: 'Draft Trainer Course',
          description: 'Unpublished draft course',
          programmeId,
          instructorId: ownerTrainerId,
          publicationStatus: PublicationStatus.DRAFT,
          visibility: CourseVisibility.PUBLIC,
        },
      ],
    });

    // Modules & lessons across archived, public published, private published, draft
    const mArch1 = await prismaClient.module.create({
      data: { courseId: archivedCourse1Id, title: 'Archived Module 1', ordering: 1 },
    });
    const lArch1 = await prismaClient.lesson.create({
      data: {
        moduleId: mArch1.id,
        title: 'Archived Lesson 1',
        contentType: 'ARTICLE',
        contentRef: 'Archived course reading content.',
        ordering: 1,
        publicationStatus: PublicationStatus.PUBLISHED,
      },
    });
    archivedLesson1Id = lArch1.id;

    const lArchDraft = await prismaClient.lesson.create({
      data: {
        moduleId: mArch1.id,
        title: 'Draft Lesson Inside Archived Course',
        contentType: 'ARTICLE',
        contentRef: 'Hidden draft notes.',
        ordering: 2,
        publicationStatus: PublicationStatus.DRAFT,
      },
    });
    draftLessonId = lArchDraft.id;

    const mArch2 = await prismaClient.module.create({
      data: { courseId: archivedCourse2Id, title: 'Archived Module 2', ordering: 1 },
    });
    await prismaClient.lesson.create({
      data: {
        moduleId: mArch2.id,
        title: 'Archived Lesson 2',
        contentType: 'ARTICLE',
        contentRef: 'Archived reading 2.',
        ordering: 1,
        publicationStatus: PublicationStatus.PUBLISHED,
      },
    });

    const mPub = await prismaClient.module.create({
      data: { courseId: publishedPublicId, title: 'Public Module 1', ordering: 1 },
    });
    await prismaClient.lesson.create({
      data: {
        moduleId: mPub.id,
        title: 'Public Lesson 1',
        contentType: 'ARTICLE',
        contentRef: 'Public lesson text.',
        ordering: 1,
        publicationStatus: PublicationStatus.PUBLISHED,
      },
    });

    // Stored material inside archivedCourse1Id
    const saved = await storageService.saveFile(
      Buffer.from('%PDF-1.4\n%Archived PDF Resource\n%%EOF', 'utf8'),
      'archived-guide.pdf',
      'application/pdf',
      {
        uploaderId: ownerTrainerId,
        courseId: archivedCourse1Id,
        category: 'LESSON_ATTACHMENT',
        lessonId: archivedLesson1Id,
      }
    );
    storedFileId = saved.fileId;

    // Enrollments: enrolledStudent completed archivedCourse1 & archivedCourse2, active in publishedPublic & publishedPrivate
    // outsiderStudent has a DROPPED enrollment in archivedCourse1
    await prismaClient.enrollment.createMany({
      data: [
        { userId: enrolledStudentId, courseId: archivedCourse1Id, status: EnrollmentStatus.COMPLETED },
        { userId: enrolledStudentId, courseId: archivedCourse2Id, status: EnrollmentStatus.COMPLETED },
        { userId: enrolledStudentId, courseId: publishedPublicId, status: EnrollmentStatus.ACTIVE },
        { userId: enrolledStudentId, courseId: publishedPrivateId, status: EnrollmentStatus.ACTIVE },
        { userId: outsiderStudentId, courseId: archivedCourse1Id, status: EnrollmentStatus.DROPPED },
      ],
    });

    await prismaClient.programmeEnrollment.createMany({
      data: [
        {
          studentId: enrolledStudentId,
          programmeId,
          status: 'APPROVED',
          approvedAt: new Date(),
          reviewedAt: new Date(),
        },
        {
          studentId: cohortStudentId,
          programmeId,
          status: 'APPROVED',
          approvedAt: new Date(),
          reviewedAt: new Date(),
        },
      ],
    });

    adminToken = tokenService.signAuthToken({ id: adminId, email: 'repair.admin@tgl.local', role: Role.ADMIN });
    ownerTrainerToken = tokenService.signAuthToken({ id: ownerTrainerId, email: 'repair.owner@tgl.local', role: Role.INSTRUCTOR });
    assignedTrainerToken = tokenService.signAuthToken({ id: assignedTrainerId, email: 'repair.assigned@tgl.local', role: Role.INSTRUCTOR });
    unassignedTrainerToken = tokenService.signAuthToken({ id: unassignedTrainerId, email: 'repair.other@tgl.local', role: Role.INSTRUCTOR });
    enrolledStudentToken = tokenService.signAuthToken({ id: enrolledStudentId, email: 'repair.enrolled@tgl.local', role: Role.STUDENT });
    cohortStudentToken = tokenService.signAuthToken({ id: cohortStudentId, email: 'repair.cohort@tgl.local', role: Role.STUDENT });
    outsiderStudentToken = tokenService.signAuthToken({ id: outsiderStudentId, email: 'repair.outsider@tgl.local', role: Role.STUDENT });
  }, 60000);

  afterAll(async () => {
    if (storedFileId) {
      await storageService.deleteFile(storedFileId, true).catch(() => {});
    }
    if (prismaClient) await prismaClient.$disconnect();
    if (pgServer) await new Promise<void>((resolve) => pgServer.close(() => resolve()));
    if (pglite) await pglite.close();
  }, 30000);

  it('rejects malformed path-traversal course ID with 400 and nonexistent UUID with 404', async () => {
    const malformed = await request(app).get('/api/v1/courses/..invalid..');
    expect(malformed.status).toBe(400);
    expect(malformed.body.error.code).toBe('INVALID_ID');

    const missing = await request(app).get('/api/v1/courses/00000000-0000-4000-8000-000000009999');
    expect(missing.status).toBe(404);
  });

  it('allows enrolled/completed students, owner trainers, assigned programme trainers, and admins to review ARCHIVED courses (including d88b5143 and 4e546f8d)', async () => {
    for (const cId of [archivedCourse1Id, archivedCourse2Id]) {
      const enrolledRes = await request(app)
        .get(`/api/v1/courses/${cId}`)
        .set('Authorization', `Bearer ${enrolledStudentToken}`);
      expect(enrolledRes.status).toBe(200);
      expect(enrolledRes.body.data.course.id).toBe(cId);
      expect(enrolledRes.body.data.course.enrollment.isEnrolled).toBe(true);
      expect(enrolledRes.body.data.course.enrollment.hasContentAccess).toBe(true);
      expect(enrolledRes.body.data.course.enrollment.isReadOnlyArchive).toBe(true);

      const assignedRes = await request(app)
        .get(`/api/v1/courses/${cId}`)
        .set('Authorization', `Bearer ${assignedTrainerToken}`);
      expect(assignedRes.status).toBe(200);

      const ownerRes = await request(app)
        .get(`/api/v1/courses/${cId}`)
        .set('Authorization', `Bearer ${ownerTrainerToken}`);
      expect(ownerRes.status).toBe(200);

      const adminRes = await request(app)
        .get(`/api/v1/courses/${cId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminRes.status).toBe(200);
    }

    // Modules, published lesson, and material download inside archivedCourse1Id work for enrolled student
    const modulesRes = await request(app)
      .get(`/api/v1/courses/${archivedCourse1Id}/modules`)
      .set('Authorization', `Bearer ${enrolledStudentToken}`);
    expect(modulesRes.status).toBe(200);
    expect(modulesRes.body.data.modules[0].lessons).toHaveLength(1); // Draft lesson hidden from student

    const lessonRes = await request(app)
      .get(`/api/v1/lessons/${archivedLesson1Id}`)
      .set('Authorization', `Bearer ${enrolledStudentToken}`);
    expect(lessonRes.status).toBe(200);
    expect(lessonRes.body.data.lesson.contentRef).toBe('Archived course reading content.');

    const fileRes = await request(app)
      .get(`/api/v1/uploads/files/${storedFileId}/download`)
      .set('Authorization', `Bearer ${enrolledStudentToken}`);
    expect(fileRes.status).toBe(200);

    // Draft lesson inside archived course stays blocked for enrolled student (403 LESSON_UNPUBLISHED)
    const draftLessonRes = await request(app)
      .get(`/api/v1/lessons/${draftLessonId}`)
      .set('Authorization', `Bearer ${enrolledStudentToken}`);
    expect(draftLessonRes.status).toBe(403);
    expect(draftLessonRes.body.error.code).toBe('LESSON_UNPUBLISHED');
  });

  it('denies non-enrolled/dropped students, anonymous visitors, and unassigned trainers on ARCHIVED courses without misleading public error', async () => {
    const anonRes = await request(app).get(`/api/v1/courses/${archivedCourse1Id}`);
    expect(anonRes.status).toBe(404);
    expect(anonRes.body.error.message).not.toContain('not publicly available');

    const droppedStudentRes = await request(app)
      .get(`/api/v1/courses/${archivedCourse1Id}`)
      .set('Authorization', `Bearer ${outsiderStudentToken}`);
    expect(droppedStudentRes.status).toBe(403);
    expect(droppedStudentRes.body.error.code).toBe('COURSE_ARCHIVED');

    const unassignedTrainerRes = await request(app)
      .get(`/api/v1/courses/${archivedCourse1Id}`)
      .set('Authorization', `Bearer ${unassignedTrainerToken}`);
    expect(unassignedTrainerRes.status).toBe(403);
    expect(unassignedTrainerRes.body.error.code).toBe('COURSE_ARCHIVED');

    // Cannot create new enrollment into archived course
    const newEnroll = await request(app)
      .post(`/api/v1/courses/${archivedCourse2Id}/enroll`)
      .set('Authorization', `Bearer ${outsiderStudentToken}`);
    expect(newEnroll.status).toBe(400);
  });

  it('enforces DRAFT, PRIVATE, COHORT_ONLY, and PUBLIC course visibility rules accurately across roles', async () => {
    // Draft course: 404 student, 403 unassigned trainer, 200 owner/assigned/admin
    const studentDraft = await request(app)
      .get(`/api/v1/courses/${draftCourseId}`)
      .set('Authorization', `Bearer ${enrolledStudentToken}`);
    expect(studentDraft.status).toBe(404);

    const otherTrainerDraft = await request(app)
      .get(`/api/v1/courses/${draftCourseId}`)
      .set('Authorization', `Bearer ${unassignedTrainerToken}`);
    expect(otherTrainerDraft.status).toBe(403);

    const assignedTrainerDraft = await request(app)
      .get(`/api/v1/courses/${draftCourseId}`)
      .set('Authorization', `Bearer ${assignedTrainerToken}`);
    expect(assignedTrainerDraft.status).toBe(200);

    // Private published course: 401 anon, 403 outsider, 200 enrolled student, 200 assigned trainer
    expect((await request(app).get(`/api/v1/courses/${publishedPrivateId}`)).status).toBe(401);
    expect(
      (
        await request(app)
          .get(`/api/v1/courses/${publishedPrivateId}`)
          .set('Authorization', `Bearer ${outsiderStudentToken}`)
      ).status
    ).toBe(403);
    expect(
      (
        await request(app)
          .get(`/api/v1/courses/${publishedPrivateId}`)
          .set('Authorization', `Bearer ${enrolledStudentToken}`)
      ).status
    ).toBe(200);

    // Cohort-only course: 401 anon, 403 outsider, 200 cohort member
    expect((await request(app).get(`/api/v1/courses/${publishedCohortId}`)).status).toBe(401);
    expect(
      (
        await request(app)
          .get(`/api/v1/courses/${publishedCohortId}`)
          .set('Authorization', `Bearer ${outsiderStudentToken}`)
      ).status
    ).toBe(403);
    expect(
      (
        await request(app)
          .get(`/api/v1/courses/${publishedCohortId}`)
          .set('Authorization', `Bearer ${cohortStudentToken}`)
      ).status
    ).toBe(200);
  });

  it('enriches catalogue GET /api/v1/courses with accurate per-user isEnrolled & totalLessons and excludes DROPPED from active student lists', async () => {
    const enrolledCat = await request(app)
      .get('/api/v1/courses?limit=50')
      .set('Authorization', `Bearer ${enrolledStudentToken}`);
    expect(enrolledCat.status).toBe(200);
    const pubItemEnrolled = enrolledCat.body.data.items.find((c: any) => c.id === publishedPublicId);
    expect(pubItemEnrolled).toBeTruthy();
    expect(pubItemEnrolled.isEnrolled).toBe(true);
    expect(pubItemEnrolled.totalLessons).toBe(1);

    const outsiderCat = await request(app)
      .get('/api/v1/courses?limit=50')
      .set('Authorization', `Bearer ${outsiderStudentToken}`);
    expect(outsiderCat.status).toBe(200);
    const pubItemOutsider = outsiderCat.body.data.items.find((c: any) => c.id === publishedPublicId);
    expect(pubItemOutsider.isEnrolled).toBe(false);
    expect(outsiderCat.body.data.items.some((c: any) => c.id === publishedCohortId)).toBe(false);

    // DROPPED enrollment excluded from outsider's /student/courses list
    const outsiderMyCourses = await request(app)
      .get('/api/v1/student/courses')
      .set('Authorization', `Bearer ${outsiderStudentToken}`);
    expect(outsiderMyCourses.status).toBe(200);
    expect(outsiderMyCourses.body.data.enrollments).toHaveLength(0);

    // Assigned programme trainer sees programme courses via /instructor/courses
    const assignedCourses = await request(app)
      .get('/api/v1/instructor/courses?limit=50')
      .set('Authorization', `Bearer ${assignedTrainerToken}`);
    expect(assignedCourses.status).toBe(200);
    expect(assignedCourses.body.data.items.some((c: any) => c.id === draftCourseId)).toBe(true);
  });

  it('enforces mutation ownership, trainer-vs-admin boundaries, non-enrolled resource denials, and full admin oversight access', async () => {
    // 1. Unassigned trainer cannot update or add modules to another trainer's course
    const unassignedUpdate = await request(app)
      .put(`/api/v1/courses/${archivedCourse1Id}`)
      .set('Authorization', `Bearer ${unassignedTrainerToken}`)
      .send({ title: 'Unauthorized Mutation Attempt' });
    expect(unassignedUpdate.status).toBe(403);

    const unassignedModule = await request(app)
      .post(`/api/v1/courses/${draftCourseId}/modules`)
      .set('Authorization', `Bearer ${unassignedTrainerToken}`)
      .send({ title: 'Unauthorized Module Attempt' });
    expect(unassignedModule.status).toBe(403);

    // 2. Trainer cannot invoke administrator-only routes
    const trainerAdminUsers = await request(app)
      .get('/api/v1/admin/users')
      .set('Authorization', `Bearer ${ownerTrainerToken}`);
    expect(trainerAdminUsers.status).toBe(403);

    const trainerReview = await request(app)
      .post(`/api/v1/courses/${draftCourseId}/review`)
      .set('Authorization', `Bearer ${ownerTrainerToken}`)
      .send({ decision: 'APPROVED', publishNow: true });
    expect(trainerReview.status).toBe(403);

    // 3. Outsider student cannot mint signed download URL or download private course resources
    const outsiderSignedUrl = await request(app)
      .post(`/api/v1/uploads/files/${storedFileId}/signed-url`)
      .set('Authorization', `Bearer ${outsiderStudentToken}`);
    expect(outsiderSignedUrl.status).toBe(403);

    const outsiderProgress = await request(app)
      .get(`/api/v1/courses/${archivedCourse2Id}/progress`)
      .set('Authorization', `Bearer ${outsiderStudentToken}`);
    expect(outsiderProgress.status).toBe(403);

    // 4. Enrolled student can mint a signed download URL and fetch course resources metadata
    const enrolledSignedUrl = await request(app)
      .post(`/api/v1/uploads/files/${storedFileId}/signed-url`)
      .set('Authorization', `Bearer ${enrolledStudentToken}`);
    expect(enrolledSignedUrl.status).toBe(200);
    expect(enrolledSignedUrl.body.data.signedUrl).toContain(`/api/v1/uploads/files/${storedFileId}/download`);

    // 5. Administrator has authorized read access to draft, private, and archived courses plus course resources
    for (const cid of [draftCourseId, publishedPrivateId, archivedCourse1Id]) {
      const adminDetail = await request(app)
        .get(`/api/v1/courses/${cid}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminDetail.status).toBe(200);
      expect(adminDetail.body.data.course.id).toBe(cid);
    }

    const adminResources = await request(app)
      .get(`/api/v1/uploads/courses/${archivedCourse1Id}/resources`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminResources.status).toBe(200);
  });

  it('allows assigned ProgrammeTrainer across curriculum, quizzes, progress, and analytics while blocking unassigned trainers', async () => {
    // 1. Assigned programme co-trainer can view instructor course progress & analytics & dashboard
    const coTrainerDashboard = await request(app)
      .get('/api/v1/instructor/dashboard')
      .set('Authorization', `Bearer ${assignedTrainerToken}`);
    expect(coTrainerDashboard.status).toBe(200);

    const coTrainerProgress = await request(app)
      .get(`/api/v1/instructor/courses/${publishedPrivateId}/progress`)
      .set('Authorization', `Bearer ${assignedTrainerToken}`);
    expect(coTrainerProgress.status).toBe(200);

    const coTrainerAnalytics = await request(app)
      .get(`/api/v1/courses/${publishedPrivateId}/analytics`)
      .set('Authorization', `Bearer ${assignedTrainerToken}`);
    expect(coTrainerAnalytics.status).toBe(200);

    const coTrainerTrainerAnalytics = await request(app)
      .get(`/api/v1/instructor/analytics?courseId=${publishedPrivateId}`)
      .set('Authorization', `Bearer ${assignedTrainerToken}`);
    expect(coTrainerTrainerAnalytics.status).toBe(200);

    // 2. Assigned programme co-trainer can create a module and quiz inside draftCourseId
    const coTrainerMod = await request(app)
      .post(`/api/v1/courses/${draftCourseId}/modules`)
      .set('Authorization', `Bearer ${assignedTrainerToken}`)
      .send({ title: 'Co-Trainer Module' });
    expect(coTrainerMod.status).toBe(201);

    const coTrainerQuiz = await request(app)
      .post(`/api/v1/courses/${draftCourseId}/quizzes`)
      .set('Authorization', `Bearer ${assignedTrainerToken}`)
      .send({ title: 'Co-Trainer Assessment' });
    expect(coTrainerQuiz.status).toBe(201);

    // 3. Unassigned trainer remains blocked (403) across progress, analytics, modules, and quizzes
    const unassignedProgress = await request(app)
      .get(`/api/v1/instructor/courses/${publishedPrivateId}/progress`)
      .set('Authorization', `Bearer ${unassignedTrainerToken}`);
    expect(unassignedProgress.status).toBe(403);

    const unassignedAnalytics = await request(app)
      .get(`/api/v1/courses/${publishedPrivateId}/analytics`)
      .set('Authorization', `Bearer ${unassignedTrainerToken}`);
    expect(unassignedAnalytics.status).toBe(403);

    const unassignedQuiz = await request(app)
      .post(`/api/v1/courses/${draftCourseId}/quizzes`)
      .set('Authorization', `Bearer ${unassignedTrainerToken}`)
      .send({ title: 'Blocked Quiz' });
    expect(unassignedQuiz.status).toBe(403);
  });

  it('allows administrators to reset user passwords and verify temporary password login while rejecting non-admins', async () => {
    const nonAdminAttempt = await request(app)
      .post(`/api/v1/admin/users/${outsiderStudentId}/reset-password`)
      .set('Authorization', `Bearer ${ownerTrainerToken}`)
      .send({});
    expect(nonAdminAttempt.status).toBe(403);

    const resetRes = await request(app)
      .post(`/api/v1/admin/users/${outsiderStudentId}/reset-password`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(resetRes.status).toBe(200);
    expect(resetRes.body.data.wasGenerated).toBe(true);
    expect(typeof resetRes.body.data.temporaryPassword).toBe('string');
    expect(resetRes.body.data.temporaryPassword.length).toBeGreaterThanOrEqual(12);

    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: 'repair.outsider@tgl.local',
        password: resetRes.body.data.temporaryPassword,
      });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.token).toBeDefined();
  });
});
