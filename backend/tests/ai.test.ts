import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { tokenService } from '../src/services/tokenService.js';
import { aiService } from '../src/services/aiService.js';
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
      },
      aIMessage: {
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
  };

  const sampleLesson = {
    id: '22222222-2222-4222-8222-222222222222',
    title: 'Effective Workplace Communication',
    contentRef: 'Detailed instructions on conducting meetings and writing status reports.',
    publicationStatus: PublicationStatus.PUBLISHED,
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
    (prisma.aIMessage.createMany as any).mockResolvedValue({ count: 2 });
  });

  // -----------------------------------------------------------
  // 1. Multi-turn Chat & Academic Q&A (POST /api/v1/ai/chat & /qa)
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
  });

  // -----------------------------------------------------------
  // 2. Course & Lesson Context Authorization
  // -----------------------------------------------------------
  describe('Course & Lesson Context Authorization', () => {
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

    it('should allow course context when student has active enrollment', async () => {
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

    it('should allow lesson context when student has active enrollment', async () => {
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
    });
  });

  // -----------------------------------------------------------
  // 3. Concept Explanation (FR-05.2)
  // -----------------------------------------------------------
  describe('Concept Explanation (/api/v1/ai/explain)', () => {
    it('should return definition, workplace example, and key takeaways', async () => {
      const response = await request(app)
        .post('/api/v1/ai/explain')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          concept: 'Cross-functional Collaboration',
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      const explanation = response.body.data.explanation;
      expect(explanation.concept).toBeDefined();
      expect(explanation.definition).toBeDefined();
      expect(explanation.workplaceExample).toBeDefined();
      expect(explanation.keyTakeaways).toBeInstanceOf(Array);
      expect(explanation.keyTakeaways.length).toBeGreaterThanOrEqual(1);
    });
  });

  // -----------------------------------------------------------
  // 4. Content Summarization (FR-05.3)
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
  // 5. Practice Quiz Generation (FR-05.4) & Assessment Isolation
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
  // 6. Interaction History & IDOR Protection (FR-05.6)
  // -----------------------------------------------------------
  describe('AI Conversation History Management & IDOR Protection', () => {
    it('GET /api/v1/ai/conversations should list student conversations', async () => {
      (prisma.aIConversation.findMany as any).mockResolvedValue([sampleConversation]);

      const response = await request(app)
        .get('/api/v1/ai/conversations')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.conversations).toHaveLength(1);
    });

    it('GET /api/v1/ai/conversations/:id should reject other student access with 403 Forbidden', async () => {
      (prisma.aIConversation.findUnique as any).mockResolvedValue(sampleConversation); // owned by studentUser

      const response = await request(app)
        .get(`/api/v1/ai/conversations/${sampleConversation.id}`)
        .set('Authorization', `Bearer ${otherStudentToken}`);

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
    });

    it('GET /api/v1/ai/conversations/:id should return conversation turns to owner student', async () => {
      (prisma.aIConversation.findUnique as any).mockResolvedValue(sampleConversation);

      const response = await request(app)
        .get(`/api/v1/ai/conversations/${sampleConversation.id}`)
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.conversation.messages).toHaveLength(2);
      expect(response.body.data.conversation.messages[0].role).toBe(AIRole.USER);
    });

    it('DELETE /api/v1/ai/conversations/:id should reject other student with 403 Forbidden', async () => {
      (prisma.aIConversation.findUnique as any).mockResolvedValue(sampleConversation);

      const response = await request(app)
        .delete(`/api/v1/ai/conversations/${sampleConversation.id}`)
        .set('Authorization', `Bearer ${otherStudentToken}`);

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
    });

    it('DELETE /api/v1/ai/conversations/:id should allow owner student to delete conversation', async () => {
      (prisma.aIConversation.findUnique as any).mockResolvedValue(sampleConversation);
      (prisma.aIConversation.delete as any).mockResolvedValue(sampleConversation);

      const response = await request(app)
        .delete(`/api/v1/ai/conversations/${sampleConversation.id}`)
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.id).toBe(sampleConversation.id);
    });
  });

  // -----------------------------------------------------------
  // 7. Resilient Fallbacks for Errors & Rate Limits
  // -----------------------------------------------------------
  describe('Provider Resilience & Graceful Fallbacks', () => {
    it('should return pedagogical fallback when callOpenAI encounters an error', async () => {
      const fallback = aiService.generatePedagogicalFallback([
        { role: 'user', content: 'What is workplace accountability?' },
      ]);
      expect(fallback).toContain('In professional employability training');
    });

    it('should sanitize credentials and tokens from input text', () => {
      const textWithSecret = 'My token is eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.e30.t-ID and apiKey: "sk-12345"';
      const sanitized = aiService.sanitizeInput(textWithSecret);
      expect(sanitized).toContain('[REDACTED_TOKEN]');
      expect(sanitized).toContain('[REDACTED_CREDENTIAL]');
      expect(sanitized).not.toContain('sk-12345');
    });

    it('should fallback gracefully when provider returns malformed JSON for practice quiz', async () => {
      const spy = vi.spyOn(aiService, 'callOpenAI').mockResolvedValue('MALFORMED_NON_JSON_RESPONSE');

      const questions = await aiService.generatePracticeQuiz('Time Management', 2);
      expect(questions).toHaveLength(2);
      expect(questions[0].isPractice).toBe(true);
      expect(questions[0].options.length).toBeGreaterThanOrEqual(2);

      spy.mockRestore();
    });
  });

  // -----------------------------------------------------------
  // 8. Conditional Live OpenAI Integration Smoke Test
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
