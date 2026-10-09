import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { tokenService } from '../src/services/tokenService.js';
import {
  Role,
  AccountStatus,
  PublicationStatus,
  QuestionType,
  AttemptStatus,
  EnrollmentStatus,
} from '@prisma/client';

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
      quiz: {
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      question: {
        findFirst: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      quizAttempt: {
        findMany: vi.fn(),
        findFirst: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      quizAnswer: {
        upsert: vi.fn(),
      },
      enrollment: {
        findMany: vi.fn(),
        findUnique: vi.fn(),
      },
      lessonProgress: {
        count: vi.fn(),
      },
      auditLog: {
        create: vi.fn().mockResolvedValue({ id: 'audit-uuid' }),
      },
      $transaction: vi.fn(async (cb: any) => {
        return cb(prisma);
      }),
    },
    checkDatabaseConnection: vi.fn().mockResolvedValue({ isConnected: true, latencyMs: 2 }),
  };
});

describe('Quiz Authoring, Auto-Grading & Progress Analytics API Suite', () => {
  const studentUser = {
    id: 'user-stud-quiz',
    name: 'Quiz Student',
    email: 'quizstudent@tgl.local',
    role: Role.STUDENT,
    accountStatus: AccountStatus.ACTIVE,
  };

  const instructorUser = {
    id: 'user-inst-quiz',
    name: 'Quiz Instructor',
    email: 'quizinstructor@tgl.local',
    role: Role.INSTRUCTOR,
    accountStatus: AccountStatus.ACTIVE,
  };

  const studentToken = tokenService.signAuthToken({
    id: studentUser.id,
    email: studentUser.email,
    role: studentUser.role,
  });

  const instructorToken = tokenService.signAuthToken({
    id: instructorUser.id,
    email: instructorUser.email,
    role: instructorUser.role,
  });

  const sampleCourse = {
    id: 'course-q-1',
    title: 'Workplace Skills',
    instructorId: instructorUser.id,
    publicationStatus: PublicationStatus.PUBLISHED,
    modules: [],
    quizzes: [],
  };

  const sampleQuiz = {
    id: 'quiz-uuid-1',
    courseId: sampleCourse.id,
    title: 'Business Communication Assessment',
    instructions: 'Complete all questions within 30 minutes.',
    timeLimitMinutes: 30,
    maxAttempts: 3,
    publicationStatus: PublicationStatus.PUBLISHED,
    course: sampleCourse,
    questions: [
      {
        id: '11111111-1111-4111-8111-111111111111',
        quizId: 'quiz-uuid-1',
        questionType: QuestionType.MULTIPLE_CHOICE,
        questionText: 'Which elements are essential in an executive email subject line?',
        marks: 10,
        ordering: 1,
        answerConfig: JSON.stringify({
          options: ['Clear topic', 'Vague greeting', 'Urgency indicator', 'Sender age'],
          correctAnswers: ['clear topic', 'urgency indicator'],
          explanation: 'Executive subjects must be specific and highlight urgency.',
        }),
      },
      {
        id: '22222222-2222-4222-8222-222222222222',
        quizId: 'quiz-uuid-1',
        questionType: QuestionType.TRUE_FALSE,
        questionText: 'Active listening requires asking clarifying questions.',
        marks: 10,
        ordering: 2,
        answerConfig: JSON.stringify({
          options: ['True', 'False'],
          correctAnswers: ['true'],
          explanation: 'Clarifying questions demonstrate active comprehension.',
        }),
      },
    ],
  };

  beforeEach(() => {
    vi.clearAllMocks();

    (prisma.user.findUnique as any).mockImplementation(({ where }: { where: { id: string } }) => {
      if (where.id === studentUser.id) return Promise.resolve(studentUser);
      if (where.id === instructorUser.id) return Promise.resolve(instructorUser);
      return Promise.resolve(null);
    });
  });

  // -----------------------------------------------------------
  // 1. Quiz Authoring Tests
  // -----------------------------------------------------------
  describe('Quiz & Question Authoring', () => {
    it('POST /api/v1/courses/:courseId/quizzes should allow instructor to create a quiz', async () => {
      (prisma.course.findUnique as any).mockResolvedValue(sampleCourse);
      (prisma.quiz.create as any).mockResolvedValue(sampleQuiz);

      const response = await request(app)
        .post(`/api/v1/courses/${sampleCourse.id}/quizzes`)
        .set('Authorization', `Bearer ${instructorToken}`)
        .send({
          title: 'Business Communication Assessment',
          instructions: 'Complete all questions within 30 minutes.',
          timeLimitMinutes: 30,
          maxAttempts: 3,
          publicationStatus: PublicationStatus.PUBLISHED,
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.quiz.title).toBe(sampleQuiz.title);
    });

    it('POST /api/v1/quizzes/:quizId/questions should allow instructor to add a question', async () => {
      (prisma.quiz.findUnique as any).mockResolvedValue(sampleQuiz);
      (prisma.question.findFirst as any).mockResolvedValue(null);
      (prisma.question.create as any).mockResolvedValue({
        id: 'q-new-1',
        quizId: sampleQuiz.id,
        questionText: 'What is workplace etiquette?',
        questionType: QuestionType.SHORT_ANSWER,
        marks: 10,
        ordering: 1,
        answerConfig: JSON.stringify({
          options: [],
          correctAnswers: ['professional conduct'],
          explanation: 'Etiquette refers to professional standards.',
        }),
      });

      const response = await request(app)
        .post(`/api/v1/quizzes/${sampleQuiz.id}/questions`)
        .set('Authorization', `Bearer ${instructorToken}`)
        .send({
          questionText: 'What is workplace etiquette?',
          questionType: QuestionType.SHORT_ANSWER,
          marks: 10,
          correctAnswers: ['Professional conduct'],
          explanation: 'Etiquette refers to professional standards.',
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.question.questionText).toBe('What is workplace etiquette?');
    });

    it('GET /api/v1/quizzes/:id should return complete definition with ground truth for instructor', async () => {
      (prisma.quiz.findUnique as any).mockResolvedValue(sampleQuiz);

      const response = await request(app)
        .get(`/api/v1/quizzes/${sampleQuiz.id}`)
        .set('Authorization', `Bearer ${instructorToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.quiz.questions[0].correctAnswers).toContain('clear topic');
      expect(response.body.data.quiz.questions[0].explanation).toBeDefined();
    });
  });

  // -----------------------------------------------------------
  // 2. Student Quiz Player & Assessment Evaluation
  // -----------------------------------------------------------
  describe('Student Quiz Player & Assessment Evaluation', () => {
    it('GET /api/v1/quizzes/:id/take should return questions with ground-truth answers strictly stripped', async () => {
      (prisma.quiz.findUnique as any).mockResolvedValue(sampleQuiz);
      (prisma.enrollment.findUnique as any).mockResolvedValue({
        id: 'en-1',
        userId: studentUser.id,
        courseId: sampleCourse.id,
        status: EnrollmentStatus.ACTIVE,
      });
      (prisma.quizAttempt.findMany as any).mockResolvedValue([]); // No past attempts
      (prisma.quizAttempt.create as any).mockResolvedValue({
        id: 'att-1',
        quizId: sampleQuiz.id,
        studentId: studentUser.id,
        attemptNumber: 1,
        status: AttemptStatus.IN_PROGRESS,
        startedAt: new Date(),
      });

      const response = await request(app)
        .get(`/api/v1/quizzes/${sampleQuiz.id}/take`)
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.attempt.attemptNumber).toBe(1);

      // Verify academic integrity: ground-truth answers and explanations are stripped!
      const questions = response.body.data.questions;
      expect(questions).toHaveLength(2);
      expect(questions[0].options).toHaveLength(4);
      expect((questions[0] as any).correctAnswers).toBeUndefined();
      expect((questions[0] as any).explanation).toBeUndefined();
    });

    it('GET /api/v1/quizzes/:id/take should reject student if max attempts are exceeded', async () => {
      (prisma.quiz.findUnique as any).mockResolvedValue(sampleQuiz);
      (prisma.enrollment.findUnique as any).mockResolvedValue({
        id: 'en-1',
        userId: studentUser.id,
        courseId: sampleCourse.id,
        status: EnrollmentStatus.ACTIVE,
      });
      // 3 evaluated attempts exist (maxAttempts is 3)
      (prisma.quizAttempt.findMany as any).mockResolvedValue([
        { id: 'att-1', status: AttemptStatus.EVALUATED },
        { id: 'att-2', status: AttemptStatus.EVALUATED },
        { id: 'att-3', status: AttemptStatus.EVALUATED },
      ]);

      const response = await request(app)
        .get(`/api/v1/quizzes/${sampleQuiz.id}/take`)
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(403);
      expect(response.body.error.code).toBe('MAX_ATTEMPTS_REACHED');
    });

    it('POST /api/v1/quizzes/:id/submit should evaluate answers and compute score atomically', async () => {
      (prisma.quiz.findUnique as any).mockResolvedValue(sampleQuiz);
      (prisma.quizAttempt.findFirst as any).mockResolvedValue({
        id: 'att-1',
        quizId: sampleQuiz.id,
        studentId: studentUser.id,
        attemptNumber: 1,
        status: AttemptStatus.IN_PROGRESS,
        startedAt: new Date(),
      });

      (prisma.quizAttempt.update as any).mockResolvedValue({
        id: 'att-1',
        status: AttemptStatus.EVALUATED,
        score: 20,
        maxScore: 20,
        percentage: 100,
      });

      // Submit correct answers for both questions
      const response = await request(app)
        .post(`/api/v1/quizzes/${sampleQuiz.id}/submit`)
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          answers: [
            {
              questionId: '11111111-1111-4111-8111-111111111111',
              submittedAnswer: ['clear topic', 'urgency indicator'],
            },
            {
              questionId: '22222222-2222-4222-8222-222222222222',
              submittedAnswer: 'true',
            },
          ],
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.score).toBe(20);
      expect(response.body.data.maxScore).toBe(20);
      expect(response.body.data.percentage).toBe(100);
      expect(response.body.data.isPassed).toBe(true);
      expect(response.body.data.breakdown).toHaveLength(2);
      expect(response.body.data.breakdown[0].awardedMarks).toBe(10);
    });
  });

  // -----------------------------------------------------------
  // 3. Progress Analytics Tests
  // -----------------------------------------------------------
  describe('Progress Analytics & Reporting', () => {
    it('GET /api/v1/progress/summary should return comprehensive student dashboard metrics', async () => {
      (prisma.enrollment.findMany as any).mockResolvedValue([
        {
          id: 'en-1',
          status: EnrollmentStatus.ACTIVE,
          enrolledAt: new Date(),
          completedAt: null,
          course: {
            id: sampleCourse.id,
            title: sampleCourse.title,
            modules: [
              {
                lessons: [{ id: 'l-1' }, { id: 'l-2' }],
              },
            ],
          },
        },
      ]);
      (prisma.lessonProgress.count as any).mockResolvedValue(2);
      (prisma.quizAttempt.findMany as any).mockResolvedValue([
        { percentage: 85, score: 17, maxScore: 20 },
        { percentage: 95, score: 19, maxScore: 20 },
      ]);

      const response = await request(app)
        .get('/api/v1/progress/summary')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.summary.enrolledCoursesCount).toBe(1);
      expect(response.body.data.summary.totalLessonsCompleted).toBe(2);
      expect(response.body.data.summary.totalQuizzesAttempted).toBe(2);
      expect(response.body.data.summary.averageQuizScore).toBe(90);
    });

    it('GET /api/v1/courses/:courseId/analytics should return instructor course analytics', async () => {
      (prisma.course.findUnique as any).mockResolvedValue({
        ...sampleCourse,
        modules: [{ lessons: [{ id: 'l-1' }] }],
        quizzes: [{ id: 'q-1', title: 'Quiz 1' }],
      });
      (prisma.enrollment.findMany as any).mockResolvedValue([
        {
          id: 'en-1',
          userId: studentUser.id,
          status: EnrollmentStatus.COMPLETED,
          enrolledAt: new Date(),
          completedAt: new Date(),
          user: studentUser,
        },
      ]);
      (prisma.lessonProgress.count as any).mockResolvedValue(1);
      (prisma.quizAttempt.findMany as any).mockResolvedValue([{ percentage: 90 }]);

      const response = await request(app)
        .get(`/api/v1/courses/${sampleCourse.id}/analytics`)
        .set('Authorization', `Bearer ${instructorToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.overview.totalStudents).toBe(1);
      expect(response.body.data.overview.completedStudents).toBe(1);
      expect(response.body.data.overview.averageCompletionPercentage).toBe(100);
      expect(response.body.data.quizzes[0].averageScore).toBe(90);
    });
  });
});
