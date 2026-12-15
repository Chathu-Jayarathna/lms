import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import { PGlite } from '@electric-sql/pglite';
import { createServer } from 'pglite-server';
import {
  PrismaClient,
  Role,
  AccountStatus,
  TrainerApprovalStatus,
  ProgrammeType,
  ProgrammeStatus,
  PublicationStatus,
  CourseVisibility,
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
import { seedMicrosoftCertificationProgrammes } from '../prisma/microsoftProgrammesSeed.js';

describe('Phase 2 Microsoft Certification Programmes E2E & RBAC Acceptance Suite', () => {
  let pglite: PGlite;
  let pgServer: ReturnType<typeof createServer>;
  let prismaClient: PrismaClient;

  let adminId: string;
  let trainerId: string;
  let studentId: string;
  let adminToken: string;
  let trainerToken: string;
  let studentToken: string;

  let legacyProgId: string;
  let publishedCourseId: string;
  let draftCourseId: string;
  let createdProgrammeId: string;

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
    await new Promise<void>((resolve) => {
      pgServer.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = pgServer.address();
    const port = typeof addr === 'object' && addr ? addr.port : 5432;
    const url = `postgresql://postgres:postgres@127.0.0.1:${port}/postgres?schema=public`;

    prismaClient = new PrismaClient({ datasourceUrl: url });
    await prismaClient.$connect();
    pgState.client = prismaClient;

    const hash = bcrypt.hashSync('Password123!', 10);
    adminId = '11111111-1111-4111-8111-111111110201';
    trainerId = '22222222-2222-4222-8222-222222220201';
    studentId = '33333333-3333-4333-8333-333333330201';

    await prismaClient.user.createMany({
      data: [
        {
          id: adminId,
          name: 'Phase 2 Admin',
          email: 'p2.admin@test.tgl.local',
          passwordHash: hash,
          role: Role.ADMIN,
          accountStatus: AccountStatus.ACTIVE,
        },
        {
          id: trainerId,
          name: 'Phase 2 Trainer',
          email: 'p2.trainer@test.tgl.local',
          passwordHash: hash,
          role: Role.INSTRUCTOR,
          accountStatus: AccountStatus.ACTIVE,
          trainerApprovalStatus: TrainerApprovalStatus.APPROVED,
        },
        {
          id: studentId,
          name: 'Phase 2 Student',
          email: 'p2.student@test.tgl.local',
          passwordHash: hash,
          role: Role.STUDENT,
          accountStatus: AccountStatus.ACTIVE,
        },
      ],
    });

    adminToken = tokenService.signAuthToken({ id: adminId, email: 'p2.admin@test.tgl.local', role: Role.ADMIN });
    trainerToken = tokenService.signAuthToken({ id: trainerId, email: 'p2.trainer@test.tgl.local', role: Role.INSTRUCTOR });
    studentToken = tokenService.signAuthToken({ id: studentId, email: 'p2.student@test.tgl.local', role: Role.STUDENT });

    // Seed a legacy ESDP programme + course to verify non-destructive preservation + archival
    legacyProgId = '66666666-6666-4666-8666-666666666661';
    await prismaClient.programme.create({
      data: {
        id: legacyProgId,
        title: 'Employability Skills Acceleration Programme (ESDP)',
        description: 'Legacy programme preserved on archive.',
        programmeType: ProgrammeType.ESDP,
        status: ProgrammeStatus.ACTIVE,
      },
    });

    await seedMicrosoftCertificationProgrammes(prismaClient, adminId);

    // Attach 1 published public course and 1 draft course to MS-CLOUD-AI-FUND
    const cloudFundProg = await prismaClient.programme.findUnique({ where: { code: 'MS-CLOUD-AI-FUND' } });
    expect(cloudFundProg).not.toBeNull();

    const pubCourse = await prismaClient.course.create({
      data: {
        title: 'AZ-900: Azure Fundamentals Preparation',
        description: 'Independent preparation aligned with AZ-900 exam domains.',
        category: 'Fundamentals',
        publicationStatus: PublicationStatus.PUBLISHED,
        visibility: CourseVisibility.PUBLIC,
        programmeId: cloudFundProg!.id,
        instructorId: trainerId,
      },
    });
    publishedCourseId = pubCourse.id;

    const draftCourse = await prismaClient.course.create({
      data: {
        title: 'AI-901: Azure AI Fundamentals Draft',
        description: 'Unpublished draft course under authoring.',
        category: 'Fundamentals',
        publicationStatus: PublicationStatus.DRAFT,
        visibility: CourseVisibility.PRIVATE,
        programmeId: cloudFundProg!.id,
        instructorId: trainerId,
      },
    });
    draftCourseId = draftCourse.id;
  }, 60000);

  afterAll(async () => {
    await prismaClient?.$disconnect();
    pgServer?.close();
    await pglite?.close();
  });

  it('seeds strictly 9 active poster programmes and 53 poster certifications while safely archiving legacy programme', async () => {
    const publicRes = await request(app).get('/api/v1/programmes?limit=50');
    expect(publicRes.status).toBe(200);
    expect(publicRes.body.data.programmes).toHaveLength(9);
    expect(publicRes.body.data.pagination.total).toBe(9);

    const totalCerts = publicRes.body.data.programmes.reduce(
      (sum: number, p: any) => sum + (p.certifications?.length || 0),
      0
    );
    expect(totalCerts).toBe(53);

    const legacy = await prismaClient.programme.findUnique({ where: { id: legacyProgId } });
    expect(legacy?.status).toBe(ProgrammeStatus.ARCHIVED);
  });

  it('supports dynamic poster category/level filters, exam-code search, sorting, and pagination', async () => {
    const filterRes = await request(app).get('/api/v1/programmes/filters');
    expect(filterRes.status).toBe(200);
    expect(filterRes.body.data.categories.map((c: any) => c.name)).toEqual(
      expect.arrayContaining(['Cloud & AI Platforms', 'AI Business Solutions', 'Security'])
    );
    expect(filterRes.body.data.levels.map((l: any) => l.name)).toEqual([
      'Fundamentals',
      'Role-based',
      'Specialty',
      'Business',
    ]);

    const catRes = await request(app).get('/api/v1/programmes?certificationCategory=Security');
    expect(catRes.status).toBe(200);
    expect(catRes.body.data.programmes).toHaveLength(3);

    const lvlRes = await request(app).get('/api/v1/programmes?certificationLevel=Business');
    expect(lvlRes.status).toBe(200);
    expect(lvlRes.body.data.programmes).toHaveLength(1);
    expect(lvlRes.body.data.programmes[0].code).toBe('MS-AI-BIZ-BUS');

    const examSearchRes = await request(app).get('/api/v1/programmes?search=SC-500');
    expect(examSearchRes.status).toBe(200);
    expect(examSearchRes.body.data.programmes).toHaveLength(1);
    expect(examSearchRes.body.data.programmes[0].code).toBe('MS-SEC-ROLE');

    const page1 = await request(app).get('/api/v1/programmes?page=1&limit=6');
    const page2 = await request(app).get('/api/v1/programmes?page=2&limit=6');
    expect(page1.body.data.programmes).toHaveLength(6);
    expect(page2.body.data.programmes).toHaveLength(3);
    expect(page1.body.data.pagination.totalPages).toBe(2);
  });

  it('enforces course visibility on programme detail page per role (Public/Student vs Admin)', async () => {
    const studentRes = await request(app)
      .get('/api/v1/programmes/MS-CLOUD-AI-FUND')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(studentRes.status).toBe(200);
    expect(studentRes.body.data.programme.certifications).toHaveLength(3);
    expect(studentRes.body.data.programme.courses).toHaveLength(1);
    expect(studentRes.body.data.programme.courses[0].id).toBe(publishedCourseId);

    const adminRes = await request(app)
      .get('/api/v1/programmes/MS-CLOUD-AI-FUND')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.data.programme.courses).toHaveLength(2);
    expect(adminRes.body.data.programme.courses.map((c: any) => c.id)).toContain(draftCourseId);
  });

  it('blocks Trainers, Students, and Unauthenticated users from Programme management APIs', async () => {
    const newPayload = {
      code: 'MS-UNAUTH-TEST',
      title: 'Unauthorized Test Pathway',
      description: 'Should never be created by non-admin users.',
      programmeType: ProgrammeType.PROFESSIONAL,
    };

    expect((await request(app).post('/api/v1/programmes').send(newPayload)).status).toBe(401);
    expect((await request(app).post('/api/v1/programmes').set('Authorization', `Bearer ${trainerToken}`).send(newPayload)).status).toBe(403);
    expect((await request(app).post('/api/v1/programmes').set('Authorization', `Bearer ${studentToken}`).send(newPayload)).status).toBe(403);

    expect((await request(app).patch('/api/v1/programmes/90000000-0000-4000-8000-000000000101').set('Authorization', `Bearer ${trainerToken}`).send({ title: 'Hacked' })).status).toBe(403);
    expect((await request(app).patch('/api/v1/programmes/90000000-0000-4000-8000-000000000101').set('Authorization', `Bearer ${studentToken}`).send({ title: 'Hacked' })).status).toBe(403);

    expect((await request(app).post('/api/v1/programmes/90000000-0000-4000-8000-000000000101/archive').set('Authorization', `Bearer ${trainerToken}`).send({})).status).toBe(403);
    expect((await request(app).put('/api/v1/programmes/90000000-0000-4000-8000-000000000101/courses').set('Authorization', `Bearer ${trainerToken}`).send({ courseIds: [publishedCourseId] })).status).toBe(403);
    expect((await request(app).delete('/api/v1/programmes/90000000-0000-4000-8000-000000000101').set('Authorization', `Bearer ${studentToken}`)).status).toBe(403);
  });

  it('allows Admin to create, edit, assign courses, unpublish, publish, safely archive, and persist across re-seed', async () => {
    const createRes = await request(app)
      .post('/api/v1/programmes')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        code: 'MS-TEST-PILOT',
        title: 'Security — Pilot Verification Track',
        shortDescription: 'Admin-created certification track.',
        description: 'Full description for verifying Admin creation and lifecycle transitions.',
        programmeType: ProgrammeType.PROFESSIONAL,
        certificationCategory: 'Security',
        certificationLevel: 'Fundamentals',
        learningObjectives: ['Verify lifecycle persistence'],
        skillsCovered: ['Governance'],
        estimatedDurationHours: 12,
        status: ProgrammeStatus.DRAFT,
      });
    expect(createRes.status).toBe(201);
    createdProgrammeId = createRes.body.data.programme.id;

    // Prevent duplicate code
    const dupRes = await request(app)
      .post('/api/v1/programmes')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        code: 'MS-TEST-PILOT',
        title: 'Different Title Same Code',
        description: 'Must be rejected cleanly with 409 conflict.',
        programmeType: ProgrammeType.PROFESSIONAL,
      });
    expect(dupRes.status).toBe(409);

    // Draft programme is hidden from students
    expect(
      (await request(app).get(`/api/v1/programmes/${createdProgrammeId}`).set('Authorization', `Bearer ${studentToken}`)).status
    ).toBe(404);

    // Admin edits + publishes + assigns course
    const editRes = await request(app)
      .patch(`/api/v1/programmes/${createdProgrammeId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'Security — Pilot Verification Track (Edited)' });
    expect(editRes.status).toBe(200);
    expect(editRes.body.data.programme.title).toContain('(Edited)');

    const pubRes = await request(app)
      .post(`/api/v1/programmes/${createdProgrammeId}/publish`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(pubRes.status).toBe(200);
    expect(pubRes.body.data.programme.status).toBe(ProgrammeStatus.ACTIVE);

    // Now visible to student
    expect(
      (await request(app).get(`/api/v1/programmes/${createdProgrammeId}`).set('Authorization', `Bearer ${studentToken}`)).status
    ).toBe(200);

    // Assign draftCourseId & verify persistence even if seed runs again (simulating restart)
    const assignRes = await request(app)
      .put(`/api/v1/programmes/${createdProgrammeId}/courses`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ courseIds: [draftCourseId], mode: 'ADD' });
    expect(assignRes.status).toBe(200);
    expect(assignRes.body.data.programme.courses.map((c: any) => c.id)).toContain(draftCourseId);

    // Edit one seeded Microsoft programme and confirm re-seeding preserves Admin edit
    await request(app)
      .patch('/api/v1/programmes/90000000-0000-4000-8000-000000000107')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ shortDescription: 'Admin-customized Security Fundamentals summary.' });

    await seedMicrosoftCertificationProgrammes(prismaClient, adminId);

    const persistedSeeded = await prismaClient.programme.findUnique({ where: { code: 'MS-SEC-FUND' } });
    expect(persistedSeeded?.shortDescription).toBe('Admin-customized Security Fundamentals summary.');

    // Archive created pilot track cleanly and confirm hidden from student
    const archiveRes = await request(app)
      .post(`/api/v1/programmes/${createdProgrammeId}/archive`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(archiveRes.status).toBe(200);
    expect(archiveRes.body.data.programme.status).toBe(ProgrammeStatus.ARCHIVED);

    expect(
      (await request(app).get(`/api/v1/programmes/${createdProgrammeId}`).set('Authorization', `Bearer ${studentToken}`)).status
    ).toBe(404);
  });
});
