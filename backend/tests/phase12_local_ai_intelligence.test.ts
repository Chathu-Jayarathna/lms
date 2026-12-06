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
import { aiService } from '../src/services/aiService.js';
import { tokenService } from '../src/services/tokenService.js';

describe('Phase 12 Zero-Cost Local AI Learning Intelligence E2E Suite', () => {
  let pglite: PGlite;
  let pgServer: ReturnType<typeof createServer>;
  let prismaClient: PrismaClient;

  let trainerId: string;
  let student1Id: string;
  let student2Id: string;
  let programmeId: string;
  let courseId: string;
  let moduleId: string;
  let lessonId: string;
  let quizId: string;

  let student1Token: string;
  let student2Token: string;

  beforeAll(async () => {
    pglite = new PGlite();
    await pglite.waitReady;

    const migrationsDir = path.resolve(process.cwd(), 'prisma/migrations');
    const prePhase12Migrations = [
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
    ];
    for (const dir of prePhase12Migrations) {
      await pglite.exec(fs.readFileSync(path.join(migrationsDir, dir, 'migration.sql'), 'utf8'));
    }

    const passwordHash = bcrypt.hashSync('Password123!', 10);
    trainerId = '11111111-1111-4111-8111-111111112001';
    student1Id = '33333333-3333-4333-8333-333333332001';
    student2Id = '33333333-3333-4333-8333-333333332002';
    programmeId = '44444444-4444-4444-8444-444444442001';
    courseId = '55555555-5555-4555-8555-555555552001';
    moduleId = '55555555-5555-4555-8555-555555552010';
    lessonId = '55555555-5555-4555-8555-555555552020';
    quizId = '66666666-6666-4666-8666-666666662001';

    await pglite.query(
      'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "trainerApprovalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [trainerId, 'AI Course Trainer', 'trainer.p12@tgl.local', passwordHash, 'INSTRUCTOR', 'ACTIVE', 'APPROVED']
    );
    await pglite.query(
      'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "trainerApprovalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [student1Id, 'Authorized Learner', 'student1.p12@tgl.local', passwordHash, 'STUDENT', 'ACTIVE', 'NONE']
    );
    await pglite.query(
      'INSERT INTO "User" (id, name, email, "passwordHash", role, "accountStatus", "trainerApprovalStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [student2Id, 'Unenrolled Outsider', 'student2.p12@tgl.local', passwordHash, 'STUDENT', 'ACTIVE', 'NONE']
    );
    await pglite.query(
      'INSERT INTO "Programme" (id, title, description, "programmeType", status, "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW());',
      [programmeId, 'ESDP AI-Ready Track', 'Career track', 'ESDP', 'ACTIVE']
    );
    await pglite.query(
      'INSERT INTO "Course" (id, title, description, "programmeId", "instructorId", "publicationStatus", "approvalStatus", "learningObjectives", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW());',
      [
        courseId,
        'Client Conflict De-escalation & Root-Cause Analysis',
        'Structured techniques for handling enterprise escalations.',
        programmeId,
        trainerId,
        'PUBLISHED',
        'APPROVED',
        ['Apply the 5 Whys method accurately', 'Draft blameless client recovery briefs'],
      ]
    );
    await pglite.query(
      'INSERT INTO "Module" (id, "courseId", title, description, "learningObjectives", ordering, "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, NOW());',
      [moduleId, courseId, 'Module 1: De-escalation Protocols', 'Practical client communication', ['De-escalate urgent incidents'], 1]
    );
    await pglite.query(
      'INSERT INTO "Lesson" (id, "moduleId", title, description, "learningObjectives", "contentType", "contentRef", ordering, "publicationStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW());',
      [
        lessonId,
        moduleId,
        'Lesson 1: Blameless 5-Whys Root Cause',
        'Step-by-step incident triage without blaming stakeholders.',
        ['Isolate systemic root cause'],
        'ARTICLE',
        'Always anchor the 5-Whys timeline on verified system metrics rather than individual assumptions.',
        1,
        'PUBLISHED',
      ]
    );
    await pglite.query(
      'INSERT INTO "LessonResource" (id, "lessonId", title, "resourceType", url, ordering) VALUES ($1, $2, $3, $4::"ResourceType", $5, $6);',
      ['55555555-5555-4555-8555-555555552030', lessonId, '5-Whys Escalation Worksheet.pdf', 'DOCUMENT', 'uploads/worksheet.pdf', 1]
    );

    // Quiz with sensitive correct answer that must NEVER appear inside AI context
    await pglite.query(
      'INSERT INTO "Quiz" (id, "courseId", title, instructions, "timeLimitMinutes", "maxAttempts", "passingPercentage", "publicationStatus", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW());',
      [quizId, courseId, 'Escalation Triage Quiz', 'Evaluate systemic failure paths carefully.', 20, 3, 75, 'PUBLISHED']
    );
    await pglite.query(
      'INSERT INTO "Question" (id, "quizId", "questionText", "questionType", marks, "answerConfig", ordering, "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, $7, NOW());',
      [
        '66666666-6666-4666-8666-666666662101',
        quizId,
        'Secret graded question?',
        'MULTIPLE_CHOICE',
        5,
        JSON.stringify({ options: ['SECRET_ANSWER_TOKEN_XYZ', 'Wrong'], correctAnswers: ['SECRET_ANSWER_TOKEN_XYZ'] }),
        1,
      ]
    );

    const commRows = await pglite.query('SELECT id FROM "Competency" WHERE code = $1;', ['COMP-PROB']);
    const probId = (commRows.rows[0] as { id: string }).id;
    await pglite.query(
      'INSERT INTO "CompetencyMapping" (id, "competencyId", "courseId") VALUES ($1, $2, $3);',
      ['88888888-8888-4888-8888-888888882050', probId, courseId]
    );

    // Student 1 has COMPLETED enrollment (validates COMPLETED learners can still revise!)
    await pglite.query(
      'INSERT INTO "Enrollment" (id, "userId", "courseId", status, "completedAt") VALUES ($1, $2, $3, $4, NOW());',
      ['77777777-7777-4777-8777-777777772001', student1Id, courseId, 'COMPLETED']
    );
    // Secret quiz score for Student 2 (must NEVER leak to Student 1)
    await pglite.query(
      'INSERT INTO "QuizAttempt" (id, "quizId", "studentId", "attemptNumber", status, score, "maxScore", percentage, "startedAt", "submittedAt") VALUES ($1, $2, $3, $4, $5::"AttemptStatus", $6, $7, $8, NOW(), NOW());',
      ['77777777-7777-4777-8777-777777772002', quizId, student2Id, 1, 'EVALUATED', 2, 5, 40]
    );

    // Apply Phase 12 migration idempotently TWICE
    const p12Sql = fs.readFileSync(
      path.join(migrationsDir, '20261205140000_phase12_local_ai_intelligence', 'migration.sql'),
      'utf8'
    );
    await pglite.exec(p12Sql);
    await pglite.exec(p12Sql);

    const laterDirs = fs
      .readdirSync(migrationsDir, { withFileTypes: true })
      .filter((e) => e.isDirectory() && e.name > '20261205140000_phase12_local_ai_intelligence')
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

    student1Token = tokenService.signAuthToken({
      id: student1Id,
      email: 'student1.p12@tgl.local',
      role: Role.STUDENT,
    });
    student2Token = tokenService.signAuthToken({
      id: student2Id,
      email: 'student2.p12@tgl.local',
      role: Role.STUDENT,
    });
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

  it('retrieves rich authorized course materials, learning outcomes, assessment guidance, and competency framework without leaking quiz answer keys or secrets', async () => {
    const callSpy = vi
      .spyOn(aiService, 'callOllama')
      .mockResolvedValue(
        'Focus on isolating systemic metrics via the 5-Whys Escalation Worksheet.\n\nSuggested Follow-up Questions:\n- How should we frame the client recovery summary?'
      );

    const res = await request(app)
      .post('/api/v1/ai/chat')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({
        courseId,
        message: 'Summarize my outcomes and include sk-testsecret1234567890 token=mysecrettoken safely',
      });

    expect(res.status).toBe(200);
    expect(res.body.data.provider).toBe('ollama');
    expect(res.body.data.isGroundedInCourseMaterial).toBe(true);
    expect(res.body.data.sources.some((s: any) => s.title.includes('Blameless 5-Whys'))).toBe(true);

    // Check grounded prompt sent to Ollama contains outcomes, resources, assessment guidance, competencies, redacted secrets, and NO answer keys
    expect(callSpy).toHaveBeenCalledTimes(1);
    const sentMessages = callSpy.mock.calls[0]![0];
    const systemContent = sentMessages.find((m) => m.role === 'system')!.content;
    const userContent = sentMessages.find((m) => m.role === 'user')!.content;

    expect(systemContent).toContain('Apply the 5 Whys method accurately');
    expect(systemContent).toContain('5-Whys Escalation Worksheet.pdf');
    expect(systemContent).toContain('Escalation Triage Quiz');
    expect(systemContent).toContain('COMP-PROB');
    expect(systemContent).not.toContain('SECRET_ANSWER_TOKEN_XYZ');
    expect(userContent).not.toContain('sk-testsecret1234567890');
    expect(userContent).toContain('[REDACTED_API_KEY]');

    // Verify AIMessage persisted with provider/model/mode/latencyMs provenance
    const savedMsg = await prismaClient.aIMessage.findFirst({
      where: {
        conversationId: res.body.data.conversationId,
        role: 'ASSISTANT',
      },
    });
    expect(savedMsg?.provider).toBe('ollama');
    expect(savedMsg?.model).toBeDefined();
    expect(savedMsg?.mode).toBe('CHAT');
    expect(savedMsg?.isGrounded).toBe(true);
    expect(typeof savedMsg?.latencyMs).toBe('number');
  });

  it('rejects unauthorized learner context access and isolates cross-student private scores in coaching endpoints', async () => {
    const callSpy = vi
      .spyOn(aiService, 'callOllama')
      .mockResolvedValue('• No evaluated quiz scores recorded yet for your account.');

    // Student 2 (not enrolled in courseId) tries to ground chat in courseId -> 403 Forbidden
    const unauthRes = await request(app)
      .post('/api/v1/ai/chat')
      .set('Authorization', `Bearer ${student2Token}`)
      .send({ courseId, message: 'Tell me the lesson materials' });
    expect(unauthRes.status).toBe(403);

    // Student 1 runs PERFORMANCE_EXPLANATION -> must NEVER see Student 2's 40% quiz attempt
    const perfRes = await request(app)
      .post('/api/v1/ai/coach')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({ mode: 'PERFORMANCE_EXPLANATION' });
    expect(perfRes.status).toBe(200);
    expect(perfRes.body.data.provider).toBe('ollama');

    const sentCoachPrompt = callSpy.mock.calls[0]![0]
      .map((m) => m.content)
      .join('\n');
    expect(sentCoachPrompt).not.toContain('40%');
    expect(sentCoachPrompt).not.toContain('student2.p12@tgl.local');
  });

  it('supports Study Plan, Revision Questions, Concept Explanation (with practical exercise), and honest 503 standby when Ollama is offline (never switching to paid OpenAI)', async () => {
    // 1. Explain with practicalExercise
    vi.spyOn(aiService, 'callOllama').mockResolvedValueOnce(
      JSON.stringify({
        concept: '5 Whys Analysis',
        definition: 'An iterative root-cause inquiry asking why 5 times.',
        workplaceExample: 'Tracing a deployment outage from timeout to missing queue limit.',
        practicalExercise: 'Write 5 linked why statements for a missed client SLA report.',
        keyTakeaways: ['Avoid blaming people', 'Verify each causal link with data'],
      })
    );
    const explainRes = await request(app)
      .post('/api/v1/ai/explain')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({ concept: '5 Whys Analysis', lessonId });
    expect(explainRes.status).toBe(200);
    expect(explainRes.body.data.explanation.practicalExercise).toContain('5 linked why statements');

    // 2. Study Plan endpoint
    vi.spyOn(aiService, 'callOllama').mockResolvedValueOnce(
      '• Priority 1: Review 5-Whys Worksheet.\n\nSuggested Follow-up Questions:\n- Would you like revision prompts next?'
    );
    const planRes = await request(app)
      .post('/api/v1/ai/study-plan')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({ courseId });
    expect(planRes.status).toBe(200);
    expect(planRes.body.data.mode).toBe('STUDY_PLAN');

    // 3. Revision Questions endpoint (grounded + formative)
    vi.spyOn(aiService, 'callOllama').mockResolvedValueOnce(
      JSON.stringify({
        questions: [
          {
            questionText: 'What should a blameless 5-Whys investigation focus on?',
            options: ['Systemic metrics', 'Punishing individuals'],
            correctAnswer: 'Systemic metrics',
            explanation: 'Course guidance emphasizes verified systemic metrics.',
          },
        ],
      })
    );
    const revRes = await request(app)
      .post('/api/v1/ai/revision-questions')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({ courseId, count: 1 });
    expect(revRes.status).toBe(200);
    expect(revRes.body.data.isPractice).toBe(true);
    expect(revRes.body.data.questions.length).toBe(1);

    // 4. Honest 503 when local Ollama is down — zero paid OpenAI fallback
    const openAiSpy = vi.spyOn(aiService, 'callOpenAI');
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('connect ECONNREFUSED 127.0.0.1:11434'));

    const offlineRes = await request(app)
      .post('/api/v1/ai/chat')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({ message: 'Are you online?' });
    expect(offlineRes.status).toBe(503);
    expect(offlineRes.body.error.code).toBe('AI_PROVIDER_UNREACHABLE');
    expect(openAiSpy).not.toHaveBeenCalled();
  });
});
