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

describe('Phase 7 Complete Student Learning Experience E2E Suite', () => {
  let pglite: PGlite;
  let pgServer: ReturnType<typeof createServer>;
  let prismaClient: PrismaClient;

  let instructorId: string;
  let studentId: string;
  let otherStudentId: string;
  let programmeId: string;
  let courseId: string;
  let moduleId: string;
  let lesson1Id: string;
  let lesson2Id: string;
  let instructorToken: string;
  let studentToken1: string;
  let otherStudentToken: string;
  let uploadedFileId: string | null = null;

  const studentEmail = 'student.p7@tgl.local';
  const studentPassword = 'Password123!';

  beforeAll(async () => {
    pglite = new PGlite();
    await pglite.waitReady;

    const migrationsDir = path.resolve(process.cwd(), 'prisma/migrations');
    const prePhase7Migrations = [
      '20261009183000_init',
      '20261201183000_phase1_stabilization_columns',
      '20261201190000_phase2_architecture_integrity',
      '20261205070000_phase5_organization_training_admin',
      '20261205080000_phase6_course_curriculum_management',
    ];
    for (const dir of prePhase7Migrations) {
      await pglite.exec(fs.readFileSync(path.join(migrationsDir, dir, 'migration.sql'), 'utf8'));
    }

    const passwordHash = bcrypt.hashSync(studentPassword, 10);
    instructorId = '11111111-1111-4111-8111-111111117001';
    studentId = '22222222-2222-4222-8222-222222227002';
    otherStudentId = '33333333-3333-4333-8333-333333337003';
    programmeId = '44444444-4444-4444-8444-444444447001';
    courseId = '55555555-5555-4555-8555-555555557001';
    moduleId = '66666666-6666-4666-8666-666666667001';
    lesson1Id = '77777777-7777-4777-8777-777777777001';
    lesson2Id = '88888888-8888-4888-8888-888888887002';

    await pglite.query(
      'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "trainerApprovalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [instructorId, 'Phase 7 Trainer', 'trainer.p7@tgl.local', passwordHash, 'INSTRUCTOR', 'ACTIVE', 'APPROVED']
    );
    await pglite.query(
      'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "trainerApprovalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [studentId, 'Phase 7 Learner', studentEmail, passwordHash, 'STUDENT', 'ACTIVE', 'NONE']
    );
    await pglite.query(
      'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "trainerApprovalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [otherStudentId, 'Unenrolled Peer', 'other.p7@tgl.local', passwordHash, 'STUDENT', 'ACTIVE', 'NONE']
    );
    await pglite.query(
      'INSERT INTO "Programme" (id, title, description, "programmeType", status, "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW());',
      [programmeId, 'Phase 7 Employability Track', 'Career skills learning path', 'ESDP', 'ACTIVE']
    );
    await pglite.query(
      'INSERT INTO "Course" (id, title, description, "programmeId", "instructorId", "publicationStatus", "approvalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [
        courseId,
        'Workplace Readiness & Digital Communication',
        'Complete career readiness course for Phase 7 end-to-end verification.',
        programmeId,
        instructorId,
        'PUBLISHED',
        'APPROVED',
      ]
    );
    await pglite.query(
      'INSERT INTO "Module" (id, "courseId", title, description, ordering, "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW());',
      [moduleId, courseId, 'Module 1: Core Workplace Habits', 'Foundational module', 0]
    );
    await pglite.query(
      'INSERT INTO "Lesson" (id, "moduleId", title, "contentType", "contentRef", ordering, "durationMinutes", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [
        lesson1Id,
        moduleId,
        'Lesson 1.1: Written Communication',
        'ARTICLE',
        'Clear workplace writing begins with purpose, audience, and concise structure.',
        0,
        15,
      ]
    );
    await pglite.query(
      'INSERT INTO "Lesson" (id, "moduleId", title, "contentType", "contentRef", ordering, "durationMinutes", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [
        lesson2Id,
        moduleId,
        'Lesson 1.2: Collaboration Etiquette',
        'VIDEO',
        'https://video.example.com/collaboration-101',
        1,
        20,
      ]
    );

    // Apply Phase 7 additive migration TWICE to confirm idempotency and data preservation
    const p7Sql = fs.readFileSync(
      path.join(migrationsDir, '20261205090000_phase7_student_learning_experience', 'migration.sql'),
      'utf8'
    );
    await pglite.exec(p7Sql);
    await pglite.exec(p7Sql);

    // Apply any subsequent additive migrations so generated PrismaClient matches all columns
    const laterDirs = fs
      .readdirSync(migrationsDir, { withFileTypes: true })
      .filter((e) => e.isDirectory() && e.name > '20261205090000_phase7_student_learning_experience')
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

    instructorToken = tokenService.signAuthToken({
      id: instructorId,
      email: 'trainer.p7@tgl.local',
      role: Role.INSTRUCTOR,
    });
    otherStudentToken = tokenService.signAuthToken({
      id: otherStudentId,
      email: 'other.p7@tgl.local',
      role: Role.STUDENT,
    });
  }, 60000);

  afterAll(async () => {
    if (uploadedFileId) {
      await storageService.deleteFile(uploadedFileId);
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

  it('preserves existing users/courses after Phase 7 additive migration with safe default learning settings', async () => {
    const user = await prismaClient.user.findUnique({ where: { id: studentId } });
    expect(user).not.toBeNull();
    expect(user?.dailyGoalMinutes).toBe(30);
    expect(user?.timezone).toBe('Asia/Kolkata');
    expect(user?.emailNotifications).toBe(true);
    expect(user?.studyReminders).toBe(true);

    const course = await prismaClient.course.findUnique({ where: { id: courseId } });
    expect(course?.title).toBe('Workplace Readiness & Digital Communication');
  });

  it('validates uploaded GIF magic bytes and rejects forged binary payloads', async () => {
    const forged = Buffer.from('NOT_A_REAL_GIF_PAYLOAD');
    await expect(
      storageService.saveFile(forged, 'fake.gif', 'image/gif', { uploaderId: instructorId, courseId })
    ).rejects.toThrow();
  });

  it('completes end-to-end student journey: discover -> enroll -> access signed resource -> bookmark -> complete -> logout/login resume', async () => {
    // 1. Student logs in cleanly
    const loginRes1 = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: studentEmail, password: studentPassword });
    expect(loginRes1.status).toBe(200);
    studentToken1 = loginRes1.body.data.token;
    expect(studentToken1).toBeTruthy();

    // 2. Student discovers published course & details
    const listRes = await request(app)
      .get('/api/v1/courses?search=Workplace%20Readiness')
      .set('Authorization', `Bearer ${studentToken1}`);
    expect(listRes.status).toBe(200);
    const courseList = Array.isArray(listRes.body.data)
      ? listRes.body.data
      : listRes.body.data.items || listRes.body.data.courses || [];
    expect(courseList.some((c: any) => c.id === courseId)).toBe(true);

    const detailRes = await request(app)
      .get(`/api/v1/courses/${courseId}`)
      .set('Authorization', `Bearer ${studentToken1}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.course.enrollment.isEnrolled).toBe(false);
    expect(detailRes.body.data.course.modules[0].lessons[0].isLocked).toBe(true);
    expect(detailRes.body.data.course.modules[0].lessons[0].contentRef).toBeNull();

    // 3. Trainer uploads private PDF resource and attaches it to Lesson 1
    const pdfPayload = Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n');
    const uploadRes = await request(app)
      .post('/api/v1/uploads/materials')
      .set('Authorization', `Bearer ${instructorToken}`)
      .field('courseId', courseId)
      .attach('file', pdfPayload, { filename: 'workplace-handbook.pdf', contentType: 'application/pdf' });
    expect(uploadRes.status).toBe(201);
    uploadedFileId = uploadRes.body.data.file.fileId;
    const privateDownloadUrl = uploadRes.body.data.file.downloadUrl as string;
    expect(uploadedFileId).toBeTruthy();
    expect(privateDownloadUrl).toBeTruthy();

    await prismaClient.lessonResource.create({
      data: {
        lessonId: lesson1Id,
        title: 'Workplace Handbook PDF',
        resourceType: 'DOCUMENT',
        url: privateDownloadUrl,
        ordering: 0,
      },
    });

    // Security check: before enrollment, student CANNOT generate signed URL or download private file
    const unauthDownload = await request(app).get(privateDownloadUrl);
    expect([401, 403]).toContain(unauthDownload.status);

    const beforeEnrollSign = await request(app)
      .post(`/api/v1/uploads/files/${uploadedFileId}/signed-url`)
      .set('Authorization', `Bearer ${studentToken1}`);
    expect(beforeEnrollSign.status).toBe(403);

    // 4. Student enrolls in course (and trainer/system creates a course announcement)
    const enrollRes = await request(app)
      .post(`/api/v1/courses/${courseId}/enroll`)
      .set('Authorization', `Bearer ${studentToken1}`);
    expect(enrollRes.status).toBe(201);

    await prismaClient.notification.create({
      data: {
        recipientId: studentId,
        courseId,
        type: 'ANNOUNCEMENT',
        title: 'Welcome to Workplace Readiness',
        content: 'Download the handbook in Lesson 1.1 before our review session.',
      },
    });

    // 5. Enrolled student opens Lesson 1, reads announcement, & downloads permitted PDF via HMAC signed URL
    const lesson1Res = await request(app)
      .get(`/api/v1/lessons/${lesson1Id}`)
      .set('Authorization', `Bearer ${studentToken1}`);
    expect(lesson1Res.status).toBe(200);
    expect(lesson1Res.body.data.lesson.resources).toHaveLength(1);
    expect(lesson1Res.body.data.lesson.isBookmarked).toBe(false);

    const annRes = await request(app)
      .get(`/api/v1/courses/${courseId}/announcements`)
      .set('Authorization', `Bearer ${studentToken1}`);
    expect(annRes.status).toBe(200);
    expect(annRes.body.data.announcements).toHaveLength(1);

    const signRes = await request(app)
      .post(`/api/v1/uploads/files/${uploadedFileId}/signed-url`)
      .set('Authorization', `Bearer ${studentToken1}`);
    expect(signRes.status).toBe(200);
    const signedUrl = signRes.body.data.signedUrl as string;
    expect(signedUrl).toContain('token=');

    const downloadRes = await request(app).get(signedUrl);
    expect(downloadRes.status).toBe(200);
    expect(downloadRes.headers['content-type']).toContain('application/pdf');
    expect(Buffer.from(downloadRes.body).toString('utf8')).toContain('%PDF-1.4');

    // Security check: Unenrolled peer still blocked even while another student is enrolled
    const peerSignRes = await request(app)
      .post(`/api/v1/uploads/files/${uploadedFileId}/signed-url`)
      .set('Authorization', `Bearer ${otherStudentToken}`);
    expect(peerSignRes.status).toBe(403);

    const peerDirectRes = await request(app)
      .get(privateDownloadUrl)
      .set('Authorization', `Bearer ${otherStudentToken}`);
    expect(peerDirectRes.status).toBe(403);

    // 6. Student completes Lesson 1 -> DB progress becomes 50% (1/2)
    const complete1Res = await request(app)
      .post(`/api/v1/lessons/${lesson1Id}/complete`)
      .set('Authorization', `Bearer ${studentToken1}`);
    expect(complete1Res.status).toBe(200);
    expect(complete1Res.body.data.progressPercentage).toBe(50);

    // 7. Student bookmarks Lesson 2, views Lesson 2, and updates personal learning settings
    const bookmarkRes = await request(app)
      .post('/api/v1/student/bookmarks')
      .set('Authorization', `Bearer ${studentToken1}`)
      .send({ lessonId: lesson2Id, note: 'Watch video after lunch' });
    expect(bookmarkRes.status).toBe(201);
    expect(bookmarkRes.body.data.bookmark.lessonId).toBe(lesson2Id);

    const lesson2Res = await request(app)
      .get(`/api/v1/lessons/${lesson2Id}`)
      .set('Authorization', `Bearer ${studentToken1}`);
    expect(lesson2Res.status).toBe(200);
    expect(lesson2Res.body.data.lesson.isBookmarked).toBe(true);

    const profileRes = await request(app)
      .patch('/api/v1/auth/profile')
      .set('Authorization', `Bearer ${studentToken1}`)
      .send({
        bio: 'Preparing for junior developer interviews',
        timezone: 'Asia/Kolkata',
        dailyGoalMinutes: 45,
        emailNotifications: true,
        studyReminders: false,
      });
    expect(profileRes.status).toBe(200);

    // 8. Logout -> old token is revoked -> fresh login -> resume & settings persist from DB
    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${studentToken1}`);
    expect(logoutRes.status).toBe(200);

    const staleMeRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${studentToken1}`);
    expect(staleMeRes.status).toBe(401);

    const loginRes2 = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: studentEmail, password: studentPassword });
    expect(loginRes2.status).toBe(200);
    const studentToken2 = loginRes2.body.data.token as string;

    const meRes2 = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${studentToken2}`);
    expect(meRes2.status).toBe(200);
    expect(meRes2.body.data.user.bio).toBe('Preparing for junior developer interviews');
    expect(meRes2.body.data.user.timezone).toBe('Asia/Kolkata');
    expect(meRes2.body.data.user.dailyGoalMinutes).toBe(45);
    expect(meRes2.body.data.user.studyReminders).toBe(false);

    const dashRes = await request(app)
      .get('/api/v1/student/dashboard')
      .set('Authorization', `Bearer ${studentToken2}`);
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.data.summary.overallCompletionRate).toBe(50);
    expect(dashRes.body.data.lastStudied.courseId).toBe(courseId);
    expect(dashRes.body.data.lastStudied.lessonId).toBe(lesson2Id);
    expect(dashRes.body.data.bookmarks).toHaveLength(1);
    expect(dashRes.body.data.studyHistory.length).toBeGreaterThanOrEqual(4);
    expect(dashRes.body.data.unreadNotificationsCount).toBe(2);

    const actRes = await request(app)
      .get('/api/v1/student/activity')
      .set('Authorization', `Bearer ${studentToken2}`);
    expect(actRes.status).toBe(200);
    const eventTypes = actRes.body.data.activities.map((a: any) => a.activityType);
    expect(eventTypes).toEqual(
      expect.arrayContaining([
        'COURSE_ENROLLED',
        'LESSON_VIEWED',
        'RESOURCE_DOWNLOADED',
        'LESSON_COMPLETED',
        'BOOKMARK_ADDED',
      ])
    );

    // 9. Complete remaining Lesson 2 -> DB progress reaches 100% and Enrollment becomes COMPLETED
    const complete2Res = await request(app)
      .post(`/api/v1/lessons/${lesson2Id}/complete`)
      .set('Authorization', `Bearer ${studentToken2}`);
    expect(complete2Res.status).toBe(200);
    expect(complete2Res.body.data.progressPercentage).toBe(100);
    expect(complete2Res.body.data.isCourseCompleted).toBe(true);

    const enrolledRow = await prismaClient.enrollment.findUnique({
      where: { userId_courseId: { userId: studentId, courseId } },
    });
    expect(enrolledRow?.status).toBe('COMPLETED');
    expect(enrolledRow?.completedAt).not.toBeNull();
  });
});
