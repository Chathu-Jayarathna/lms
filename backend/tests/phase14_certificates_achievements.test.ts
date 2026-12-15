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

describe('Phase 14 Certificates & Achievement Management E2E Suite', () => {
  let pglite: PGlite;
  let pgServer: ReturnType<typeof createServer>;
  let prismaClient: PrismaClient;

  let adminId: string;
  let trainer1Id: string;
  let trainer2Id: string;
  let student1Id: string;
  let student2Id: string;
  let programmeId: string;
  let course1Id: string;
  let course2Id: string;
  let module1Id: string;
  let module2Id: string;
  let lesson1Id: string;
  let lesson2Id: string;
  let quiz1Id: string;
  let q1Id: string;
  let compCommId: string;

  let adminToken: string;
  let trainer1Token: string;
  let trainer2Token: string;
  let student1Token: string;
  let student2Token: string;

  let issuedCourseCertId: string;
  let issuedCourseCertNumber: string;
  let issuedCourseVerifyCode: string;

  beforeAll(async () => {
    pglite = new PGlite();
    await pglite.waitReady;

    const migrationsDir = path.resolve(process.cwd(), 'prisma/migrations');
    const priorMigrations = [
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
      '20261205150000_phase13_communication_engine',
    ];
    for (const dir of priorMigrations) {
      await pglite.exec(fs.readFileSync(path.join(migrationsDir, dir, 'migration.sql'), 'utf8'));
    }

    // Apply Phase 14 migration TWICE to verify idempotency
    const p14Sql = fs.readFileSync(
      path.join(migrationsDir, '20261206100000_phase14_certificates_achievements', 'migration.sql'),
      'utf8'
    );
    await pglite.exec(p14Sql);
    await pglite.exec(p14Sql);

    const laterDirs = fs
      .readdirSync(migrationsDir, { withFileTypes: true })
      .filter((e) => e.isDirectory() && e.name > '20261206100000_phase14_certificates_achievements')
      .map((e) => e.name)
      .sort();
    for (const dir of laterDirs) {
      const sqlFile = path.join(migrationsDir, dir, 'migration.sql');
      if (fs.existsSync(sqlFile)) {
        await pglite.exec(fs.readFileSync(sqlFile, 'utf8'));
      }
    }

    const passwordHash = bcrypt.hashSync('Password123!', 10);
    adminId = '10000000-0000-4000-8000-000000004001';
    trainer1Id = '11111111-1111-4111-8111-111111114001';
    trainer2Id = '22222222-2222-4222-8222-222222224002';
    student1Id = '33333333-3333-4333-8333-333333334001';
    student2Id = '33333333-3333-4333-8333-333333334002';
    programmeId = '44444444-4444-4444-8444-444444444001';
    course1Id = '55555555-5555-4555-8555-555555554001';
    course2Id = '55555555-5555-4555-8555-555555554002';
    module1Id = '55555555-5555-4555-8555-555555554010';
    module2Id = '55555555-5555-4555-8555-555555554011';
    lesson1Id = '55555555-5555-4555-8555-555555554020';
    lesson2Id = '55555555-5555-4555-8555-555555554021';
    quiz1Id = '66666666-6666-4666-8666-666666664001';
    q1Id = '66666666-6666-4666-8666-666666664101';

    await pglite.query(
      'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "trainerApprovalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [adminId, 'Cert Admin', 'admin.p14@tgl.local', passwordHash, 'ADMIN', 'ACTIVE', 'NONE']
    );
    await pglite.query(
      'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "trainerApprovalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [trainer1Id, 'Lead Trainer One', 'trainer1.p14@tgl.local', passwordHash, 'INSTRUCTOR', 'ACTIVE', 'APPROVED']
    );
    await pglite.query(
      'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "trainerApprovalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [trainer2Id, 'Unrelated Trainer Two', 'trainer2.p14@tgl.local', passwordHash, 'INSTRUCTOR', 'ACTIVE', 'APPROVED']
    );
    await pglite.query(
      'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "trainerApprovalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [student1Id, 'Eligible Learner', 'student1.p14@tgl.local', passwordHash, 'STUDENT', 'ACTIVE', 'NONE']
    );
    await pglite.query(
      'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "trainerApprovalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [student2Id, 'Ineligible Peer', 'student2.p14@tgl.local', passwordHash, 'STUDENT', 'ACTIVE', 'NONE']
    );

    await pglite.query(
      'INSERT INTO "Programme" (id, title, description, "programmeType", status, "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW());',
      [programmeId, 'Applied Communication Diploma Track', 'Multi-course communication & professionalism programme.', 'ESDP', 'ACTIVE']
    );

    // Course 1 requires completion + passing quiz (>=70%) + demonstrated COMP-COMM competency
    await pglite.query(
      'INSERT INTO "Course" (id, title, description, "programmeId", "instructorId", "publicationStatus", "approvalStatus", "certificateEnabled", "certificateRequireCompletion", "certificateRequirePassingQuizzes", "certificateMinQuizScore", "certificateRequireCompetency", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, true, true, true, 70, true, NOW());',
      [course1Id, 'Executive Communication Mastery', 'Requires completion, quiz pass, and competency proof.', programmeId, trainer1Id, 'PUBLISHED', 'APPROVED']
    );
    await pglite.query(
      'INSERT INTO "Course" (id, title, description, "programmeId", "instructorId", "publicationStatus", "approvalStatus", "certificateEnabled", "certificateRequireCompletion", "certificateRequirePassingQuizzes", "certificateRequireCompetency", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, true, true, false, false, NOW());',
      [course2Id, 'Workplace Ethics Lab', 'Second course in the programme track.', programmeId, trainer1Id, 'PUBLISHED', 'APPROVED']
    );

    await pglite.query(
      'INSERT INTO "Module" (id, "courseId", title, ordering, "updatedAt") VALUES ($1, $2, $3, $4, NOW());',
      [module1Id, course1Id, 'Module 1', 1]
    );
    await pglite.query(
      'INSERT INTO "Module" (id, "courseId", title, ordering, "updatedAt") VALUES ($1, $2, $3, $4, NOW());',
      [module2Id, course2Id, 'Module 1', 1]
    );

    await pglite.query(
      'INSERT INTO "Lesson" (id, "moduleId", title, "contentType", "contentRef", ordering, "publicationStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [lesson1Id, module1Id, 'Lesson 1: Executive Framing', 'ARTICLE', 'Framing content', 1, 'PUBLISHED']
    );
    await pglite.query(
      'INSERT INTO "Lesson" (id, "moduleId", title, "contentType", "contentRef", ordering, "publicationStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [lesson2Id, module2Id, 'Lesson 1: Ethical Choices', 'ARTICLE', 'Ethics content', 1, 'PUBLISHED']
    );

    await pglite.query(
      'INSERT INTO "Quiz" (id, "courseId", title, "timeLimitMinutes", "maxAttempts", "passingPercentage", "publicationStatus", "resultsReleased", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, true, NOW());',
      [quiz1Id, course1Id, 'Final Communication Check', 20, 3, 70, 'PUBLISHED']
    );
    await pglite.query(
      'INSERT INTO "Question" (id, "quizId", "questionText", "questionType", marks, "answerConfig", ordering, "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [
        q1Id,
        quiz1Id,
        'Best executive briefing structure?',
        'MULTIPLE_CHOICE',
        10,
        JSON.stringify({ options: ['Bottom-Line Up Front', 'No summary'], correctAnswers: ['Bottom-Line Up Front'] }),
        1,
      ]
    );

    const commRows = await pglite.query('SELECT id FROM "Competency" WHERE code = $1;', ['COMP-COMM']);
    compCommId = (commRows.rows[0] as { id: string }).id;
    await pglite.query(
      'INSERT INTO "CompetencyMapping" (id, "competencyId", "courseId") VALUES ($1, $2, $3);',
      ['88888888-8888-4888-8888-888888884010', compCommId, course1Id]
    );

    // Enroll Student 1 in Course 1 & Course 2, Student 2 in Course 1
    await pglite.query(
      'INSERT INTO "Enrollment" (id, "userId", "courseId", status) VALUES ($1, $2, $3, $4);',
      ['77777777-7777-4777-8777-777777774001', student1Id, course1Id, 'ACTIVE']
    );
    await pglite.query(
      'INSERT INTO "Enrollment" (id, "userId", "courseId", status) VALUES ($1, $2, $3, $4);',
      ['77777777-7777-4777-8777-777777774002', student1Id, course2Id, 'ACTIVE']
    );
    await pglite.query(
      'INSERT INTO "Enrollment" (id, "userId", "courseId", status) VALUES ($1, $2, $3, $4);',
      ['77777777-7777-4777-8777-777777774003', student2Id, course1Id, 'ACTIVE']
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

    adminToken = tokenService.signAuthToken({ id: adminId, email: 'admin.p14@tgl.local', role: Role.ADMIN });
    trainer1Token = tokenService.signAuthToken({ id: trainer1Id, email: 'trainer1.p14@tgl.local', role: Role.INSTRUCTOR });
    trainer2Token = tokenService.signAuthToken({ id: trainer2Id, email: 'trainer2.p14@tgl.local', role: Role.INSTRUCTOR });
    student1Token = tokenService.signAuthToken({ id: student1Id, email: 'student1.p14@tgl.local', role: Role.STUDENT });
    student2Token = tokenService.signAuthToken({ id: student2Id, email: 'student2.p14@tgl.local', role: Role.STUDENT });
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

  it('blocks certificate issuance when student only opens a course, or lacks assessment pass or required competency', async () => {
    // Merely opening/viewing the course lesson does NOT make student eligible
    await request(app)
      .get(`/api/v1/student/lessons/${lesson1Id}`)
      .set('Authorization', `Bearer ${student1Token}`);

    const elig0 = await request(app)
      .get(`/api/v1/certificates/courses/${course1Id}/eligibility`)
      .set('Authorization', `Bearer ${student1Token}`);
    expect(elig0.status).toBe(200);
    expect(elig0.body.data.eligibility.isEligible).toBe(false);
    expect(elig0.body.data.eligibility.completionPercentage).toBe(0);

    const claim0 = await request(app)
      .post(`/api/v1/certificates/courses/${course1Id}/claim`)
      .set('Authorization', `Bearer ${student1Token}`);
    expect(claim0.status).toBe(403);
    expect(claim0.body.error.code).toBe('CERTIFICATE_NOT_ELIGIBLE');

    // Complete lesson (100% completion), WITHOUT quiz or competency -> still blocked!
    await request(app)
      .post(`/api/v1/lessons/${lesson1Id}/complete`)
      .set('Authorization', `Bearer ${student1Token}`);

    const eligAfterLesson = await request(app)
      .get(`/api/v1/certificates/courses/${course1Id}/eligibility`)
      .set('Authorization', `Bearer ${student1Token}`);
    expect(eligAfterLesson.body.data.eligibility.completionPercentage).toBe(100);
    expect(eligAfterLesson.body.data.eligibility.isEligible).toBe(false);

    const claimNoQuiz = await request(app)
      .post(`/api/v1/certificates/courses/${course1Id}/claim`)
      .set('Authorization', `Bearer ${student1Token}`);
    expect(claimNoQuiz.status).toBe(403);

    // Pass quiz (100%) -> STILL blocked because certificateRequireCompetency=true & COMP-COMM not DEMONSTRATED!
    const startQuiz = await request(app)
      .post(`/api/v1/quizzes/${quiz1Id}/attempts`)
      .set('Authorization', `Bearer ${student1Token}`);
    const attemptId = startQuiz.body.data.attempt.id;
    const submitQuiz = await request(app)
      .post(`/api/v1/attempts/${attemptId}/submit`)
      .set('Authorization', `Bearer ${student1Token}`)
      .send({ answers: [{ questionId: q1Id, submittedAnswer: 'Bottom-Line Up Front' }] });
    expect(submitQuiz.status).toBe(200);
    expect(submitQuiz.body.data.percentage).toBe(100);

    // Ineligible Student 2 cannot even be issued by Admin
    const adminIneligibleIssue = await request(app)
      .post('/api/v1/certificates/issue')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ studentId: student2Id, targetType: 'COURSE', courseId: course1Id });
    expect(adminIneligibleIssue.status).toBe(403);

    // Passed quiz (100%) -> STILL blocked because certificateRequireCompetency=true & COMP-COMM not DEMONSTRATED!
    const eligBeforeComp = await request(app)
      .get(`/api/v1/certificates/courses/${course1Id}/eligibility`)
      .set('Authorization', `Bearer ${student1Token}`);
    expect(eligBeforeComp.body.data.eligibility.passedQuizzes).toBe(1);
    expect(eligBeforeComp.body.data.eligibility.isEligible).toBe(false);
    expect(eligBeforeComp.body.data.eligibility.reasons[0]).toContain('COMP-COMM');

    const claimBeforeComp = await request(app)
      .post(`/api/v1/certificates/courses/${course1Id}/claim`)
      .set('Authorization', `Bearer ${student1Token}`);
    expect(claimBeforeComp.status).toBe(403);
    expect(claimBeforeComp.body.error.code).toBe('CERTIFICATE_NOT_ELIGIBLE');
  });

  it('issues unique certificate for eligible learner, prevents duplicates, and enforces programme rules', async () => {
    // Ensure COMP-COMM is DEMONSTRATED via trainer evaluation (in case quiz score wasn't directly mapped to COMP-COMM quizId)
    await request(app)
      .post(`/api/v1/instructor/courses/${course1Id}/students/${student1Id}/competencies`)
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({
        competencyId: compCommId,
        achievedStatus: 'DEMONSTRATED',
        scorePercentage: 95,
        feedback: 'Demonstrated concise executive framing.',
      });

    const eligNow = await request(app)
      .get(`/api/v1/certificates/courses/${course1Id}/eligibility`)
      .set('Authorization', `Bearer ${student1Token}`);
    expect(eligNow.body.data.eligibility.isEligible).toBe(true);

    const claimRes = await request(app)
      .post(`/api/v1/certificates/courses/${course1Id}/claim`)
      .set('Authorization', `Bearer ${student1Token}`);
    expect(claimRes.status).toBe(201);

    const cert = claimRes.body.data.certificate;
    issuedCourseCertId = cert.id;
    issuedCourseCertNumber = cert.certificateNumber;
    issuedCourseVerifyCode = cert.verificationCode;

    expect(cert.certificateNumber).toMatch(/^TGL-\d{4}-[A-F0-9]+$/);
    expect(cert.verificationCode).toMatch(/^VRF-[A-F0-9]+$/);
    expect(cert.status).toBe('ISSUED');
    expect(cert.recipientName).toBe('Eligible Learner');
    expect(cert.courseTitle).toBe('Executive Communication Mastery');

    // Duplicate claim MUST be rejected with 409
    const dupClaim = await request(app)
      .post(`/api/v1/certificates/courses/${course1Id}/claim`)
      .set('Authorization', `Bearer ${student1Token}`);
    expect(dupClaim.status).toBe(409);
    expect(dupClaim.body.error.code).toBe('DUPLICATE_CERTIFICATE');

    // Manual admin issue for already-issued course MUST also reject with 409
    const dupManual = await request(app)
      .post('/api/v1/certificates/issue')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ studentId: student1Id, targetType: 'COURSE', courseId: course1Id });
    expect(dupManual.status).toBe(409);

    // Programme certificate blocked until Course 2 is also completed
    const progClaimBefore = await request(app)
      .post(`/api/v1/certificates/programmes/${programmeId}/claim`)
      .set('Authorization', `Bearer ${student1Token}`);
    expect(progClaimBefore.status).toBe(403);

    await request(app)
      .post(`/api/v1/lessons/${lesson2Id}/complete`)
      .set('Authorization', `Bearer ${student1Token}`);

    const progClaimAfter = await request(app)
      .post(`/api/v1/certificates/programmes/${programmeId}/claim`)
      .set('Authorization', `Bearer ${student1Token}`);
    expect(progClaimAfter.status).toBe(201);
    expect(progClaimAfter.body.data.certificate.targetType).toBe('PROGRAMME');
  });

  it('serves downloadable PDF to authorized owners only and protects PII in public verification', async () => {
    // Student 1 downloads own PDF
    const dlRes = await request(app)
      .get(`/api/v1/certificates/${issuedCourseCertId}/download`)
      .set('Authorization', `Bearer ${student1Token}`);
    expect(dlRes.status).toBe(200);
    expect(dlRes.headers['content-type']).toContain('application/pdf');
    const pdfText = Buffer.from(dlRes.body).toString('utf8');
    expect(pdfText.startsWith('%PDF-1.4')).toBe(true);
    expect(pdfText).toContain(issuedCourseCertNumber);
    expect(pdfText).toContain('Eligible Learner');

    // Unauthorized access checks
    const unauthMy = await request(app).get('/api/v1/certificates/my');
    expect(unauthMy.status).toBe(401);

    const studentListAdmin = await request(app)
      .get('/api/v1/certificates')
      .set('Authorization', `Bearer ${student1Token}`);
    expect(studentListAdmin.status).toBe(403);

    const peerDl = await request(app)
      .get(`/api/v1/certificates/${issuedCourseCertId}/download`)
      .set('Authorization', `Bearer ${student2Token}`);
    expect(peerDl.status).toBe(403);

    const unrelatedTrainerDl = await request(app)
      .get(`/api/v1/certificates/${issuedCourseCertId}/download`)
      .set('Authorization', `Bearer ${trainer2Token}`);
    expect(unrelatedTrainerDl.status).toBe(403);

    // Public verification endpoint returns credential data WITHOUT student PII
    const verifyRes = await request(app).get(`/api/v1/certificates/verify/${issuedCourseVerifyCode}`);
    expect(verifyRes.status).toBe(200);
    const ver = verifyRes.body.data.verification;
    expect(ver.valid).toBe(true);
    expect(ver.status).toBe('ISSUED');
    expect(ver.certificateNumber).toBe(issuedCourseCertNumber);
    expect(ver.recipientName).toBe('Eligible Learner');
    expect(ver.courseTitle).toBe('Executive Communication Mastery');

    const rawVerifyJson = JSON.stringify(verifyRes.body);
    expect(rawVerifyJson).not.toContain('student1.p14@tgl.local');
    expect(rawVerifyJson).not.toContain(student1Id);
    expect(rawVerifyJson).not.toContain('assessmentAverage');
    expect(rawVerifyJson).not.toContain('passwordHash');

    const missingVerify = await request(app).get('/api/v1/certificates/verify/VRF-DOESNOTEXIST');
    expect(missingVerify.status).toBe(404);
  });

  it('supports authorized revocation, blocks revoked self-reclaim, updates verification, and preserves audit trail', async () => {
    // Student and unrelated trainer CANNOT revoke
    const studRevoke = await request(app)
      .post(`/api/v1/certificates/${issuedCourseCertId}/revoke`)
      .set('Authorization', `Bearer ${student1Token}`)
      .send({ reason: 'Unauthorized attempt' });
    expect(studRevoke.status).toBe(403);

    const t2Revoke = await request(app)
      .post(`/api/v1/certificates/${issuedCourseCertId}/revoke`)
      .set('Authorization', `Bearer ${trainer2Token}`)
      .send({ reason: 'Unassigned instructor attempt' });
    expect(t2Revoke.status).toBe(403);

    // Assigned Trainer 1 revokes certificate cleanly
    const revokeRes = await request(app)
      .post(`/api/v1/certificates/${issuedCourseCertId}/revoke`)
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({ reason: 'Assessment integrity review required resubmission' });
    expect(revokeRes.status).toBe(200);
    expect(revokeRes.body.data.certificate.status).toBe('REVOKED');

    // Duplicate revocation rejected
    const dupRevoke = await request(app)
      .post(`/api/v1/certificates/${issuedCourseCertId}/revoke`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Duplicate revoke' });
    expect(dupRevoke.status).toBe(409);

    // Public verification reflects REVOKED immediately
    const verifyRevoked = await request(app).get(`/api/v1/certificates/verify/${issuedCourseCertNumber}`);
    expect(verifyRevoked.status).toBe(200);
    expect(verifyRevoked.body.data.verification.valid).toBe(false);
    expect(verifyRevoked.body.data.verification.status).toBe('REVOKED');
    expect(verifyRevoked.body.data.verification.revocationReason).toContain('integrity review');

    // Student cannot bypass revocation by self-reclaiming
    const reclaimRes = await request(app)
      .post(`/api/v1/certificates/courses/${course1Id}/claim`)
      .set('Authorization', `Bearer ${student1Token}`);
    expect(reclaimRes.status).toBe(403);
    expect(reclaimRes.body.error.code).toBe('CERTIFICATE_REVOKED');

    // Audit trail captures both ISSUED and REVOKED records for Admin/Course Trainer only
    const studentAudit = await request(app)
      .get(`/api/v1/certificates/${issuedCourseCertId}/audit`)
      .set('Authorization', `Bearer ${student1Token}`);
    expect(studentAudit.status).toBe(403);

    const adminAudit = await request(app)
      .get(`/api/v1/certificates/${issuedCourseCertId}/audit`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminAudit.status).toBe(200);
    const actions = adminAudit.body.data.auditLogs.map((l: any) => l.action);
    expect(actions).toContain('CERTIFICATE_ISSUED');
    expect(actions).toContain('CERTIFICATE_REVOKED');
  });
});
