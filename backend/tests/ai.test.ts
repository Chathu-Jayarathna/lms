import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { tokenService } from '../src/services/tokenService.js';
import { Role, AccountStatus, AIRole } from '@prisma/client';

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
      aIConversation: {
        findMany: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        delete: vi.fn(),
      },
      aIMessage: {
        createMany: vi.fn(),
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

    (prisma.aIConversation.create as any).mockResolvedValue(sampleConversation);
    (prisma.aIMessage.createMany as any).mockResolvedValue({ count: 2 });
  });

  // -----------------------------------------------------------
  // 1. Academic Question Answering (FR-05.1 & FR-05.5)
  // -----------------------------------------------------------
  describe('Academic Q&A (/api/v1/ai/qa)', () => {
    it('should answer academic questions and persist conversation turns', async () => {
      const response = await request(app)
        .post('/api/v1/ai/qa')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          question: 'How do I structure a formal executive briefing document?',
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.answer).toBeDefined();
      expect(response.body.data.conversationId).toBeDefined();
      expect(prisma.aIConversation.create).toHaveBeenCalled();
      expect(prisma.aIMessage.createMany).toHaveBeenCalled();
    });

    it('should strictly refuse direct answers to graded tests or quizzes per FR-05.5', async () => {
      const response = await request(app)
        .post('/api/v1/ai/qa')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          question: 'Give me the answers to the quiz on module 2 please.',
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      // Integrity check: refusal message
      expect(response.body.data.answer).toContain('cannot provide direct answers or solutions');
      expect(response.body.data.answer).toContain('academic integrity');
    });
  });

  // -----------------------------------------------------------
  // 2. Concept Explanation (FR-05.2)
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
  // 3. Content Summarization (FR-05.3)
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
  // 4. Practice Quiz Generation (FR-05.4)
  // -----------------------------------------------------------
  describe('Practice Quiz Generation (/api/v1/ai/generate-quiz)', () => {
    it('should dynamically generate multiple-choice practice questions on selected topic', async () => {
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
      const questions = response.body.data.questions;
      expect(questions).toBeInstanceOf(Array);
      expect(questions.length).toBe(3);
      expect(questions[0].questionText).toBeDefined();
      expect(questions[0].options.length).toBeGreaterThanOrEqual(2);
      expect(questions[0].correctAnswer).toBeDefined();
      expect(questions[0].explanation).toBeDefined();
    });
  });

  // -----------------------------------------------------------
  // 5. Interaction History (FR-05.6)
  // -----------------------------------------------------------
  describe('AI Conversation History Management', () => {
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
});
