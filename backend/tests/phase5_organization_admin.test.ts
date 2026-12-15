import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import { PGlite } from '@electric-sql/pglite';
import { createServer } from 'pglite-server';
import { PrismaClient, Role, AccountStatus, TrainerApprovalStatus, EnrollmentStatus } from '@prisma/client';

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

describe('Phase 5 Organization, Users, Cohorts & Training Administration E2E Suite', () => {
  let pglite: PGlite;
  let pgServer: ReturnType<typeof createServer>;
  let prismaClient: PrismaClient;

  let adminUserId: string;
  let adminToken: string;
  let legacyInstructorId: string;
  let deptId: string;
  let programmeId: string;
  let courseId: string;
  let cohortId: string;
  let candidateTrainerId: string;
  let candidateTrainerToken: string;
  let studentOneId: string;
  let studentOneToken: string;
  let studentTwoId: string;
  let studentTwoEnrollmentId: string;

  beforeAll(async () => {
    pglite = new PGlite();
    await pglite.waitReady;

    const migrationsDir = path.join(__dirname, '..', 'prisma', 'migrations');
    const initSql = fs.readFileSync(path.join(migrationsDir, '20261009183000_init', 'migration.sql'), 'utf8');
    const p1Sql = fs.readFileSync(
      path.join(migrationsDir, '20261201183000_phase1_stabilization_columns', 'migration.sql'),
      'utf8'
    );
    const p2Sql = fs.readFileSync(
      path.join(migrationsDir, '20261201190000_phase2_architecture_integrity', 'migration.sql'),
      'utf8'
    );
    const p5Sql = fs.readFileSync(
      path.join(migrationsDir, '20261205070000_phase5_organization_training_admin', 'migration.sql'),
      'utf8'
    );

    // Apply baseline through Phase 2, then seed legacy records BEFORE applying Phase 5 migration
    await pglite.exec(initSql);
    await pglite.exec(p1Sql);
    await pglite.exec(p2Sql);

    const passwordHash = bcrypt.hashSync('Password123!', 10);
    adminUserId = '11111111-1111-4111-8111-111111111101';
    legacyInstructorId = '22222222-2222-4222-8222-222222222101';
    programmeId = '66666666-6666-4666-8666-666666666101';

    await pglite.query(
      'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, NOW());',
      [adminUserId, 'Phase 5 Admin', 'admin.p5@tgl.local', passwordHash, 'ADMIN', 'ACTIVE']
    );
    await pglite.query(
      'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, NOW());',
      [legacyInstructorId, 'Legacy Trainer', 'legacy.trainer@tgl.local', passwordHash, 'INSTRUCTOR', 'ACTIVE']
    );
    await pglite.query(
      'INSERT INTO "Programme" (id, title, description, "programmeType", status, "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW());',
      [
        programmeId,
        'Employability Career Track',
        'Pre-existing training programme preserved across Phase 5 additive migration.',
        'ESDP',
        'ACTIVE',
      ]
    );

    // Apply Phase 5 migration twice to verify additive safety + idempotency
    await pglite.exec(p5Sql);
    await pglite.exec(p5Sql);

    // Apply any subsequent additive migrations (e.g. Phase 6) so generated PrismaClient matches table columns
    const laterDirs = fs
      .readdirSync(migrationsDir, { withFileTypes: true })
      .filter((e) => e.isDirectory() && e.name > '20261205070000_phase5_organization_training_admin')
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
        const addr = pgServer.address() as { port: number };
        resolve(addr.port);
      });
    });

    prismaClient = new PrismaClient({
      datasources: {
        db: {
          url: `postgresql://postgres:postgres@127.0.0.1:${port}/postgres?schema=public`,
        },
      },
    });
    await prismaClient.$connect();
    pgState.client = prismaClient;

    adminToken = tokenService.signAuthToken({
      id: adminUserId,
      email: 'admin.p5@tgl.local',
      role: Role.ADMIN,
    });
  }, 45000);

  afterAll(async () => {
    await prismaClient?.$disconnect().catch(() => {});
    if (pgServer) {
      await new Promise<void>((resolve) => pgServer.close(() => resolve()));
    }
    await pglite?.close().catch(() => {});
  });

  it('preserves pre-existing records and backfills existing INSTRUCTOR accounts to APPROVED on migration', async () => {
    const legacyTrainer = await prismaClient.user.findUnique({ where: { id: legacyInstructorId } });
    expect(legacyTrainer).not.toBeNull();
    expect(legacyTrainer?.trainerApprovalStatus).toBe(TrainerApprovalStatus.APPROVED);

    const orgRes = await request(app)
      .get('/api/v1/admin/organization')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(orgRes.status).toBe(200);
    expect(orgRes.body.data.organization.slug).toBe('tgl-institute');
    expect(orgRes.body.data.multiOrganizationModel).toBe('single_institute_with_departments');

    // Update organization profile & create a department
    const updateOrgRes = await request(app)
      .patch('/api/v1/admin/organization')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'TGL Workforce Academy',
        code: 'TGL-WA',
        contactEmail: 'academy@tgl.local',
        timezone: 'Asia/Kolkata',
      });
    expect(updateOrgRes.status).toBe(200);
    expect(updateOrgRes.body.data.organization.name).toBe('TGL Workforce Academy');

    const deptRes = await request(app)
      .post('/api/v1/admin/departments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Career Readiness',
        code: 'DEPT-CR',
        description: 'Employability & workplace readiness department.',
      });
    expect(deptRes.status).toBe(201);
    deptId = deptRes.body.data.department.id;
  });

  it('Workflow 1: Admin creates student & pending trainer accounts assigned to a department', async () => {
    const studentRes = await request(app)
      .post('/api/v1/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Nadia Learner',
        email: 'nadia.p5@tgl.local',
        password: 'Password123!',
        role: 'STUDENT',
        accountStatus: 'ACTIVE',
        departmentId: deptId,
      });
    expect(studentRes.status).toBe(201);
    studentOneId = studentRes.body.data.user.id;
    expect(studentRes.body.data.user.departmentId).toBe(deptId);

    const student2Res = await request(app)
      .post('/api/v1/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Rohan Batchmate',
        email: 'rohan.p5@tgl.local',
        password: 'Password123!',
        role: 'STUDENT',
        accountStatus: 'ACTIVE',
        departmentId: deptId,
      });
    expect(student2Res.status).toBe(201);
    studentTwoId = student2Res.body.data.user.id;

    const trainerRes = await request(app)
      .post('/api/v1/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Coach Victor Pending',
        email: 'victor.trainer@tgl.local',
        password: 'Password123!',
        role: 'INSTRUCTOR',
        accountStatus: 'ACTIVE',
        trainerApprovalStatus: 'PENDING',
        departmentId: deptId,
      });
    expect(trainerRes.status).toBe(201);
    candidateTrainerId = trainerRes.body.data.user.id;
    expect(trainerRes.body.data.user.trainerApprovalStatus).toBe('PENDING');

    candidateTrainerToken = tokenService.signAuthToken({
      id: candidateTrainerId,
      email: 'victor.trainer@tgl.local',
      role: Role.INSTRUCTOR,
    });
    studentOneToken = tokenService.signAuthToken({
      id: studentOneId,
      email: 'nadia.p5@tgl.local',
      role: Role.STUDENT,
    });

    // Verify search & department filter
    const listRes = await request(app)
      .get(`/api/v1/admin/users?departmentId=${deptId}&search=Nadia`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.items).toHaveLength(1);
    expect(listRes.body.data.items[0].email).toBe('nadia.p5@tgl.local');
  });

  it('Workflow 2: Blocks unapproved trainer authoring until Admin approves the trainer', async () => {
    // Pending trainer blocked from instructor dashboard and course authoring
    const blockedDash = await request(app)
      .get('/api/v1/instructor/dashboard')
      .set('Authorization', `Bearer ${candidateTrainerToken}`);
    expect(blockedDash.status).toBe(403);
    expect(blockedDash.body.error.code).toBe('TRAINER_APPROVAL_REQUIRED');

    const blockedCourse = await request(app)
      .post('/api/v1/courses')
      .set('Authorization', `Bearer ${candidateTrainerToken}`)
      .send({
        title: 'Blocked Draft Course',
        description: 'Should fail while trainer approval is still pending.',
        programmeId,
        publicationStatus: 'PUBLISHED',
      });
    expect(blockedCourse.status).toBe(403);
    expect(blockedCourse.body.error.code).toBe('TRAINER_APPROVAL_REQUIRED');

    // Admin approves trainer
    const approveRes = await request(app)
      .patch(`/api/v1/admin/users/${candidateTrainerId}/trainer-approval`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        status: 'APPROVED',
        note: 'Verified industry credentials.',
      });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.user.trainerApprovalStatus).toBe('APPROVED');

    // Now approved trainer can create course cleanly (draft until admin review/publish)
    const createdCourse = await request(app)
      .post('/api/v1/courses')
      .set('Authorization', `Bearer ${candidateTrainerToken}`)
      .send({
        title: 'Applied Workplace Communication',
        description: 'Practical training course authored after admin approval.',
        programmeId,
      });
    expect(createdCourse.status).toBe(201);
    courseId = createdCourse.body.data.course.id;

    // Add 1 module + 1 lesson and have Admin approve & publish for downstream enrollment check
    const modRes = await request(app)
      .post(`/api/v1/courses/${courseId}/modules`)
      .set('Authorization', `Bearer ${candidateTrainerToken}`)
      .send({ title: 'Module 1: Core Communication' });
    expect(modRes.status).toBe(201);
    await request(app)
      .post(`/api/v1/modules/${modRes.body.data.module.id}/lessons`)
      .set('Authorization', `Bearer ${candidateTrainerToken}`)
      .send({ title: 'Lesson 1', contentType: 'ARTICLE', contentRef: 'Workplace communication fundamentals.' });
    await request(app)
      .post(`/api/v1/courses/${courseId}/submit-for-approval`)
      .set('Authorization', `Bearer ${candidateTrainerToken}`)
      .send({});
    const reviewPub = await request(app)
      .post(`/api/v1/courses/${courseId}/review`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ decision: 'APPROVED', publishImmediately: true });
    expect(reviewPub.status).toBe(200);
  });

  it('Workflow 3: Admin assigns approved trainer to a training programme (and rejects unapproved trainers)', async () => {
    // Assign approved trainer
    const assignRes = await request(app)
      .post(`/api/v1/admin/programmes/${programmeId}/trainers`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        trainerId: candidateTrainerId,
        assignmentRole: 'LEAD_TRAINER',
      });
    expect(assignRes.status).toBe(201);
    expect(assignRes.body.data.assignment.assignmentRole).toBe('LEAD_TRAINER');

    // Confirm programme listing & user detail expose the trainer assignment
    const listTrainersRes = await request(app)
      .get(`/api/v1/admin/programmes/${programmeId}/trainers`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(listTrainersRes.status).toBe(200);
    expect(listTrainersRes.body.data.assignments.some((a: any) => a.trainerId === candidateTrainerId)).toBe(true);

    // Reject a trainer cannot be assigned to a programme
    const studentAssignAttempt = await request(app)
      .post(`/api/v1/admin/programmes/${programmeId}/trainers`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        trainerId: studentOneId,
        assignmentRole: 'CO_TRAINER',
      });
    expect(studentAssignAttempt.status).toBe(400);
    expect(studentAssignAttempt.body.error.code).toBe('INVALID_TRAINER_ROLE');
  });

  it('Workflow 4: Admin creates a cohort and assigns students both directly and via bulk actions', async () => {
    const cohortRes = await request(app)
      .post('/api/v1/admin/cohorts')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'ESDP Batch Alpha-2026',
        code: 'ALPHA-26',
        cohortType: 'BATCH',
        status: 'ACTIVE',
        programmeId,
        departmentId: deptId,
        leadTrainerId: candidateTrainerId,
        maxCapacity: 25,
      });
    expect(cohortRes.status).toBe(201);
    cohortId = cohortRes.body.data.cohort.id;

    // Assign studentOne directly to cohort
    const directAssignRes = await request(app)
      .post(`/api/v1/admin/cohorts/${cohortId}/members`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        userIds: [studentOneId],
        status: 'ACTIVE',
      });
    expect(directAssignRes.status).toBe(200);
    expect(directAssignRes.body.data.assignedCount).toBe(1);

    // Bulk assign studentTwo to same cohort via /users/bulk
    const bulkAssignRes = await request(app)
      .post('/api/v1/admin/users/bulk')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        userIds: [studentTwoId],
        action: 'ASSIGN_COHORT',
        cohortId,
      });
    expect(bulkAssignRes.status).toBe(200);
    expect(bulkAssignRes.body.data.affectedCount).toBe(1);

    // Verify cohort roster & filter on /users?cohortId=
    const cohortUsersRes = await request(app)
      .get(`/api/v1/admin/users?cohortId=${cohortId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(cohortUsersRes.status).toBe(200);
    expect(cohortUsersRes.body.data.items).toHaveLength(2);
  });

  it('Workflow 5 & 6: Admin suspends/reactivates account, updates role permissions, updates enrollment status, and writes audit logs', async () => {
    // Approve studentOne in the programme before course self-enrollment
    await prismaClient.programmeEnrollment.upsert({
      where: { studentId_programmeId: { studentId: studentOneId, programmeId } },
      update: { status: 'APPROVED', approvedAt: new Date(), reviewedAt: new Date() },
      create: {
        studentId: studentOneId,
        programmeId,
        status: 'APPROVED',
        approvedAt: new Date(),
        reviewedAt: new Date(),
      },
    });

    // Enroll studentOne in authored course while active
    const enrollRes = await request(app)
      .post(`/api/v1/courses/${courseId}/enroll`)
      .set('Authorization', `Bearer ${studentOneToken}`)
      .send({});
    expect([200, 201]).toContain(enrollRes.status);
    studentTwoEnrollmentId = enrollRes.body.data.enrollment.id;

    // Admin suspends studentOne
    const suspendRes = await request(app)
      .patch(`/api/v1/admin/users/${studentOneId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        status: AccountStatus.SUSPENDED,
        reason: 'Policy review hold',
      });
    expect(suspendRes.status).toBe(200);
    expect(suspendRes.body.data.user.accountStatus).toBe('SUSPENDED');

    // Suspended user's active JWT is rejected immediately
    const blockedRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${studentOneToken}`);
    expect(blockedRes.status).toBe(403);
    expect(blockedRes.body.error.code).toBe('ACCOUNT_DISABLED');

    // Admin reactivates studentOne
    const reactivateRes = await request(app)
      .patch(`/api/v1/admin/users/${studentOneId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        status: AccountStatus.ACTIVE,
        reason: 'Cleared review hold',
      });
    expect(reactivateRes.status).toBe(200);

    const restoredRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${studentOneToken}`);
    expect(restoredRes.status).toBe(200);

    // Admin updates student enrollment status to COMPLETED
    const enrUpdateRes = await request(app)
      .patch(`/api/v1/admin/enrollments/${studentTwoEnrollmentId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: EnrollmentStatus.COMPLETED, reason: 'Prior competency recognized' });
    expect(enrUpdateRes.status).toBe(200);
    expect(enrUpdateRes.body.data.enrollment.status).toBe('COMPLETED');

    // Admin promotes studentTwo from STUDENT -> INSTRUCTOR and checks updated permissions immediately
    const studentTwoToken = tokenService.signAuthToken({
      id: studentTwoId,
      email: 'rohan.p5@tgl.local',
      role: Role.STUDENT,
    });
    const beforePromote = await request(app)
      .get('/api/v1/instructor/dashboard')
      .set('Authorization', `Bearer ${studentTwoToken}`);
    expect(beforePromote.status).toBe(403);

    const promoteRes = await request(app)
      .patch(`/api/v1/admin/users/${studentTwoId}/role`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: 'INSTRUCTOR' });
    expect(promoteRes.status).toBe(200);
    expect(promoteRes.body.data.user.trainerApprovalStatus).toBe('APPROVED');

    // Even existing JWT picks up updated DB role on authenticateUser!
    const afterPromote = await request(app)
      .get('/api/v1/instructor/dashboard')
      .set('Authorization', `Bearer ${studentTwoToken}`);
    expect(afterPromote.status).toBe(200);

    // Verify User Detail activityHistory & global Audit Logs
    const detailRes = await request(app)
      .get(`/api/v1/admin/users/${studentOneId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.user.department?.id).toBe(deptId);
    expect(detailRes.body.data.user.cohortMemberships).toHaveLength(1);
    expect(
      detailRes.body.data.user.activityHistory.some((l: any) => l.action === 'USER_STATUS_UPDATED')
    ).toBe(true);
  });
});
