import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import { PGlite } from '@electric-sql/pglite';
import { createServer } from 'pglite-server';
import {
  AccountStatus,
  ContentType,
  CourseApprovalStatus,
  PrismaClient,
  ProgrammeStatus,
  ProgrammeType,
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

describe('Phase 5 Admin & Trainer Course Management & Approval Workflow E2E Suite', () => {
  let pglite: PGlite;
  let pgServer: ReturnType<typeof createServer>;
  let prismaClient: PrismaClient;

  let adminId: string;
  let trainerAId: string;
  let trainerBId: string;
  let studentId: string;

  let adminToken: string;
  let trainerAToken: string;
  let trainerBToken: string;
  let studentToken: string;

  let programmeId: string;
  let courseId: string;
  let incompleteCourseId: string;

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

    const [admin, trainerA, trainerB, student] = await Promise.all([
      prismaClient.user.create({
        data: {
          name: 'Phase 5 Admin',
          email: 'admin.p5@tgl.test',
          passwordHash,
          role: Role.ADMIN,
          accountStatus: AccountStatus.ACTIVE,
          trainerApprovalStatus: TrainerApprovalStatus.NOT_APPLICABLE,
        },
      }),
      prismaClient.user.create({
        data: {
          name: 'Trainer Alpha',
          email: 'trainer.a.p5@tgl.test',
          passwordHash,
          role: Role.INSTRUCTOR,
          accountStatus: AccountStatus.ACTIVE,
          trainerApprovalStatus: TrainerApprovalStatus.APPROVED,
        },
      }),
      prismaClient.user.create({
        data: {
          name: 'Trainer Beta',
          email: 'trainer.b.p5@tgl.test',
          passwordHash,
          role: Role.INSTRUCTOR,
          accountStatus: AccountStatus.ACTIVE,
          trainerApprovalStatus: TrainerApprovalStatus.APPROVED,
        },
      }),
      prismaClient.user.create({
        data: {
          name: 'Student Tester',
          email: 'student.p5@tgl.test',
          passwordHash,
          role: Role.STUDENT,
          accountStatus: AccountStatus.ACTIVE,
          trainerApprovalStatus: TrainerApprovalStatus.NOT_APPLICABLE,
        },
      }),
    ]);

    adminId = admin.id;
    trainerAId = trainerA.id;
    trainerBId = trainerB.id;
    studentId = student.id;

    adminToken = tokenService.signAuthToken({ id: adminId, email: admin.email, role: Role.ADMIN });
    trainerAToken = tokenService.signAuthToken({ id: trainerAId, email: trainerA.email, role: Role.INSTRUCTOR });
    trainerBToken = tokenService.signAuthToken({ id: trainerBId, email: trainerB.email, role: Role.INSTRUCTOR });
    studentToken = tokenService.signAuthToken({ id: studentId, email: student.email, role: Role.STUDENT });

    const prog = await prismaClient.programme.create({
      data: {
        code: 'MS-CLOUD-P5-TEST',
        title: 'Cloud & AI Platforms — Approval Verification Track',
        description: 'Programme for Phase 5 course management verification.',
        programmeType: ProgrammeType.PROFESSIONAL,
        certificationCategory: 'Cloud & AI Platforms',
        certificationLevel: 'Fundamentals',
        status: ProgrammeStatus.ACTIVE,
        createdById: adminId,
      },
    });
    programmeId = prog.id;
  }, 60000);

  afterAll(async () => {
    await prismaClient?.$disconnect();
    await new Promise<void>((resolve) => pgServer.close(() => resolve()));
    await pglite?.close();
  });

  it('enforces role boundaries: trainers cannot manage programmes, force PUBLISHED on creation, or edit another trainer course', async () => {
    // 1. Trainer cannot create programmes
    const progAttempt = await request(app)
      .post('/api/v1/programmes')
      .set('Authorization', `Bearer ${trainerAToken}`)
      .send({
        title: 'Unauthorized Trainer Programme',
        description: 'Should be blocked',
        programmeType: 'PROFESSIONAL',
      });
    expect(progAttempt.status).toBe(403);

    // 2. Trainer attempting direct publicationStatus=PUBLISHED during creation is forced cleanly to DRAFT/NONE
    const createAttempt = await request(app)
      .post('/api/v1/courses')
      .set('Authorization', `Bearer ${trainerAToken}`)
      .send({
        title: 'AZ-900 Applied Cloud Readiness',
        description: 'Comprehensive Azure fundamentals and cloud governance preparation.',
        programmeId,
        examCode: 'AZ-900',
        certificationTitle: 'Azure Fundamentals',
        certificationLevel: 'Fundamentals',
        isMicrosoftAligned: true,
        learningObjectives: ['Explain shared responsibility across cloud models'],
        publicationStatus: 'PUBLISHED',
      });
    expect(createAttempt.status).toBe(201);
    courseId = createAttempt.body.data.course.id;
    expect(createAttempt.body.data.course.publicationStatus).toBe(PublicationStatus.DRAFT);
    expect(createAttempt.body.data.course.approvalStatus).toBe(CourseApprovalStatus.NONE);
    expect(createAttempt.body.data.course.lifecycleStatus).toBe('DRAFT');

    // 3. Direct approvalStatus manipulation via PATCH is rejected with 403
    const statusTamper = await request(app)
      .patch(`/api/v1/courses/${courseId}`)
      .set('Authorization', `Bearer ${trainerAToken}`)
      .send({ approvalStatus: 'APPROVED' });
    expect(statusTamper.status).toBe(403);

    // 4. Direct publication via PATCH is rejected with 403
    const patchPublishTamper = await request(app)
      .patch(`/api/v1/courses/${courseId}`)
      .set('Authorization', `Bearer ${trainerAToken}`)
      .send({ publicationStatus: 'PUBLISHED' });
    expect(patchPublishTamper.status).toBe(403);

    // 5. Cross-trainer modification is rejected with 403
    const crossEdit = await request(app)
      .patch(`/api/v1/courses/${courseId}`)
      .set('Authorization', `Bearer ${trainerBToken}`)
      .send({ title: 'Hijacked Course Title' });
    expect(crossEdit.status).toBe(403);
  });

  it('validates curriculum structure before submission and rejects incomplete drafts or empty modules', async () => {
    const emptyDraft = await request(app)
      .post('/api/v1/courses')
      .set('Authorization', `Bearer ${trainerAToken}`)
      .send({
        title: 'Incomplete Placeholder Course',
        description: 'Course created only to test empty submission guards.',
      });
    expect(emptyDraft.status).toBe(201);
    incompleteCourseId = emptyDraft.body.data.course.id;

    // 0 modules -> blocked
    const emptySubmit = await request(app)
      .post(`/api/v1/courses/${incompleteCourseId}/submit-for-approval`)
      .set('Authorization', `Bearer ${trainerAToken}`)
      .send({});
    expect(emptySubmit.status).toBe(400);
    expect(emptySubmit.body.error.code).toBe('COURSE_EMPTY_MODULES');

    // Add 2 modules where module 2 has 0 lessons -> blocked with COURSE_MODULE_MISSING_LESSONS
    const mod1 = await request(app)
      .post(`/api/v1/courses/${incompleteCourseId}/modules`)
      .set('Authorization', `Bearer ${trainerAToken}`)
      .send({ title: 'Module 1 Only' });
    expect(mod1.status).toBe(201);
    const mod2 = await request(app)
      .post(`/api/v1/courses/${incompleteCourseId}/modules`)
      .set('Authorization', `Bearer ${trainerAToken}`)
      .send({ title: 'Empty Module 2' });
    expect(mod2.status).toBe(201);

    await request(app)
      .post(`/api/v1/modules/${mod1.body.data.module.id}/lessons`)
      .set('Authorization', `Bearer ${trainerAToken}`)
      .send({
        title: 'Lesson 1',
        contentType: ContentType.ARTICLE,
        contentRef: 'Module 1 lesson content.',
      });

    const missingLessonSubmit = await request(app)
      .post(`/api/v1/courses/${incompleteCourseId}/submit-for-approval`)
      .set('Authorization', `Bearer ${trainerAToken}`)
      .send({});
    expect(missingLessonSubmit.status).toBe(400);
    expect(missingLessonSubmit.body.error.code).toBe('COURSE_MODULE_MISSING_LESSONS');
  });

  it('executes complete approval lifecycle: 5-module draft -> submit -> reject -> revise -> revision request -> approve (still hidden) -> Admin publish -> Student discover -> unpublish -> archive with full persistent history', async () => {
    // 1. Trainer builds 5 modules + lessons + resource + quiz on courseId
    for (let i = 1; i <= 5; i++) {
      const mRes = await request(app)
        .post(`/api/v1/courses/${courseId}/modules`)
        .set('Authorization', `Bearer ${trainerAToken}`)
        .send({
          title: `Module ${i}: Cloud Competency Unit ${i}`,
          description: `Structured learning module ${i} with hands-on exercises.`,
          learningObjectives: [`Master core topic ${i}`],
          estimatedDurationMinutes: 60,
        });
      expect(mRes.status).toBe(201);
      const mId = mRes.body.data.module.id;

      const lRes = await request(app)
        .post(`/api/v1/modules/${mId}/lessons`)
        .set('Authorization', `Bearer ${trainerAToken}`)
        .send({
          title: `Lesson ${i}.1: Applied Scenario`,
          contentType: ContentType.ARTICLE,
          contentRef: `Detailed conceptual guide and lab walkthrough for module ${i}.`,
          durationMinutes: 45,
          publicationStatus: 'PUBLISHED',
        });
      expect(lRes.status).toBe(201);

      if (i === 1) {
        const resAttach = await request(app)
          .post(`/api/v1/lessons/${lRes.body.data.lesson.id}/resources`)
          .set('Authorization', `Bearer ${trainerAToken}`)
          .send({
            title: 'Official Documentation Hub',
            resourceType: 'LINK',
            url: 'https://learn.microsoft.com/en-us/azure/',
          });
        expect(resAttach.status).toBe(201);
      }
    }

    const qRes = await request(app)
      .post(`/api/v1/courses/${courseId}/quizzes`)
      .set('Authorization', `Bearer ${trainerAToken}`)
      .send({
        title: 'AZ-900 Readiness Check',
        timeLimitMinutes: 20,
        maxAttempts: 2,
        publicationStatus: 'PUBLISHED',
      });
    expect(qRes.status).toBe(201);

    // 2. Trainer submits course for Admin approval -> PENDING_REVIEW / PENDING_APPROVAL
    const submitRes = await request(app)
      .post(`/api/v1/courses/${courseId}/submit-for-approval`)
      .set('Authorization', `Bearer ${trainerAToken}`)
      .send({ comments: 'Ready for curriculum quality review.' });
    expect(submitRes.status).toBe(200);
    expect(submitRes.body.data.course.approvalStatus).toBe(CourseApprovalStatus.PENDING_REVIEW);
    expect(submitRes.body.data.course.lifecycleStatus).toBe('PENDING_APPROVAL');
    expect(submitRes.body.data.readiness.recommendedModuleRangeMet).toBe(true);
    expect(submitRes.body.data.readiness.assessmentsCount).toBe(1);

    // 3. Security checks while PENDING_REVIEW
    // Trainer cannot publish own pending course
    const trainerPub = await request(app)
      .post(`/api/v1/courses/${courseId}/publish`)
      .set('Authorization', `Bearer ${trainerAToken}`);
    expect(trainerPub.status).toBe(403);
    expect(trainerPub.body.error.code).toBe('COURSE_APPROVAL_REQUIRED');

    // Trainer cannot self-approve via review endpoint
    const trainerSelfApprove = await request(app)
      .post(`/api/v1/courses/${courseId}/review`)
      .set('Authorization', `Bearer ${trainerAToken}`)
      .send({ decision: 'APPROVED' });
    expect(trainerSelfApprove.status).toBe(403);

    // Admin cannot bypass approval by directly calling /publish on a PENDING_REVIEW course
    const directPubPending = await request(app)
      .post(`/api/v1/courses/${courseId}/publish`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(directPubPending.status).toBe(400);
    expect(directPubPending.body.error.code).toBe('COURSE_MUST_BE_APPROVED_FIRST');

    // Student cannot see or open pending course
    const studentListPending = await request(app)
      .get('/api/v1/courses?limit=50')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(studentListPending.status).toBe(200);
    expect(studentListPending.body.data.items.some((c: any) => c.id === courseId)).toBe(false);

    const studentGetPending = await request(app)
      .get(`/api/v1/courses/${courseId}`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(studentGetPending.status).toBe(404);

    // 4. Admin inspects pending course and rejects WITHOUT reason -> blocked (400 REVIEW_COMMENTS_REQUIRED)
    const adminInspect = await request(app)
      .get(`/api/v1/courses/${courseId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminInspect.status).toBe(200);
    expect(adminInspect.body.data.course.modules).toHaveLength(5);

    const rejectNoComment = await request(app)
      .post(`/api/v1/courses/${courseId}/review`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ decision: 'REJECTED' });
    expect(rejectNoComment.status).toBe(400);
    expect(rejectNoComment.body.error.code).toBe('REVIEW_COMMENTS_REQUIRED');

    // Admin rejects WITH reason -> REJECTED; hidden from student
    const rejectRes = await request(app)
      .post(`/api/v1/courses/${courseId}/review`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        decision: 'REJECTED',
        feedback: 'Please expand Module 1 shared responsibility diagram notes.',
      });
    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.data.course.approvalStatus).toBe(CourseApprovalStatus.REJECTED);
    expect(rejectRes.body.data.course.lifecycleStatus).toBe('REJECTED');

    // 5. Trainer revises rejected course, resubmits -> Admin requests REVISION_REQUIRED -> Trainer edits & resubmits
    const reviseRes = await request(app)
      .patch(`/api/v1/courses/${courseId}`)
      .set('Authorization', `Bearer ${trainerAToken}`)
      .send({ description: 'Updated Azure fundamentals and shared responsibility preparation.' });
    expect(reviseRes.status).toBe(200);

    const resubmit1 = await request(app)
      .post(`/api/v1/courses/${courseId}/submit-for-approval`)
      .set('Authorization', `Bearer ${trainerAToken}`)
      .send({ comments: 'Expanded shared responsibility descriptions.' });
    expect(resubmit1.status).toBe(200);
    expect(resubmit1.body.data.course.approvalStatus).toBe(CourseApprovalStatus.PENDING_REVIEW);

    const revReqRes = await request(app)
      .post(`/api/v1/courses/${courseId}/review`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        decision: 'REVISION_REQUIRED',
        comments: 'Add a second learning objective line.',
      });
    expect(revReqRes.status).toBe(200);
    expect(revReqRes.body.data.course.approvalStatus).toBe(CourseApprovalStatus.CHANGES_REQUESTED);
    expect(revReqRes.body.data.course.lifecycleStatus).toBe('REVISION_REQUIRED');

    await request(app)
      .patch(`/api/v1/courses/${courseId}`)
      .set('Authorization', `Bearer ${trainerAToken}`)
      .send({
        learningObjectives: [
          'Explain shared responsibility across cloud models',
          'Describe Azure governance and cost controls',
        ],
      });

    const resubmit2 = await request(app)
      .post(`/api/v1/courses/${courseId}/submit-for-approval`)
      .set('Authorization', `Bearer ${trainerAToken}`)
      .send({ comments: 'Added second measurable learning objective.' });
    expect(resubmit2.status).toBe(200);

    // 6. Admin approves course WITHOUT publishing (publishImmediately defaults false -> APPROVED + DRAFT)
    const approveOnlyRes = await request(app)
      .post(`/api/v1/courses/${courseId}/review`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        decision: 'APPROVED',
        feedback: 'Curriculum meets quality standards.',
      });
    expect(approveOnlyRes.status).toBe(200);
    expect(approveOnlyRes.body.data.course.approvalStatus).toBe(CourseApprovalStatus.APPROVED);
    expect(approveOnlyRes.body.data.course.publicationStatus).toBe(PublicationStatus.DRAFT);
    expect(approveOnlyRes.body.data.course.lifecycleStatus).toBe('APPROVED');

    // Approved-but-unpublished course MUST stay hidden from students
    const studentListApprovedDraft = await request(app)
      .get('/api/v1/courses?limit=50')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(studentListApprovedDraft.body.data.items.some((c: any) => c.id === courseId)).toBe(false);

    // Admin filter query finds the APPROVED course by lifecycleStatus, programmeId, examCode, instructorId
    const adminFilterRes = await request(app)
      .get(
        `/api/v1/courses?lifecycleStatus=APPROVED&programmeId=${programmeId}&examCode=AZ-900&instructorId=${trainerAId}`
      )
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminFilterRes.status).toBe(200);
    expect(adminFilterRes.body.data.items.some((c: any) => c.id === courseId)).toBe(true);

    // 7. Admin publishes approved course -> Student discovers & enrolls!
    const publishRes = await request(app)
      .post(`/api/v1/courses/${courseId}/publish`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(publishRes.status).toBe(200);
    expect(publishRes.body.data.course.publicationStatus).toBe(PublicationStatus.PUBLISHED);
    expect(publishRes.body.data.course.lifecycleStatus).toBe('PUBLISHED');

    const studentDiscover = await request(app)
      .get('/api/v1/courses?approvedOnly=true&limit=50')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(studentDiscover.status).toBe(200);
    expect(studentDiscover.body.data.items.some((c: any) => c.id === courseId)).toBe(true);

    // 8. Admin unpublishes -> UNPUBLISHED state, hidden from student discovery, then archives -> ARCHIVED
    const unpubRes = await request(app)
      .post(`/api/v1/courses/${courseId}/unpublish`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(unpubRes.status).toBe(200);
    expect(unpubRes.body.data.course.publicationStatus).toBe(PublicationStatus.DRAFT);
    expect(unpubRes.body.data.course.lifecycleStatus).toBe('UNPUBLISHED');

    const archRes = await request(app)
      .post(`/api/v1/courses/${courseId}/archive`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(archRes.status).toBe(200);
    expect(archRes.body.data.course.publicationStatus).toBe(PublicationStatus.ARCHIVED);
    expect(archRes.body.data.course.lifecycleStatus).toBe('ARCHIVED');

    // 9. Verify complete persistent CourseReviewHistory timeline (SUBMITTED -> REJECTED -> RESUBMITTED -> REVISION_REQUIRED -> RESUBMITTED -> APPROVED -> PUBLISHED -> UNPUBLISHED -> ARCHIVED)
    const historyRes = await request(app)
      .get(`/api/v1/courses/${courseId}/review-history`)
      .set('Authorization', `Bearer ${trainerAToken}`);
    expect(historyRes.status).toBe(200);
    const actions = historyRes.body.data.reviewHistory.map((h: any) => h.action);
    expect(actions).toEqual([
      'ARCHIVED',
      'UNPUBLISHED',
      'PUBLISHED',
      'APPROVED',
      'RESUBMITTED',
      'REVISION_REQUIRED',
      'RESUBMITTED',
      'REJECTED',
      'SUBMITTED',
    ]);
  });
});
