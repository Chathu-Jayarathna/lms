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
  NotificationType,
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

describe('Phase 6 Admin Notifications for Trainer Course Submissions E2E Suite', () => {
  let pglite: PGlite;
  let pgServer: ReturnType<typeof createServer>;
  let prismaClient: PrismaClient;

  let admin1Id: string;
  let admin2Id: string;
  let suspendedAdminId: string;
  let trainerAId: string;
  let trainerBId: string;
  let studentId: string;

  let admin1Token: string;
  let admin2Token: string;
  let trainerAToken: string;
  let trainerBToken: string;
  let studentToken: string;

  let programmeId: string;
  let courseId: string;
  let retryCourseId: string;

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

    const [admin1, admin2, suspendedAdmin, trainerA, trainerB, student] = await Promise.all([
      prismaClient.user.create({
        data: {
          name: 'Primary Review Admin',
          email: 'admin1.p6@tgl.test',
          passwordHash,
          role: Role.ADMIN,
          accountStatus: AccountStatus.ACTIVE,
        },
      }),
      prismaClient.user.create({
        data: {
          name: 'Secondary Review Admin',
          email: 'admin2.p6@tgl.test',
          passwordHash,
          role: Role.ADMIN,
          accountStatus: AccountStatus.ACTIVE,
        },
      }),
      prismaClient.user.create({
        data: {
          name: 'Suspended Admin',
          email: 'suspended.admin.p6@tgl.test',
          passwordHash,
          role: Role.ADMIN,
          accountStatus: AccountStatus.SUSPENDED,
        },
      }),
      prismaClient.user.create({
        data: {
          name: 'Trainer Elena Brooks',
          email: 'trainer.a.p6@tgl.test',
          passwordHash,
          role: Role.INSTRUCTOR,
          accountStatus: AccountStatus.ACTIVE,
          trainerApprovalStatus: TrainerApprovalStatus.APPROVED,
        },
      }),
      prismaClient.user.create({
        data: {
          name: 'Trainer Other',
          email: 'trainer.b.p6@tgl.test',
          passwordHash,
          role: Role.INSTRUCTOR,
          accountStatus: AccountStatus.ACTIVE,
          trainerApprovalStatus: TrainerApprovalStatus.APPROVED,
        },
      }),
      prismaClient.user.create({
        data: {
          name: 'Student Observer',
          email: 'student.p6@tgl.test',
          passwordHash,
          role: Role.STUDENT,
          accountStatus: AccountStatus.ACTIVE,
        },
      }),
    ]);

    admin1Id = admin1.id;
    admin2Id = admin2.id;
    suspendedAdminId = suspendedAdmin.id;
    trainerAId = trainerA.id;
    trainerBId = trainerB.id;
    studentId = student.id;

    admin1Token = tokenService.signAuthToken(admin1);
    admin2Token = tokenService.signAuthToken(admin2);
    trainerAToken = tokenService.signAuthToken(trainerA);
    trainerBToken = tokenService.signAuthToken(trainerB);
    studentToken = tokenService.signAuthToken(student);

    const programme = await prismaClient.programme.create({
      data: {
        title: 'Cloud & AI Platforms — Fundamentals',
        description: 'Microsoft Azure Fundamentals certification track.',
        programmeType: ProgrammeType.ESDP,
        status: ProgrammeStatus.ACTIVE,
        certificationCategory: 'Cloud & AI Platforms',
        certificationLevel: 'Fundamentals',
      },
    });
    programmeId = programme.id;
  }, 60000);

  afterAll(async () => {
    if (prismaClient) await prismaClient.$disconnect();
    if (pgServer) await new Promise<void>((resolve) => pgServer.close(() => resolve()));
    if (pglite) await pglite.close();
  });

  it('does NOT send Admin notifications on draft creation, draft edits, validation errors, or unauthorized submissions', async () => {
    // 1. Trainer creates draft course
    const createRes = await request(app)
      .post('/api/v1/courses')
      .set('Authorization', `Bearer ${trainerAToken}`)
      .send({
        title: 'AZ-900: Cloud & Governance Mastery',
        description: 'Structured Microsoft Azure Fundamentals preparation course with labs and checkpoints.',
        programmeId,
        code: 'AZ-900',
        examCode: 'AZ-900',
        certificationTitle: 'Microsoft Certified: Azure Fundamentals',
        certificationType: 'Microsoft technical',
        certificationLevel: 'Fundamentals',
        isMicrosoftAligned: true,
        learningObjectives: ['Explain shared responsibility', 'Design Azure governance controls'],
        category: 'Cloud & AI Platforms',
      });
    expect(createRes.status).toBe(201);
    courseId = createRes.body.data.course.id;

    // 2. Trainer edits existing draft
    const editRes = await request(app)
      .patch(`/api/v1/courses/${courseId}`)
      .set('Authorization', `Bearer ${trainerAToken}`)
      .send({
        description: 'Updated draft curriculum aligning modules with AZ-900 skills measured.',
      });
    expect(editRes.status).toBe(200);

    // 3. Trainer attempts submission with 0 modules -> validation failure (400)
    const invalidSubmit = await request(app)
      .post(`/api/v1/courses/${courseId}/submit-for-approval`)
      .set('Authorization', `Bearer ${trainerAToken}`)
      .send({});
    expect(invalidSubmit.status).toBe(400);
    expect(invalidSubmit.body.error.code).toBe('COURSE_EMPTY_MODULES');

    // 4. Unauthorized users attempt submission (student & another trainer)
    const studentSubmit = await request(app)
      .post(`/api/v1/courses/${courseId}/submit-for-approval`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({});
    expect(studentSubmit.status).toBe(403);

    const otherTrainerSubmit = await request(app)
      .post(`/api/v1/courses/${courseId}/submit-for-approval`)
      .set('Authorization', `Bearer ${trainerBToken}`)
      .send({});
    expect(otherTrainerSubmit.status).toBe(403);

    const totalNotifications = await prismaClient.notification.count();
    expect(totalNotifications).toBe(0);
  });

  it('delivers rich submission notifications to all active Admins, allows opening/navigation/mark-read, and enforces security', async () => {
    // Populate required module & lesson structure
    const mod = await prismaClient.module.create({
      data: {
        courseId,
        title: 'Module 1: Cloud Concepts & Governance',
        ordering: 1,
        publicationStatus: PublicationStatus.DRAFT,
      },
    });
    await prismaClient.lesson.create({
      data: {
        moduleId: mod.id,
        title: 'Lesson 1.1: Shared Responsibility Model',
        contentType: ContentType.ARTICLE,
        contentRef: 'article://shared-responsibility-model',
        description: 'Detailed breakdown of IaaS, PaaS, and SaaS security responsibilities.',
        ordering: 1,
        publicationStatus: PublicationStatus.DRAFT,
      },
    });

    // Valid Trainer submission
    const submitRes = await request(app)
      .post(`/api/v1/courses/${courseId}/submit-for-approval`)
      .set('Authorization', `Bearer ${trainerAToken}`)
      .send({ comments: 'All AZ-900 curriculum sections ready for admin approval.' });

    expect(submitRes.status).toBe(200);
    expect(submitRes.body.data.course.approvalStatus).toBe(CourseApprovalStatus.PENDING_REVIEW);
    expect(submitRes.body.data.course.lifecycleStatus).toBe('PENDING_APPROVAL');

    // Verify ONLY active Admins (admin1, admin2) received notifications — NOT suspended admin, trainerB, or student
    const allDbNotifs = await prismaClient.notification.findMany({ orderBy: { createdAt: 'asc' } });
    expect(allDbNotifs).toHaveLength(2);
    const recipientIds = allDbNotifs.map((n) => n.recipientId).sort();
    expect(recipientIds).toEqual([admin1Id, admin2Id].sort());
    expect(allDbNotifs.some((n) => n.recipientId === suspendedAdminId)).toBe(false);
    expect(allDbNotifs.some((n) => n.recipientId === trainerBId || n.recipientId === studentId)).toBe(false);

    // Admin1 views unread notifications via Notification Centre API
    const admin1NotifsRes = await request(app)
      .get('/api/v1/notifications?status=UNREAD')
      .set('Authorization', `Bearer ${admin1Token}`);
    expect(admin1NotifsRes.status).toBe(200);
    expect(admin1NotifsRes.body.data.unreadCount).toBe(1);
    expect(admin1NotifsRes.body.data.notifications).toHaveLength(1);

    const adminNotif = admin1NotifsRes.body.data.notifications[0];
    expect(adminNotif.type).toBe(NotificationType.COURSE);
    expect(adminNotif.courseId).toBe(courseId);
    expect(adminNotif.senderId).toBe(trainerAId);
    expect(adminNotif.isRead).toBe(false);
    expect(adminNotif.actionUrl).toBe(`/admin/courses/${courseId}`);
    expect(adminNotif.createdAt).toBeTruthy();

    // Verify all 7 required information items in text content & structured metadata
    expect(adminNotif.content).toContain('AZ-900: Cloud & Governance Mastery');
    expect(adminNotif.content).toContain('Trainer Elena Brooks');
    expect(adminNotif.content).toContain('Cloud & AI Platforms — Fundamentals');
    expect(adminNotif.content).toContain('AZ-900');
    expect(adminNotif.content).toContain('PENDING_APPROVAL');
    expect(adminNotif.content).toContain(`/admin/courses/${courseId}`);

    expect(adminNotif.meta).toMatchObject({
      courseId,
      courseTitle: 'AZ-900: Cloud & Governance Mastery',
      trainerName: 'Trainer Elena Brooks',
      programmeTitle: 'Cloud & AI Platforms — Fundamentals',
      courseStatus: 'PENDING_APPROVAL',
      reviewUrl: `/admin/courses/${courseId}`,
      oversightQueueUrl: `/admin/courses?reviewCourseId=${courseId}`,
    });
    expect(adminNotif.meta.certificationAlignment).toContain('AZ-900');
    expect(adminNotif.meta.submittedAt).toBeTruthy();

    // Admin Dashboard exposes pending approval queue + unread notification feed
    const dashRes = await request(app)
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${admin1Token}`);
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.data.unreadNotificationsCount).toBe(1);
    expect(dashRes.body.data.pendingApprovalCourses.some((c: any) => c.id === courseId)).toBe(true);
    expect(dashRes.body.data.recentNotifications.some((n: any) => n.id === adminNotif.id)).toBe(true);

    // Security isolation: Student and Trainer cannot access Admin dashboard or mark Admin's notification read
    const studentReadAdminNotif = await request(app)
      .patch(`/api/v1/notifications/${adminNotif.id}/read`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(studentReadAdminNotif.status).toBe(404);

    const trainerReadAdminNotif = await request(app)
      .patch(`/api/v1/notifications/${adminNotif.id}/read`)
      .set('Authorization', `Bearer ${trainerAToken}`);
    expect(trainerReadAdminNotif.status).toBe(404);

    // Admin opens the target review page endpoint via notification link (courseId) and marks notification read
    const adminReviewPageRes = await request(app)
      .get(`/api/v1/courses/${adminNotif.courseId}`)
      .set('Authorization', `Bearer ${admin1Token}`);
    expect(adminReviewPageRes.status).toBe(200);
    expect(adminReviewPageRes.body.data.course.id).toBe(courseId);

    const markReadRes = await request(app)
      .patch(`/api/v1/notifications/${adminNotif.id}/read`)
      .set('Authorization', `Bearer ${admin1Token}`);
    expect(markReadRes.status).toBe(200);
    expect(markReadRes.body.data.notification.isRead).toBe(true);

    // Verify unread count is now 0 while full notification history still preserves the read alert
    const afterUnreadRes = await request(app)
      .get('/api/v1/notifications?status=UNREAD')
      .set('Authorization', `Bearer ${admin1Token}`);
    expect(afterUnreadRes.body.data.unreadCount).toBe(0);
    expect(afterUnreadRes.body.data.notifications).toHaveLength(0);

    const historyRes = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${admin1Token}`);
    expect(historyRes.body.data.notifications).toHaveLength(1);
    expect(historyRes.body.data.notifications[0].isRead).toBe(true);
  });

  it('prevents duplicate Admin notifications from sequential retries and concurrent submission requests', async () => {
    // 1. Sequential retry on already-pending course
    const seqRetry = await request(app)
      .post(`/api/v1/courses/${courseId}/submit-for-approval`)
      .set('Authorization', `Bearer ${trainerAToken}`)
      .send({});
    expect(seqRetry.status).toBe(400);
    expect(seqRetry.body.error.code).toBe('ALREADY_PENDING_REVIEW');

    const admin1CountBeforeConcurrency = await prismaClient.notification.count({
      where: { recipientId: admin1Id, courseId },
    });
    expect(admin1CountBeforeConcurrency).toBe(1);

    // 2. Concurrent burst of parallel POST /submit-for-approval requests on a fresh draft
    const c2 = await prismaClient.course.create({
      data: {
        title: 'SC-900: Identity & Compliance Foundations',
        description: 'Microsoft Security, Compliance, and Identity exam prep.',
        programmeId,
        instructorId: trainerAId,
        examCode: 'SC-900',
        certificationTitle: 'Microsoft Certified: Security, Compliance, and Identity Fundamentals',
        publicationStatus: PublicationStatus.DRAFT,
        approvalStatus: CourseApprovalStatus.NONE,
      },
    });
    retryCourseId = c2.id;
    const mod = await prismaClient.module.create({
      data: { courseId: retryCourseId, title: 'Module 1', ordering: 1 },
    });
    await prismaClient.lesson.create({
      data: {
        moduleId: mod.id,
        title: 'Lesson 1',
        contentType: ContentType.ARTICLE,
        contentRef: 'article://zero-trust-security',
        description: 'Zero trust security model principles.',
        ordering: 1,
      },
    });

    const [r1, r2, r3] = await Promise.all([
      request(app)
        .post(`/api/v1/courses/${retryCourseId}/submit-for-approval`)
        .set('Authorization', `Bearer ${trainerAToken}`)
        .send({}),
      request(app)
        .post(`/api/v1/courses/${retryCourseId}/submit-for-approval`)
        .set('Authorization', `Bearer ${trainerAToken}`)
        .send({}),
      request(app)
        .post(`/api/v1/courses/${retryCourseId}/submit-for-approval`)
        .set('Authorization', `Bearer ${trainerAToken}`)
        .send({}),
    ]);

    const statuses = [r1.status, r2.status, r3.status];
    expect(statuses.filter((s) => s === 200)).toHaveLength(1);
    expect(statuses.filter((s) => s === 400)).toHaveLength(2);

    const retryNotifsAdmin1 = await prismaClient.notification.count({
      where: { recipientId: admin1Id, courseId: retryCourseId },
    });
    const retryNotifsAdmin2 = await prismaClient.notification.count({
      where: { recipientId: admin2Id, courseId: retryCourseId },
    });
    expect(retryNotifsAdmin1).toBe(1);
    expect(retryNotifsAdmin2).toBe(1);
  });

  it('notifies Trainers with Admin feedback on rejection, revision request, approval, and publication', async () => {
    // 1. Admin rejects with feedback -> Trainer notified
    const rejectRes = await request(app)
      .post(`/api/v1/courses/${courseId}/review`)
      .set('Authorization', `Bearer ${admin1Token}`)
      .send({
        decision: 'REJECTED',
        feedback: 'Add practical Azure portal sandbox lab before approval.',
      });
    expect(rejectRes.status).toBe(200);

    // 2. Trainer resubmits -> Admins receive a NEW resubmission notification (even within same minute)
    const resubmit1 = await request(app)
      .post(`/api/v1/courses/${courseId}/submit-for-approval`)
      .set('Authorization', `Bearer ${trainerAToken}`)
      .send({ comments: 'Added Azure portal walkthrough lab.' });
    expect(resubmit1.status).toBe(200);

    const adminNotifsAfterResubmit1 = await prismaClient.notification.findMany({
      where: { recipientId: admin1Id, courseId },
      orderBy: { createdAt: 'asc' },
    });
    expect(adminNotifsAfterResubmit1).toHaveLength(2);
    expect(adminNotifsAfterResubmit1[1].title).toContain('Resubmission');

    // 3. Admin requests revision -> Trainer notified with feedback
    const revisionRes = await request(app)
      .post(`/api/v1/courses/${courseId}/review`)
      .set('Authorization', `Bearer ${admin1Token}`)
      .send({
        decision: 'REVISION_REQUIRED',
        comments: 'Expand Cost Management section with pricing calculator scenario.',
      });
    expect(revisionRes.status).toBe(200);

    // 4. Trainer resubmits again -> Admin notified
    const resubmit2 = await request(app)
      .post(`/api/v1/courses/${courseId}/submit-for-approval`)
      .set('Authorization', `Bearer ${trainerAToken}`)
      .send({ comments: 'Added Azure Pricing Calculator exercise.' });
    expect(resubmit2.status).toBe(200);

    // 5. Admin approves (without publishing yet) -> Trainer notified
    const approveRes = await request(app)
      .post(`/api/v1/courses/${courseId}/review`)
      .set('Authorization', `Bearer ${admin1Token}`)
      .send({
        decision: 'APPROVED',
        feedback: 'All AZ-900 modules verified for publication.',
        publishImmediately: false,
      });
    expect(approveRes.status).toBe(200);

    // 6. Admin publishes course -> Trainer notified
    const publishRes = await request(app)
      .post(`/api/v1/courses/${courseId}/publish`)
      .set('Authorization', `Bearer ${admin1Token}`)
      .send({});
    expect(publishRes.status).toBe(200);

    // Inspect Trainer notification inbox via API
    const trainerNotifsRes = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${trainerAToken}`);
    expect(trainerNotifsRes.status).toBe(200);

    const trainerNotifs = trainerNotifsRes.body.data.notifications.filter(
      (n: any) => n.courseId === courseId
    );
    expect(trainerNotifs.length).toBe(4);

    const titles = trainerNotifs.map((n: any) => n.title);
    expect(titles.some((t: string) => t.includes('REJECTED'))).toBe(true);
    expect(titles.some((t: string) => t.includes('REVISION REQUIRED'))).toBe(true);
    expect(titles.some((t: string) => t.includes('APPROVED'))).toBe(true);
    expect(titles.some((t: string) => t.includes('Course Published:'))).toBe(true);

    const rejectionNotif = trainerNotifs.find((n: any) => n.title.includes('REJECTED'));
    expect(rejectionNotif.content).toContain('Add practical Azure portal sandbox lab before approval.');
    expect(rejectionNotif.actionUrl).toBe(`/instructor/courses/${courseId}/edit`);

    const revisionNotif = trainerNotifs.find((n: any) => n.title.includes('REVISION REQUIRED'));
    expect(revisionNotif.content).toContain('Expand Cost Management section with pricing calculator scenario.');
    expect(revisionNotif.meta.feedback).toBe('Expand Cost Management section with pricing calculator scenario.');
  });
});
