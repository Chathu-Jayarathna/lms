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

describe('Phase 10 Employability Competency & Skills Development Engine E2E Suite', () => {
  let pglite: PGlite;
  let pgServer: ReturnType<typeof createServer>;
  let prismaClient: PrismaClient;

  let adminId: string;
  let trainer1Id: string;
  let trainer2Id: string;
  let studentId: string;
  let uninvolvedStudentId: string;
  let programmeId: string;
  let courseId: string;
  let moduleId: string;
  let lessonId: string;
  let quizId: string;
  let q1Id: string;
  let q2Id: string;

  let adminToken: string;
  let trainer1Token: string;
  let trainer2Token: string;
  let studentToken: string;

  let commCompId: string;
  let probCompId: string;
  let teamCompId: string;
  let rubricId: string;
  let criterionId: string;
  let assignmentId: string;
  let submissionId: string;

  beforeAll(async () => {
    pglite = new PGlite();
    await pglite.waitReady;

    const migrationsDir = path.resolve(process.cwd(), 'prisma/migrations');
    const prePhase10Migrations = [
      '20261009183000_init',
      '20261201183000_phase1_stabilization_columns',
      '20261201190000_phase2_architecture_integrity',
      '20261205070000_phase5_organization_training_admin',
      '20261205080000_phase6_course_curriculum_management',
      '20261205090000_phase7_student_learning_experience',
      '20261205100000_phase8_trainer_workspace',
      '20261205110000_phase9_assessment_engine',
    ];
    for (const dir of prePhase10Migrations) {
      await pglite.exec(fs.readFileSync(path.join(migrationsDir, dir, 'migration.sql'), 'utf8'));
    }

    const passwordHash = bcrypt.hashSync('Password123!', 10);
    adminId = '10000000-0000-4000-8000-000000000001';
    trainer1Id = '11111111-1111-4111-8111-111111110001';
    trainer2Id = '22222222-2222-4222-8222-222222220002';
    studentId = '33333333-3333-4333-8333-333333330003';
    uninvolvedStudentId = '33333333-3333-4333-8333-333333330099';
    programmeId = '44444444-4444-4444-8444-444444440001';
    courseId = '55555555-5555-4555-8555-555555550001';
    moduleId = '55555555-5555-4555-8555-555555550002';
    lessonId = '55555555-5555-4555-8555-555555550003';
    quizId = '66666666-6666-4666-8666-666666660001';
    q1Id = '66666666-6666-4666-8666-666666660101';
    q2Id = '66666666-6666-4666-8666-666666660102';

    await pglite.query(
      'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "trainerApprovalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [adminId, 'Phase 10 Admin', 'admin.p10@tgl.local', passwordHash, 'ADMIN', 'ACTIVE', 'NONE']
    );
    await pglite.query(
      'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "trainerApprovalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [trainer1Id, 'Lead Trainer', 'trainer1.p10@tgl.local', passwordHash, 'INSTRUCTOR', 'ACTIVE', 'APPROVED']
    );
    await pglite.query(
      'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "trainerApprovalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [trainer2Id, 'Other Trainer', 'trainer2.p10@tgl.local', passwordHash, 'INSTRUCTOR', 'ACTIVE', 'APPROVED']
    );
    await pglite.query(
      'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "trainerApprovalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [studentId, 'Competency Learner', 'student.p10@tgl.local', passwordHash, 'STUDENT', 'ACTIVE', 'NONE']
    );
    await pglite.query(
      'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "trainerApprovalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [uninvolvedStudentId, 'Unenrolled Student', 'outsider.p10@tgl.local', passwordHash, 'STUDENT', 'ACTIVE', 'NONE']
    );

    await pglite.query(
      'INSERT INTO "Programme" (id, title, description, "programmeType", status, "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW());',
      [programmeId, 'ESDP Employability Track', 'Core employability track', 'ESDP', 'ACTIVE']
    );
    await pglite.query(
      'INSERT INTO "Course" (id, title, description, "programmeId", "instructorId", "publicationStatus", "approvalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [
        courseId,
        'Workplace Communication & Problem Solving',
        'Pre-existing legacy course preserved across Phase 10 migration',
        programmeId,
        trainer1Id,
        'PUBLISHED',
        'APPROVED',
      ]
    );
    await pglite.query(
      'INSERT INTO "Module" (id, "courseId", title, ordering, "updatedAt") VALUES ($1, $2, $3, $4, NOW());',
      [moduleId, courseId, 'Module 1: Workplace Foundations', 1]
    );
    await pglite.query(
      'INSERT INTO "Lesson" (id, "moduleId", title, "contentType", "contentRef", ordering, "publicationStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [lessonId, moduleId, 'Lesson 1: Effective Briefings', 'ARTICLE', 'Structured briefing guide', 1, 'PUBLISHED']
    );
    await pglite.query(
      'INSERT INTO "Enrollment" (id, "userId", "courseId", status, "completedAt") VALUES ($1, $2, $3, $4, NOW());',
      ['77777777-7777-4777-8777-777777770001', studentId, courseId, 'COMPLETED']
    );
    await pglite.query(
      'INSERT INTO "LessonProgress" (id, "userId", "lessonId", "isCompleted", "completedAt", "updatedAt") VALUES ($1, $2, $3, true, NOW(), NOW());',
      ['77777777-7777-4777-8777-777777770002', studentId, lessonId]
    );

    // Seed published quiz with 2 MCQs (total 2 marks -> answering 1 right = 50% = DEVELOPING)
    await pglite.query(
      'INSERT INTO "Quiz" (id, "courseId", title, "timeLimitMinutes", "maxAttempts", "passingPercentage", "publicationStatus", "resultsReleased", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, true, NOW());',
      [quizId, courseId, 'Stakeholder Communication Diagnostic', 20, 3, 75, 'PUBLISHED']
    );
    await pglite.query(
      'INSERT INTO "Question" (id, "quizId", "questionText", "questionType", marks, "answerConfig", ordering, "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [
        q1Id,
        quizId,
        'What is key in executive summaries?',
        'MULTIPLE_CHOICE',
        1,
        JSON.stringify({
          options: ['Actionable clarity', 'Unstructured filler'],
          correctAnswers: ['Actionable clarity'],
        }),
        1,
      ]
    );
    await pglite.query(
      'INSERT INTO "Question" (id, "quizId", "questionText", "questionType", marks, "answerConfig", ordering, "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [
        q2Id,
        quizId,
        'When handling client escalations, first step?',
        'MULTIPLE_CHOICE',
        1,
        JSON.stringify({
          options: ['Active listening & root-cause verification', 'Immediate deflection'],
          correctAnswers: ['Active listening & root-cause verification'],
        }),
        2,
      ]
    );

    // Apply Phase 10 migration TWICE to verify idempotency and existing record preservation
    const p10Sql = fs.readFileSync(
      path.join(migrationsDir, '20261205120000_phase10_competency_engine', 'migration.sql'),
      'utf8'
    );
    await pglite.exec(p10Sql);
    await pglite.exec(p10Sql);

    const laterDirs = fs
      .readdirSync(migrationsDir, { withFileTypes: true })
      .filter((e) => e.isDirectory() && e.name > '20261205120000_phase10_competency_engine')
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

    adminToken = tokenService.signAuthToken({
      id: adminId,
      email: 'admin.p10@tgl.local',
      role: Role.ADMIN,
    });
    trainer1Token = tokenService.signAuthToken({
      id: trainer1Id,
      email: 'trainer1.p10@tgl.local',
      role: Role.INSTRUCTOR,
    });
    trainer2Token = tokenService.signAuthToken({
      id: trainer2Id,
      email: 'trainer2.p10@tgl.local',
      role: Role.INSTRUCTOR,
    });
    studentToken = tokenService.signAuthToken({
      id: studentId,
      email: 'student.p10@tgl.local',
      role: Role.STUDENT,
    });
  }, 30000);

  afterAll(async () => {
    pgState.client = null;
    if (prismaClient) await prismaClient.$disconnect();
    if (pgServer) {
      await new Promise<void>((resolve) => pgServer.close(() => resolve()));
    }
    if (pglite) await pglite.close();
  });

  it('preserves existing LMS data, seeds all 10 employability competencies, and allows Admin to extend framework', async () => {
    const listRes = await request(app)
      .get('/api/v1/competencies')
      .set('Authorization', `Bearer ${studentToken}`);

    expect(listRes.status).toBe(200);
    const comps = listRes.body.data.competencies as Array<{ id: string; code: string; name: string }>;
    expect(comps.length).toBe(10);

    const comm = comps.find((c) => c.code === 'COMP-COMM');
    const prob = comps.find((c) => c.code === 'COMP-PROB');
    const team = comps.find((c) => c.code === 'COMP-TEAM');
    expect(comm).toBeDefined();
    expect(prob).toBeDefined();
    expect(team).toBeDefined();

    commCompId = comm!.id;
    probCompId = prob!.id;
    teamCompId = team!.id;

    // Admin adds a custom organizational competency
    const createRes = await request(app)
      .post('/api/v1/admin/competencies')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        code: 'COMP-ETHICS',
        name: 'Workplace Integrity',
        description: 'Demonstrates ethical judgment, confidentiality, and accountability in workplace tasks.',
        learningOutcomes: ['Apply ethical frameworks to workplace dilemmas'],
        observableBehaviors: ['Protects sensitive stakeholder data and owns commitments'],
        assessmentCriteria: 'Achieve >=75% on compliance scenario or trainer observation.',
        evidenceRequirements: 'Graded ethics case assignment or trainer sign-off.',
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data.competency.code).toBe('COMP-ETHICS');
  });

  it('allows Admin/Trainer competency mapping with strict ownership enforcement', async () => {
    // Admin maps COMP-COMM to Programme
    const progMapRes = await request(app)
      .post('/api/v1/competencies/mappings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ competencyId: commCompId, programmeId });
    expect(progMapRes.status).toBe(201);

    // Trainer cannot map Programme-level competencies
    const forbiddenProgRes = await request(app)
      .post('/api/v1/competencies/mappings')
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({ competencyId: probCompId, programmeId });
    expect(forbiddenProgRes.status).toBe(403);

    // Unrelated Trainer 2 cannot map Course or Quiz belonging to Trainer 1
    const crossCourseRes = await request(app)
      .post('/api/v1/competencies/mappings')
      .set('Authorization', `Bearer ${trainer2Token}`)
      .send({ competencyId: teamCompId, courseId });
    expect(crossCourseRes.status).toBe(403);

    // Trainer 1 maps Course, Module, Lesson, and Quiz
    const courseMap = await request(app)
      .post('/api/v1/competencies/mappings')
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({ competencyId: teamCompId, courseId });
    expect(courseMap.status).toBe(201);

    const quizMap = await request(app)
      .post('/api/v1/competencies/mappings')
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({ competencyId: commCompId, quizId });
    expect(quizMap.status).toBe(201);

    // Trainer 1 creates a Rubric & Practical Assignment and maps Rubric Criterion + Assignment to COMP-PROB
    const rubricRes = await request(app)
      .post(`/api/v1/courses/${courseId}/rubrics`)
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({
        title: 'Root-Cause Problem Solving Rubric',
        criteria: [
          { title: 'Root-Cause Analysis Depth', maxPoints: 50 },
          { title: 'Actionable Mitigation Plan', maxPoints: 50 },
        ],
      });
    expect(rubricRes.status).toBe(201);
    rubricId = rubricRes.body.data.rubric.id;
    criterionId = rubricRes.body.data.rubric.criteria[0].id;

    const critMap = await request(app)
      .post('/api/v1/competencies/mappings')
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({ competencyId: probCompId, rubricCriterionId: criterionId });
    expect(critMap.status).toBe(201);

    const assRes = await request(app)
      .post(`/api/v1/courses/${courseId}/assignments`)
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({
        title: 'Incident Root-Cause Practical Brief',
        instructions: 'Analyze the operational bottleneck and propose 3 measurable fixes.',
        rubricId,
        maxScore: 100,
        status: 'PUBLISHED',
      });
    expect(assRes.status).toBe(201);
    assignmentId = assRes.body.data.assignment.id;

    const assMap = await request(app)
      .post('/api/v1/competencies/mappings')
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({ competencyId: probCompId, assignmentId });
    expect(assMap.status).toBe(201);
  });

  it('CRITICAL RULE: does NOT mark competency DEMONSTRATED when course progress is 100% completed without verified evidence', async () => {
    const profileRes = await request(app)
      .get('/api/v1/student/competencies')
      .set('Authorization', `Bearer ${studentToken}`);

    expect(profileRes.status).toBe(200);
    const body = profileRes.body.data;
    expect(body.summary.demonstratedCount).toBe(0);
    expect(body.summary.developingCount).toBe(0);
    expect(body.strengths.length).toBe(0);

    const teamEntry = body.profiles.find((p: any) => p.competency.id === teamCompId);
    const commEntry = body.profiles.find((p: any) => p.competency.id === commCompId);
    expect(teamEntry.status).toBe('NOT_YET_DEMONSTRATED');
    expect(commEntry.status).toBe('NOT_YET_DEMONSTRATED');
  });

  it('elevates competencies step-by-step through quiz attempts, student portfolio artifacts, rubric grading, and trainer evaluation', async () => {
    // Stage 1: Student takes mapped quiz and scores 50% (1/2) -> DEVELOPING
    const startRes = await request(app)
      .post(`/api/v1/quizzes/${quizId}/attempts`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect([200, 201]).toContain(startRes.status);
    const attemptId = startRes.body.data.attempt.id;

    const submitQuizRes = await request(app)
      .post(`/api/v1/attempts/${attemptId}/submit`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        answers: [
          { questionId: q1Id, submittedAnswer: 'Actionable clarity' },
          { questionId: q2Id, submittedAnswer: 'Immediate deflection' },
        ],
      });
    expect(submitQuizRes.status).toBe(200);
    expect(submitQuizRes.body.data.percentage).toBe(50);

    // Verify COMP-COMM is now DEVELOPING (not DEMONSTRATED)
    const afterQuizRes = await request(app)
      .get('/api/v1/student/competencies')
      .set('Authorization', `Bearer ${studentToken}`);
    const commAfterQuiz = afterQuizRes.body.data.profiles.find(
      (p: any) => p.competency.id === commCompId
    );
    expect(commAfterQuiz.status).toBe('DEVELOPING');
    expect(commAfterQuiz.proficiencyScore).toBe(50);

    // Stage 2: Student submits self-reported portfolio evidence for COMP-TEAM -> stays DEVELOPING
    const portRes = await request(app)
      .post(`/api/v1/student/competencies/${teamCompId}/evidence`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        title: 'Sprint Retrospective Peer Summary',
        courseId,
        artifactUrl: 'https://example.local/retro-notes',
        reflection: 'Coordinated retrospective action items across 4 cross-functional team peers.',
      });
    expect(portRes.status).toBe(201);
    expect(portRes.body.data.profile.status).toBe('DEVELOPING');

    // Stage 3: Student submits mapped assignment & Trainer 1 grades rubric criterion 44/50 (88%) -> COMP-PROB becomes DEMONSTRATED
    const submitAssRes = await request(app)
      .post(`/api/v1/student/assignments/${assignmentId}/submit`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        submissionText: 'Identified database queue contention and designed three actionable fixes.',
      });
    expect(submitAssRes.status).toBe(201);
    submissionId = submitAssRes.body.data.submission.id;

    const gradeAssRes = await request(app)
      .patch(`/api/v1/instructor/submissions/${submissionId}/grade`)
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({
        rubricScores: [
          { criterionId, pointsAwarded: 44, comment: 'Strong root-cause isolation.' },
        ],
        score: 88,
        feedback: 'Clear analytical decomposition and prioritized mitigation steps.',
      });
    expect(gradeAssRes.status).toBe(200);

    // Verify COMP-PROB is now DEMONSTRATED (strength!)
    const afterAssRes = await request(app)
      .get('/api/v1/student/competencies')
      .set('Authorization', `Bearer ${studentToken}`);
    const probAfterAss = afterAssRes.body.data.profiles.find(
      (p: any) => p.competency.id === probCompId
    );
    expect(probAfterAss.status).toBe('DEMONSTRATED');
    expect(probAfterAss.proficiencyScore).toBeGreaterThanOrEqual(75);
    expect(afterAssRes.body.data.strengths.some((s: any) => s.competency.id === probCompId)).toBe(true);

    // Stage 4: Trainer 1 records formal evaluation upgrading COMP-COMM to DEMONSTRATED (92%)
    // First check negative authorization checks
    const crossEvalRes = await request(app)
      .post(`/api/v1/instructor/courses/${courseId}/students/${studentId}/competencies`)
      .set('Authorization', `Bearer ${trainer2Token}`)
      .send({
        competencyId: commCompId,
        achievedStatus: 'DEMONSTRATED',
        scorePercentage: 92,
        feedback: 'Unauthorized trainer evaluation attempt.',
      });
    expect(crossEvalRes.status).toBe(403);

    const unenrolledEvalRes = await request(app)
      .post(`/api/v1/instructor/courses/${courseId}/students/${uninvolvedStudentId}/competencies`)
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({
        competencyId: commCompId,
        achievedStatus: 'DEMONSTRATED',
        scorePercentage: 90,
        feedback: 'Student is not enrolled in this course.',
      });
    expect(unenrolledEvalRes.status).toBe(404);

    // Valid trainer evaluation
    const evalRes = await request(app)
      .post(`/api/v1/instructor/courses/${courseId}/students/${studentId}/competencies`)
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({
        competencyId: commCompId,
        achievedStatus: 'DEMONSTRATED',
        scorePercentage: 92,
        rubricLevel: 'Exemplary',
        feedback: 'Delivered clear stakeholder presentation and incorporated feedback effectively.',
      });
    expect(evalRes.status).toBe(201);
    expect(evalRes.body.data.profile.status).toBe('DEMONSTRATED');

    // Trainer inspects student's course competency profile
    const trainerInspectRes = await request(app)
      .get(`/api/v1/instructor/courses/${courseId}/students/${studentId}/competencies`)
      .set('Authorization', `Bearer ${trainer1Token}`);
    expect(trainerInspectRes.status).toBe(200);
    expect(trainerInspectRes.body.data.summary.demonstratedCount).toBe(2);
    expect(trainerInspectRes.body.data.summary.developingCount).toBe(1);
    expect(trainerInspectRes.body.data.evidences.length).toBeGreaterThanOrEqual(4);
  });

  it('aggregates organization-level competency attainment and CSV export for Admins', async () => {
    const jsonReport = await request(app)
      .get(`/api/v1/admin/competencies/report?programmeId=${programmeId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(jsonReport.status).toBe(200);
    const data = jsonReport.body.data;
    expect(data.summary.totalActiveCompetencies).toBe(11);
    expect(data.summary.evaluatedStudentsCount).toBe(1);
    expect(data.summary.totalDemonstratedAssertions).toBe(2);
    expect(data.summary.totalDevelopingAssertions).toBe(1);

    const probRow = data.competencyBreakdown.find((r: any) => r.code === 'COMP-PROB');
    expect(probRow.demonstratedCount).toBe(1);
    expect(probRow.attainmentRate).toBe(100);

    const teamRow = data.competencyBreakdown.find((r: any) => r.code === 'COMP-TEAM');
    expect(teamRow.developingCount).toBe(1);
    expect(teamRow.demonstratedCount).toBe(0);

    const csvRes = await request(app)
      .get(`/api/v1/admin/competencies/report?programmeId=${programmeId}&format=csv`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.text).toContain('COMP-PROB');
    expect(csvRes.text).toContain('Problem-Solving');
  });
});
