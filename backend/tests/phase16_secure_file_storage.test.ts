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

// Minimal valid 1x1 transparent PNG binary
const VALID_PNG_BUFFER = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
  'hex'
);

const VALID_PDF_BUFFER = Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<<>>\n%%EOF');

describe('Phase 16 Secure File Storage & Resource Management E2E Suite', () => {
  let pglite: PGlite;
  let pgServer: ReturnType<typeof createServer>;
  let prismaClient: PrismaClient;
  let originalUploadDir: string;
  let testUploadDir: string;

  let adminId: string;
  let trainer1Id: string;
  let trainer2Id: string;
  let studentAId: string;
  let studentBId: string;
  let unenrolledStudentId: string;
  let courseId: string;
  let moduleId: string;
  let publishedLessonId: string;
  let draftLessonId: string;

  let adminToken: string;
  let trainer1Token: string;
  let trainer2Token: string;
  let studentAToken: string;
  let studentBToken: string;
  let unenrolledToken: string;

  beforeAll(async () => {
    originalUploadDir = storageService.uploadDir;
    testUploadDir = path.join(process.cwd(), `test-uploads-p16-${Date.now()}`);
    fs.mkdirSync(testUploadDir, { recursive: true });
    storageService.uploadDir = testUploadDir;
    storageService.clearMemoryCache?.();

    pglite = new PGlite();
    await pglite.waitReady;

    const migrationsDir = path.resolve(process.cwd(), 'prisma/migrations');
    const migrationDirs = fs
      .readdirSync(migrationsDir, { withFileTypes: true })
      .filter((e) => e.isDirectory())
      .map((e) => e.name)
      .sort();

    for (const dir of migrationDirs) {
      const sqlFile = path.join(migrationsDir, dir, 'migration.sql');
      if (fs.existsSync(sqlFile)) {
        await pglite.exec(fs.readFileSync(sqlFile, 'utf8'));
      }
    }

    const passwordHash = bcrypt.hashSync('Password123!', 10);
    adminId = '10000000-0000-4000-8000-000000006001';
    trainer1Id = '11111111-1111-4111-8111-111111116001';
    trainer2Id = '22222222-2222-4222-8222-222222226002';
    studentAId = '33333333-3333-4333-8333-333333336001';
    studentBId = '33333333-3333-4333-8333-333333336002';
    unenrolledStudentId = '33333333-3333-4333-8333-333333336003';
    courseId = '55555555-5555-4555-8555-555555556001';
    moduleId = '55555555-5555-4555-8555-555555556010';
    publishedLessonId = '55555555-5555-4555-8555-555555556020';
    draftLessonId = '55555555-5555-4555-8555-555555556021';

    await pglite.query(
      'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "trainerApprovalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [adminId, 'Storage Admin', 'admin.p16@tgl.local', passwordHash, 'ADMIN', 'ACTIVE', 'NONE']
    );
    await pglite.query(
      'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "trainerApprovalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [trainer1Id, 'Lead Trainer', 'trainer1.p16@tgl.local', passwordHash, 'INSTRUCTOR', 'ACTIVE', 'APPROVED']
    );
    await pglite.query(
      'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "trainerApprovalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [trainer2Id, 'Other Trainer', 'trainer2.p16@tgl.local', passwordHash, 'INSTRUCTOR', 'ACTIVE', 'APPROVED']
    );
    await pglite.query(
      'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "trainerApprovalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [studentAId, 'Student Alpha', 'studenta.p16@tgl.local', passwordHash, 'STUDENT', 'ACTIVE', 'NONE']
    );
    await pglite.query(
      'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "trainerApprovalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [studentBId, 'Student Beta', 'studentb.p16@tgl.local', passwordHash, 'STUDENT', 'ACTIVE', 'NONE']
    );
    await pglite.query(
      'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "trainerApprovalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [unenrolledStudentId, 'Outsider Student', 'outsider.p16@tgl.local', passwordHash, 'STUDENT', 'ACTIVE', 'NONE']
    );

    await pglite.query(
      'INSERT INTO "Course" (id, title, description, "instructorId", "publicationStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW());',
      [courseId, 'Applied Cybersecurity Essentials', 'Course materials and practical labs.', trainer1Id, 'PUBLISHED']
    );
    await pglite.query(
      'INSERT INTO "Module" (id, "courseId", title, ordering, "updatedAt") VALUES ($1, $2, $3, 1, NOW());',
      [moduleId, courseId, 'Module 1']
    );
    await pglite.query(
      'INSERT INTO "Lesson" (id, "moduleId", title, "contentType", "contentRef", ordering, "publicationStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, 1, $6, NOW());',
      [publishedLessonId, moduleId, 'Published Lesson', 'ARTICLE', 'Published lesson text', 'PUBLISHED']
    );
    await pglite.query(
      'INSERT INTO "Lesson" (id, "moduleId", title, "contentType", "contentRef", ordering, "publicationStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, 2, $6, NOW());',
      [draftLessonId, moduleId, 'Draft Lesson', 'ARTICLE', 'Hidden draft lesson text', 'DRAFT']
    );

    await pglite.query(
      'INSERT INTO "Enrollment" (id, "userId", "courseId", status) VALUES ($1, $2, $3, $4), ($5, $6, $7, $8);',
      [
        '77777777-7777-4777-8777-777777776001',
        studentAId,
        courseId,
        'ACTIVE',
        '77777777-7777-4777-8777-777777776002',
        studentBId,
        courseId,
        'ACTIVE',
      ]
    );

    pgServer = createServer(pglite);
    await new Promise<void>((resolve) => {
      pgServer.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = pgServer.address();
    if (!addr || typeof addr === 'string') {
      throw new Error('Failed to bind PGlite server');
    }

    prismaClient = new PrismaClient({
      datasources: {
        db: { url: `postgresql://postgres:postgres@127.0.0.1:${addr.port}/postgres?schema=public` },
      },
    });
    await prismaClient.$connect();
    pgState.client = prismaClient;

    adminToken = tokenService.signAuthToken({ id: adminId, email: 'admin.p16@tgl.local', role: Role.ADMIN });
    trainer1Token = tokenService.signAuthToken({ id: trainer1Id, email: 'trainer1.p16@tgl.local', role: Role.INSTRUCTOR });
    trainer2Token = tokenService.signAuthToken({ id: trainer2Id, email: 'trainer2.p16@tgl.local', role: Role.INSTRUCTOR });
    studentAToken = tokenService.signAuthToken({ id: studentAId, email: 'studenta.p16@tgl.local', role: Role.STUDENT });
    studentBToken = tokenService.signAuthToken({ id: studentBId, email: 'studentb.p16@tgl.local', role: Role.STUDENT });
    unenrolledToken = tokenService.signAuthToken({ id: unenrolledStudentId, email: 'outsider.p16@tgl.local', role: Role.STUDENT });
  }, 60000);

  afterAll(async () => {
    storageService.uploadDir = originalUploadDir;
    storageService.clearMemoryCache?.();
    if (fs.existsSync(testUploadDir)) {
      fs.rmSync(testUploadDir, { recursive: true, force: true });
    }
    if (prismaClient) await prismaClient.$disconnect();
    if (pgServer) {
      await new Promise<void>((resolve) => pgServer.close(() => resolve()));
    }
    if (pglite) await pglite.close();
  });

  it('rejects invalid extensions, MIME spoofing, empty files, oversized files, EICAR malware, active PDF JS, zipped executables, and path traversal', async () => {
    // 1. Forbidden HTML extension disguised as safe upload
    const htmlRes = await request(app)
      .post('/api/v1/uploads/materials')
      .set('Authorization', `Bearer ${trainer1Token}`)
      .field('courseId', courseId)
      .attach('file', Buffer.from('<html><script>alert(1)</script></html>'), {
        filename: 'phish.html',
        contentType: 'text/plain',
      });
    expect(htmlRes.status).toBe(400);
    expect(htmlRes.body.error.message).toMatch(/prohibited|allowlist/i);

    // 2. Empty 0-byte file
    const emptyRes = await request(app)
      .post('/api/v1/uploads/materials')
      .set('Authorization', `Bearer ${trainer1Token}`)
      .field('courseId', courseId)
      .attach('file', Buffer.alloc(0), {
        filename: 'empty.pdf',
        contentType: 'application/pdf',
      });
    expect(emptyRes.status).toBe(400);
    expect(emptyRes.body.error.message).toMatch(/empty/i);

    // 3. EICAR virus test signature in text file
    const eicar = 'X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*';
    const eicarRes = await request(app)
      .post('/api/v1/uploads/materials')
      .set('Authorization', `Bearer ${trainer1Token}`)
      .field('courseId', courseId)
      .attach('file', Buffer.from(eicar), {
        filename: 'notes.txt',
        contentType: 'text/plain',
      });
    expect(eicarRes.status).toBe(400);
    expect(eicarRes.body.error.message).toMatch(/EICAR/i);

    // 4. PDF containing active /JavaScript action
    const jsPdf = Buffer.from('%PDF-1.4\n1 0 obj\n<< /JavaScript (app.alert(1)) >>\nendobj\n%%EOF');
    const pdfJsRes = await request(app)
      .post('/api/v1/uploads/materials')
      .set('Authorization', `Bearer ${trainer1Token}`)
      .field('courseId', courseId)
      .attach('file', jsPdf, {
        filename: 'exploit.pdf',
        contentType: 'application/pdf',
      });
    expect(pdfJsRes.status).toBe(400);
    expect(pdfJsRes.body.error.message).toMatch(/JavaScript/i);

    // 5. ZIP archive smuggling embedded .exe filename
    const fakeZipWithExe = Buffer.concat([
      Buffer.from([0x50, 0x4b, 0x03, 0x04]),
      Buffer.from('payload/installer.exe\x00binarycontent'),
    ]);
    const zipExeCheck = storageService.validateFile('bundle.zip', 'application/zip', fakeZipWithExe.length, fakeZipWithExe);
    expect(zipExeCheck.isValid).toBe(false);
    expect(zipExeCheck.error).toMatch(/executable/i);

    // 6. Extension-to-MIME mismatch (.png declaring application/pdf)
    const mismatchCheck = storageService.validateFile('photo.png', 'application/pdf', VALID_PNG_BUFFER.length, VALID_PNG_BUFFER);
    expect(mismatchCheck.isValid).toBe(false);
    expect(mismatchCheck.error).toMatch(/does not match/i);

    // 7. Oversized profile image (> 5 MB) & SVG avatar rejection
    const oversizedAvatar = storageService.validateFile(
      'avatar.png',
      'image/png',
      6 * 1024 * 1024,
      VALID_PNG_BUFFER,
      { category: 'PROFILE_IMAGE' }
    );
    expect(oversizedAvatar.isValid).toBe(false);
    expect(oversizedAvatar.error).toMatch(/5 MB/i);

    const svgAvatarCheck = storageService.validateFile(
      'avatar.svg',
      'image/svg+xml',
      60,
      Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'),
      { category: 'PROFILE_IMAGE' }
    );
    expect(svgAvatarCheck.isValid).toBe(false);

    // 8. Path traversal on download fileId
    const travRes = await request(app)
      .get('/api/v1/uploads/files/..%2F..%2Fetc%2Fpasswd/download')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(travRes.status).toBe(400);
    expect(travRes.body.error.code).toBe('INVALID_FILE_ID');
  });

  it('persists StoredFile metadata across restart, protects draft lessons, supports versioning, soft deletion, and retention cleanup', async () => {
    // Upload published lesson PDF attachment (v1)
    const uploadRes = await request(app)
      .post('/api/v1/uploads/materials')
      .set('Authorization', `Bearer ${trainer1Token}`)
      .field('courseId', courseId)
      .field('lessonId', publishedLessonId)
      .field('category', 'LESSON_ATTACHMENT')
      .attach('file', VALID_PDF_BUFFER, { filename: 'Lab Guide v1.pdf', contentType: 'application/pdf' });

    expect(uploadRes.status).toBe(201);
    const v1 = uploadRes.body.data.file;
    expect(v1.sha256Checksum).toMatch(/^[a-f0-9]{64}$/);
    expect(v1.scanStatus).toBe('CLEAN');
    expect(v1.versionNumber).toBe(1);
    expect(v1.isLatestVersion).toBe(true);
    expect(v1.sanitizedName).toMatch(/^[a-f0-9-]+\.pdf$/);

    // Attach resource to published lesson -> links storedFileId & size
    const attachRes = await request(app)
      .post(`/api/v1/lessons/${publishedLessonId}/resources`)
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({
        title: 'Security Lab Guide',
        resourceType: 'FILE',
        url: v1.downloadUrl,
      });
    expect(attachRes.status).toBe(201);
    expect(attachRes.body.data.resource.storedFileId).toBe(v1.fileId);
    expect(attachRes.body.data.resource.fileSizeBytes).toBe(VALID_PDF_BUFFER.length);

    // Clear in-memory cache to simulate server restart; verify DB + disk rehydration works
    storageService.clearMemoryCache?.();
    const metaRes = await request(app)
      .get(`/api/v1/uploads/files/${v1.fileId}/metadata`)
      .set('Authorization', `Bearer ${studentAToken}`);
    expect(metaRes.status).toBe(200);
    expect(metaRes.body.data.file.sha256Checksum).toBe(v1.sha256Checksum);

    // Unenrolled student & unassigned trainer cannot download or read metadata
    const outsiderRes = await request(app)
      .get(`/api/v1/uploads/files/${v1.fileId}/download`)
      .set('Authorization', `Bearer ${unenrolledToken}`);
    expect(outsiderRes.status).toBe(403);

    const otherTrainerRes = await request(app)
      .get(`/api/v1/uploads/files/${v1.fileId}/download`)
      .set('Authorization', `Bearer ${trainer2Token}`);
    expect(otherTrainerRes.status).toBe(403);

    // Draft lesson attachment cannot be downloaded by enrolled student until published
    const draftUpload = await request(app)
      .post('/api/v1/uploads/materials')
      .set('Authorization', `Bearer ${trainer1Token}`)
      .field('courseId', courseId)
      .field('lessonId', draftLessonId)
      .field('category', 'LESSON_ATTACHMENT')
      .attach('file', VALID_PDF_BUFFER, { filename: 'Draft Handout.pdf', contentType: 'application/pdf' });
    expect(draftUpload.status).toBe(201);

    const draftStudentDownload = await request(app)
      .get(`/api/v1/uploads/files/${draftUpload.body.data.file.fileId}/download`)
      .set('Authorization', `Bearer ${studentAToken}`);
    expect(draftStudentDownload.status).toBe(403);
    expect(draftStudentDownload.body.error.code).toBe('LESSON_UNPUBLISHED');

    // Upload v2 of published lesson handout
    const v2Pdf = Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Version (1.4) >>\nendobj\ntrailer\n<<>>\n%%EOF');
    const v2Res = await request(app)
      .post(`/api/v1/uploads/files/${v1.fileId}/versions`)
      .set('Authorization', `Bearer ${trainer1Token}`)
      .attach('file', v2Pdf, { filename: 'Lab Guide v2.pdf', contentType: 'application/pdf' });

    expect(v2Res.status).toBe(201);
    const v2 = v2Res.body.data.file;
    expect(v2.versionNumber).toBe(2);
    expect(v2.versionGroupId).toBe(v1.versionGroupId);

    const versionsRes = await request(app)
      .get(`/api/v1/uploads/files/${v2.fileId}/versions`)
      .set('Authorization', `Bearer ${studentAToken}`);
    expect(versionsRes.status).toBe(200);
    expect(versionsRes.body.data.versions).toHaveLength(2);
    expect(versionsRes.body.data.versions[0].versionNumber).toBe(2);
    expect(versionsRes.body.data.versions[0].isLatestVersion).toBe(true);
    expect(versionsRes.body.data.versions[1].isLatestVersion).toBe(false);

    // Course resource listing visible to enrolled student
    const courseFilesRes = await request(app)
      .get(`/api/v1/uploads/courses/${courseId}/resources`)
      .set('Authorization', `Bearer ${studentAToken}`);
    expect(courseFilesRes.status).toBe(200);
    expect(courseFilesRes.body.data.files.some((f: any) => f.fileId === v2.fileId)).toBe(true);

    // Student cannot delete trainer file
    const forbiddenDelete = await request(app)
      .delete(`/api/v1/uploads/files/${v2.fileId}`)
      .set('Authorization', `Bearer ${studentAToken}`);
    expect(forbiddenDelete.status).toBe(403);

    // Trainer soft-deletes v1; subsequent download returns 404, then retention cleanup purges it when past grace
    const softDel = await request(app)
      .delete(`/api/v1/uploads/files/${v1.fileId}`)
      .set('Authorization', `Bearer ${trainer1Token}`);
    expect(softDel.status).toBe(200);

    const deletedDownload = await request(app)
      .get(`/api/v1/uploads/files/${v1.fileId}/download`)
      .set('Authorization', `Bearer ${trainer1Token}`);
    expect(deletedDownload.status).toBe(404);

    // Permanent purge cleanup with 0ms grace deletes soft-deleted file from disk and DB
    storageService.clearMemoryCache?.();
    const cleanup = await storageService.cleanupOrphanedFiles(0);
    expect(cleanup.purgedExpired).toContain(v1.fileId);
    const goneRow = await prismaClient.storedFile.findUnique({ where: { id: v1.fileId } });
    expect(goneRow).toBeNull();
  });

  it('enforces end-to-end isolation on assignment attachments, student submissions, private trainer feedback attachments, and profile images', async () => {
    // 1. Trainer uploads assignment brief attachment and creates assignment
    const briefRes = await request(app)
      .post('/api/v1/uploads/materials')
      .set('Authorization', `Bearer ${trainer1Token}`)
      .field('courseId', courseId)
      .field('category', 'ASSIGNMENT_ATTACHMENT')
      .attach('file', VALID_PDF_BUFFER, { filename: 'ThreatModelTemplate.pdf', contentType: 'application/pdf' });
    expect(briefRes.status).toBe(201);
    const briefFile = briefRes.body.data.file;

    const assRes = await request(app)
      .post(`/api/v1/courses/${courseId}/assignments`)
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({
        title: 'Threat Modeling Case Study',
        instructions: 'Download template and submit completed report.',
        maxScore: 100,
        allowFileSubmission: true,
        attachmentFileId: briefFile.fileId,
        attachmentName: 'ThreatModelTemplate.pdf',
        status: 'PUBLISHED',
      });
    expect(assRes.status).toBe(201);
    const assignmentId = assRes.body.data.assignment.id;
    expect(assRes.body.data.assignment.attachmentUrl).toBe(briefFile.downloadUrl);

    // Student A can download assignment attachment
    const briefDl = await request(app)
      .get(`/api/v1/uploads/files/${briefFile.fileId}/download`)
      .set('Authorization', `Bearer ${studentAToken}`);
    expect(briefDl.status).toBe(200);

    // 2. Student A uploads submission attachment and submits assignment
    const subUpRes = await request(app)
      .post('/api/v1/uploads/submissions')
      .set('Authorization', `Bearer ${studentAToken}`)
      .field('courseId', courseId)
      .field('assignmentId', assignmentId)
      .attach('file', VALID_PDF_BUFFER, { filename: 'StudentA_Submission.pdf', contentType: 'application/pdf' });
    expect(subUpRes.status).toBe(201);
    const subFile = subUpRes.body.data.file;

    const submitRes = await request(app)
      .post(`/api/v1/courses/${courseId}/assignments/${assignmentId}/submit`)
      .set('Authorization', `Bearer ${studentAToken}`)
      .send({
        submissionText: 'Attached completed threat model.',
        attachmentFileId: subFile.fileId,
      });
    expect(submitRes.status).toBe(201);
    const submissionId = submitRes.body.data.submission.id;

    // Peer Student B (enrolled in same course) CANNOT download Student A's submission
    const peerSubBlocked = await request(app)
      .get(`/api/v1/uploads/files/${subFile.fileId}/download`)
      .set('Authorization', `Bearer ${studentBToken}`);
    expect(peerSubBlocked.status).toBe(403);
    expect(peerSubBlocked.body.error.code).toBe('FORBIDDEN_RESOURCE');

    // Trainer 1 CAN download Student A's submission
    const trainerSubAllowed = await request(app)
      .get(`/api/v1/uploads/files/${subFile.fileId}/download`)
      .set('Authorization', `Bearer ${trainer1Token}`);
    expect(trainerSubAllowed.status).toBe(200);

    // 3. Trainer uploads private feedback attachment targeted to Student A and grades submission
    const fbUpRes = await request(app)
      .post('/api/v1/uploads/feedback')
      .set('Authorization', `Bearer ${trainer1Token}`)
      .field('courseId', courseId)
      .field('submissionId', submissionId)
      .field('recipientUserId', studentAId)
      .attach('file', VALID_PDF_BUFFER, { filename: 'Annotated_Feedback_StudentA.pdf', contentType: 'application/pdf' });
    expect(fbUpRes.status).toBe(201);
    const fbFile = fbUpRes.body.data.file;
    expect(fbFile.category).toBe('TRAINER_FEEDBACK');

    const gradeRes = await request(app)
      .patch(`/api/v1/instructor/submissions/${submissionId}/grade`)
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({
        score: 94,
        feedback: 'Well structured analysis. See attached annotations.',
        feedbackAttachmentFileId: fbFile.fileId,
        status: 'GRADED',
      });
    expect(gradeRes.status).toBe(200);
    expect(gradeRes.body.data.submission.feedbackAttachmentUrl).toBe(fbFile.downloadUrl);

    // Student A can download their feedback attachment; Student B in same course is BLOCKED (403)
    const fbStudentA = await request(app)
      .get(`/api/v1/uploads/files/${fbFile.fileId}/download`)
      .set('Authorization', `Bearer ${studentAToken}`);
    expect(fbStudentA.status).toBe(200);

    const fbStudentB = await request(app)
      .get(`/api/v1/uploads/files/${fbFile.fileId}/download`)
      .set('Authorization', `Bearer ${studentBToken}`);
    expect(fbStudentB.status).toBe(403);

    // 4. Profile image upload & private authenticated access
    const avatarRes = await request(app)
      .post('/api/v1/uploads/profile-image')
      .set('Authorization', `Bearer ${studentAToken}`)
      .attach('file', VALID_PNG_BUFFER, { filename: 'alex_avatar.png', contentType: 'image/png' });
    expect(avatarRes.status).toBe(201);
    const avatarUrl = avatarRes.body.data.avatarUrl;
    expect(avatarUrl).toMatch(/^\/api\/v1\/uploads\/files\/[a-f0-9-]+\/download$/);

    const updatedUser = await prismaClient.user.findUnique({ where: { id: studentAId } });
    expect(updatedUser?.avatarUrl).toBe(avatarUrl);

    // Unauthenticated request to avatar URL is rejected (401); authenticated request succeeds (200)
    const anonAvatar = await request(app).get(avatarUrl);
    expect(anonAvatar.status).toBe(401);

    const authAvatar = await request(app)
      .get(avatarUrl)
      .set('Authorization', `Bearer ${studentBToken}`);
    expect(authAvatar.status).toBe(200);
    expect(authAvatar.headers['content-type']).toBe('image/png');
    expect(authAvatar.headers['cache-control']).toBe('private, no-store');
    expect(authAvatar.headers['x-content-type-options']).toBe('nosniff');
  });
});
