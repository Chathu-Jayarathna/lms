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
        findMany: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      question: {
        findMany: vi.fn(),
        findFirst: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      quizAttempt: {
        count: vi.fn(),
        findMany: vi.fn(),
        findFirst: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      quizAnswer: {
        findMany: vi.fn(),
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
        if (typeof cb === 'function') {
          return cb(prisma);
        }
        return Promise.all(cb);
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

  const otherStudentUser = {
    id: 'user-stud-quiz-2',
    name: 'Quiz Student Two',
    email: 'quizstudent2@tgl.local',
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

  const otherInstructorUser = {
    id: 'user-inst-quiz-2',
    name: 'Other Instructor',
    email: 'otherinstructor@tgl.local',
    role: Role.INSTRUCTOR,
    accountStatus: AccountStatus.ACTIVE,
  };

  const adminUser = {
    id: 'user-admin-quiz',
    name: 'Admin User',
    email: 'adminquiz@tgl.local',
    role: Role.ADMIN,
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

  const instructorToken = tokenService.signAuthToken({
    id: instructorUser.id,
    email: instructorUser.email,
    role: instructorUser.role,
  });

  const otherInstructorToken = tokenService.signAuthToken({
    id: otherInstructorUser.id,
    email: otherInstructorUser.email,
    role: otherInstructorUser.role,
  });

  const sampleCourse = {
    id: 'course-q-1',
    title: 'Workplace Skills',
    instructorId: instructorUser.id,
    publicationStatus: PublicationStatus.PUBLISHED,
    modules: [],
    quizzes: [],
  };

  const question1UUID = '11111111-1111-4111-8111-111111111111';
  const question2UUID = '22222222-2222-4222-8222-222222222222';
  const questionPartialUUID = '33333333-3333-4333-8333-333333333333';
  const foreignQuestionUUID = '99999999-9999-4999-8999-999999999999';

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
        id: question1UUID,
        quizId: 'quiz-uuid-1',
        questionType: QuestionType.MULTIPLE_CHOICE,
        questionText: 'Which elements are essential in an executive email subject line?',
        marks: 10,
        ordering: 1,
        answerConfig: JSON.stringify({
          options: ['Clear topic', 'Vague greeting', 'Urgency indicator', 'Sender age'],
          correctAnswers: ['clear topic', 'urgency indicator'],
          explanation: 'Executive subjects must be specific and highlight urgency.',
          allowPartial: false,
        }),
      },
      {
        id: question2UUID,
        quizId: 'quiz-uuid-1',
        questionType: QuestionType.TRUE_FALSE,
        questionText: 'Active listening requires asking clarifying questions.',
        marks: 10,
        ordering: 2,
        answerConfig: JSON.stringify({
          options: ['True', 'False'],
          correctAnswers: ['true'],
          explanation: 'Clarifying questions demonstrate active comprehension.',
          allowPartial: false,
        }),
      },
    ],
  };

  beforeEach(() => {
    vi.clearAllMocks();

    (prisma.user.findUnique as any).mockImplementation(({ where }: { where: { id: string } }) => {
      if (where.id === studentUser.id) return Promise.resolve(studentUser);
      if (where.id === otherStudentUser.id) return Promise.resolve(otherStudentUser);
      if (where.id === instructorUser.id) return Promise.resolve(instructorUser);
      if (where.id === otherInstructorUser.id) return Promise.resolve(otherInstructorUser);
      if (where.id === adminUser.id) return Promise.resolve(adminUser);
      return Promise.resolve(null);
    });
  });

  // -----------------------------------------------------------
  // 1. Quiz Authoring & Publication Tests
  // -----------------------------------------------------------
  describe('Quiz Authoring & Publication Management', () => {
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

    it('POST /api/v1/courses/:courseId/quizzes should reject unauthorized instructor with 403 Forbidden', async () => {
      (prisma.course.findUnique as any).mockResolvedValue(sampleCourse);

      const response = await request(app)
        .post(`/api/v1/courses/${sampleCourse.id}/quizzes`)
        .set('Authorization', `Bearer ${otherInstructorToken}`)
        .send({
          title: 'Unauthorized Quiz',
          timeLimitMinutes: 30,
          maxAttempts: 3,
        });

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
    });

    it('PATCH /api/v1/quizzes/:id should update quiz metadata', async () => {
      (prisma.quiz.findUnique as any).mockResolvedValue({
        ...sampleQuiz,
        course: sampleCourse,
      });
      (prisma.quiz.update as any).mockResolvedValue({
        ...sampleQuiz,
        title: 'Updated Quiz Title',
      });

      const response = await request(app)
        .patch(`/api/v1/quizzes/${sampleQuiz.id}`)
        .set('Authorization', `Bearer ${instructorToken}`)
        .send({
          title: 'Updated Quiz Title',
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.quiz.title).toBe('Updated Quiz Title');
    });

    it('POST /api/v1/quizzes/:id/publish should publish quiz', async () => {
      (prisma.quiz.findUnique as any).mockResolvedValue({
        ...sampleQuiz,
        course: sampleCourse,
        publicationStatus: PublicationStatus.DRAFT,
      });
      (prisma.quiz.update as any).mockResolvedValue({
        ...sampleQuiz,
        publicationStatus: PublicationStatus.PUBLISHED,
      });

      const response = await request(app)
        .post(`/api/v1/quizzes/${sampleQuiz.id}/publish`)
        .set('Authorization', `Bearer ${instructorToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.quiz.publicationStatus).toBe(PublicationStatus.PUBLISHED);
    });

    it('POST /api/v1/quizzes/:id/publish should reject publishing a quiz with 0 questions', async () => {
      (prisma.quiz.findUnique as any).mockResolvedValue({
        ...sampleQuiz,
        course: sampleCourse,
        questions: [],
      });

      const response = await request(app)
        .post(`/api/v1/quizzes/${sampleQuiz.id}/publish`)
        .set('Authorization', `Bearer ${instructorToken}`);

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain('Cannot publish a quiz with 0 questions');
    });

    it('GET /api/v1/courses/:courseId/quizzes should list published quizzes for enrolled students', async () => {
      (prisma.course.findUnique as any).mockResolvedValue(sampleCourse);
      (prisma.enrollment.findUnique as any).mockResolvedValue({
        id: 'en-1',
        userId: studentUser.id,
        courseId: sampleCourse.id,
        status: EnrollmentStatus.ACTIVE,
      });
      (prisma.quiz.findMany as any).mockResolvedValue([
        {
          ...sampleQuiz,
          _count: { questions: 2, attempts: 1 },
        },
      ]);
      (prisma.quizAttempt.findMany as any).mockResolvedValue([]);

      const response = await request(app)
        .get(`/api/v1/courses/${sampleCourse.id}/quizzes`)
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.quizzes).toHaveLength(1);
      expect(response.body.data.quizzes[0].questionCount).toBe(2);
      expect(response.body.data.quizzes[0].remainingAttempts).toBe(3);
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

    it('GET /api/v1/quizzes/:id should return sanitized quiz with answers withheld for student', async () => {
      (prisma.quiz.findUnique as any).mockResolvedValue(sampleQuiz);
      (prisma.enrollment.findUnique as any).mockResolvedValue({
        id: 'en-1',
        userId: studentUser.id,
        courseId: sampleCourse.id,
        status: EnrollmentStatus.ACTIVE,
      });
      (prisma.quizAttempt.count as any).mockResolvedValue(0);

      const response = await request(app)
        .get(`/api/v1/quizzes/${sampleQuiz.id}`)
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.quiz.questions[0].options).toHaveLength(4);
      expect((response.body.data.quiz.questions[0] as any).correctAnswers).toBeUndefined();
      expect((response.body.data.quiz.questions[0] as any).explanation).toBeUndefined();
    });
  });

  // -----------------------------------------------------------
  // 2. Question Authoring, Reordering & Deletion Tests
  // -----------------------------------------------------------
  describe('Question Authoring, Reordering & Deletion', () => {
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
          allowPartial: false,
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

    it('POST /api/v1/quizzes/:quizId/questions should reject colliding ordering with 400 INVALID_ORDERING', async () => {
      (prisma.quiz.findUnique as any).mockResolvedValue(sampleQuiz);
      // Existing question with ordering 1 found
      (prisma.question.findFirst as any).mockResolvedValue(sampleQuiz.questions[0]);

      const response = await request(app)
        .post(`/api/v1/quizzes/${sampleQuiz.id}/questions`)
        .set('Authorization', `Bearer ${instructorToken}`)
        .send({
          questionText: 'Colliding Ordering Question',
          questionType: QuestionType.TRUE_FALSE,
          ordering: 1,
          correctAnswers: ['True'],
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('INVALID_ORDERING');
    });

    it('POST /api/v1/quizzes/:quizId/questions/reorder should reorder questions using negative-offset transaction', async () => {
      (prisma.quiz.findUnique as any).mockResolvedValue(sampleQuiz);
      (prisma.question.findMany as any).mockResolvedValue(sampleQuiz.questions);

      const response = await request(app)
        .post(`/api/v1/quizzes/${sampleQuiz.id}/questions/reorder`)
        .set('Authorization', `Bearer ${instructorToken}`)
        .send({
          questions: [
            { questionId: question1UUID, ordering: 2 },
            { questionId: question2UUID, ordering: 1 },
          ],
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(prisma.$transaction).toHaveBeenCalled();
    });

    it('DELETE /api/v1/quizzes/questions/:id should delete question', async () => {
      (prisma.question.findUnique as any).mockResolvedValue({
        ...sampleQuiz.questions[0],
        quiz: { course: sampleCourse },
      });
      (prisma.question.delete as any).mockResolvedValue(sampleQuiz.questions[0]);

      const response = await request(app)
        .delete(`/api/v1/quizzes/questions/${question1UUID}`)
        .set('Authorization', `Bearer ${instructorToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.id).toBe(question1UUID);
    });
  });

  // -----------------------------------------------------------
  // 3. Student Attempt Flow, Time Limits & Attempt Limits
  // -----------------------------------------------------------
  describe('Student Attempt Flow, Time Limits & Attempt Limits', () => {
    it('POST /api/v1/quizzes/:quizId/attempts should allow enrolled student to start new attempt', async () => {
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
        .post(`/api/v1/quizzes/${sampleQuiz.id}/attempts`)
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.attempt.attemptNumber).toBe(1);
      expect(response.body.data.questions).toHaveLength(2);
      expect((response.body.data.questions[0] as any).correctAnswers).toBeUndefined();
    });

    it('POST /api/v1/quizzes/:quizId/attempts should reject attempt on unpublished draft quiz', async () => {
      (prisma.quiz.findUnique as any).mockResolvedValue({
        ...sampleQuiz,
        publicationStatus: PublicationStatus.DRAFT,
      });
      (prisma.enrollment.findUnique as any).mockResolvedValue({
        id: 'en-1',
        userId: studentUser.id,
        courseId: sampleCourse.id,
        status: EnrollmentStatus.ACTIVE,
      });

      const response = await request(app)
        .post(`/api/v1/quizzes/${sampleQuiz.id}/attempts`)
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(400);
      expect(response.body.error.message).toContain('not currently published');
    });

    it('POST /api/v1/quizzes/:quizId/attempts should reject non-enrolled student with 403 ENROLLMENT_REQUIRED', async () => {
      (prisma.quiz.findUnique as any).mockResolvedValue(sampleQuiz);
      (prisma.enrollment.findUnique as any).mockResolvedValue(null); // Not enrolled

      const response = await request(app)
        .post(`/api/v1/quizzes/${sampleQuiz.id}/attempts`)
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(403);
      expect(response.body.error.code).toBe('ENROLLMENT_REQUIRED');
    });

    it('POST /api/v1/quizzes/:quizId/attempts should reject student if max attempts are exceeded', async () => {
      (prisma.quiz.findUnique as any).mockResolvedValue(sampleQuiz);
      (prisma.enrollment.findUnique as any).mockResolvedValue({
        id: 'en-1',
        userId: studentUser.id,
        courseId: sampleCourse.id,
        status: EnrollmentStatus.ACTIVE,
      });
      (prisma.quizAttempt.findMany as any).mockResolvedValue([
        { id: 'att-1', status: AttemptStatus.EVALUATED },
        { id: 'att-2', status: AttemptStatus.EVALUATED },
        { id: 'att-3', status: AttemptStatus.EVALUATED },
      ]);

      const response = await request(app)
        .post(`/api/v1/quizzes/${sampleQuiz.id}/attempts`)
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(403);
      expect(response.body.error.code).toBe('MAX_ATTEMPTS_REACHED');
    });

    it('POST /api/v1/quizzes/:quizId/attempts should enforce server-side timer expiration on stale active attempts', async () => {
      (prisma.quiz.findUnique as any).mockResolvedValue(sampleQuiz);
      (prisma.enrollment.findUnique as any).mockResolvedValue({
        id: 'en-1',
        userId: studentUser.id,
        courseId: sampleCourse.id,
        status: EnrollmentStatus.ACTIVE,
      });

      // Active attempt started 60 minutes ago (timeLimit is 30 mins)
      const staleStartedAt = new Date(Date.now() - 60 * 60 * 1000);
      (prisma.quizAttempt.findMany as any).mockResolvedValue([
        {
          id: 'att-stale',
          status: AttemptStatus.IN_PROGRESS,
          startedAt: staleStartedAt,
        },
      ]);
      (prisma.quizAttempt.update as any).mockResolvedValue({
        id: 'att-stale',
        status: AttemptStatus.TIMED_OUT,
      });
      (prisma.quizAttempt.create as any).mockResolvedValue({
        id: 'att-new',
        attemptNumber: 2,
        status: AttemptStatus.IN_PROGRESS,
        startedAt: new Date(),
      });

      const response = await request(app)
        .post(`/api/v1/quizzes/${sampleQuiz.id}/attempts`)
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(200);
      // Verified that stale attempt was updated to TIMED_OUT
      expect(prisma.quizAttempt.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'att-stale' },
          data: { status: AttemptStatus.TIMED_OUT },
        })
      );
    });
  });

  // -----------------------------------------------------------
  // 4. Draft Answers & Answer Tampering Prevention
  // -----------------------------------------------------------
  describe('Draft Answers & Answer Tampering Prevention', () => {
    it('PUT /api/v1/attempts/:attemptId/answers should save draft in-progress answers', async () => {
      (prisma.quizAttempt.findUnique as any).mockResolvedValue({
        id: 'att-active',
        studentId: studentUser.id,
        status: AttemptStatus.IN_PROGRESS,
        startedAt: new Date(),
        quiz: sampleQuiz,
      });
      (prisma.quizAnswer.upsert as any).mockResolvedValue({});

      const response = await request(app)
        .put('/api/v1/attempts/att-active/answers')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          answers: [
            {
              questionId: question1UUID,
              submittedAnswer: ['clear topic'],
            },
          ],
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.savedCount).toBe(1);
    });

    it('PUT /api/v1/attempts/:attemptId/answers should reject tampering with foreign question not in quiz', async () => {
      (prisma.quizAttempt.findUnique as any).mockResolvedValue({
        id: 'att-active',
        studentId: studentUser.id,
        status: AttemptStatus.IN_PROGRESS,
        startedAt: new Date(),
        quiz: sampleQuiz,
      });

      const response = await request(app)
        .put('/api/v1/attempts/att-active/answers')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          answers: [
            {
              questionId: foreignQuestionUUID,
              submittedAnswer: 'tampered answer',
            },
          ],
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('INVALID_QUESTION');
    });

    it('PUT /api/v1/attempts/:attemptId/answers should reject student modifying another student attempt with 403 Forbidden', async () => {
      (prisma.quizAttempt.findUnique as any).mockResolvedValue({
        id: 'att-other',
        studentId: otherStudentUser.id, // Belongs to different student
        status: AttemptStatus.IN_PROGRESS,
        startedAt: new Date(),
        quiz: sampleQuiz,
      });

      const response = await request(app)
        .put('/api/v1/attempts/att-other/answers')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          answers: [
            {
              questionId: question1UUID,
              submittedAnswer: ['clear topic'],
            },
          ],
        });

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
    });

    it('PUT /api/v1/attempts/:attemptId/answers should reject saving answers when attempt has timed out', async () => {
      const expiredStartedAt = new Date(Date.now() - 40 * 60 * 1000); // 40 mins ago (limit 30 mins)
      (prisma.quizAttempt.findUnique as any).mockResolvedValue({
        id: 'att-expired',
        studentId: studentUser.id,
        status: AttemptStatus.IN_PROGRESS,
        startedAt: expiredStartedAt,
        quiz: sampleQuiz,
      });

      const response = await request(app)
        .put('/api/v1/attempts/att-expired/answers')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          answers: [
            {
              questionId: question1UUID,
              submittedAnswer: ['clear topic'],
            },
          ],
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('TIME_LIMIT_EXCEEDED');
    });
  });

  // -----------------------------------------------------------
  // 5. Grading, Partial Scoring & Duplicate Submission Safety
  // -----------------------------------------------------------
  describe('Grading, Partial Scoring & Duplicate Submission Safety', () => {
    it('POST /api/v1/attempts/:attemptId/submit should award full credit for correct objective answers', async () => {
      (prisma.quizAttempt.findUnique as any).mockResolvedValue({
        id: 'att-1',
        quizId: sampleQuiz.id,
        studentId: studentUser.id,
        attemptNumber: 1,
        status: AttemptStatus.IN_PROGRESS,
        startedAt: new Date(),
        quiz: sampleQuiz,
      });
      (prisma.quizAnswer.findMany as any).mockResolvedValue([]);
      (prisma.quizAnswer.upsert as any).mockResolvedValue({});
      (prisma.quizAttempt.update as any).mockResolvedValue({
        id: 'att-1',
        status: AttemptStatus.EVALUATED,
        score: 20,
        maxScore: 20,
        percentage: 100,
        answers: [],
      });

      const response = await request(app)
        .post('/api/v1/attempts/att-1/submit')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          answers: [
            {
              questionId: question1UUID,
              submittedAnswer: ['clear topic', 'urgency indicator'],
            },
            {
              questionId: question2UUID,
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
    });

    it('POST /api/v1/attempts/:attemptId/submit should award partial credit when allowPartial is true', async () => {
      const partialQuiz = {
        ...sampleQuiz,
        questions: [
          {
            id: questionPartialUUID,
            quizId: 'quiz-uuid-1',
            questionType: QuestionType.MULTIPLE_CHOICE,
            questionText: 'Select 2 vital interview soft skills.',
            marks: 10,
            ordering: 1,
            answerConfig: JSON.stringify({
              options: ['Communication', 'Punctuality', 'Arrogance', 'Disinterest'],
              correctAnswers: ['communication', 'punctuality'],
              explanation: 'Communication and punctuality are vital.',
              allowPartial: true, // Partial scoring enabled
            }),
          },
        ],
      };

      (prisma.quizAttempt.findUnique as any).mockResolvedValue({
        id: 'att-partial',
        quizId: partialQuiz.id,
        studentId: studentUser.id,
        attemptNumber: 1,
        status: AttemptStatus.IN_PROGRESS,
        startedAt: new Date(),
        quiz: partialQuiz,
      });
      (prisma.quizAnswer.findMany as any).mockResolvedValue([]);
      (prisma.quizAnswer.upsert as any).mockResolvedValue({});
      (prisma.quizAttempt.update as any).mockResolvedValue({
        id: 'att-partial',
        status: AttemptStatus.EVALUATED,
        score: 5,
        maxScore: 10,
        percentage: 50,
      });

      // Student chooses only 1 of the 2 correct answers (Communication)
      const response = await request(app)
        .post('/api/v1/attempts/att-partial/submit')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          answers: [
            {
              questionId: questionPartialUUID,
              submittedAnswer: ['communication'],
            },
          ],
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      // Awarded 5 out of 10 marks (50%)
      expect(response.body.data.score).toBe(5);
      expect(response.body.data.breakdown[0].awardedMarks).toBe(5);
    });

    it('POST /api/v1/attempts/:attemptId/submit should return existing evaluation idempotently on duplicate submission', async () => {
      (prisma.quizAttempt.findUnique as any).mockResolvedValue({
        id: 'att-already-evaluated',
        quizId: sampleQuiz.id,
        studentId: studentUser.id,
        attemptNumber: 1,
        status: AttemptStatus.EVALUATED, // Already evaluated
        score: 20,
        maxScore: 20,
        percentage: 100,
        quiz: sampleQuiz,
      });
      (prisma.quizAnswer.findMany as any).mockResolvedValue([
        {
          questionId: question1UUID,
          awardedMarks: 10,
          feedback: 'Correct (+10 marks).',
        },
      ]);

      const response = await request(app)
        .post('/api/v1/attempts/att-already-evaluated/submit')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          answers: [],
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.status).toBe(AttemptStatus.EVALUATED);
      expect(response.body.data.score).toBe(20);
      expect(response.body.message).toContain('already submitted');
      // No re-update was triggered
      expect(prisma.quizAttempt.update).not.toHaveBeenCalled();
    });

    it('POST /api/v1/attempts/:attemptId/submit should mark TIMED_OUT with 0 marks if submitted late', async () => {
      const lateStartedAt = new Date(Date.now() - 45 * 60 * 1000); // 45 minutes ago (limit 30 mins)
      (prisma.quizAttempt.findUnique as any).mockResolvedValue({
        id: 'att-late',
        quizId: sampleQuiz.id,
        studentId: studentUser.id,
        attemptNumber: 1,
        status: AttemptStatus.IN_PROGRESS,
        startedAt: lateStartedAt,
        quiz: sampleQuiz,
      });
      (prisma.quizAnswer.findMany as any).mockResolvedValue([]);
      (prisma.quizAnswer.upsert as any).mockResolvedValue({});
      (prisma.quizAttempt.update as any).mockResolvedValue({
        id: 'att-late',
        status: AttemptStatus.TIMED_OUT,
        score: 0,
        maxScore: 20,
        percentage: 0,
      });

      const response = await request(app)
        .post('/api/v1/attempts/att-late/submit')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          answers: [
            {
              questionId: question1UUID,
              submittedAnswer: ['clear topic', 'urgency indicator'],
            },
          ],
        });

      expect(response.status).toBe(200);
      expect(response.body.data.status).toBe(AttemptStatus.TIMED_OUT);
      expect(response.body.data.isLate).toBe(true);
      expect(response.body.data.score).toBe(0);
    });
  });

  // -----------------------------------------------------------
  // 6. Attempt History & Instructor Results Tests
  // -----------------------------------------------------------
  describe('Attempt History & Instructor Results', () => {
    it('GET /api/v1/student/quiz-attempts should return student attempt history', async () => {
      (prisma.quizAttempt.findMany as any).mockResolvedValue([
        {
          id: 'att-1',
          quizId: sampleQuiz.id,
          studentId: studentUser.id,
          attemptNumber: 1,
          status: AttemptStatus.EVALUATED,
          score: 20,
          maxScore: 20,
          percentage: 100,
          startedAt: new Date(),
          submittedAt: new Date(),
          quiz: sampleQuiz,
          answers: [],
        },
      ]);

      const response = await request(app)
        .get('/api/v1/student/quiz-attempts')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.attempts).toHaveLength(1);
      expect(response.body.data.attempts[0].percentage).toBe(100);
    });

    it('GET /api/v1/instructor/quizzes/:quizId/results should return class results and analytics to assigned instructor', async () => {
      (prisma.quiz.findUnique as any).mockResolvedValue({
        ...sampleQuiz,
        course: sampleCourse,
      });
      (prisma.quizAttempt.findMany as any).mockResolvedValue([
        {
          id: 'att-1',
          studentId: studentUser.id,
          status: AttemptStatus.EVALUATED,
          percentage: 100,
          student: studentUser,
          answers: [],
        },
        {
          id: 'att-2',
          studentId: otherStudentUser.id,
          status: AttemptStatus.EVALUATED,
          percentage: 60,
          student: otherStudentUser,
          answers: [],
        },
      ]);

      const response = await request(app)
        .get(`/api/v1/instructor/quizzes/${sampleQuiz.id}/results`)
        .set('Authorization', `Bearer ${instructorToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.analytics.totalAttempts).toBe(2);
      expect(response.body.data.analytics.averageScore).toBe(80);
      expect(response.body.data.analytics.passedCount).toBe(1);
      expect(response.body.data.analytics.passRate).toBe(50);
      expect(response.body.data.attempts).toHaveLength(2);
    });

    it('GET /api/v1/instructor/quizzes/:quizId/results should reject cross-instructor with 403 FORBIDDEN_RESOURCE', async () => {
      (prisma.quiz.findUnique as any).mockResolvedValue({
        ...sampleQuiz,
        course: sampleCourse,
      });

      const response = await request(app)
        .get(`/api/v1/instructor/quizzes/${sampleQuiz.id}/results`)
        .set('Authorization', `Bearer ${otherInstructorToken}`);

      expect(response.status).toBe(403);
      expect(response.body.error.code).toBe('FORBIDDEN_RESOURCE');
    });

    it('GET /api/v1/instructor/quizzes/:quizId/results should reject student with 403 Forbidden', async () => {
      const response = await request(app)
        .get(`/api/v1/instructor/quizzes/${sampleQuiz.id}/results`)
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
    });
  });

  // -----------------------------------------------------------
  // 7. Progress Analytics & Dashboard Reporting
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

  // -----------------------------------------------------------
  // 8. Assessment Privacy, Resume Draft State & Instructor Manual Grading
  // -----------------------------------------------------------
  describe('Assessment Privacy, Resume Draft State & Instructor Manual Grading', () => {
    it('POST /api/v1/quizzes/:quizId/attempts should resume active in-progress attempt and restore draft answers', async () => {
      (prisma.quiz.findUnique as any).mockResolvedValue(sampleQuiz);
      (prisma.enrollment.findUnique as any).mockResolvedValue({
        id: 'en-1',
        userId: studentUser.id,
        courseId: sampleCourse.id,
        status: EnrollmentStatus.ACTIVE,
      });
      // Active in-progress attempt started 5 minutes ago
      const activeStartedAt = new Date(Date.now() - 5 * 60 * 1000);
      (prisma.quizAttempt.findMany as any).mockResolvedValue([
        {
          id: 'att-resume-1',
          quizId: sampleQuiz.id,
          studentId: studentUser.id,
          attemptNumber: 1,
          status: AttemptStatus.IN_PROGRESS,
          startedAt: activeStartedAt,
        },
      ]);
      (prisma.quizAnswer.findMany as any).mockResolvedValue([
        {
          attemptId: 'att-resume-1',
          questionId: question1UUID,
          submittedAnswer: JSON.stringify(['Clear topic']),
        },
      ]);

      const response = await request(app)
        .post(`/api/v1/quizzes/${sampleQuiz.id}/attempts`)
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.attempt.id).toBe('att-resume-1');
      expect(response.body.data.attempt.answers[question1UUID]).toEqual(['Clear topic']);
      expect(response.body.data.attempt.remainingTimeSeconds).toBeLessThanOrEqual(25 * 60);
      expect(response.body.data.attempt.remainingTimeSeconds).toBeGreaterThan(24 * 60);
    });

    it('POST /api/v1/attempts/:attemptId/submit should evaluate option indices accurately to option text', async () => {
      (prisma.quizAttempt.findUnique as any).mockResolvedValue({
        id: 'att-indices',
        quizId: sampleQuiz.id,
        studentId: studentUser.id,
        attemptNumber: 1,
        status: AttemptStatus.IN_PROGRESS,
        startedAt: new Date(),
        quiz: sampleQuiz,
      });
      (prisma.quizAnswer.findMany as any).mockResolvedValue([]);
      (prisma.quizAnswer.upsert as any).mockResolvedValue({});
      (prisma.quizAttempt.update as any).mockResolvedValue({
        id: 'att-indices',
        status: AttemptStatus.EVALUATED,
        score: 20,
        maxScore: 20,
        percentage: 100,
      });

      // Question 1 options: ['Clear topic', 'Vague greeting', 'Urgency indicator', 'Sender age']
      // Correct: ['clear topic', 'urgency indicator'] => indices 0 and 2
      // Question 2 options: ['True', 'False'] => index 0
      const response = await request(app)
        .post('/api/v1/attempts/att-indices/submit')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          answers: [
            {
              questionId: question1UUID,
              submittedAnswer: [0, 2],
            },
            {
              questionId: question2UUID,
              submittedAnswer: 0,
            },
          ],
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.score).toBe(20);
      expect(response.body.data.percentage).toBe(100);
      expect(response.body.data.isPassed).toBe(true);
    });

    it('GET /api/v1/attempts/:attemptId should provide question breakdown with explanations when evaluated', async () => {
      (prisma.quizAttempt.findUnique as any).mockResolvedValue({
        id: 'att-evaluated-1',
        quizId: sampleQuiz.id,
        studentId: studentUser.id,
        attemptNumber: 1,
        status: AttemptStatus.EVALUATED,
        score: 20,
        maxScore: 20,
        percentage: 100,
        quiz: sampleQuiz,
        answers: [
          {
            id: 'ans-1',
            attemptId: 'att-evaluated-1',
            questionId: question1UUID,
            submittedAnswer: JSON.stringify(['Clear topic', 'Urgency indicator']),
            awardedMarks: 10,
            feedback: 'Correct (+10 marks).',
            question: sampleQuiz.questions[0],
          },
          {
            id: 'ans-2',
            attemptId: 'att-evaluated-1',
            questionId: question2UUID,
            submittedAnswer: JSON.stringify('true'),
            awardedMarks: 10,
            feedback: 'Correct (+10 marks).',
            question: sampleQuiz.questions[1],
          },
        ],
        student: studentUser,
      });

      const response = await request(app)
        .get('/api/v1/attempts/att-evaluated-1')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.attempt.results).toHaveLength(2);
      expect(response.body.data.attempt.results[0].isCorrect).toBe(true);
      expect(response.body.data.attempt.results[0].marksAwarded).toBe(10);
      expect(response.body.data.attempt.results[0].explanation).toBeDefined();
    });

    it('GET /api/v1/attempts/:attemptId should strictly withhold answer keys and explanations while IN_PROGRESS', async () => {
      (prisma.quizAttempt.findUnique as any).mockResolvedValue({
        id: 'att-inprog-1',
        quizId: sampleQuiz.id,
        studentId: studentUser.id,
        attemptNumber: 1,
        status: AttemptStatus.IN_PROGRESS,
        score: 0,
        maxScore: 20,
        percentage: 0,
        quiz: sampleQuiz,
        answers: [
          {
            id: 'ans-draft-1',
            attemptId: 'att-inprog-1',
            questionId: question1UUID,
            submittedAnswer: JSON.stringify(['Clear topic']),
            awardedMarks: 0,
            feedback: null,
            question: sampleQuiz.questions[0],
          },
        ],
        student: studentUser,
      });

      const response = await request(app)
        .get('/api/v1/attempts/att-inprog-1')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      // Results should be undefined during active in-progress attempt
      expect(response.body.data.attempt.results).toBeUndefined();
      // Quiz questions should not expose explanations or correctAnswers to student
      expect(response.body.data.attempt.quiz.questions[0].explanation).toBeUndefined();
      expect(response.body.data.attempt.quiz.questions[0].correctAnswers).toBeUndefined();
    });

    it('PATCH /api/v1/attempts/:attemptId/grade should allow course instructor to manually grade attempt', async () => {
      (prisma.quizAttempt.findUnique as any).mockResolvedValue({
        id: 'att-manual-1',
        quizId: sampleQuiz.id,
        studentId: studentUser.id,
        attemptNumber: 1,
        status: AttemptStatus.SUBMITTED,
        score: 10,
        maxScore: 20,
        percentage: 50,
        quiz: sampleQuiz,
        answers: [
          {
            id: 'ans-1',
            attemptId: 'att-manual-1',
            questionId: question1UUID,
            submittedAnswer: JSON.stringify(['Clear topic']),
            awardedMarks: 0,
          },
        ],
      });
      (prisma.quizAnswer.upsert as any).mockResolvedValue({});
      (prisma.quizAnswer.findMany as any).mockResolvedValue([
        {
          id: 'ans-1',
          attemptId: 'att-manual-1',
          questionId: question1UUID,
          awardedMarks: 10,
          feedback: 'Instructor review: Full credit awarded.',
        },
      ]);
      (prisma.quizAttempt.update as any).mockResolvedValue({
        id: 'att-manual-1',
        quizId: sampleQuiz.id,
        studentId: studentUser.id,
        attemptNumber: 1,
        status: AttemptStatus.EVALUATED,
        score: 10,
        maxScore: 20,
        percentage: 50,
      });

      const response = await request(app)
        .patch('/api/v1/attempts/att-manual-1/grade')
        .set('Authorization', `Bearer ${instructorToken}`)
        .send({
          grades: [
            {
              questionId: question1UUID,
              awardedMarks: 10,
              feedback: 'Instructor review: Full credit awarded.',
            },
          ],
          overallFeedback: 'Good effort, well demonstrated.',
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.attempt.status).toBe(AttemptStatus.EVALUATED);
    });

    it('PATCH /api/v1/attempts/:attemptId/grade should reject non-instructor student with 403 Forbidden', async () => {
      const response = await request(app)
        .patch('/api/v1/attempts/att-manual-1/grade')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          grades: [
            {
              questionId: question1UUID,
              awardedMarks: 10,
            },
          ],
        });

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
    });

    it('PATCH /api/v1/attempts/:attemptId/grade should reject marks exceeding question max marks with 400', async () => {
      (prisma.quizAttempt.findUnique as any).mockResolvedValue({
        id: 'att-manual-1',
        quizId: sampleQuiz.id,
        studentId: studentUser.id,
        attemptNumber: 1,
        status: AttemptStatus.SUBMITTED,
        quiz: sampleQuiz, // question1 marks is 10
        answers: [],
      });

      const response = await request(app)
        .patch('/api/v1/attempts/att-manual-1/grade')
        .set('Authorization', `Bearer ${instructorToken}`)
        .send({
          grades: [
            {
              questionId: question1UUID,
              awardedMarks: 999, // Exceeds question.marks (10)
            },
          ],
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('AWARDED_MARKS_EXCEEDS_MAX');
    });
  });
});
