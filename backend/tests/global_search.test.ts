import { describe, it, expect, vi, beforeAll, afterAll, afterEach } from 'vitest';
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
  EnrollmentStatus,
  PrismaClient,
  ProgrammeStatus,
  ProgrammeType,
  PublicationStatus,
  ResourceType,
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
import { readCache } from '../src/utils/ttlCache.js';

describe('Global AI-Powered LMS Search (Accuracy, NL Intent, Caching & Role Security)', () => {
  let pglite: PGlite;
  let pgServer: ReturnType<typeof createServer>;
  let prismaClient: PrismaClient;

  let adminToken: string;
  let trainer1Token: string;
  let student1Token: string;
  let student2Token: string;

  let prog1Id: string;
  let course1Id: string;
  let draftCourseId: string;
  let otherTrainerCourseId: string;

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

    const passwordHash = await bcrypt.hash('Password123!', 4);

    const [adminUser, trainer1, trainer2, student1, student2] = await Promise.all([
      prismaClient.user.create({
        data: {
          name: 'Search Admin',
          email: 'admin.search@tgl.test',
          passwordHash,
          role: Role.ADMIN,
          accountStatus: AccountStatus.ACTIVE,
        },
      }),
      prismaClient.user.create({
        data: {
          name: 'Search Trainer One',
          email: 'trainer1.search@tgl.test',
          passwordHash,
          role: Role.INSTRUCTOR,
          accountStatus: AccountStatus.ACTIVE,
          trainerApprovalStatus: TrainerApprovalStatus.APPROVED,
        },
      }),
      prismaClient.user.create({
        data: {
          name: 'Search Trainer Two',
          email: 'trainer2.search@tgl.test',
          passwordHash,
          role: Role.INSTRUCTOR,
          accountStatus: AccountStatus.ACTIVE,
          trainerApprovalStatus: TrainerApprovalStatus.APPROVED,
        },
      }),
      prismaClient.user.create({
        data: {
          name: 'Enrolled Student Alpha',
          email: 'student1.search@tgl.test',
          passwordHash,
          role: Role.STUDENT,
          accountStatus: AccountStatus.ACTIVE,
        },
      }),
      prismaClient.user.create({
        data: {
          name: 'Unapproved Outsider Beta',
          email: 'student2.search@tgl.test',
          passwordHash,
          role: Role.STUDENT,
          accountStatus: AccountStatus.ACTIVE,
        },
      }),
    ]);

    adminToken = tokenService.signAuthToken(adminUser);
    trainer1Token = tokenService.signAuthToken(trainer1);
    student1Token = tokenService.signAuthToken(student1);
    student2Token = tokenService.signAuthToken(student2);

    const prog1 = await prismaClient.programme.create({
      data: {
        title: 'AI Business Solutions — Copilot Track',
        description: 'Copilot and Agent Administration pathway.',
        programmeType: ProgrammeType.ESDP,
        status: ProgrammeStatus.ACTIVE,
        certificationCategory: 'AI Business Solutions',
        certificationLevel: 'Fundamentals',
      },
    });
    prog1Id = prog1.id;

    const course1 = await prismaClient.course.create({
      data: {
        title: 'AB-900: Copilot & Graph Grounding',
        description: 'Microsoft 365 Copilot grounding, RBAC, and enterprise security.',
        programmeId: prog1Id,
        instructorId: trainer1.id,
        examCode: 'AB-900',
        publicationStatus: PublicationStatus.PUBLISHED,
        approvalStatus: CourseApprovalStatus.APPROVED,
      },
    });
    course1Id = course1.id;

    const draftCourse = await prismaClient.course.create({
      data: {
        title: 'Secret Trainer Draft Course Copilot',
        description: 'Unpublished draft content.',
        programmeId: prog1Id,
        instructorId: trainer1.id,
        publicationStatus: PublicationStatus.DRAFT,
        approvalStatus: CourseApprovalStatus.NONE,
      },
    });
    draftCourseId = draftCourse.id;

    const otherCourse = await prismaClient.course.create({
      data: {
        title: 'Trainer Two Private Draft Copilot',
        description: 'Belongs strictly to trainer2.',
        programmeId: prog1Id,
        instructorId: trainer2.id,
        publicationStatus: PublicationStatus.DRAFT,
        approvalStatus: CourseApprovalStatus.NONE,
      },
    });
    otherTrainerCourseId = otherCourse.id;

    const mod1 = await prismaClient.module.create({
      data: {
        courseId: course1Id,
        title: 'Module 1: Copilot Semantic Index',
        ordering: 1,
        publicationStatus: PublicationStatus.PUBLISHED,
      },
    });

    const les1 = await prismaClient.lesson.create({
      data: {
        moduleId: mod1.id,
        title: 'Lesson 1: Azure RBAC & Graph Permissions',
        description: 'Least privilege access for Copilot grounding.',
        contentType: ContentType.ARTICLE,
        contentRef: 'Copilot strictly respects user RBAC scopes.',
        ordering: 1,
        publicationStatus: PublicationStatus.PUBLISHED,
      },
    });

    await prismaClient.lessonResource.create({
      data: {
        lessonId: les1.id,
        title: 'Copilot Security Checklist PDF',
        resourceType: ResourceType.PDF,
        url: 'https://example.com/checklist.pdf',
      },
    });

    await prismaClient.assignment.create({
      data: {
        courseId: course1Id,
        createdById: trainer1.id,
        title: 'Copilot Tenant Readiness Worksheet',
        instructions: 'Submit tenant permission audit.',
        status: 'PUBLISHED',
      },
    });

    await prismaClient.quiz.create({
      data: {
        courseId: course1Id,
        title: 'Copilot Architecture Checkpoint Quiz',
        instructions: 'Timed knowledge check.',
        publicationStatus: PublicationStatus.PUBLISHED,
      },
    });

    // Draft lesson inside published course must stay hidden from students
    await prismaClient.lesson.create({
      data: {
        moduleId: mod1.id,
        title: 'Hidden Draft Lesson Copilot Keys',
        contentType: ContentType.ARTICLE,
        contentRef: 'Private draft notes',
        ordering: 2,
        publicationStatus: PublicationStatus.DRAFT,
      },
    });

    // Student 1 approved + enrolled; Student 2 NOT enrolled
    await prismaClient.programmeEnrollment.create({
      data: {
        studentId: student1.id,
        programmeId: prog1Id,
        status: 'APPROVED',
        approvedAt: new Date(),
      },
    });
    await prismaClient.enrollment.create({
      data: {
        userId: student1.id,
        courseId: course1Id,
        status: EnrollmentStatus.ACTIVE,
      },
    });

    await prismaClient.notification.create({
      data: {
        recipientId: student1.id,
        type: 'ANNOUNCEMENT',
        title: 'Copilot Live Q&A Announcement',
        content: 'Join Friday Copilot study session.',
      },
    });
    await prismaClient.notification.create({
      data: {
        recipientId: student2.id,
        type: 'ANNOUNCEMENT',
        title: 'Private Student2 Copilot Notice',
        content: 'Confidential for student2 only.',
      },
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    readCache.clear();
  });

  afterAll(async () => {
    await prismaClient?.$disconnect();
    pgServer?.close();
    await pglite?.close();
  });

  it('rejects unauthenticated search requests with 401', async () => {
    const res1 = await request(app).get('/api/v1/search?q=copilot');
    expect(res1.status).toBe(401);
    const res2 = await request(app).get('/api/v1/search/suggest?q=copilot');
    expect(res2.status).toBe(401);
  });

  it('returns authorized courses, modules, lessons, materials, assignments, quizzes, announcements, and features for enrolled student while hiding drafts, outsider notices, and users', async () => {
    const res = await request(app)
      .get('/api/v1/search?q=Copilot')
      .set('Authorization', `Bearer ${student1Token}`);

    expect(res.status).toBe(200);
    const results = res.body.data.results as Array<any>;
    const types = new Set(results.map((r) => r.type));

    expect(types.has('COURSE')).toBe(true);
    expect(types.has('PROGRAMME')).toBe(true);
    expect(types.has('MODULE')).toBe(true);
    expect(types.has('ASSIGNMENT')).toBe(true);
    expect(types.has('QUIZ')).toBe(true);
    expect(types.has('MATERIAL')).toBe(true);
    expect(types.has('ANNOUNCEMENT')).toBe(true);
    expect(types.has('USER')).toBe(false);

    const titles = results.map((r) => r.title);
    expect(titles).toContain('AB-900: Copilot & Graph Grounding');
    expect(titles).toContain('Copilot Live Q&A Announcement');
    expect(titles).not.toContain('Secret Trainer Draft Course Copilot');
    expect(titles).not.toContain('Hidden Draft Lesson Copilot Keys');
    expect(titles).not.toContain('Private Student2 Copilot Notice');

    // Second identical query hits server cache cleanly
    const cachedRes = await request(app)
      .get('/api/v1/search?q=Copilot')
      .set('Authorization', `Bearer ${student1Token}`);
    expect(cachedRes.status).toBe(200);
    expect(cachedRes.body.data.cached).toBe(true);
  });

  it('blocks unenrolled/unapproved student from seeing internal course modules, lessons, materials, assignments, and quizzes', async () => {
    const res = await request(app)
      .get('/api/v1/search?q=Copilot')
      .set('Authorization', `Bearer ${student2Token}`);

    expect(res.status).toBe(200);
    const results = res.body.data.results as Array<any>;
    const types = new Set(results.map((r) => r.type));

    expect(types.has('COURSE')).toBe(true);
    expect(types.has('MODULE')).toBe(false);
    expect(types.has('LESSON')).toBe(false);
    expect(types.has('MATERIAL')).toBe(false);
    expect(types.has('ASSIGNMENT')).toBe(false);
    expect(types.has('QUIZ')).toBe(false);
  });

  it('scopes trainer search to owned courses & enrolled students while hiding other trainers drafts, and grants full visibility to admin', async () => {
    const trainerRes = await request(app)
      .get('/api/v1/search?q=Copilot')
      .set('Authorization', `Bearer ${trainer1Token}`);
    expect(trainerRes.status).toBe(200);
    const trainerCourseIds = trainerRes.body.data.results
      .filter((r: any) => r.type === 'COURSE')
      .map((r: any) => r.id);
    expect(trainerCourseIds).toContain(course1Id);
    expect(trainerCourseIds).toContain(draftCourseId);
    expect(trainerCourseIds).not.toContain(otherTrainerCourseId);

    const trainerUserRes = await request(app)
      .get('/api/v1/search?q=Enrolled Student Alpha&type=USER')
      .set('Authorization', `Bearer ${trainer1Token}`);
    expect(trainerUserRes.status).toBe(200);
    expect(trainerUserRes.body.data.results.some((r: any) => r.title === 'Enrolled Student Alpha')).toBe(true);

    const adminRes = await request(app)
      .get('/api/v1/search?q=Trainer Two Private Draft Copilot')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminRes.status).toBe(200);
    expect(
      adminRes.body.data.results.some((r: any) => r.id === otherTrainerCourseId && r.type === 'COURSE')
    ).toBe(true);
  });

  it('supports natural-language intent queries, local AI refinement, graceful Ollama fallback, and autocomplete suggestions', async () => {
    // 1. Natural language LMS query resolves assignment + portal shortcut cleanly
    const nlRes = await request(app)
      .get('/api/v1/search?q=how+do+i+submit+my+homework')
      .set('Authorization', `Bearer ${student1Token}`);
    expect(nlRes.status).toBe(200);
    expect(nlRes.body.data.results.some((r: any) => r.type === 'ASSIGNMENT' || r.type === 'FEATURE')).toBe(true);

    // 2. AI intent refinement with mocked Ollama JSON output
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          message: {
            content: JSON.stringify({
              intentTypes: ['LESSON', 'COURSE'],
              expandedKeywords: ['rbac', 'permissions'],
              summaryHint: 'Azure RBAC access lessons',
            }),
          },
        }),
        { status: 200 }
      )
    );
    const aiRes = await request(app)
      .get('/api/v1/search?q=learn+least+privilege+access&ai=true')
      .set('Authorization', `Bearer ${student1Token}`);
    expect(aiRes.status).toBe(200);
    expect(aiRes.body.data.intent.aiEnhanced).toBe(true);
    expect(aiRes.body.data.intent.aiSummaryHint).toBe('Azure RBAC access lessons');
    expect(
      aiRes.body.data.results.some((r: any) => r.title.includes('Azure RBAC'))
    ).toBe(true);

    // 3. Offline Ollama fallback never breaks search
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('ECONNREFUSED'));
    const fallbackRes = await request(app)
      .get('/api/v1/search?q=Copilot+grounding&ai=true')
      .set('Authorization', `Bearer ${student1Token}`);
    expect(fallbackRes.status).toBe(200);
    expect(fallbackRes.body.data.results.length).toBeGreaterThan(0);

    // 4. Suggest endpoint returns instant suggestions
    const suggestRes = await request(app)
      .get('/api/v1/search/suggest?q=Copilot')
      .set('Authorization', `Bearer ${student1Token}`);
    expect(suggestRes.status).toBe(200);
    expect(Array.isArray(suggestRes.body.data.suggestions)).toBe(true);
    expect(suggestRes.body.data.suggestions.length).toBeGreaterThan(0);
  });
});
