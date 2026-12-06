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

describe('Phase 11 Personalized Learning Path & Recommendation Engine E2E Suite', () => {
  let pglite: PGlite;
  let pgServer: ReturnType<typeof createServer>;
  let prismaClient: PrismaClient;

  let trainerId: string;
  let studentId: string;
  let programmeId: string;

  let courseAId: string; // Active enrollment (1/2 lessons done)
  let coursePrivateId: string; // PRIVATE visibility
  let courseAdminOnlyId: string; // ADMIN_ONLY enrollmentMode
  let courseCohortId: string; // COHORT_RESTRICTED without membership
  let courseExpiredId: string; // Expired deadline
  let coursePrereqBlockedId: string; // Requires Course A completion
  let courseOpenTargetId: string; // Accessible + mapped to DEVELOPING COMP-COMM

  let moduleAId: string;
  let lesson1Id: string;
  let lesson2Id: string;
  let quizAId: string;
  let q1Id: string;
  let q2Id: string;
  let pathId: string;
  let compCommId: string;

  let trainerToken: string;
  let studentToken: string;
  let createdGoalId: string;

  beforeAll(async () => {
    pglite = new PGlite();
    await pglite.waitReady;

    const migrationsDir = path.resolve(process.cwd(), 'prisma/migrations');
    const prePhase11Migrations = [
      '20261009183000_init',
      '20261201183000_phase1_stabilization_columns',
      '20261201190000_phase2_architecture_integrity',
      '20261205070000_phase5_organization_training_admin',
      '20261205080000_phase6_course_curriculum_management',
      '20261205090000_phase7_student_learning_experience',
      '20261205100000_phase8_trainer_workspace',
      '20261205110000_phase9_assessment_engine',
      '20261205120000_phase10_competency_engine',
    ];
    for (const dir of prePhase11Migrations) {
      await pglite.exec(fs.readFileSync(path.join(migrationsDir, dir, 'migration.sql'), 'utf8'));
    }

    const passwordHash = bcrypt.hashSync('Password123!', 10);
    trainerId = '11111111-1111-4111-8111-111111111001';
    studentId = '33333333-3333-4333-8333-333333331003';
    programmeId = '44444444-4444-4444-8444-444444441001';

    courseAId = '55555555-5555-4555-8555-555555551001';
    coursePrivateId = '55555555-5555-4555-8555-555555551002';
    courseAdminOnlyId = '55555555-5555-4555-8555-555555551003';
    courseCohortId = '55555555-5555-4555-8555-555555551004';
    courseExpiredId = '55555555-5555-4555-8555-555555551005';
    coursePrereqBlockedId = '55555555-5555-4555-8555-555555551006';
    courseOpenTargetId = '55555555-5555-4555-8555-555555551007';

    moduleAId = '55555555-5555-4555-8555-555555552001';
    lesson1Id = '55555555-5555-4555-8555-555555552002';
    lesson2Id = '55555555-5555-4555-8555-555555552003';
    quizAId = '66666666-6666-4666-8666-666666661001';
    q1Id = '66666666-6666-4666-8666-666666661101';
    q2Id = '66666666-6666-4666-8666-666666661102';
    pathId = '88888888-8888-4888-8888-888888881001';

    await pglite.query(
      'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "trainerApprovalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [trainerId, 'Path Trainer', 'trainer.p11@tgl.local', passwordHash, 'INSTRUCTOR', 'ACTIVE', 'APPROVED']
    );
    await pglite.query(
      'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "trainerApprovalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [studentId, 'Path Learner', 'student.p11@tgl.local', passwordHash, 'STUDENT', 'ACTIVE', 'NONE']
    );
    await pglite.query(
      'INSERT INTO "Programme" (id, title, description, "programmeType", status, "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW());',
      [programmeId, 'Career Acceleration Stream', 'Employability track', 'ESDP', 'ACTIVE']
    );

    const insertCourse = async (
      id: string,
      title: string,
      visibility: string,
      enrollmentMode: string,
      deadline: string | null = null,
      difficulty = 'BEGINNER'
    ) => {
      await pglite.query(
        'INSERT INTO "Course" (id, title, description, "programmeId", "instructorId", "publicationStatus", "approvalStatus", visibility, "enrollmentMode", "enrollmentDeadline", "difficultyLevel", "learningObjectives", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, $8::"CourseVisibility", $9::"EnrollmentMode", $10, $11::"DifficultyLevel", $12, NOW());',
        [
          id,
          title,
          `${title} curriculum overview`,
          programmeId,
          trainerId,
          'PUBLISHED',
          'APPROVED',
          visibility,
          enrollmentMode,
          deadline,
          difficulty,
          ['Apply workplace principles effectively'],
        ]
      );
    };

    await insertCourse(courseAId, 'Foundational Business Writing', 'PUBLIC', 'SELF_ENROLL', null, 'BEGINNER');
    await insertCourse(coursePrivateId, 'Hidden Executive Cohort', 'PRIVATE', 'SELF_ENROLL', null, 'BEGINNER');
    await insertCourse(courseAdminOnlyId, 'Admin Assigned Induction', 'PUBLIC', 'ADMIN_ONLY', null, 'BEGINNER');
    await insertCourse(courseCohortId, 'Closed Cohort Practicum', 'PUBLIC', 'COHORT_RESTRICTED', null, 'BEGINNER');
    await insertCourse(courseExpiredId, 'Past Intake Workshop', 'PUBLIC', 'SELF_ENROLL', '2020-01-01T00:00:00.000Z', 'BEGINNER');
    await insertCourse(coursePrereqBlockedId, 'Advanced Executive Briefings', 'PUBLIC', 'SELF_ENROLL', null, 'INTERMEDIATE');
    await insertCourse(courseOpenTargetId, 'Stakeholder Communication Lab', 'PUBLIC', 'SELF_ENROLL', null, 'INTERMEDIATE');

    // Modules & 2 Lessons inside Course A (Lesson 1 completed, Lesson 2 pending)
    await pglite.query(
      'INSERT INTO "Module" (id, "courseId", title, ordering, "updatedAt") VALUES ($1, $2, $3, $4, NOW());',
      [moduleAId, courseAId, 'Module 1: Clarity Essentials', 1]
    );
    await pglite.query(
      'INSERT INTO "Lesson" (id, "moduleId", title, "contentType", "contentRef", ordering, "publicationStatus", "learningObjectives", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW());',
      [lesson1Id, moduleAId, 'Lesson 1: Subject Lines', 'ARTICLE', 'Subject line basics', 1, 'PUBLISHED', ['Draft crisp subject lines']]
    );
    await pglite.query(
      'INSERT INTO "Lesson" (id, "moduleId", title, "contentType", "contentRef", ordering, "publicationStatus", "learningObjectives", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW());',
      [lesson2Id, moduleAId, 'Lesson 2: Action Summaries', 'ARTICLE', 'Actionable recommendation summaries', 2, 'PUBLISHED', ['Write executive action summaries']]
    );

    await pglite.query(
      'INSERT INTO "Enrollment" (id, "userId", "courseId", status, "lastAccessedAt") VALUES ($1, $2, $3, $4, NOW());',
      ['77777777-7777-4777-8777-777777771001', studentId, courseAId, 'ACTIVE']
    );
    await pglite.query(
      'INSERT INTO "LessonProgress" (id, "userId", "lessonId", "isCompleted", "completedAt", "updatedAt") VALUES ($1, $2, $3, true, NOW(), NOW());',
      ['77777777-7777-4777-8777-777777771002', studentId, lesson1Id]
    );
    await pglite.query(
      'INSERT INTO "LessonBookmark" (id, "userId", "lessonId", "courseId", note) VALUES ($1, $2, $3, $4, $5);',
      ['77777777-7777-4777-8777-777777771003', studentId, lesson1Id, courseAId, 'Review subject-line formula before retake']
    );

    // Quiz inside Course A mapped to COMP-COMM
    await pglite.query(
      'INSERT INTO "Quiz" (id, "courseId", title, "timeLimitMinutes", "maxAttempts", "passingPercentage", "publicationStatus", "resultsReleased", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, true, NOW());',
      [quizAId, courseAId, 'Business Writing Check', 20, 3, 75, 'PUBLISHED']
    );
    await pglite.query(
      'INSERT INTO "Question" (id, "quizId", "questionText", "questionType", marks, "answerConfig", ordering, "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [
        q1Id,
        quizAId,
        'Best subject line approach?',
        'MULTIPLE_CHOICE',
        1,
        JSON.stringify({ options: ['Specific action', 'Blank'], correctAnswers: ['Specific action'] }),
        1,
      ]
    );
    await pglite.query(
      'INSERT INTO "Question" (id, "quizId", "questionText", "questionType", marks, "answerConfig", ordering, "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [
        q2Id,
        quizAId,
        'Where should the primary CTA sit?',
        'MULTIPLE_CHOICE',
        1,
        JSON.stringify({ options: ['Top summary', 'Hidden footnote'], correctAnswers: ['Top summary'] }),
        2,
      ]
    );

    // Assignment with trainer feedback (< 70%)
    const assId = '77777777-7777-4777-8777-777777771010';
    await pglite.query(
      'INSERT INTO "Assignment" (id, "courseId", "createdById", title, instructions, "maxScore", status, "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7::"AssignmentStatus", NOW());',
      [assId, courseAId, trainerId, 'Executive Memo Draft', 'Draft a concise memo.', 100, 'PUBLISHED']
    );
    await pglite.query(
      'INSERT INTO "AssignmentSubmission" (id, "assignmentId", "studentId", "submissionText", status, score, feedback, "gradedById", "gradedAt", "updatedAt") VALUES ($1, $2, $3, $4, $5::"SubmissionStatus", $6, $7, $8, NOW(), NOW());',
      [
        '77777777-7777-4777-8777-777777771011',
        assId,
        studentId,
        'Initial memo draft.',
        'GRADED',
        60,
        'Add measurable target outcomes in the opening paragraph.',
        trainerId,
      ]
    );

    // Map Course G + Quiz A to COMP-COMM
    const commRows = await pglite.query('SELECT id FROM "Competency" WHERE code = $1;', ['COMP-COMM']);
    compCommId = (commRows.rows[0] as { id: string }).id;
    await pglite.query(
      'INSERT INTO "CompetencyMapping" (id, "competencyId", "quizId") VALUES ($1, $2, $3);',
      ['88888888-8888-4888-8888-888888882001', compCommId, quizAId]
    );
    await pglite.query(
      'INSERT INTO "CompetencyMapping" (id, "competencyId", "courseId") VALUES ($1, $2, $3);',
      ['88888888-8888-4888-8888-888888882002', compCommId, courseOpenTargetId]
    );

    // Learning Path: Step 1 = Course A -> Step 2 = Course PrereqBlocked
    await pglite.query(
      'INSERT INTO "LearningPath" (id, "programmeId", title, description, "difficultyLevel", status, "updatedAt") VALUES ($1, $2, $3, $4, $5::"DifficultyLevel", $6::"PublicationStatus", NOW());',
      [pathId, programmeId, 'Executive Communication Track', 'Sequential writing mastery track', 'INTERMEDIATE', 'PUBLISHED']
    );
    await pglite.query(
      'INSERT INTO "LearningPathCourse" (id, "learningPathId", "courseId", "stepOrder", "isRequired") VALUES ($1, $2, $3, $4, true);',
      ['88888888-8888-4888-8888-888888883001', pathId, courseAId, 1]
    );
    await pglite.query(
      'INSERT INTO "LearningPathCourse" (id, "learningPathId", "courseId", "stepOrder", "isRequired") VALUES ($1, $2, $3, $4, true);',
      ['88888888-8888-4888-8888-888888883002', pathId, coursePrereqBlockedId, 2]
    );

    // Apply Phase 11 migration TWICE to prove idempotency & existing record preservation
    const p11Sql = fs.readFileSync(
      path.join(migrationsDir, '20261205130000_phase11_personalization_engine', 'migration.sql'),
      'utf8'
    );
    await pglite.exec(p11Sql);
    await pglite.exec(p11Sql);

    const laterDirs = fs
      .readdirSync(migrationsDir, { withFileTypes: true })
      .filter((e) => e.isDirectory() && e.name > '20261205130000_phase11_personalization_engine')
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

    trainerToken = tokenService.signAuthToken({
      id: trainerId,
      email: 'trainer.p11@tgl.local',
      role: Role.INSTRUCTOR,
    });
    studentToken = tokenService.signAuthToken({
      id: studentId,
      email: 'student.p11@tgl.local',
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

  it('configures structured prerequisites and blocks enrollment until prerequisite is completed', async () => {
    const addPrereqRes = await request(app)
      .post(`/api/v1/courses/${coursePrereqBlockedId}/prerequisites`)
      .set('Authorization', `Bearer ${trainerToken}`)
      .send({ prerequisiteCourseId: courseAId, isMandatory: true });
    expect(addPrereqRes.status).toBe(201);

    // Self-enroll attempt into CoursePrereqBlocked before finishing Course A fails with 403 PREREQUISITE_NOT_MET
    const blockedEnrollRes = await request(app)
      .post(`/api/v1/courses/${coursePrereqBlockedId}/enroll`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(blockedEnrollRes.status).toBe(403);
    expect(blockedEnrollRes.body.error.code).toBe('PREREQUISITE_NOT_MET');
  });

  it('computes honest rules-based next lessons, gaps, revision items, learning path states, and filters out inaccessible/blocked courses', async () => {
    // Student submits quiz A with 50% score -> generates COMP-COMM DEVELOPING + knowledge gap + revision item
    const startRes = await request(app)
      .post(`/api/v1/quizzes/${quizAId}/attempts`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect([200, 201]).toContain(startRes.status);
    const attemptId = startRes.body.data.attempt.id;

    const subQuizRes = await request(app)
      .post(`/api/v1/attempts/${attemptId}/submit`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        answers: [
          { questionId: q1Id, submittedAnswer: 'Specific action' },
          { questionId: q2Id, submittedAnswer: 'Hidden footnote' },
        ],
      });
    expect(subQuizRes.status).toBe(200);
    expect(subQuizRes.body.data.percentage).toBe(50);

    const recRes = await request(app)
      .get('/api/v1/student/recommendations')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(recRes.status).toBe(200);

    const data = recRes.body.data;

    // 1. Recommended Next Lesson points to Lesson 2 with real completion & gap explanation
    expect(data.recommendedNextLessons.length).toBeGreaterThanOrEqual(1);
    expect(data.recommendedNextLessons[0].lessonId).toBe(lesson2Id);
    expect(data.recommendedNextLessons[0].why).toContain('1/2 lessons completed');

    // 2. Recommended Courses strictly EXCLUDES Private, AdminOnly, CohortRestricted, Expired, and PrereqBlocked courses
    const recommendedIds = data.recommendedCourses.map((c: any) => c.courseId);
    expect(recommendedIds).not.toContain(coursePrivateId);
    expect(recommendedIds).not.toContain(courseAdminOnlyId);
    expect(recommendedIds).not.toContain(courseCohortId);
    expect(recommendedIds).not.toContain(courseExpiredId);
    expect(recommendedIds).not.toContain(coursePrereqBlockedId);
    expect(recommendedIds).toContain(courseOpenTargetId);

    const openCourseRec = data.recommendedCourses.find((c: any) => c.courseId === courseOpenTargetId);
    expect(openCourseRec.why).toContain('Communication');

    // 3. Personalized Learning Path shows Step 1 IN_PROGRESS and Step 2 LOCKED_PREREQUISITE
    const path = data.personalizedLearningPaths.find((p: any) => p.id === pathId);
    expect(path).toBeDefined();
    expect(path.steps[0].stepState).toBe('IN_PROGRESS');
    expect(path.steps[1].stepState).toBe('LOCKED_PREREQUISITE');
    expect(path.steps[1].unmetPrerequisites[0].courseId).toBe(courseAId);

    // 4. Knowledge gaps & Revision recommendations include real 50% quiz & 60% assignment feedback
    expect(data.knowledgeGaps.some((g: any) => g.metricLabel.includes('50%'))).toBe(true);
    expect(data.knowledgeGaps.some((g: any) => g.why.includes('Add measurable target outcomes'))).toBe(true);
    expect(data.revisionRecommendations.some((r: any) => r.sourceType === 'QUIZ_RETAKE')).toBe(true);
    expect(data.revisionRecommendations.some((r: any) => r.sourceType === 'ASSIGNMENT_FEEDBACK')).toBe(true);
    expect(data.revisionRecommendations.some((r: any) => r.sourceType === 'BOOKMARKED_LESSON')).toBe(true);
  });

  it('tracks real progress against Learning Goals and unlocks prerequisite-gated courses upon completion', async () => {
    const goalRes = await request(app)
      .post('/api/v1/student/goals')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        title: 'Finish Foundational Business Writing',
        goalType: 'COURSE_COMPLETION',
        targetCourseId: courseAId,
        targetValue: 100,
      });
    expect(goalRes.status).toBe(201);
    createdGoalId = goalRes.body.data.goal.id;
    expect(goalRes.body.data.goal.currentValue).toBe(50);
    expect(goalRes.body.data.goal.isAchieved).toBe(false);

    // Complete Lesson 2 -> Course A reaches 100% COMPLETED -> goal hits 100% AND CoursePrereqBlocked unlocks!
    const completeLes2 = await request(app)
      .post(`/api/v1/lessons/${lesson2Id}/complete`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(completeLes2.status).toBe(200);

    const goalsAfter = await request(app)
      .get('/api/v1/student/goals')
      .set('Authorization', `Bearer ${studentToken}`);
    const updatedGoal = goalsAfter.body.data.goals.find((g: any) => g.id === createdGoalId);
    expect(updatedGoal.currentValue).toBe(100);
    expect(updatedGoal.isAchieved).toBe(true);

    const recAfter = await request(app)
      .get('/api/v1/student/recommendations')
      .set('Authorization', `Bearer ${studentToken}`);
    const recIdsAfter = recAfter.body.data.recommendedCourses.map((c: any) => c.courseId);
    expect(recIdsAfter).toContain(coursePrereqBlockedId);
  });

  it('supports dismissing & restoring recommendations and generating a grounded study brief', async () => {
    const recKey = `COURSE:${courseOpenTargetId}`;

    const dismissRes = await request(app)
      .post('/api/v1/student/recommendations/dismiss')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        recommendationKey: recKey,
        recommendationType: 'RECOMMENDED_COURSE',
        reasonNote: 'Focusing on advanced briefings next',
      });
    expect(dismissRes.status).toBe(200);

    const filteredRes = await request(app)
      .get('/api/v1/student/recommendations')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(filteredRes.body.data.recommendedCourses.some((c: any) => c.courseId === courseOpenTargetId)).toBe(false);
    expect(filteredRes.body.data.summary.dismissedCount).toBe(1);

    const restoredRes = await request(app)
      .delete(`/api/v1/student/recommendations/dismiss/${encodeURIComponent(recKey)}`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(restoredRes.status).toBe(200);

    const afterRestoreRes = await request(app)
      .get('/api/v1/student/recommendations')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(afterRestoreRes.body.data.recommendedCourses.some((c: any) => c.courseId === courseOpenTargetId)).toBe(true);

    const briefRes = await request(app)
      .post('/api/v1/student/recommendations/ai-brief')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({});
    expect(briefRes.status).toBe(200);
    expect(['RULES_ENGINE', 'AI_ASSISTED']).toContain(briefRes.body.data.brief.source);
    expect(briefRes.body.data.brief.narrative.length).toBeGreaterThan(20);
  }, 25000);
});
