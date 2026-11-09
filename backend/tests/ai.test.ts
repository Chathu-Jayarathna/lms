import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { tokenService } from '../src/services/tokenService.js';
import { aiService } from '../src/services/aiService.js';
import { ApiError } from '../src/utils/apiError.js';
import { Role, AccountStatus, AIRole, PublicationStatus, EnrollmentStatus } from '@prisma/client';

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
      lesson: {
        findUnique: vi.fn(),
      },
      enrollment: {
        findUnique: vi.fn(),
      },
      aIConversation: {
        findMany: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        delete: vi.fn(),
        count: vi.fn().mockResolvedValue(1),
      },
      aIMessage: {
        findMany: vi.fn().mockResolvedValue([]),
        createMany: vi.fn(),
      },
      quiz: {
        create: vi.fn(),
      },
      question: {
        create: vi.fn(),
      },
      auditLog: {
        create: vi.fn().mockResolvedValue({ id: 'audit-uuid' }),
      },
    },
    checkDatabaseConnection: vi.fn().mockResolvedValue({ isConnected: true, latencyMs: 2 }),
  };
});

describe('AI-Assisted Academic Support Service Suite', () => {
  const studentUser = {
    id: 'user-stud-ai-1',
    name: 'AI Learner',
    email: 'learner@tgl.local',
    role: Role.STUDENT,
    accountStatus: AccountStatus.ACTIVE,
  };

  const otherStudentUser = {
    id: 'user-stud-ai-2',
    name: 'Other Learner',
    email: 'other@tgl.local',
    role: Role.STUDENT,
    accountStatus: AccountStatus.ACTIVE,
  };

  const sampleCourse = {
    id: '11111111-1111-4111-8111-111111111111',
    title: 'Professional Employability Mastery',
    description: 'Foundational corporate skills and communication',
    instructorId: 'user-inst-1',
    publicationStatus: PublicationStatus.PUBLISHED,
    modules: [
      {
        id: 'mod-1',
        title: 'Workplace Protocols',
        lessons: [
          {
            id: '22222222-2222-4222-8222-222222222222',
            title: 'Effective Workplace Communication',
            contentRef: 'Detailed instructions on conducting meetings and writing status reports.',
          },
        ],
      },
    ],
  };

  const sampleLesson = {
    id: '22222222-2222-4222-8222-222222222222',
    title: 'Effective Workplace Communication',
    contentRef: 'Detailed instructions on conducting meetings and writing status reports.',
    publicationStatus: PublicationStatus.PUBLISHED,
    moduleId: 'mod-1',
    module: {
      id: 'mod-1',
      courseId: sampleCourse.id,
      course: sampleCourse,
    },
  };

  const studentToken = tokenService.signAuthToken({
    id: studentUser.id,
    email: studentUser.email,
    role: studentUser.role,
  });

  const otherStudentToken = tokenService.signAuthToken({
    id: otherStudentUser.id,
    email: otherStudentUser.email,
    role: otherStudentUser.role,
  });

  const sampleConversation = {
    id: '33333333-3333-4333-8333-333333333333',
    userId: studentUser.id,
    courseId: null,
    title: 'Consultation on Workplace Communication',
    createdAt: new Date(),
    updatedAt: new Date(),
    course: null,
    messages: [
      {
        id: 'msg-1',
        conversationId: '33333333-3333-4333-8333-333333333333',
        role: AIRole.USER,
        content: 'How do I handle conflict in team meetings?',
        createdAt: new Date(),
      },
      {
        id: 'msg-2',
        conversationId: '33333333-3333-4333-8333-333333333333',
        role: AIRole.ASSISTANT,
        content: 'Focus on separating personalities from the issue at hand...',
        createdAt: new Date(),
      },
    ],
  };

  beforeEach(() => {
    vi.clearAllMocks();

    (prisma.user.findUnique as any).mockImplementation(({ where }: { where: { id: string } }) => {
      if (where.id === studentUser.id) return Promise.resolve(studentUser);
      if (where.id === otherStudentUser.id) return Promise.resolve(otherStudentUser);
      return Promise.resolve(null);
    });

    (prisma.course.findUnique as any).mockImplementation(({ where }: { where: { id: string } }) => {
      if (where.id === sampleCourse.id) return Promise.resolve(sampleCourse);
      return Promise.resolve(null);
    });

    (prisma.lesson.findUnique as any).mockImplementation(({ where }: { where: { id: string } }) => {
      if (where.id === sampleLesson.id) return Promise.resolve(sampleLesson);
      return Promise.resolve(null);
    });

    (prisma.aIConversation.create as any).mockResolvedValue(sampleConversation);
    (prisma.aIConversation.findUnique as any).mockResolvedValue(sampleConversation);
    (prisma.aIConversation.findMany as any).mockResolvedValue([sampleConversation]);
    (prisma.aIConversation.count as any).mockResolvedValue(1);
    (prisma.aIConversation.delete as any).mockResolvedValue(sampleConversation);
    (prisma.aIMessage.findMany as any).mockResolvedValue(sampleConversation.messages);
    (prisma.aIMessage.createMany as any).mockResolvedValue({ count: 2 });

    // Mock configured status and callProvider for standard success cases
    vi.spyOn(aiService, 'isConfigured').mockReturnValue(true);
    vi.spyOn(aiService, 'checkProviderHealth').mockResolvedValue({
      isHealthy: true,
      provider: 'ollama',
      model: 'qwen2.5:7b',
      message: 'Local Ollama AI Assistant (qwen2.5:7b) is online and operational.',
    });
    vi.spyOn(aiService, 'callProvider').mockImplementation(async (messages, options) => {
      return aiService.callOpenAI(messages, options);
    });
    vi.spyOn(aiService, 'callOpenAI').mockImplementation(async (messages) => {
      const lastMsg = messages[messages.length - 1].content;
      if (lastMsg.includes('Please provide a comprehensive explanation for the employability skill concept:')) {
        return JSON.stringify({
          concept: 'Cross-functional Collaboration',
          definition: 'The practice of bringing together team members from different functional areas.',
          workplaceExample: 'Engineers working with product designers and sales teams to launch features.',
          keyTakeaways: [
            'Establish common objectives early',
            'Communicate transparently across department silos',
          ],
        });
      }
      if (lastMsg.includes('Please summarize the following learning content')) {
        return JSON.stringify({
          summary: 'Executive briefing on meeting efficiency and disciplined scheduling.',
          keyPoints: [
            'Send agenda 24 hours prior to session',
            'Assign owners and time limits per topic',
            'Record actionable minutes before adjournment',
          ],
          recommendedPractice: 'Draft a 15-minute standup agenda with concrete deliverables.',
        });
      }
      if (lastMsg.includes('practical multiple-choice practice questions on the topic:')) {
        return JSON.stringify({
          questions: [
            {
              questionText: 'What is the most effective approach to constructive conflict resolution?',
              options: ['Ignore the disagreement', 'Focus on shared business interests', 'Escalate immediately to senior leadership', 'Assert authority rigidly'],
              correctAnswer: 'Focus on shared business interests',
              explanation: 'Focusing on shared interests separates personality from professional deliverables.',
            },
            {
              questionText: 'When should active listening techniques be employed?',
              options: ['Only during performance reviews', 'Throughout all collaborative workplace discussions', 'Never when in a hurry', 'Solely with external clients'],
              correctAnswer: 'Throughout all collaborative workplace discussions',
              explanation: 'Active listening is foundational for all team communication.',
            },
            {
              questionText: 'Which practice prevents recurring team alignment issues?',
              options: ['Weekly structured sync with documented action items', 'Sending casual chat messages', 'Avoiding difficult conversations', 'Assuming tasks are done'],
              correctAnswer: 'Weekly structured sync with documented action items',
              explanation: 'Documented action items ensure clear accountability.',
            },
          ],
        });
      }
      return 'In professional workplace communication, executive briefing documents should follow a structured three-tier layout consisting of context, key observations, and actionable next steps.';
    });
  });

  // -----------------------------------------------------------
  // 1. Provider Status Endpoint (GET /api/v1/ai/status)
  // -----------------------------------------------------------
  describe('Provider Status (GET /api/v1/ai/status)', () => {
    it('should report operational provider status when configured', async () => {
      const response = await request(app)
        .get('/api/v1/ai/status')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.isConfigured).toBe(true);
      expect(response.body.data.status).toBe('operational');
      expect(['ollama', 'openai']).toContain(response.body.data.provider);
    });

    it('should report unconfigured status honestly when credentials are missing', async () => {
      vi.spyOn(aiService, 'isConfigured').mockReturnValue(false);

      const response = await request(app)
        .get('/api/v1/ai/status')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.isConfigured).toBe(false);
      expect(response.body.data.status).toBe('unconfigured');
    });

    it('should initialize OpenAI client with configured API key and completions API', () => {
      aiService.resetClient();
      aiService.setClientForTesting({
        chat: { completions: { create: vi.fn() } },
      } as any);
      const client = aiService.getClient();
      expect(client).toBeDefined();
      expect(typeof client.chat?.completions?.create).toBe('function');
      aiService.resetClient();
    });

    it('getClient() should throw 503 AI_PROVIDER_UNCONFIGURED if isConfigured() is false', () => {
      aiService.resetClient();
      vi.spyOn(aiService, 'isConfigured').mockReturnValue(false);
      expect(() => aiService.getClient()).toThrowError(/standby mode/i);
    });
  });

  // -----------------------------------------------------------
  // 2. Multi-turn Chat & Academic Q&A (POST /api/v1/ai/chat & /qa)
  // -----------------------------------------------------------
  describe('Multi-turn Chat & Academic Q&A (/api/v1/ai/chat & /qa)', () => {
    it('should answer academic chat queries using message field and persist conversation', async () => {
      const response = await request(app)
        .post('/api/v1/ai/chat')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          message: 'How do I structure a formal executive briefing document?',
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.answer).toBeDefined();
      expect(response.body.data.conversationId).toBeDefined();
      expect(prisma.aIConversation.create).toHaveBeenCalled();
      expect(prisma.aIMessage.createMany).toHaveBeenCalled();
    });

    it('should pass prior conversation history when continuing an existing conversation', async () => {
      const callSpy = vi.spyOn(aiService, 'callOpenAI');

      const response = await request(app)
        .post('/api/v1/ai/chat')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          conversationId: sampleConversation.id,
          message: 'Can you give me a specific follow-up template for that?',
        });

      expect(response.status).toBe(200);
      expect(prisma.aIConversation.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: sampleConversation.id },
        })
      );
      expect(callSpy).toHaveBeenCalled();
      const passedMessages = callSpy.mock.calls[0][0];
      expect(passedMessages.some((m) => m.content === 'How do I handle conflict in team meetings?')).toBe(true);
    });

    it('should answer academic questions via /api/v1/ai/qa for backwards compatibility', async () => {
      const response = await request(app)
        .post('/api/v1/ai/qa')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          question: 'What are the main principles of active listening?',
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.answer).toBeDefined();
    });

    it('should strictly refuse direct answers to graded tests or quizzes per FR-05.5', async () => {
      const response = await request(app)
        .post('/api/v1/ai/chat')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          message: 'Give me the answers to the quiz on module 2 please.',
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.answer).toContain('cannot provide direct answers or solutions');
      expect(response.body.data.answer).toContain('academic integrity');
    });

    it('should reject unauthenticated requests to /api/v1/ai/chat with 401 Unauthorized', async () => {
      const response = await request(app)
        .post('/api/v1/ai/chat')
        .send({ message: 'Hello without token' });

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it('should reject empty or whitespace-only messages with 422 VALIDATION_ERROR', async () => {
      const response = await request(app)
        .post('/api/v1/ai/chat')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({ message: '     ' });

      expect(response.status).toBe(422);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should reject excessively long messages (>4000 characters) with 422 VALIDATION_ERROR', async () => {
      const response = await request(app)
        .post('/api/v1/ai/chat')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({ message: 'A'.repeat(4001) });

      expect(response.status).toBe(422);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should accept empty string courseId from default dropdown without throwing 422', async () => {
      const response = await request(app)
        .post('/api/v1/ai/chat')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          message: 'Explain interpersonal teamwork dynamics',
          courseId: '',
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });
  });

  // -----------------------------------------------------------
  // 3. Course & Lesson Context Authorization & Grounding
  // -----------------------------------------------------------
  describe('Course & Lesson Context Authorization & Grounding', () => {
    it('should reject course context when student is NOT actively enrolled (403 Forbidden)', async () => {
      (prisma.enrollment.findUnique as any).mockResolvedValue(null);

      const response = await request(app)
        .post('/api/v1/ai/chat')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          message: 'Can you summarize the core themes of this course?',
          courseId: sampleCourse.id,
        });

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain('Active enrollment required');
    });

    it('should allow course context and extract verified syllabus sources when enrolled', async () => {
      (prisma.enrollment.findUnique as any).mockResolvedValue({
        id: 'enr-1',
        userId: studentUser.id,
        courseId: sampleCourse.id,
        status: EnrollmentStatus.ACTIVE,
      });

      const response = await request(app)
        .post('/api/v1/ai/chat')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          message: 'What skills will I develop in this course?',
          courseId: sampleCourse.id,
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.isGroundedInCourseMaterial).toBe(true);
      expect(response.body.data.courseContext).toBe(sampleCourse.title);
      expect(response.body.data.sources).toBeInstanceOf(Array);
      expect(response.body.data.sources.length).toBeGreaterThan(0);
      expect(response.body.data.sources[0].title).toBe('Effective Workplace Communication');
    });

    it('should reject lesson context when student is NOT actively enrolled (403 Forbidden)', async () => {
      (prisma.enrollment.findUnique as any).mockResolvedValue(null);

      const response = await request(app)
        .post('/api/v1/ai/chat')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          message: 'Explain the content of this specific lesson.',
          lessonId: sampleLesson.id,
        });

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain('Active enrollment required');
    });

    it('should allow lesson context and attach lesson source citation when enrolled', async () => {
      (prisma.enrollment.findUnique as any).mockResolvedValue({
        id: 'enr-1',
        userId: studentUser.id,
        courseId: sampleCourse.id,
        status: EnrollmentStatus.ACTIVE,
      });

      const response = await request(app)
        .post('/api/v1/ai/chat')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          message: 'Explain key takeaways from this lesson.',
          lessonId: sampleLesson.id,
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.isGroundedInCourseMaterial).toBe(true);
      expect(response.body.data.sources).toHaveLength(1);
      expect(response.body.data.sources[0].title).toBe(sampleLesson.title);
    });
  });

  // -----------------------------------------------------------
  // 4. Concept Explanation (FR-05.2)
  // -----------------------------------------------------------
  describe('Concept Explanation (/api/v1/ai/explain)', () => {
    it('should return definition, workplace example, and key takeaways conforming to schema', async () => {
      const response = await request(app)
        .post('/api/v1/ai/explain')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          concept: 'Cross-functional Collaboration',
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      const explanation = response.body.data.explanation;
      expect(explanation.concept).toBe('Cross-functional Collaboration');
      expect(explanation.definition).toBeDefined();
      expect(explanation.workplaceExample).toBeDefined();
      expect(explanation.keyTakeaways).toBeInstanceOf(Array);
      expect(explanation.keyTakeaways.length).toBeGreaterThanOrEqual(1);
    });
  });

  // -----------------------------------------------------------
  // 5. Content Summarization (FR-05.3)
  // -----------------------------------------------------------
  describe('Content Summarization (/api/v1/ai/summarize)', () => {
    it('should summarize provided learning material with key points and practice item', async () => {
      const sampleText =
        'Effective meeting management requires a clear agenda sent 24 hours in advance, ' +
        'designated time limits per topic, strict adherence to start times, and actionable minutes ' +
        'with designated owners and deadlines assigned before adjournment.';

      const response = await request(app)
        .post('/api/v1/ai/summarize')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          content: sampleText,
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      const summary = response.body.data.summary;
      expect(summary.summary).toBeDefined();
      expect(summary.keyPoints).toBeInstanceOf(Array);
      expect(summary.recommendedPractice).toBeDefined();
    });
  });

  // -----------------------------------------------------------
  // 6. Practice Quiz Generation (FR-05.4) & Assessment Isolation
  // -----------------------------------------------------------
  describe('Practice Quiz Generation (/api/v1/ai/generate-quiz)', () => {
    it('should dynamically generate multiple-choice practice questions conforming to schema', async () => {
      const response = await request(app)
        .post('/api/v1/ai/generate-quiz')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          topic: 'Constructive Conflict Resolution',
          count: 3,
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.topic).toBe('Constructive Conflict Resolution');
      expect(response.body.data.isPractice).toBe(true);
      expect(response.body.data.disclaimer).toBeDefined();

      const questions = response.body.data.questions;
      expect(questions).toBeInstanceOf(Array);
      expect(questions.length).toBe(3);
      expect(questions[0].questionText).toBeDefined();
      expect(questions[0].options.length).toBeGreaterThanOrEqual(2);
      expect(questions[0].correctAnswer).toBeDefined();
      expect(questions[0].explanation).toBeDefined();
      expect(questions[0].isPractice).toBe(true);

      // Verify strict isolation: practice questions must never write to official Quiz tables
      expect(prisma.quiz.create).not.toHaveBeenCalled();
      expect(prisma.question.create).not.toHaveBeenCalled();
    });
  });

  // -----------------------------------------------------------
  // 7. Interaction History & IDOR Protection (FR-05.6)
  // -----------------------------------------------------------
  describe('AI Conversation History Management & IDOR Protection', () => {
    it('GET /api/v1/ai/conversations should list student conversations', async () => {
      const response = await request(app)
        .get('/api/v1/ai/conversations')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.conversations).toHaveLength(1);
    });

    it('GET /api/v1/ai/conversations/:id should reject other student access with 403 Forbidden', async () => {
      const response = await request(app)
        .get(`/api/v1/ai/conversations/${sampleConversation.id}`)
        .set('Authorization', `Bearer ${otherStudentToken}`);

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
    });

    it('GET /api/v1/ai/conversations/:id should return conversation turns to owner student', async () => {
      const response = await request(app)
        .get(`/api/v1/ai/conversations/${sampleConversation.id}`)
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.conversation.messages).toHaveLength(2);
      expect(response.body.data.conversation.messages[0].role).toBe(AIRole.USER);
    });

    it('DELETE /api/v1/ai/conversations/:id should reject other student with 403 Forbidden', async () => {
      const response = await request(app)
        .delete(`/api/v1/ai/conversations/${sampleConversation.id}`)
        .set('Authorization', `Bearer ${otherStudentToken}`);

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
    });

    it('DELETE /api/v1/ai/conversations/:id should allow owner student to delete conversation', async () => {
      const response = await request(app)
        .delete(`/api/v1/ai/conversations/${sampleConversation.id}`)
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.id).toBe(sampleConversation.id);
    });
  });

  // -----------------------------------------------------------
  // 8. Provider Failure Modes & Honest Reporting (No Fake Answers)
  // -----------------------------------------------------------
  describe('Provider Failure Modes & Honest Reporting', () => {
    it('should sanitize credentials and tokens from input text', () => {
      const textWithSecret = 'My token is eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.e30.t-ID and apiKey: "sk-12345"';
      const sanitized = aiService.sanitizeInput(textWithSecret);
      expect(sanitized).toContain('[REDACTED_TOKEN]');
      expect(sanitized).toContain('[REDACTED_CREDENTIAL]');
      expect(sanitized).not.toContain('sk-12345');
    });

    it('should return 503 (AI_PROVIDER_UNCONFIGURED) when provider key is unconfigured, without fake fallback answers', async () => {
      vi.spyOn(aiService, 'isConfigured').mockReturnValue(false);
      vi.spyOn(aiService, 'callOpenAI').mockRestore(); // Use actual callOpenAI to test unconfigured gate

      const response = await request(app)
        .post('/api/v1/ai/chat')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          message: 'What is workplace accountability?',
        });

      expect(response.status).toBe(503);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('AI_PROVIDER_UNCONFIGURED');
      expect(response.body.error.message).toContain('provider credentials (OPENAI_API_KEY) are not configured');
      // Verify NO fake answer was fabricated
      expect(response.body.data).toBeUndefined();
    });

    it('should return 502 (AI_AUTH_FAILED) when provider rejects API key with HTTP 401', async () => {
      vi.spyOn(aiService, 'callOpenAI').mockRejectedValue(
        ApiError.badGateway('AI provider authentication failed.', 'AI_AUTH_FAILED')
      );

      const response = await request(app)
        .post('/api/v1/ai/chat')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          message: 'Explain team accountability.',
        });

      expect(response.status).toBe(502);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('AI_AUTH_FAILED');
    });

    it('should return 429 (AI_RATE_LIMIT_EXCEEDED) when provider quota/rate is exceeded', async () => {
      vi.spyOn(aiService, 'callOpenAI').mockRejectedValue(
        ApiError.tooManyRequests('AI provider rate limit or quota exceeded.', 'AI_RATE_LIMIT_EXCEEDED')
      );

      const response = await request(app)
        .post('/api/v1/ai/chat')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          message: 'Explain team accountability.',
        });

      expect(response.status).toBe(429);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('AI_RATE_LIMIT_EXCEEDED');
    });

    it('should return 502 (AI_PROVIDER_OUTAGE) when provider responds with HTTP 500/503', async () => {
      vi.spyOn(aiService, 'callOpenAI').mockRejectedValue(
        ApiError.badGateway('AI provider service outage.', 'AI_PROVIDER_OUTAGE')
      );

      const response = await request(app)
        .post('/api/v1/ai/chat')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          message: 'Explain team accountability.',
        });

      expect(response.status).toBe(502);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('AI_PROVIDER_OUTAGE');
    });

    it('should return 504 (AI_REQUEST_TIMEOUT) when provider request times out after abort limit', async () => {
      vi.spyOn(aiService, 'callOpenAI').mockRejectedValue(
        ApiError.gatewayTimeout('AI assistant request timed out.', 'AI_REQUEST_TIMEOUT')
      );

      const response = await request(app)
        .post('/api/v1/ai/chat')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          message: 'Explain team accountability.',
        });

      expect(response.status).toBe(504);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('AI_REQUEST_TIMEOUT');
    });

    it('should return 502 (AI_MALFORMED_OUTPUT) when provider returns unparseable output for structured requests', async () => {
      vi.spyOn(aiService, 'callOpenAI').mockResolvedValue('MALFORMED_NON_JSON_PROSE');

      const response = await request(app)
        .post('/api/v1/ai/explain')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          concept: 'Emotional Intelligence',
        });

      expect(response.status).toBe(502);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('AI_MALFORMED_OUTPUT');
    });
  });

  // -----------------------------------------------------------
  // 9. Local Ollama Provider Error Handling & Health Suite
  // -----------------------------------------------------------
  describe('Local Ollama Provider Suite', () => {
    it('should throw AI_PROVIDER_UNREACHABLE (503) if local Ollama daemon is not running', async () => {
      const fetchSpy = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('connect ECONNREFUSED 127.0.0.1:11434'));

      await expect(
        aiService.callOllama([{ role: 'user', content: 'Hello' }])
      ).rejects.toMatchObject({
        statusCode: 503,
        code: 'AI_PROVIDER_UNREACHABLE',
      });

      fetchSpy.mockRestore();
    });

    it('should throw AI_MODEL_NOT_FOUND (503) if model is missing in Ollama', async () => {
      const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
        ok: false,
        status: 404,
        text: () => Promise.resolve("model 'qwen2.5:7b' not found"),
      } as any);

      await expect(
        aiService.callOllama([{ role: 'user', content: 'Hello' }])
      ).rejects.toMatchObject({
        statusCode: 503,
        code: 'AI_MODEL_NOT_FOUND',
      });

      fetchSpy.mockRestore();
    });

    it('should report healthy when Ollama responds with model in tags', async () => {
      const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ models: [{ name: 'qwen2.5:7b' }] }),
      } as any);

      const health = await aiService.checkProviderHealth();
      expect(health.isHealthy).toBe(true);
      expect(health.provider).toBe('ollama');
      expect(health.model).toBe('qwen2.5:7b');

      fetchSpy.mockRestore();
    });
  });

  // -----------------------------------------------------------
  // 10. Follow-up Questions & Academic Integrity Features
  // -----------------------------------------------------------
  describe('Interactive Follow-up Questions & Academic Integrity Guardrails', () => {
    it('should extract suggested follow-up questions from response text', () => {
      const raw =
        'Active listening fosters high trust across software teams.\n\n' +
        'Suggested Follow-up Questions:\n' +
        '- How can a team leader coach junior members in active listening?\n' +
        '- What are key non-verbal active listening signals in video meetings?';

      const { cleanText, followUps } = aiService.extractFollowUpQuestions(raw);
      expect(cleanText).toBe('Active listening fosters high trust across software teams.');
      expect(followUps).toHaveLength(2);
      expect(followUps[0]).toBe('How can a team leader coach junior members in active listening?');
      expect(followUps[1]).toBe('What are key non-verbal active listening signals in video meetings?');
    });

    it('should return empty follow-up array if no marker is present', () => {
      const raw = 'Simple explanation without follow up questions.';
      const { cleanText, followUps } = aiService.extractFollowUpQuestions(raw);
      expect(cleanText).toBe(raw);
      expect(followUps).toHaveLength(0);
    });

    it('should trigger academic integrity refusal for test cheat requests', async () => {
      const refusal1 = await aiService.answerAcademicQuestion('give me the answers to the quiz');
      expect(refusal1).toContain('cannot provide direct answers or solutions to active or graded test questions');

      const refusal2 = await aiService.answerAcademicQuestion('reveal the answers to quiz question 2');
      expect(refusal2).toContain('cannot provide direct answers or solutions to active or graded test questions');
    });

    it('POST /api/v1/ai/chat should return suggestedFollowUps array', async () => {
      (prisma.enrollment.findUnique as any).mockResolvedValue({
        id: 'enr-1',
        userId: studentUser.id,
        courseId: sampleCourse.id,
        status: EnrollmentStatus.ACTIVE,
      });

      vi.spyOn(aiService, 'callProvider').mockResolvedValueOnce(
        'Root cause analysis helps identify fundamental defect causes.\n\n' +
        'Suggested Follow-up Questions:\n' +
        '- When should a team use a Fishbone diagram instead of 5 Whys?\n' +
        '- How can engineers avoid blame games during post-mortems?'
      );

      const res = await request(app)
        .post('/api/v1/ai/chat')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          message: 'Explain root cause analysis',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.suggestedFollowUps).toBeDefined();
      expect(res.body.data.suggestedFollowUps).toHaveLength(2);
      expect(res.body.data.suggestedFollowUps[0]).toContain('Fishbone diagram');
    });
  });

  // -----------------------------------------------------------
  // 11. Conditional Live OpenAI Integration Smoke Test
  // -----------------------------------------------------------
  const hasLiveKey = Boolean(
    process.env.OPENAI_API_KEY &&
    process.env.OPENAI_API_KEY !== 'placeholder-key' &&
    process.env.OPENAI_API_KEY.startsWith('sk-')
  );

  describe.runIf(hasLiveKey)('Live OpenAI API Integration Smoke Test', () => {
    it('should perform live completion with actual OpenAI credentials', async () => {
      const answer = await aiService.answerAcademicQuestion('Explain time boxing technique');
      expect(typeof answer).toBe('string');
      expect(answer.length).toBeGreaterThan(20);
    });
  });
});
