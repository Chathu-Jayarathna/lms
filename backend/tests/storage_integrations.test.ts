import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { Buffer } from 'node:buffer';
import { app } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { tokenService } from '../src/services/tokenService.js';
import { storageService, LocalStorageService } from '../src/services/storageService.js';
import { externalResourceService } from '../src/services/externalResourceService.js';
import { webhookService } from '../src/services/webhookService.js';
import { env } from '../src/config/env.js';
import {
  Role,
  AccountStatus,
  PublicationStatus,
  EnrollmentStatus,
  ContentType,
} from '@prisma/client';

// Mock the Prisma database client
vi.mock('../src/lib/prisma.js', () => {
  return {
    prisma: {
      user: {
        findUnique: vi.fn(),
      },
      course: {
        findUnique: vi.fn(),
      },
      module: {
        findUnique: vi.fn(),
        findFirst: vi.fn(),
      },
      lesson: {
        findUnique: vi.fn(),
        findFirst: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      lessonProgress: {
        findUnique: vi.fn(),
      },
      enrollment: {
        findUnique: vi.fn(),
      },
      auditLog: {
        create: vi.fn().mockResolvedValue({ id: 'audit-uuid-1' }),
      },
    },
    checkDatabaseConnection: vi.fn().mockResolvedValue({ isConnected: true, latencyMs: 2 }),
  };
});

describe('File Storage, External Integrations & Webhooks Suite (Prompt 28)', () => {
  const testUploadDir = path.join(process.cwd(), 'test-uploads-p28');

  const studentUser = {
    id: 'user-stud-storage-1',
    name: 'Storage Student',
    email: 'storagestudent@tgl.local',
    role: Role.STUDENT,
    accountStatus: AccountStatus.ACTIVE,
  };

  const unenrolledStudent = {
    id: 'user-stud-storage-2',
    name: 'Unenrolled Student',
    email: 'unenrolled@tgl.local',
    role: Role.STUDENT,
    accountStatus: AccountStatus.ACTIVE,
  };

  const instructorUser = {
    id: 'user-inst-storage-1',
    name: 'Storage Instructor',
    email: 'storageinstructor@tgl.local',
    role: Role.INSTRUCTOR,
    accountStatus: AccountStatus.ACTIVE,
  };

  const otherInstructorUser = {
    id: 'user-inst-storage-2',
    name: 'Other Instructor',
    email: 'otherinstructor@tgl.local',
    role: Role.INSTRUCTOR,
    accountStatus: AccountStatus.ACTIVE,
  };

  const adminUser = {
    id: 'user-admin-storage-1',
    name: 'Storage Admin',
    email: 'storageadmin@tgl.local',
    role: Role.ADMIN,
    accountStatus: AccountStatus.ACTIVE,
  };

  const studentToken = tokenService.signAuthToken({
    id: studentUser.id,
    email: studentUser.email,
    role: studentUser.role,
  });

  const unenrolledStudentToken = tokenService.signAuthToken({
    id: unenrolledStudent.id,
    email: unenrolledStudent.email,
    role: unenrolledStudent.role,
  });

  const instructorToken = tokenService.signAuthToken({
    id: instructorUser.id,
    email: instructorUser.email,
    role: instructorUser.role,
  });

  const otherInstructorToken = tokenService.signAuthToken({
    id: otherInstructorUser.id,
    email: otherInstructorUser.email,
    role: otherInstructorUser.role,
  });

  const adminToken = tokenService.signAuthToken({
    id: adminUser.id,
    email: adminUser.email,
    role: adminUser.role,
  });

  const sampleCourse = {
    id: 'course-storage-1',
    title: 'Cloud Architecture & DevOps',
    instructorId: instructorUser.id,
    publicationStatus: PublicationStatus.PUBLISHED,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    webhookService.clearEventCache();

    (prisma.user.findUnique as any).mockImplementation(({ where }: { where: { id: string } }) => {
      if (where.id === studentUser.id) return Promise.resolve(studentUser);
      if (where.id === unenrolledStudent.id) return Promise.resolve(unenrolledStudent);
      if (where.id === instructorUser.id) return Promise.resolve(instructorUser);
      if (where.id === otherInstructorUser.id) return Promise.resolve(otherInstructorUser);
      if (where.id === adminUser.id) return Promise.resolve(adminUser);
      return Promise.resolve(null);
    });

    (prisma.course.findUnique as any).mockImplementation(({ where }: { where: { id: string } }) => {
      if (where.id === sampleCourse.id) return Promise.resolve(sampleCourse);
      return Promise.resolve(null);
    });
  });

  // =========================================================================
  // 1. Storage Validation & Binary Security Tests
  // =========================================================================
  describe('File Storage Validation & Binary Security', () => {
    it('should accept valid PDF file with proper %PDF- magic bytes and persist metadata', async () => {
      const validPdfBuffer = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF');

      const res = await request(app)
        .post('/api/v1/uploads/materials')
        .set('Authorization', `Bearer ${instructorToken}`)
        .field('courseId', sampleCourse.id)
        .attach('file', validPdfBuffer, 'syllabus_architecture.pdf');

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.file).toBeDefined();
      expect(res.body.data.file.mimeType).toBe('application/pdf');
      expect(res.body.data.file.sanitizedName).toMatch(/^[a-f0-9-]+\.pdf$/i);
    });

    it('should reject file exceeding 25 MB max limit with 400 Bad Request', () => {
      const oversized = storageService.validateFile('large.pdf', 'application/pdf', 26 * 1024 * 1024);
      expect(oversized.isValid).toBe(false);
      expect(oversized.error).toContain('exceeds the maximum permitted limit');
    });

    it('should reject dangerous executable extensions (.exe, .sh, .php, .js)', () => {
      const exts = ['script.exe', 'deploy.sh', 'backdoor.php', 'exploit.js'];
      for (const f of exts) {
        const check = storageService.validateFile(f, 'application/pdf', 1024);
        expect(check.isValid).toBe(false);
        expect(check.error).toContain('strictly prohibited');
      }
    });

    it('should reject unwhitelisted MIME types', () => {
      const check = storageService.validateFile('unknown.xyz', 'application/x-unknown-binary', 1024);
      expect(check.isValid).toBe(false);
      expect(check.error).toContain('not supported');
    });

    it('should reject spoofed file: Windows executable MZ header disguised as PDF', () => {
      const spoofedBuffer = Buffer.from('MZ\x90\x00\x03\x00\x00\x00FakePEHeaderDisguisedAsPdf');
      const check = storageService.validateFile('document.pdf', 'application/pdf', spoofedBuffer.length, spoofedBuffer);
      expect(check.isValid).toBe(false);
      expect(check.error).toContain('Malicious payload detected: Windows executable');
    });

    it('should reject SVG image containing active XSS script tags', () => {
      const maliciousSvg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert("xss")</script></svg>');
      const check = storageService.validateFile('diagram.svg', 'image/svg+xml', maliciousSvg.length, maliciousSvg);
      expect(check.isValid).toBe(false);
      expect(check.error).toContain('Cross-Site Scripting (XSS) detected');
    });

    it('should reject path traversal in original filename (.. or / or \\0)', () => {
      const check1 = storageService.validateFile('../../etc/passwd.pdf', 'application/pdf', 1024);
      expect(check1.isValid).toBe(false);
      expect(check1.error).toContain('path traversal');

      const check2 = storageService.validateFile('normal\0.pdf', 'application/pdf', 1024);
      expect(check2.isValid).toBe(false);
    });
  });

  // =========================================================================
  // 2. Access Control, Range Streaming & Expiring Signed URLs
  // =========================================================================
  describe('Storage Access Control, HTTP Range Streaming & Expiring Tokens', () => {
    let savedFileId: string;

    beforeEach(async () => {
      const pdfBuffer = Buffer.from('%PDF-1.4\nSyllabus content test stream bytes 0123456789\n%%EOF');
      const saved = await storageService.saveFile(pdfBuffer, 'syllabus_stream.pdf', 'application/pdf', {
        uploaderId: instructorUser.id,
        courseId: sampleCourse.id,
      });
      savedFileId = saved.fileId;
    });

    it('should allow enrolled student to download course material', async () => {
      (prisma.enrollment.findUnique as any).mockResolvedValue({
        userId: studentUser.id,
        courseId: sampleCourse.id,
        status: EnrollmentStatus.ACTIVE,
      });

      const res = await request(app)
        .get(`/api/v1/uploads/files/${savedFileId}/download`)
        .set('Authorization', `Bearer ${studentToken}`);

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toBe('application/pdf');
      expect(res.headers['x-content-type-options']).toBe('nosniff');
      expect(res.headers['accept-ranges']).toBe('bytes');
      expect(res.body.toString('utf8')).toContain('%PDF-1.4');
    });

    it('should reject unenrolled student with 403 Forbidden', async () => {
      (prisma.enrollment.findUnique as any).mockResolvedValue(null);

      const res = await request(app)
        .get(`/api/v1/uploads/files/${savedFileId}/download`)
        .set('Authorization', `Bearer ${unenrolledStudentToken}`);

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('ENROLLMENT_REQUIRED');
    });

    it('should support HTTP Range requests (206 Partial Content) for streaming media', async () => {
      (prisma.enrollment.findUnique as any).mockResolvedValue({
        userId: studentUser.id,
        courseId: sampleCourse.id,
        status: EnrollmentStatus.ACTIVE,
      });

      const res = await request(app)
        .get(`/api/v1/uploads/files/${savedFileId}/download`)
        .set('Authorization', `Bearer ${studentToken}`)
        .set('Range', 'bytes=0-9');

      expect(res.status).toBe(206);
      expect(res.headers['content-range']).toMatch(/^bytes 0-9\/\d+$/);
      expect(res.headers['content-length']).toBe('10');
      expect(res.body.toString('utf8')).toBe('%PDF-1.4\nS');
    });

    it('should generate and verify expiring signed download tokens', async () => {
      (prisma.enrollment.findUnique as any).mockResolvedValue({
        userId: studentUser.id,
        courseId: sampleCourse.id,
        status: EnrollmentStatus.ACTIVE,
      });

      // 1. Generate signed URL
      const signRes = await request(app)
        .post(`/api/v1/uploads/files/${savedFileId}/signed-url`)
        .set('Authorization', `Bearer ${studentToken}`);

      expect(signRes.status).toBe(200);
      expect(signRes.body.success).toBe(true);
      expect(signRes.body.data.signedUrl).toContain(`?token=`);

      const signedUrl = signRes.body.data.signedUrl;

      // 2. Download using signed URL without Authorization header
      const downloadRes = await request(app).get(signedUrl);
      expect(downloadRes.status).toBe(200);
      expect(downloadRes.body.toString('utf8')).toContain('%PDF-1.4');
    });

    it('should reject expired signed download token with 401 Unauthorized', async () => {
      const expiredTimestamp = Math.floor(Date.now() / 1000) - 3600; // 1 hour ago
      const data = `${savedFileId}:${studentUser.id}:${expiredTimestamp}`;
      const hmac = crypto.createHmac('sha256', env.JWT_SECRET).update(data).digest('hex');
      const expiredToken = `${expiredTimestamp}.${studentUser.id}.${hmac}`;

      const res = await request(app)
        .get(`/api/v1/uploads/files/${savedFileId}/download?token=${expiredToken}`);

      expect(res.status).toBe(401);
      expect(res.body.error.message).toContain('expired');
    });

    it('should reject tampered signed download token with 401 Unauthorized', async () => {
      const validToken = storageService.generateSignedDownloadToken(savedFileId, studentUser.id, 3600);
      const tamperedToken = `${validToken}tampered`;

      const res = await request(app)
        .get(`/api/v1/uploads/files/${savedFileId}/download?token=${tamperedToken}`);

      expect(res.status).toBe(401);
      expect(res.body.error.message).toContain('signature');
    });
  });

  // =========================================================================
  // 3. External Video & Learning Resource Verification
  // =========================================================================
  describe('External Video & Learning Resource Verification (externalResourceService)', () => {
    it('should parse standard YouTube video watch URL and generate privacy-enhanced embed URL', () => {
      const parsed = externalResourceService.parseAndClassifyResource('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
      expect(parsed.isValid).toBe(true);
      expect(parsed.provider).toBe('YOUTUBE');
      expect(parsed.isEmbeddable).toBe(true);
      expect(parsed.isPlayable).toBe(true);
      expect(parsed.videoId).toBe('dQw4w9WgXcQ');
      expect(parsed.embedUrl).toBe('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');
    });

    it('should parse youtu.be short URL correctly', () => {
      const parsed = externalResourceService.parseAndClassifyResource('https://youtu.be/dQw4w9WgXcQ');
      expect(parsed.isValid).toBe(true);
      expect(parsed.provider).toBe('YOUTUBE');
      expect(parsed.videoId).toBe('dQw4w9WgXcQ');
      expect(parsed.embedUrl).toBe('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');
    });

    it('should parse Vimeo video URL correctly', () => {
      const parsed = externalResourceService.parseAndClassifyResource('https://vimeo.com/76979871');
      expect(parsed.isValid).toBe(true);
      expect(parsed.provider).toBe('VIMEO');
      expect(parsed.isEmbeddable).toBe(true);
      expect(parsed.videoId).toBe('76979871');
      expect(parsed.embedUrl).toBe('https://player.vimeo.com/video/76979871');
    });

    it('should identify direct HTML5 MP4 video streams', () => {
      const parsed = externalResourceService.parseAndClassifyResource('https://cdn.example.com/lectures/intro.mp4');
      expect(parsed.isValid).toBe(true);
      expect(parsed.provider).toBe('HTML5_VIDEO');
      expect(parsed.isPlayable).toBe(true);
    });

    it('should reject SSRF attempts targeting cloud metadata or localhost', () => {
      const targets = [
        'http://169.254.169.254/latest/meta-data',
        'http://localhost:5432/admin',
        'http://127.0.0.1:8080/metrics',
        'http://10.0.0.1/internal-api',
        'http://192.168.1.1/router',
        'http://172.16.0.5/secrets',
      ];

      for (const target of targets) {
        const check = externalResourceService.validateUrlSafety(target);
        expect(check.isValid).toBe(false);
        expect(check.error).toContain('prohibited');
      }
    });

    it('should reject dangerous URL protocols (javascript:, data:, file:)', () => {
      const schemes = [
        'javascript:alert(document.cookie)',
        'data:text/html,<script>alert(1)</script>',
        'file:///etc/passwd',
        'ftp://anonymous@ftp.example.com/file',
      ];

      for (const scheme of schemes) {
        const check = externalResourceService.validateUrlSafety(scheme);
        expect(check.isValid).toBe(false);
        expect(check.error).toContain('protocol');
      }
    });

    it('POST /api/v1/modules/:moduleId/lessons should reject dangerous contentRef with 400 Bad Request', async () => {
      (prisma.module.findUnique as any).mockResolvedValue({
        id: 'mod-1',
        courseId: sampleCourse.id,
        course: sampleCourse,
      });

      const res = await request(app)
        .post('/api/v1/modules/mod-1/lessons')
        .set('Authorization', `Bearer ${instructorToken}`)
        .send({
          title: 'Exploit Lesson',
          contentType: ContentType.VIDEO,
          contentRef: 'javascript:alert(1)',
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_RESOURCE_URL');
    });
  });

  // =========================================================================
  // 4. Inbound Webhooks & Replay Defense
  // =========================================================================
  describe('Inbound Third-Party Webhooks (webhookController & webhookService)', () => {
    const validPayload = {
      id: 'evt-test-12345',
      type: 'enrollment.external_verified',
      data: { enrollmentId: 'en-test-99' },
    };

    it('should process webhook with valid HMAC-SHA256 signature and fresh timestamp', async () => {
      const rawBody = JSON.stringify(validPayload);
      const signature = crypto
        .createHmac('sha256', env.WEBHOOK_SECRET)
        .update(rawBody)
        .digest('hex');
      const timestamp = Math.floor(Date.now() / 1000);

      const res = await request(app)
        .post('/api/v1/webhooks')
        .set('X-Webhook-Signature', signature)
        .set('X-Webhook-Timestamp', String(timestamp))
        .send(validPayload);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.processed).toBe(true);
      expect(res.body.data.isDuplicate).toBe(false);
    });

    it('should reject webhook with invalid signature with 401 Unauthorized', async () => {
      const res = await request(app)
        .post('/api/v1/webhooks')
        .set('X-Webhook-Signature', 'invalid_fake_hmac_hex_signature_1234567890abcdef')
        .set('X-Webhook-Timestamp', String(Math.floor(Date.now() / 1000)))
        .send(validPayload);

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('INVALID_SIGNATURE');
    });

    it('should reject missing signature header with 401 Unauthorized', async () => {
      const res = await request(app)
        .post('/api/v1/webhooks')
        .send(validPayload);

      expect(res.status).toBe(401);
    });

    it('should reject replay attack when timestamp is older than 5 minutes', async () => {
      const rawBody = JSON.stringify(validPayload);
      const signature = crypto
        .createHmac('sha256', env.WEBHOOK_SECRET)
        .update(rawBody)
        .digest('hex');
      const oldTimestamp = Math.floor(Date.now() / 1000) - 400; // 400 seconds ago (> 300s tolerance)

      const res = await request(app)
        .post('/api/v1/webhooks')
        .set('X-Webhook-Signature', signature)
        .set('X-Webhook-Timestamp', String(oldTimestamp))
        .send(validPayload);

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('REPLAY_DETECTED');
    });

    it('should detect duplicate event IDs and avoid re-processing', async () => {
      const uniquePayload = {
        id: 'evt-unique-dup-1',
        type: 'email.delivery_status',
        data: { messageId: 'msg-99', status: 'DELIVERED' },
      };

      const rawBody = JSON.stringify(uniquePayload);
      const signature = crypto
        .createHmac('sha256', env.WEBHOOK_SECRET)
        .update(rawBody)
        .digest('hex');
      const timestamp = Math.floor(Date.now() / 1000);

      // First call
      const res1 = await request(app)
        .post('/api/v1/webhooks')
        .set('X-Webhook-Signature', signature)
        .set('X-Webhook-Timestamp', String(timestamp))
        .send(uniquePayload);

      expect(res1.status).toBe(200);
      expect(res1.body.data.isDuplicate).toBe(false);

      // Second call (retry)
      const res2 = await request(app)
        .post('/api/v1/webhooks')
        .set('X-Webhook-Signature', signature)
        .set('X-Webhook-Timestamp', String(timestamp))
        .send(uniquePayload);

      expect(res2.status).toBe(200);
      expect(res2.body.data.isDuplicate).toBe(true);
      expect(res2.body.data.actionResult).toBe('DUPLICATE_EVENT_SUPPRESSED');
    });
  });
});
