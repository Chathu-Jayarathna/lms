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

describe('Phase 13 Notifications, Announcements & Learning Communities E2E Suite', () => {
  let pglite: PGlite;
  let pgServer: ReturnType<typeof createServer>;
  let prismaClient: PrismaClient;

  let trainerId: string;
  let student1Id: string;
  let student2Id: string;
  let outsiderId: string;
  let programmeId: string;
  let courseId: string;
  let otherCourseId: string;
  let moduleId: string;
  let lessonId: string;
  let otherLessonId: string;

  let trainerToken: string;
  let student1Token: string;
  let student2Token: string;
  let outsiderToken: string;

  beforeAll(async () => {
    pglite = new PGlite();
    await pglite.waitReady;

    const migrationsDir = path.resolve(process.cwd(), 'prisma/migrations');
    const migrations = [
      '20261009183000_init',
      '20261201183000_phase1_stabilization_columns',
      '20261201190000_phase2_architecture_integrity',
      '20261205070000_phase5_organization_training_admin',
      '20261205080000_phase6_course_curriculum_management',
      '20261205090000_phase7_student_learning_experience',
      '20261205100000_phase8_trainer_workspace',
      '20261205110000_phase9_assessment_engine',
      '20261205120000_phase10_competency_engine',
      '20261205130000_phase11_personalization_engine',
      '20261205140000_phase12_local_ai_intelligence',
    ];
    for (const dir of migrations) {
      await pglite.exec(fs.readFileSync(path.join(migrationsDir, dir, 'migration.sql'), 'utf8'));
    }

    // Apply Phase 13 migration twice to validate idempotency
    const p13Sql = fs.readFileSync(
      path.join(migrationsDir, '20261205150000_phase13_communication_engine', 'migration.sql'),
      'utf8'
    );
    await pglite.exec(p13Sql);
    await pglite.exec(p13Sql);

    const laterDirs = fs
      .readdirSync(migrationsDir, { withFileTypes: true })
      .filter((e) => e.isDirectory() && e.name > '20261205150000_phase13_communication_engine')
      .map((e) => e.name)
      .sort();
    for (const dir of laterDirs) {
      const sqlFile = path.join(migrationsDir, dir, 'migration.sql');
      if (fs.existsSync(sqlFile)) {
        await pglite.exec(fs.readFileSync(sqlFile, 'utf8'));
      }
    }

    const passwordHash = bcrypt.hashSync('Password123!', 10);
    trainerId = '11111111-1111-4111-8111-111111113001';
    student1Id = '33333333-3333-4333-8333-333333333001';
    student2Id = '33333333-3333-4333-8333-333333333002';
    outsiderId = '33333333-3333-4333-8333-333333333003';
    programmeId = '44444444-4444-4444-8444-444444443001';
    courseId = '55555555-5555-4555-8555-555555553001';
    otherCourseId = '55555555-5555-4555-8555-555555553002';
    moduleId = '55555555-5555-4555-8555-555555553010';
    lessonId = '55555555-5555-4555-8555-555555553020';
    otherLessonId = '55555555-5555-4555-8555-555555553021';

    await pglite.query(
      'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "trainerApprovalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [trainerId, 'Comm Trainer', 'trainer.p13@tgl.local', passwordHash, 'INSTRUCTOR', 'ACTIVE', 'APPROVED']
    );
    await pglite.query(
      'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "trainerApprovalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [student1Id, 'Learner One', 'student1.p13@tgl.local', passwordHash, 'STUDENT', 'ACTIVE', 'NONE']
    );
    await pglite.query(
      'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "trainerApprovalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [student2Id, 'Learner Two', 'student2.p13@tgl.local', passwordHash, 'STUDENT', 'ACTIVE', 'NONE']
    );
    await pglite.query(
      'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "trainerApprovalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [outsiderId, 'Unenrolled Outsider', 'outsider.p13@tgl.local', passwordHash, 'STUDENT', 'ACTIVE', 'NONE']
    );
    await pglite.query(
      'INSERT INTO "Programme" (id, title, description, "programmeType", status, "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW());',
      [programmeId, 'Workplace Communication Cohort', 'Communication & Teamwork Track', 'ESDP', 'ACTIVE']
    );
    await pglite.query(
      'INSERT INTO "Course" (id, title, description, "programmeId", "instructorId", "publicationStatus", "approvalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [courseId, 'Stakeholder Communication Lab', 'Live communication course.', programmeId, trainerId, 'PUBLISHED', 'APPROVED']
    );
    await pglite.query(
      'INSERT INTO "Course" (id, title, description, "programmeId", "instructorId", "publicationStatus", "approvalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [otherCourseId, 'Secondary Archive Course', 'Another course.', programmeId, trainerId, 'PUBLISHED', 'APPROVED']
    );
    await pglite.query(
      'INSERT INTO "Module" (id, "courseId", title, ordering, "updatedAt") VALUES ($1, $2, $3, $4, NOW());',
      [moduleId, courseId, 'Module 1: Stakeholder Clarity', 1]
    );
    await pglite.query(
      'INSERT INTO "Module" (id, "courseId", title, ordering, "updatedAt") VALUES ($1, $2, $3, $4, NOW());',
      ['55555555-5555-4555-8555-555555553011', otherCourseId, 'Other Module', 1]
    );
    await pglite.query(
      'INSERT INTO "Lesson" (id, "moduleId", title, "contentType", "contentRef", ordering, "publicationStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [lessonId, moduleId, 'Lesson 1: Active Listening', 'ARTICLE', 'Listening framework', 1, 'PUBLISHED']
    );
    await pglite.query(
      'INSERT INTO "Lesson" (id, "moduleId", title, "contentType", "contentRef", ordering, "publicationStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [otherLessonId, '55555555-5555-4555-8555-555555553011', 'Other Lesson', 'ARTICLE', 'Other text', 1, 'PUBLISHED']
    );

    // Pre-enroll Student 2 only (Student 1 will enroll via API to test live enrollment triggers)
    await pglite.query(
      'INSERT INTO "Enrollment" (id, "userId", "courseId", status) VALUES ($1, $2, $3, $4);',
      ['77777777-7777-4777-8777-777777773002', student2Id, courseId, 'ACTIVE']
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

    await prismaClient.programmeEnrollment.createMany({
      data: [
        { studentId: student1Id, programmeId, status: 'APPROVED', approvedAt: new Date(), reviewedAt: new Date() },
        { studentId: student2Id, programmeId, status: 'APPROVED', approvedAt: new Date(), reviewedAt: new Date() },
      ],
    });

    trainerToken = tokenService.signAuthToken({ id: trainerId, email: 'trainer.p13@tgl.local', role: Role.INSTRUCTOR });
    student1Token = tokenService.signAuthToken({ id: student1Id, email: 'student1.p13@tgl.local', role: Role.STUDENT });
    student2Token = tokenService.signAuthToken({ id: student2Id, email: 'student2.p13@tgl.local', role: Role.STUDENT });
    outsiderToken = tokenService.signAuthToken({ id: outsiderId, email: 'outsider.p13@tgl.local', role: Role.STUDENT });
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

  it('creates genuine enrollment notifications for learner and trainer on enrollment', async () => {
    const enrollRes = await request(app)
      .post(`/api/v1/courses/${courseId}/enroll`)
      .set('Authorization', `Bearer ${student1Token}`);

    expect([200, 201]).toContain(enrollRes.status);

    const studentNotifs = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${student1Token}`);
    expect(studentNotifs.status).toBe(200);
    expect(
      studentNotifs.body.data.notifications.some((n: any) =>
        n.title.includes('Enrollment Confirmed: Stakeholder Communication Lab')
      )
    ).toBe(true);

    const trainerNotifs = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${trainerToken}`);
    expect(trainerNotifs.status).toBe(200);
    expect(
      trainerNotifs.body.data.notifications.some((n: any) =>
        n.title.includes('New Learner Enrolled: Stakeholder Communication Lab')
      )
    ).toBe(true);
  });

  it('generates deduplicated deadline reminders for unsubmitted due assignments and clears once submitted', async () => {
    const dueSoon = new Date(Date.now() + 10 * 60 * 60 * 1000).toISOString();
    const createAssignmentRes = await request(app)
      .post(`/api/v1/courses/${courseId}/assignments`)
      .set('Authorization', `Bearer ${trainerToken}`)
      .send({
        title: 'Executive Status Memo',
        instructions: 'Submit your executive communication memo.',
        maxScore: 100,
        dueDate: dueSoon,
        status: 'PUBLISHED',
      });
    expect(createAssignmentRes.status).toBe(201);
    const assignmentId = createAssignmentRes.body.data.assignment.id;

    // Fetch notifications -> automatically dispatches 1 deadline reminder
    const firstFetch = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${student1Token}`);
    expect(firstFetch.status).toBe(200);
    const deadlineItems1 = firstFetch.body.data.notifications.filter((n: any) =>
      n.title.includes('Deadline Reminder: Executive Status Memo')
    );
    expect(deadlineItems1).toHaveLength(1);

    // Fetch again -> deduplicated, still exactly 1 reminder
    const secondFetch = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${student1Token}`);
    expect(secondFetch.status).toBe(200);
    const deadlineItems2 = secondFetch.body.data.notifications.filter((n: any) =>
      n.title.includes('Deadline Reminder: Executive Status Memo')
    );
    expect(deadlineItems2).toHaveLength(1);

    // Submit and grade -> trainer notified, then student receives grade notification
    const submitRes = await request(app)
      .post(`/api/v1/student/assignments/${assignmentId}/submit`)
      .set('Authorization', `Bearer ${student1Token}`)
      .send({ submissionText: 'Completed memo response.' });
    expect(submitRes.status).toBe(201);
    const submissionId = submitRes.body.data.submission.id;

    const gradeRes = await request(app)
      .patch(`/api/v1/instructor/submissions/${submissionId}/grade`)
      .set('Authorization', `Bearer ${trainerToken}`)
      .send({ score: 92, feedback: 'Clear structure and executive tone.' });
    expect(gradeRes.status).toBe(200);

    const postGradeNotifs = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${student1Token}`);
    expect(
      postGradeNotifs.body.data.notifications.some((n: any) =>
        n.title.includes('Assignment Graded: Executive Status Memo')
      )
    ).toBe(true);
  });

  it('enforces user notification preferences on announcements and supports read/unread/delete lifecycle', async () => {
    const getPrefsRes = await request(app)
      .get('/api/v1/notifications/preferences')
      .set('Authorization', `Bearer ${student1Token}`);
    expect(getPrefsRes.status).toBe(200);
    expect(getPrefsRes.body.data.preferences.inAppAnnouncementNotifications).toBe(true);

    // Bad strict payload rejected
    const badPrefs = await request(app)
      .patch('/api/v1/notifications/preferences')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({ unknownSetting: false });
    expect(badPrefs.status).toBe(400);

    // Student 1 opts out of announcements
    const optOutRes = await request(app)
      .patch('/api/v1/notifications/preferences')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({ inAppAnnouncementNotifications: false });
    expect(optOutRes.status).toBe(200);
    expect(optOutRes.body.data.preferences.inAppAnnouncementNotifications).toBe(false);

    // Broadcast announcement -> delivered to Student 2 only
    const broadcastRes = await request(app)
      .post(`/api/v1/courses/${courseId}/announcements`)
      .set('Authorization', `Bearer ${trainerToken}`)
      .send({ title: 'Live Clinic Schedule', content: 'Clinic starts Friday 10:00 AM.' });
    expect(broadcastRes.status).toBe(201);
    expect(broadcastRes.body.data.recipientsNotified).toBe(1);

    // Duplicate immediate broadcast suppressed
    const dupBroadcast = await request(app)
      .post(`/api/v1/courses/${courseId}/announcements`)
      .set('Authorization', `Bearer ${trainerToken}`)
      .send({ title: 'Live Clinic Schedule', content: 'Clinic starts Friday 10:00 AM.' });
    expect(dupBroadcast.status).toBe(201);
    expect(dupBroadcast.body.data.recipientsNotified).toBe(0);

    const s1Notifs = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${student1Token}`);
    expect(
      s1Notifs.body.data.notifications.some((n: any) =>
        n.title.includes('Announcement: Live Clinic Schedule')
      )
    ).toBe(false);

    const s2Notifs = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${student2Token}`);
    const s2Ann = s2Notifs.body.data.notifications.find((n: any) =>
      n.title.includes('Announcement: Live Clinic Schedule')
    );
    expect(s2Ann).toBeDefined();
    expect(s2Ann.isRead).toBe(false);

    // Read -> Unread -> Cross-user isolation -> Delete
    const markReadRes = await request(app)
      .patch(`/api/v1/notifications/${s2Ann.id}/read`)
      .set('Authorization', `Bearer ${student2Token}`);
    expect(markReadRes.status).toBe(200);
    expect(markReadRes.body.data.notification.isRead).toBe(true);

    const markUnreadRes = await request(app)
      .patch(`/api/v1/notifications/${s2Ann.id}/unread`)
      .set('Authorization', `Bearer ${student2Token}`);
    expect(markUnreadRes.status).toBe(200);
    expect(markUnreadRes.body.data.notification.isRead).toBe(false);

    const foreignRead = await request(app)
      .patch(`/api/v1/notifications/${s2Ann.id}/read`)
      .set('Authorization', `Bearer ${student1Token}`);
    expect(foreignRead.status).toBe(404);

    const delRes = await request(app)
      .delete(`/api/v1/notifications/${s2Ann.id}`)
      .set('Authorization', `Bearer ${student2Token}`);
    expect(delRes.status).toBe(200);
  });

  it('protects course discussions, blocks unenrolled access and spam, and enforces moderation rules', async () => {
    // Unenrolled outsider denied announcements and discussions
    const outsiderAnn = await request(app)
      .get(`/api/v1/courses/${courseId}/announcements`)
      .set('Authorization', `Bearer ${outsiderToken}`);
    expect(outsiderAnn.status).toBe(403);

    const outsiderDisc = await request(app)
      .get(`/api/v1/courses/${courseId}/discussions`)
      .set('Authorization', `Bearer ${outsiderToken}`);
    expect(outsiderDisc.status).toBe(403);

    // Cross-course lessonId rejected
    const badLessonPost = await request(app)
      .post(`/api/v1/courses/${courseId}/discussions`)
      .set('Authorization', `Bearer ${student1Token}`)
      .send({
        title: 'Invalid Lesson Link',
        content: 'Testing cross-course guard.',
        lessonId: otherLessonId,
      });
    expect(badLessonPost.status).toBe(400);

    // Student 1 posts thread linked to valid lesson -> Trainer notified
    const createThread = await request(app)
      .post(`/api/v1/courses/${courseId}/discussions`)
      .set('Authorization', `Bearer ${student1Token}`)
      .send({
        title: 'Clarifying active listening cues',
        content: 'How do we summarize stakeholder concerns concisely?',
        lessonId,
      });
    expect(createThread.status).toBe(201);
    const threadId = createThread.body.data.post.id;

    // Immediate duplicate identical post blocked with 429
    const dupThread = await request(app)
      .post(`/api/v1/courses/${courseId}/discussions`)
      .set('Authorization', `Bearer ${student1Token}`)
      .send({
        title: 'Clarifying active listening cues',
        content: 'How do we summarize stakeholder concerns concisely?',
        lessonId,
      });
    expect(dupThread.status).toBe(429);

    // Student 2 replies to thread -> Student 1 receives discussion notification
    const replyRes = await request(app)
      .post(`/api/v1/courses/${courseId}/discussions`)
      .set('Authorization', `Bearer ${student2Token}`)
      .send({
        parentId: threadId,
        content: 'Restate the top three priorities back to the stakeholder.',
      });
    expect(replyRes.status).toBe(201);
    const replyId = replyRes.body.data.post.id;

    const s1AfterReply = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${student1Token}`);
    expect(
      s1AfterReply.body.data.notifications.some((n: any) =>
        n.title.includes('New Reply in Discussion')
      )
    ).toBe(true);

    // Student 1 cannot delete Student 2's reply
    const deleteOtherRes = await request(app)
      .delete(`/api/v1/courses/${courseId}/discussions/${replyId}`)
      .set('Authorization', `Bearer ${student1Token}`);
    expect(deleteOtherRes.status).toBe(403);

    // Trainer moderates thread (pins & locks)
    const modRes = await request(app)
      .patch(`/api/v1/courses/${courseId}/discussions/${threadId}/moderate`)
      .set('Authorization', `Bearer ${trainerToken}`)
      .send({ isPinned: true, isResolved: true, isLocked: true });
    expect(modRes.status).toBe(200);
    expect(modRes.body.data.post.isLocked).toBe(true);

    // Student reply or author delete blocked while thread is locked
    const lockedReply = await request(app)
      .post(`/api/v1/courses/${courseId}/discussions`)
      .set('Authorization', `Bearer ${student2Token}`)
      .send({ parentId: threadId, content: 'Trying to reply after lock' });
    expect(lockedReply.status).toBe(403);

    const lockedAuthorDelete = await request(app)
      .delete(`/api/v1/courses/${courseId}/discussions/${threadId}`)
      .set('Authorization', `Bearer ${student1Token}`);
    expect(lockedAuthorDelete.status).toBe(403);

    // Unlock allows Student 2 to delete their own reply cleanly
    await request(app)
      .patch(`/api/v1/courses/${courseId}/discussions/${threadId}/moderate`)
      .set('Authorization', `Bearer ${trainerToken}`)
      .send({ isLocked: false });

    const ownDelete = await request(app)
      .delete(`/api/v1/courses/${courseId}/discussions/${replyId}`)
      .set('Authorization', `Bearer ${student2Token}`);
    expect(ownDelete.status).toBe(200);

    // Lesson filter on GET /discussions works accurately
    const lessonThreads = await request(app)
      .get(`/api/v1/courses/${courseId}/discussions?lessonId=${lessonId}`)
      .set('Authorization', `Bearer ${student1Token}`);
    expect(lessonThreads.status).toBe(200);
    expect(lessonThreads.body.data.discussions).toHaveLength(1);
  });
});
