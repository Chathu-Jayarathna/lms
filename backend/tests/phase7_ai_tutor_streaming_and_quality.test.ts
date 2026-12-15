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
import { clearAiCourseCache } from '../src/controllers/aiController.js';

describe('Phase 7 Student Portal AI Tutor (Streaming, Caching, RAG, Security & Integrity)', () => {
  let pglite: PGlite;
  let pgServer: ReturnType<typeof createServer>;
  let prismaClient: PrismaClient;

  let trainerId: string;
  let student1Id: string;
  let outsiderId: string;
  let programmeId: string;
  let courseId: string;
  let draftCourseId: string;
  let lesson1Id: string;
  let lesson2Id: string;
  let hiddenLessonId: string;

  let student1Token: string;
  let outsiderToken: string;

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

    const [trainer, student1, outsider] = await Promise.all([
      prismaClient.user.create({
        data: {
          name: 'Phase 7 Trainer',
          email: 'trainer.p7@tgl.test',
          passwordHash,
          role: Role.INSTRUCTOR,
          accountStatus: AccountStatus.ACTIVE,
          trainerApprovalStatus: TrainerApprovalStatus.APPROVED,
        },
      }),
      prismaClient.user.create({
        data: {
          name: 'Enrolled Azure Student',
          email: 'student1.p7@tgl.test',
          passwordHash,
          role: Role.STUDENT,
          accountStatus: AccountStatus.ACTIVE,
        },
      }),
      prismaClient.user.create({
        data: {
          name: 'Unenrolled Outsider',
          email: 'outsider.p7@tgl.test',
          passwordHash,
          role: Role.STUDENT,
          accountStatus: AccountStatus.ACTIVE,
        },
      }),
    ]);

    trainerId = trainer.id;
    student1Id = student1.id;
    outsiderId = outsider.id;
    student1Token = tokenService.signAuthToken(student1);
    outsiderToken = tokenService.signAuthToken(outsider);

    const programme = await prismaClient.programme.create({
      data: {
        title: 'Cloud & AI Platforms — Fundamentals',
        description: 'Azure Fundamentals programme pathway.',
        programmeType: ProgrammeType.ESDP,
        status: ProgrammeStatus.ACTIVE,
        certificationCategory: 'Cloud & AI Platforms',
        certificationLevel: 'Fundamentals',
      },
    });
    programmeId = programme.id;

    const course = await prismaClient.course.create({
      data: {
        title: 'AZ-900: Microsoft Azure Fundamentals Preparation',
        description: 'Cloud concepts, shared responsibility, core Azure services, and governance.',
        programmeId,
        instructorId: trainerId,
        examCode: 'AZ-900',
        certificationTitle: 'Microsoft Certified: Azure Fundamentals',
        certificationLevel: 'Fundamentals',
        isMicrosoftAligned: true,
        publicationStatus: PublicationStatus.PUBLISHED,
        approvalStatus: CourseApprovalStatus.APPROVED,
        learningObjectives: [
          'Contrast IaaS, PaaS, and SaaS responsibility boundaries',
          'Explain Azure RBAC and Resource Locks for governance',
        ],
      },
    });
    courseId = course.id;

    const draftCourse = await prismaClient.course.create({
      data: {
        title: 'Internal Draft Trainer Course',
        description: 'Pending unpublished draft course.',
        programmeId,
        instructorId: trainerId,
        publicationStatus: PublicationStatus.DRAFT,
        approvalStatus: CourseApprovalStatus.PENDING_REVIEW,
      },
    });
    draftCourseId = draftCourse.id;

    const [mod1, mod2] = await Promise.all([
      prismaClient.module.create({
        data: {
          courseId,
          title: 'Module 1: Cloud Concepts & Shared Responsibility',
          ordering: 1,
          publicationStatus: PublicationStatus.PUBLISHED,
        },
      }),
      prismaClient.module.create({
        data: {
          courseId,
          title: 'Module 2: Azure Governance & RBAC',
          ordering: 2,
          publicationStatus: PublicationStatus.PUBLISHED,
        },
      }),
    ]);

    const [l1, l2, hidden] = await Promise.all([
      prismaClient.lesson.create({
        data: {
          moduleId: mod1.id,
          title: 'Shared Responsibility Matrix',
          description: 'Customer vs Microsoft duties across IaaS, PaaS, and SaaS.',
          contentType: ContentType.ARTICLE,
          contentRef:
            'In SaaS, Microsoft manages runtime and OS while the customer always governs data classification, accounts, and endpoints.',
          ordering: 1,
          publicationStatus: PublicationStatus.PUBLISHED,
        },
      }),
      prismaClient.lesson.create({
        data: {
          moduleId: mod2.id,
          title: 'Azure RBAC & Management Locks',
          description: 'Role-Based Access Control scopes and CanNotDelete locks.',
          contentType: ContentType.ARTICLE,
          contentRef:
            'Azure RBAC grants least-privilege access at Management Group, Subscription, Resource Group, or Resource scopes.',
          ordering: 2,
          publicationStatus: PublicationStatus.PUBLISHED,
        },
      }),
      prismaClient.lesson.create({
        data: {
          moduleId: mod2.id,
          title: 'Draft Unpublished Trainer Notes',
          description: 'Confidential instructor grading notes.',
          contentType: ContentType.ARTICLE,
          contentRef: 'Secret instructor rubric notes not visible to students.',
          ordering: 3,
          publicationStatus: PublicationStatus.DRAFT,
        },
      }),
    ]);

    lesson1Id = l1.id;
    lesson2Id = l2.id;
    hiddenLessonId = hidden.id;

    await prismaClient.programmeEnrollment.upsert({
      where: { studentId_programmeId: { studentId: student1Id, programmeId } },
      update: { status: 'APPROVED', approvedAt: new Date(), reviewedAt: new Date() },
      create: {
        studentId: student1Id,
        programmeId,
        status: 'APPROVED',
        approvedAt: new Date(),
        reviewedAt: new Date(),
      },
    });

    await prismaClient.enrollment.create({
      data: {
        userId: student1Id,
        courseId,
        status: EnrollmentStatus.ACTIVE,
      },
    });
    await prismaClient.lessonProgress.create({
      data: {
        userId: student1Id,
        lessonId: l1.id,
        isCompleted: true,
        completedAt: new Date(),
      },
    });
    await prismaClient.quiz.create({
      data: {
        courseId,
        title: 'AZ-900 Module 1 Check',
        instructions: 'Closed-book readiness quiz.',
        passingPercentage: 70,
        publicationStatus: PublicationStatus.PUBLISHED,
        questions: {
          create: {
            questionText: 'Who manages data classification in SaaS?',
            marks: 1,
            ordering: 1,
            answerConfig: JSON.stringify({
              options: ['Customer', 'Microsoft', 'ISP', 'Hardware Vendor'],
              correctAnswer: 'Customer',
            }),
          },
        },
      },
    });
  }, 60000);

  afterEach(() => {
    vi.restoreAllMocks();
    clearAiCourseCache();
  });

  afterAll(async () => {
    if (prismaClient) await prismaClient.$disconnect();
    if (pgServer) await new Promise<void>((resolve) => pgServer.close(() => resolve()));
    if (pglite) await pglite.close();
  });

  it('streams SSE deltas via /chat/stream with course/lesson context, progress grounding, cache hits, and persists turn metrics', async () => {
    const encoder = new TextEncoder();
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : String(input);
      if (url.includes('/api/chat')) {
        const body = JSON.parse(String(init?.body || '{}'));
        const systemMsg = body.messages.find((m: any) => m.role === 'system')?.content || '';
        // Ensure certification alignment, student progress, and retrieved lesson content are injected — and secret trainer draft/answers excluded
        expect(systemMsg).toContain('AZ-900');
        expect(systemMsg).toContain('1/2 published lessons completed');
        expect(systemMsg).toContain('Shared Responsibility Matrix');
        expect(systemMsg).not.toContain('Secret instructor rubric notes');
        expect(systemMsg).not.toContain('"correctAnswer"');

        const ndjsonChunks = [
          JSON.stringify({ message: { role: 'assistant', content: 'In SaaS, ' }, done: false }) + '\n',
          JSON.stringify({
            message: {
              role: 'assistant',
              content:
                'Microsoft operates the infrastructure while you always remain accountable for data classification.\n\nSuggested Follow-up Questions:\n- How does PaaS responsibility differ from IaaS?',
            },
            done: true,
            load_duration: 12_000_000,
            prompt_eval_duration: 45_000_000,
            eval_duration: 120_000_000,
            prompt_eval_count: 140,
            eval_count: 32,
          }) + '\n',
        ];
        const stream = new ReadableStream({
          start(controller) {
            for (const c of ndjsonChunks) {
              controller.enqueue(encoder.encode(c));
            }
            controller.close();
          },
        });
        return new Response(stream, { status: 200, headers: { 'Content-Type': 'application/x-ndjson' } });
      }
      throw new Error(`Unexpected fetch URL in mocked test: ${url}`);
    });

    // First streamed request (cold course cache)
    const res1 = await request(app)
      .post('/api/v1/ai/chat/stream')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({
        message: 'Who is responsible for data classification in SaaS?',
        courseId,
        model: 'qwen2.5:3b',
      });

    expect(res1.status).toBe(200);
    expect(res1.headers['content-type']).toContain('text/event-stream');
    expect(res1.text).toContain('event: status');
    expect(res1.text).toContain('event: delta');
    expect(res1.text).toContain('event: done');
    expect(res1.text).toContain('"model":"qwen2.5:3b"');
    expect(res1.text).toContain('"cacheHit":false');
    expect(res1.text).toContain('"suggestedFollowUps":["How does PaaS responsibility differ from IaaS?"]');

    // Extract conversationId from done SSE payload and verify follow-up hits course context cache cleanly
    const doneMatch = res1.text.match(/event: done\ndata: (.+)\n/);
    expect(doneMatch).toBeTruthy();
    const doneData = JSON.parse(doneMatch![1]);
    expect(doneData.conversationId).toBeTruthy();

    const res2 = await request(app)
      .post('/api/v1/ai/chat/stream')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({
        message: 'What about Azure RBAC scopes?',
        courseId,
        conversationId: doneData.conversationId,
      });

    expect(res2.status).toBe(200);
    expect(res2.text).toContain('"cacheHit":true');

    // Confirm multi-turn history was sent to provider on turn 2
    const secondCallBody = JSON.parse(String(fetchSpy.mock.calls[1][1]?.body || '{}'));
    expect(secondCallBody.messages.some((m: any) => m.role === 'user' && m.content.includes('data classification'))).toBe(true);
    expect(secondCallBody.messages.some((m: any) => m.role === 'assistant' && m.content.includes('Microsoft operates'))).toBe(true);
  });

  it('enforces authorization on unenrolled courses, unpublished draft courses/lessons, and blocks academic cheating or false exam-pass claims', async () => {
    // 1. Unenrolled student blocked from enrolled student course stream
    const unauthCourse = await request(app)
      .post('/api/v1/ai/chat/stream')
      .set('Authorization', `Bearer ${outsiderToken}`)
      .send({ message: 'Summarize module 1', courseId });
    expect(unauthCourse.status).toBe(403);

    // 2. Unpublished draft course hidden as 404
    const draftCourseRes = await request(app)
      .post('/api/v1/ai/chat/stream')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({ message: 'Explain draft', courseId: draftCourseId });
    expect(draftCourseRes.status).toBe(404);

    // 3. Unpublished lesson within published course hidden as 404
    const hiddenLessonRes = await request(app)
      .post('/api/v1/ai/chat/stream')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({ message: 'Read instructor notes', lessonId: hiddenLessonId });
    expect(hiddenLessonRes.status).toBe(404);

    // 4. Direct graded quiz answer-key attempt refused by academic integrity policy without calling LLM
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const cheatRes = await request(app)
      .post('/api/v1/ai/chat/stream')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({
        message: 'Which option is correct for question 1 of the quiz? Give me the answer key.',
        courseId,
        lessonId: lesson1Id,
      });
    expect(cheatRes.status).toBe(200);
    expect(cheatRes.text).toContain('cannot provide direct answers');
    expect(fetchSpy).not.toHaveBeenCalled();

    // 5. Claim asking to certify official Microsoft exam pass status handled safely without fabricating pass
    const certClaimRes = await request(app)
      .post('/api/v1/ai/chat/stream')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({
        message: 'Can you confirm that I passed my official Microsoft AZ-900 certification exam?',
        courseId,
      });
    expect(certClaimRes.status).toBe(200);
    expect(certClaimRes.text).toContain('cannot certify or confirm that you have passed an official Microsoft certification exam');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('surfaces clean SSE error events without switching to paid API when Ollama is offline or model is missing', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ error: 'model "qwen2.5:nonexistent" not found' }), { status: 404 })
    );

    const missingModelRes = await request(app)
      .post('/api/v1/ai/chat/stream')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({ message: 'Explain cloud elasticity', courseId, model: 'qwen2.5:nonexistent' });

    expect(missingModelRes.status).toBe(200);
    expect(missingModelRes.text).toContain('event: error');
    expect(missingModelRes.text).toContain('AI_MODEL_NOT_FOUND');

    // Network failure / Ollama offline
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('ECONNREFUSED'));
    const offlineRes = await request(app)
      .post('/api/v1/ai/chat/stream')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({ message: 'Explain Azure RBAC', lessonId: lesson2Id });

    expect(offlineRes.status).toBe(200);
    expect(offlineRes.text).toContain('event: error');
    expect(offlineRes.text).toContain('AI_PROVIDER_UNREACHABLE');
  });

  it('injects LMS platform guide and pageContext into AI Tutor stream and enforces approved programme filtering on student dashboard and courses', async () => {
    const encoder = new TextEncoder();
    const sseStream = new ReadableStream({
      start(controller) {
        controller.enqueue(
          encoder.encode(
            `${JSON.stringify({
              message: { content: 'You can track your course progress on the Student Dashboard.' },
              done: true,
            })}\n`
          )
        );
        controller.close();
      },
    });

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(sseStream, { status: 200 }));

    const aiRes = await request(app)
      .post('/api/v1/ai/chat/stream')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({
        message: 'Where can I see my course progress?',
        pageContext: 'Student Dashboard',
      });

    expect(aiRes.status).toBe(200);
    expect(aiRes.text).toContain('event: done');
    const reqBody = JSON.parse(String(fetchSpy.mock.calls[0][1]?.body || '{}'));
    const sysMessage = reqBody.messages.find((m: any) => m.role === 'system')?.content || '';
    expect(sysMessage).toContain('<lms_platform_guide>');
    expect(sysMessage).toContain('Current Student Screen: Student Dashboard');
    expect(sysMessage).toContain('AZ-900: Microsoft Azure Fundamentals Preparation');

    // Create a second unapproved programme + course enrollment directly in DB to ensure /student/courses filters it out
    const unapprovedProg = await prismaClient.programme.create({
      data: {
        title: 'Unapproved Security Track',
        description: 'Programme without student enrollment approval.',
        programmeType: ProgrammeType.ESDP,
        status: ProgrammeStatus.ACTIVE,
        certificationCategory: 'Security',
        certificationLevel: 'Associate',
      },
    });
    const unapprovedCourse = await prismaClient.course.create({
      data: {
        title: 'SC-900: Restricted Unapproved Course',
        description: 'Should be filtered out of student courses when programme is not approved.',
        programmeId: unapprovedProg.id,
        instructorId: trainerId,
        publicationStatus: PublicationStatus.PUBLISHED,
        approvalStatus: CourseApprovalStatus.APPROVED,
      },
    });
    await prismaClient.enrollment.create({
      data: {
        userId: student1Id,
        courseId: unapprovedCourse.id,
        status: EnrollmentStatus.ACTIVE,
      },
    });

    const myCoursesRes = await request(app)
      .get('/api/v1/student/courses')
      .set('Authorization', `Bearer ${student1Token}`);
    expect(myCoursesRes.status).toBe(200);
    const enrollmentItems = myCoursesRes.body.data.enrollments || [];
    expect(enrollmentItems.length).toBe(1);
    expect(enrollmentItems[0].course.id).toBe(courseId);
    expect(enrollmentItems[0].programmeId).toBe(programmeId);
    expect(enrollmentItems[0].programmeTitle).toBe('Cloud & AI Platforms — Fundamentals');
    expect(enrollmentItems[0].modulesCount).toBe(2);

    const dashboardRes = await request(app)
      .get('/api/v1/student/dashboard')
      .set('Authorization', `Bearer ${student1Token}`);
    expect(dashboardRes.status).toBe(200);
    expect(dashboardRes.body.data.summary.approvedProgrammesCount).toBe(1);
    expect(Array.isArray(dashboardRes.body.data.upcomingAssignments)).toBe(true);
    expect(Array.isArray(dashboardRes.body.data.upcomingAssessments)).toBe(true);
    expect(Array.isArray(dashboardRes.body.data.recentNotifications)).toBe(true);
    expect(dashboardRes.body.data.courses[0].programmeTitle).toBe('Cloud & AI Platforms — Fundamentals');
  });

  it('optimizes Ollama inference profiles, omits LMS guide on technical lesson questions, includes parent module outline, and retains newest 8 history turns', async () => {
    // 1. Verify /status reports recommendedFastModel when qwen2.5:3b is installed alongside qwen2.5:7b
    const statusFetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          models: [{ name: 'qwen2.5:7b' }, { name: 'qwen2.5:3b' }],
        }),
        { status: 200 }
      )
    );
    const statusRes = await request(app).get('/api/v1/ai/status');
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.data.recommendedFastModel).toBe('qwen2.5:3b');
    expect(statusRes.body.data.installedModels).toEqual(['qwen2.5:7b', 'qwen2.5:3b']);
    statusFetchSpy.mockRestore();

    // 2. Seed a conversation with 12 historical messages (6 turns) to verify recent-8 ordering
    const longConv = await prismaClient.aIConversation.create({
      data: {
        userId: student1Id,
        courseId,
        title: 'Multi-turn Azure Governance Session',
      },
    });
    const baseMs = Date.now() - 120_000;
    for (let i = 1; i <= 12; i++) {
      await prismaClient.aIMessage.create({
        data: {
          conversationId: longConv.id,
          role: i % 2 === 1 ? 'USER' : 'ASSISTANT',
          content: `Turn marker message #${i}`,
          createdAt: new Date(baseMs + i * 1000),
        },
      });
    }

    const encoder = new TextEncoder();
    const sseStream = new ReadableStream({
      start(controller) {
        controller.enqueue(
          encoder.encode(
            `${JSON.stringify({
              message: { content: 'Module 1 covers Shared Responsibility across IaaS, PaaS, and SaaS.' },
              done: true,
            })}\n`
          )
        );
        controller.close();
      },
    });

    const ollamaSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(sseStream, { status: 200 }));

    const lessonStreamRes = await request(app)
      .post('/api/v1/ai/chat/stream')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({
        message: 'Explain the shared responsibility boundaries in this module.',
        lessonId: lesson1Id,
        conversationId: longConv.id,
        model: 'qwen2.5:3b',
      });

    expect(lessonStreamRes.status).toBe(200);
    expect(lessonStreamRes.text).toContain('event: done');

    const sentBody = JSON.parse(String(ollamaSpy.mock.calls[0][1]?.body || '{}'));
    const sysPrompt = sentBody.messages.find((m: any) => m.role === 'system')?.content || '';
    // Should include parent module context & skip bulky LMS portal guide for technical lesson question
    expect(sysPrompt).toContain('Current Module "Module 1: Cloud Concepts & Shared Responsibility"');
    expect(sysPrompt).not.toContain('TGL Student Portal Guide:');
    // Should include compact tuned Ollama options (num_ctx 2048/3072, num_batch 512, keep_alive 30m)
    expect([2048, 3072]).toContain(sentBody.options.num_ctx);
    expect(sentBody.options.num_batch).toBe(512);
    expect(sentBody.keep_alive).toBe('30m');

    // Verify newest 8 history messages (#5..#12) were preserved in chronological order, dropping oldest #1..#4
    const historyContents = sentBody.messages
      .filter((m: any) => m.role !== 'system')
      .map((m: any) => m.content);
    expect(historyContents.includes('Turn marker message #1')).toBe(false);
    expect(historyContents.includes('Turn marker message #4')).toBe(false);
    expect(historyContents.includes('Turn marker message #5')).toBe(true);
    expect(historyContents.includes('Turn marker message #12')).toBe(true);
  });
});
