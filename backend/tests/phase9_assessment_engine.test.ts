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

describe('Phase 9 Professional Assessment & Evaluation Engine E2E Suite', () => {
  let pglite: PGlite;
  let pgServer: ReturnType<typeof createServer>;
  let prismaClient: PrismaClient;

  let trainer1Id: string;
  let trainer2Id: string;
  let studentId: string;
  let programmeId: string;
  let courseId: string;
  let legacyQuizId: string;

  let trainer1Token: string;
  let trainer2Token: string;
  let studentToken: string;

  beforeAll(async () => {
    pglite = new PGlite();
    await pglite.waitReady;

    const migrationsDir = path.resolve(process.cwd(), 'prisma/migrations');
    const prePhase9Migrations = [
      '20261009183000_init',
      '20261201183000_phase1_stabilization_columns',
      '20261201190000_phase2_architecture_integrity',
      '20261205070000_phase5_organization_training_admin',
      '20261205080000_phase6_course_curriculum_management',
      '20261205090000_phase7_student_learning_experience',
      '20261205100000_phase8_trainer_workspace',
    ];
    for (const dir of prePhase9Migrations) {
      await pglite.exec(fs.readFileSync(path.join(migrationsDir, dir, 'migration.sql'), 'utf8'));
    }

    const passwordHash = bcrypt.hashSync('Password123!', 10);
    trainer1Id = '11111111-1111-4111-8111-111111119001';
    trainer2Id = '22222222-2222-4222-8222-222222229002';
    studentId = '33333333-3333-4333-8333-333333339003';
    programmeId = '44444444-4444-4444-8444-444444449001';
    courseId = '55555555-5555-4555-8555-555555559001';
    legacyQuizId = '66666666-6666-4666-8666-666666669001';

    await pglite.query(
      'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "trainerApprovalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [trainer1Id, 'Assessment Trainer', 'trainer1.p9@tgl.local', passwordHash, 'INSTRUCTOR', 'ACTIVE', 'APPROVED']
    );
    await pglite.query(
      'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "trainerApprovalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [trainer2Id, 'Other Trainer', 'trainer2.p9@tgl.local', passwordHash, 'INSTRUCTOR', 'ACTIVE', 'APPROVED']
    );
    await pglite.query(
      'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "trainerApprovalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [studentId, 'Exam Student', 'student.p9@tgl.local', passwordHash, 'STUDENT', 'ACTIVE', 'NONE']
    );
    await pglite.query(
      'INSERT INTO "Programme" (id, title, description, "programmeType", status, "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW());',
      [programmeId, 'Phase 9 Assessment Track', 'Certification track', 'ESDP', 'ACTIVE']
    );
    await pglite.query(
      'INSERT INTO "Course" (id, title, description, "programmeId", "instructorId", "publicationStatus", "approvalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [
        courseId,
        'Employability Assessment Mastery',
        'Assessment engine validation course',
        programmeId,
        trainer1Id,
        'PUBLISHED',
        'APPROVED',
      ]
    );
    await pglite.query(
      'INSERT INTO "Quiz" (id, "courseId", title, "timeLimitMinutes", "maxAttempts", "publicationStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, NOW());',
      [legacyQuizId, courseId, 'Legacy Seed Quiz', 20, 3, 'PUBLISHED']
    );
    await pglite.query(
      'INSERT INTO "Enrollment" (id, "userId", "courseId", status) VALUES ($1, $2, $3, $4);',
      ['77777777-7777-4777-8777-777777779001', studentId, courseId, 'ACTIVE']
    );

    // Apply Phase 9 migration cleanly
    const p9Sql = fs.readFileSync(
      path.join(migrationsDir, '20261205110000_phase9_assessment_engine', 'migration.sql'),
      'utf8'
    );
    await pglite.exec(p9Sql);
    await pglite.exec(p9Sql);

    // Apply any subsequent additive migrations so generated PrismaClient matches all columns
    const laterDirs = fs
      .readdirSync(migrationsDir, { withFileTypes: true })
      .filter((e) => e.isDirectory() && e.name > '20261205110000_phase9_assessment_engine')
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

    trainer1Token = tokenService.signAuthToken({
      id: trainer1Id,
      email: 'trainer1.p9@tgl.local',
      role: Role.INSTRUCTOR,
    });
    trainer2Token = tokenService.signAuthToken({
      id: trainer2Id,
      email: 'trainer2.p9@tgl.local',
      role: Role.INSTRUCTOR,
    });
    studentToken = tokenService.signAuthToken({
      id: studentId,
      email: 'student.p9@tgl.local',
      role: Role.STUDENT,
    });
  }, 60000);

  afterAll(async () => {
    if (prismaClient) await prismaClient.$disconnect();
    if (pgServer) await new Promise<void>((resolve) => pgServer.close(() => resolve()));
    if (pglite) await pglite.close();
  });

  it('preserves existing quizzes & supports multi-type Question Bank authoring + secure cross-quiz import', async () => {
    const legacy = await prismaClient.quiz.findUnique({ where: { id: legacyQuizId } });
    expect(legacy?.assessmentType).toBe('TIMED_QUIZ');
    expect(legacy?.resultsReleased).toBe(true);

    // Add MULTIPLE_SELECT, TRUE_FALSE, SHORT_ANSWER, LONG_ANSWER to legacyQuizId
    const q1Res = await request(app)
      .post(`/api/v1/quizzes/${legacyQuizId}/questions`)
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({
        questionText: 'Select all elements of the STAR framework.',
        questionType: 'MULTIPLE_SELECT',
        marks: 10,
        category: 'Interviewing',
        difficulty: 'BEGINNER',
        options: ['Situation', 'Task', 'Fiction', 'Result'],
        correctAnswers: ['Situation', 'Task', 'Result'],
        explanation: 'STAR stands for Situation, Task, Action, Result.',
      });
    expect(q1Res.status).toBe(201);
    const q1Id = q1Res.body.data.question.id as string;

    const q2Res = await request(app)
      .post(`/api/v1/quizzes/${legacyQuizId}/questions`)
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({
        questionText: 'Active listening involves interrupting with solutions immediately.',
        questionType: 'TRUE_FALSE',
        marks: 5,
        category: 'Communication',
        difficulty: 'BEGINNER',
        options: ['True', 'False'],
        correctAnswers: ['False'],
      });
    expect(q2Res.status).toBe(201);

    const q3Res = await request(app)
      .post(`/api/v1/quizzes/${legacyQuizId}/questions`)
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({
        questionText: 'Describe a workplace disagreement you resolved constructively.',
        questionType: 'LONG_ANSWER',
        marks: 15,
        category: 'Conflict Resolution',
        difficulty: 'ADVANCED',
      });
    expect(q3Res.status).toBe(201);
    const q3Id = q3Res.body.data.question.id as string;

    // Query Question Bank filtered by category
    const bankRes = await request(app)
      .get('/api/v1/instructor/question-bank?category=Interviewing')
      .set('Authorization', `Bearer ${trainer1Token}`);
    expect(bankRes.status).toBe(200);
    expect(bankRes.body.data.questions.some((q: any) => q.id === q1Id)).toBe(true);

    // Unauthorized Trainer 2 cannot view or import Trainer 1's question bank
    const peerBankRes = await request(app)
      .get(`/api/v1/instructor/question-bank?courseId=${courseId}`)
      .set('Authorization', `Bearer ${trainer2Token}`);
    expect(peerBankRes.status).toBe(403);

    // Create Final Examination importing q1Id & q3Id from bank
    const examRes = await request(app)
      .post(`/api/v1/courses/${courseId}/quizzes`)
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({
        title: 'Final Employability Examination',
        assessmentType: 'EXAMINATION',
        timeLimitMinutes: 45,
        maxAttempts: 2,
        passingPercentage: 60,
        randomizeQuestions: true,
        resultsReleased: false,
        publicationStatus: 'PUBLISHED',
      });
    expect(examRes.status).toBe(201);
    const examId = examRes.body.data.quiz.id as string;

    const importRes = await request(app)
      .post(`/api/v1/quizzes/${examId}/questions/import`)
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({ questionIds: [q1Id, q3Id] });
    expect(importRes.status).toBe(201);
    expect(importRes.body.data.importedCount).toBe(2);
  });

  it('enforces availability windows, strips pre-release answer keys, scores server-side, handles autosave & duplicates, and holds unreleased exam scores', async () => {
    // 1. Future availability window blocks student access
    const futureQuizRes = await request(app)
      .post(`/api/v1/courses/${courseId}/quizzes`)
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({
        title: 'Future Window Quiz',
        availableFrom: new Date(Date.now() + 3600 * 1000).toISOString(),
        availableUntil: new Date(Date.now() + 7200 * 1000).toISOString(),
        publicationStatus: 'PUBLISHED',
      });
    expect(futureQuizRes.status).toBe(201);
    const futureQuizId = futureQuizRes.body.data.quiz.id as string;

    const tooEarlyStart = await request(app)
      .post(`/api/v1/quizzes/${futureQuizId}/attempts`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(tooEarlyStart.status).toBe(403);
    expect(tooEarlyStart.body.error.code).toBe('ASSESSMENT_NOT_YET_OPEN');

    // 2. Closed deadline blocks student access
    const closedQuizRes = await request(app)
      .post(`/api/v1/courses/${courseId}/quizzes`)
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({
        title: 'Expired Window Quiz',
        availableFrom: new Date(Date.now() - 7200 * 1000).toISOString(),
        availableUntil: new Date(Date.now() - 3600 * 1000).toISOString(),
        publicationStatus: 'PUBLISHED',
      });
    expect(closedQuizRes.status).toBe(201);
    const closedQuizId = closedQuizRes.body.data.quiz.id as string;

    const tooLateStart = await request(app)
      .post(`/api/v1/quizzes/${closedQuizId}/attempts`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(tooLateStart.status).toBe(403);
    expect(tooLateStart.body.error.code).toBe('ASSESSMENT_CLOSED');

    // 3. Create Examination with resultsReleased = false + objective & long-form questions
    const examRes = await request(app)
      .post(`/api/v1/courses/${courseId}/quizzes`)
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({
        title: 'Midterm Assessment (Held Grades)',
        assessmentType: 'EXAMINATION',
        timeLimitMinutes: 30,
        maxAttempts: 2,
        resultsReleased: false,
        randomizeQuestions: true,
        questionDrawCount: 2,
        publicationStatus: 'PUBLISHED',
      });
    expect(examRes.status).toBe(201);
    const examId = examRes.body.data.quiz.id as string;

    const eq1 = await request(app)
      .post(`/api/v1/quizzes/${examId}/questions`)
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({
        questionText: '2 + 2 equals what?',
        questionType: 'MULTIPLE_CHOICE',
        marks: 10,
        options: ['3', '4', '5'],
        correctAnswers: ['4'],
        explanation: 'Basic arithmetic.',
      });
    const eq2 = await request(app)
      .post(`/api/v1/quizzes/${examId}/questions`)
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({
        questionText: 'Explain why clear communication reduces project defects.',
        questionType: 'LONG_ANSWER',
        marks: 20,
      });
    expect(eq1.status).toBe(201);
    expect(eq2.status).toBe(201);
    const eq1Id = eq1.body.data.question.id as string;
    const eq2Id = eq2.body.data.question.id as string;

    // Security check: student quiz view strips correctAnswers & explanation
    const studentQuizView = await request(app)
      .get(`/api/v1/quizzes/${examId}`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(studentQuizView.status).toBe(200);
    expect(studentQuizView.body.data.quiz.questions[0].correctAnswers).toBeUndefined();
    expect(studentQuizView.body.data.quiz.questions[0].explanation).toBeUndefined();

    // Start attempt & verify draft autosave + frozen randomized subset resume
    const startRes = await request(app)
      .post(`/api/v1/quizzes/${examId}/attempts`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(startRes.status).toBe(200);
    const attemptId = startRes.body.data.attempt.id as string;
    const assignedOrder = startRes.body.data.questions.map((q: any) => q.id);
    expect(assignedOrder).toHaveLength(2);

    const autosaveRes = await request(app)
      .put(`/api/v1/attempts/${attemptId}/answers`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ answers: [{ questionId: eq1Id, submittedAnswer: '4' }] });
    expect(autosaveRes.status).toBe(200);

    // Resuming restores exact draft answer and same frozen question order
    const resumeRes = await request(app)
      .post(`/api/v1/quizzes/${examId}/attempts`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(resumeRes.status).toBe(200);
    expect(resumeRes.body.data.attempt.id).toBe(attemptId);
    expect(resumeRes.body.data.attempt.answers[eq1Id]).toBe('4');
    expect(resumeRes.body.data.questions.map((q: any) => q.id)).toEqual(assignedOrder);

    // Submit with tampered client score -> server ignores client marks and holds unreleased score!
    const submitRes = await request(app)
      .post(`/api/v1/attempts/${attemptId}/submit`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        score: 999,
        percentage: 100,
        answers: [
          { questionId: eq2Id, submittedAnswer: 'Clear specs prevent rework and misunderstandings.', awardedMarks: 999 },
        ],
      });
    expect(submitRes.status).toBe(200);
    expect(submitRes.body.data.status).toBe('SUBMITTED');
    expect(submitRes.body.data.resultsReleased).toBe(false);
    expect(submitRes.body.data.score).toBeUndefined();

    // Duplicate submission is safe & still does not leak held score
    const dupSubmitRes = await request(app)
      .post(`/api/v1/attempts/${attemptId}/submit`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ answers: [] });
    expect(dupSubmitRes.status).toBe(200);
    expect(dupSubmitRes.body.data.resultsReleased).toBe(false);
    expect(dupSubmitRes.body.data.score).toBeUndefined();

    // Before trainer releases grades, student cannot inspect score or answer breakdown
    const studentViewBeforeRelease = await request(app)
      .get(`/api/v1/attempts/${attemptId}`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(studentViewBeforeRelease.status).toBe(200);
    expect(studentViewBeforeRelease.body.data.attempt.score).toBeNull();
    expect(studentViewBeforeRelease.body.data.attempt.results).toBeUndefined();

    const studentHistoryBeforeRelease = await request(app)
      .get(`/api/v1/quizzes/${examId}/attempts`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(studentHistoryBeforeRelease.status).toBe(200);
    expect(studentHistoryBeforeRelease.body.data.attempts[0].score).toBeNull();

    // Trainer grades LONG_ANSWER manually and releases results
    const trainerGradeRes = await request(app)
      .patch(`/api/v1/attempts/${attemptId}/grade`)
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({
        grades: [
          { questionId: eq2Id, awardedMarks: 18, feedback: 'Well articulated workplace example.' },
        ],
        overallFeedback: 'Great overall exam performance.',
      });
    expect(trainerGradeRes.status).toBe(200);
    expect(trainerGradeRes.body.data.attempt.score).toBe(28); // 10 auto + 18 manual = 28/30

    const releaseRes = await request(app)
      .post(`/api/v1/quizzes/${examId}/release-results`)
      .set('Authorization', `Bearer ${trainer1Token}`);
    expect(releaseRes.status).toBe(200);

    // Student now sees released score (28/30 = 93.3%), question feedback, and overall feedback
    const studentViewAfterRelease = await request(app)
      .get(`/api/v1/attempts/${attemptId}`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(studentViewAfterRelease.status).toBe(200);
    expect(studentViewAfterRelease.body.data.attempt.score).toBe(28);
    expect(studentViewAfterRelease.body.data.attempt.percentage).toBe(93.3);
    expect(studentViewAfterRelease.body.data.attempt.overallFeedback).toBe('Great overall exam performance.');

    // 4. Server-side Timeout Check (attempt #2 started 60 mins ago on a 30-min quiz)
    const start2Res = await request(app)
      .post(`/api/v1/quizzes/${examId}/attempts`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(start2Res.status).toBe(200);
    const attempt2Id = start2Res.body.data.attempt.id as string;

    await prismaClient.quizAttempt.update({
      where: { id: attempt2Id },
      data: { startedAt: new Date(Date.now() - 60 * 60 * 1000) },
    });

    const lateSubmit = await request(app)
      .post(`/api/v1/attempts/${attempt2Id}/submit`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ answers: [{ questionId: eq1Id, submittedAnswer: '4' }] });
    expect(lateSubmit.status).toBe(200);
    expect(lateSubmit.body.data.status).toBe('TIMED_OUT');
    expect(lateSubmit.body.data.isLate).toBe(true);
    expect(lateSubmit.body.data.score).toBe(0);
  });

  it('enforces assignment submission deadlines, resubmission controls, and submission history persistence', async () => {
    // 1. Expired deadline assignment rejects submission
    const expiredAssRes = await request(app)
      .post(`/api/v1/courses/${courseId}/assignments`)
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({
        title: 'Past Deadline Practical',
        instructions: 'Closed submission test.',
        dueDate: new Date(Date.now() - 3600 * 1000).toISOString(),
        assignmentCategory: 'PRACTICAL',
        status: 'PUBLISHED',
      });
    expect(expiredAssRes.status).toBe(201);
    const expiredId = expiredAssRes.body.data.assignment.id as string;

    const lateAssSub = await request(app)
      .post(`/api/v1/courses/${courseId}/assignments/${expiredId}/submit`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ submissionText: 'Late work' });
    expect(lateAssSub.status).toBe(403);
    expect(lateAssSub.body.error.code).toBe('SUBMISSION_DEADLINE_PASSED');

    // 2. Resubmission allowed records history, then disabling resubmission blocks re-submit
    const assRes = await request(app)
      .post(`/api/v1/courses/${courseId}/assignments`)
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({
        title: 'Drafting SOP Practical',
        instructions: 'Submit v1 and v2.',
        assignmentCategory: 'PRACTICAL',
        allowResubmission: true,
        status: 'PUBLISHED',
      });
    expect(assRes.status).toBe(201);
    const assId = assRes.body.data.assignment.id as string;

    const sub1 = await request(app)
      .post(`/api/v1/courses/${courseId}/assignments/${assId}/submit`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ submissionText: 'Draft version 1' });
    expect(sub1.status).toBe(201);

    const sub2 = await request(app)
      .post(`/api/v1/courses/${courseId}/assignments/${assId}/submit`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ submissionText: 'Improved version 2' });
    expect(sub2.status).toBe(201);
    expect(sub2.body.data.submission.resubmissionCount).toBe(1);

    const trainerSubs = await request(app)
      .get(`/api/v1/instructor/assignments/${assId}/submissions`)
      .set('Authorization', `Bearer ${trainer1Token}`);
    expect(trainerSubs.status).toBe(200);
    expect(trainerSubs.body.data.submissions[0].submissionHistory).toHaveLength(1);
    expect(trainerSubs.body.data.submissions[0].submissionHistory[0].submissionText).toBe('Draft version 1');

    // Disable resubmission -> third attempt blocked cleanly
    await request(app)
      .patch(`/api/v1/courses/${courseId}/assignments/${assId}`)
      .set('Authorization', `Bearer ${trainer1Token}`)
      .send({ allowResubmission: false });

    const sub3Blocked = await request(app)
      .post(`/api/v1/courses/${courseId}/assignments/${assId}/submit`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ submissionText: 'Version 3 blocked' });
    expect(sub3Blocked.status).toBe(403);
    expect(sub3Blocked.body.error.code).toBe('RESUBMISSION_NOT_ALLOWED');
  });
});
