import { Request, Response, NextFunction } from 'express';
import { prisma } from '../lib/prisma.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';
import { AttemptStatus, PublicationStatus, Role } from '@prisma/client';
import { logger } from '../utils/logger.js';

interface AnswerConfigPayload {
  options?: string[];
  correctAnswers: string[];
  explanation?: string;
  allowPartial?: boolean;
}

export const quizController = {
  // -----------------------------------------------------------
  // Quiz Authoring & Management (Instructor / Admin)
  // -----------------------------------------------------------

  async listCourseQuizzes(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const courseId = req.params.courseId as string;
      const user = req.user;

      const course = await prisma.course.findUnique({
        where: { id: courseId },
      });

      if (!course) {
        throw ApiError.notFound(`Course with ID ${courseId} not found.`);
      }

      const isInstructorOrAdmin =
        user && (user.role === Role.ADMIN || (user.role === Role.INSTRUCTOR && course.instructorId === user.id));

      if (user && user.role === Role.INSTRUCTOR && !isInstructorOrAdmin) {
        throw ApiError.forbidden('You do not have permission to view quizzes for this course.');
      }

      if (!isInstructorOrAdmin) {
        // Enforce active student enrollment
        if (!user) {
          throw ApiError.unauthorized('Authentication required to view course quizzes.');
        }

        const enrollment = await prisma.enrollment.findUnique({
          where: {
            userId_courseId: {
              userId: user.id,
              courseId,
            },
          },
        });

        if (!enrollment || enrollment.status === 'DROPPED') {
          throw ApiError.forbidden(
            'Enrollment required. You must be actively enrolled in this course to view quizzes.',
            'ENROLLMENT_REQUIRED'
          );
        }
      }

      const whereClause = isInstructorOrAdmin
        ? { courseId }
        : { courseId, publicationStatus: PublicationStatus.PUBLISHED };

      const quizzes = await prisma.quiz.findMany({
        where: whereClause,
        orderBy: { createdAt: 'asc' },
        include: {
          _count: {
            select: { questions: true, attempts: true },
          },
        },
      });

      // If student, attach student-specific attempt count
      const studentAttemptsMap = new Map<string, number>();
      if (user && user.role === Role.STUDENT) {
        const studentAttempts = await prisma.quizAttempt.findMany({
          where: {
            studentId: user.id,
            quizId: { in: quizzes.map((q) => q.id) },
            status: { in: [AttemptStatus.SUBMITTED, AttemptStatus.EVALUATED, AttemptStatus.TIMED_OUT] },
          },
        });

        for (const att of studentAttempts) {
          studentAttemptsMap.set(att.quizId, (studentAttemptsMap.get(att.quizId) || 0) + 1);
        }
      }

      const payload = quizzes.map((q) => {
        const studentAttemptsUsed = studentAttemptsMap.get(q.id) || 0;
        return {
          id: q.id,
          courseId: q.courseId,
          title: q.title,
          instructions: q.instructions,
          timeLimitMinutes: q.timeLimitMinutes,
          maxAttempts: q.maxAttempts,
          publicationStatus: q.publicationStatus,
          questionCount: q._count.questions,
          ...(user?.role === Role.STUDENT && {
            attemptsUsed: studentAttemptsUsed,
            remainingAttempts: Math.max(0, q.maxAttempts - studentAttemptsUsed),
          }),
        };
      });

      ApiResponse.success(res, { quizzes: payload, total: payload.length });
    } catch (err) {
      next(err);
    }
  },

  async createQuiz(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const courseId = req.params.courseId as string;
      const user = req.user!;
      const { title, instructions, timeLimitMinutes, maxAttempts, publicationStatus } = req.body;

      const course = await prisma.course.findUnique({ where: { id: courseId } });
      if (!course) {
        throw ApiError.notFound(`Course with ID ${courseId} not found.`);
      }

      if (user.role === Role.INSTRUCTOR && course.instructorId !== user.id) {
        throw ApiError.forbidden('You do not have permission to create quizzes for this course.');
      }

      const quiz = await prisma.quiz.create({
        data: {
          courseId,
          title,
          instructions: instructions || null,
          timeLimitMinutes: timeLimitMinutes || 30,
          maxAttempts: maxAttempts || 3,
          publicationStatus: publicationStatus || PublicationStatus.DRAFT,
        },
      });

      logger.info('Quiz created', { quizId: quiz.id, courseId, createdBy: user.id });

      ApiResponse.success(res, { quiz }, 'Quiz created successfully', 201);
    } catch (err) {
      next(err);
    }
  },

  async updateQuiz(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = (req.params.quizId || req.params.id) as string;
      const user = req.user!;
      const { title, instructions, timeLimitMinutes, maxAttempts, publicationStatus } = req.body;

      const quiz = await prisma.quiz.findUnique({
        where: { id },
        include: { course: true },
      });

      if (!quiz) {
        throw ApiError.notFound(`Quiz with ID ${id} not found.`);
      }

      if (user.role === Role.INSTRUCTOR && quiz.course.instructorId !== user.id) {
        throw ApiError.forbidden('You do not have permission to modify this quiz.');
      }

      const updated = await prisma.quiz.update({
        where: { id },
        data: {
          ...(title !== undefined && { title }),
          ...(instructions !== undefined && { instructions }),
          ...(timeLimitMinutes !== undefined && { timeLimitMinutes }),
          ...(maxAttempts !== undefined && { maxAttempts }),
          ...(publicationStatus !== undefined && { publicationStatus }),
        },
      });

      logger.info('Quiz updated', { quizId: id, updatedBy: user.id });

      ApiResponse.success(res, { quiz: updated }, 'Quiz updated successfully');
    } catch (err) {
      next(err);
    }
  },

  async publishQuiz(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = (req.params.quizId || req.params.id) as string;
      const user = req.user!;

      const quiz = await prisma.quiz.findUnique({
        where: { id },
        include: { course: true, questions: true },
      });

      if (!quiz) {
        throw ApiError.notFound(`Quiz with ID ${id} not found.`);
      }

      if (user.role === Role.INSTRUCTOR && quiz.course.instructorId !== user.id) {
        throw ApiError.forbidden('You do not have permission to publish this quiz.');
      }

      if (quiz.questions.length === 0) {
        throw ApiError.badRequest('Cannot publish a quiz with 0 questions. Please add questions before publishing.');
      }

      const updated = await prisma.quiz.update({
        where: { id },
        data: { publicationStatus: PublicationStatus.PUBLISHED },
      });

      logger.info('Quiz published', { quizId: id, publishedBy: user.id });

      ApiResponse.success(res, { quiz: updated }, 'Quiz published successfully');
    } catch (err) {
      next(err);
    }
  },

  async archiveQuiz(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = (req.params.quizId || req.params.id) as string;
      const user = req.user!;

      const quiz = await prisma.quiz.findUnique({
        where: { id },
        include: { course: true },
      });

      if (!quiz) {
        throw ApiError.notFound(`Quiz with ID ${id} not found.`);
      }

      if (user.role === Role.INSTRUCTOR && quiz.course.instructorId !== user.id) {
        throw ApiError.forbidden('You do not have permission to archive this quiz.');
      }

      const updated = await prisma.quiz.update({
        where: { id },
        data: { publicationStatus: PublicationStatus.ARCHIVED },
      });

      logger.info('Quiz archived', { quizId: id, archivedBy: user.id });

      ApiResponse.success(res, { quiz: updated }, 'Quiz archived successfully');
    } catch (err) {
      next(err);
    }
  },

  async deleteQuiz(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = (req.params.quizId || req.params.id) as string;
      const user = req.user!;

      const quiz = await prisma.quiz.findUnique({
        where: { id },
        include: { course: true },
      });

      if (!quiz) {
        throw ApiError.notFound(`Quiz with ID ${id} not found.`);
      }

      if (user.role === Role.INSTRUCTOR && quiz.course.instructorId !== user.id) {
        throw ApiError.forbidden('You do not have permission to delete this quiz.');
      }

      await prisma.quiz.delete({ where: { id } });

      logger.info('Quiz deleted', { quizId: id, deletedBy: user.id });

      ApiResponse.success(res, { id }, 'Quiz deleted successfully');
    } catch (err) {
      next(err);
    }
  },

  async getQuizById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = (req.params.quizId || req.params.id) as string;
      const user = req.user!;

      const quiz = await prisma.quiz.findUnique({
        where: { id },
        include: {
          course: { select: { id: true, title: true, instructorId: true } },
          questions: {
            orderBy: { ordering: 'asc' },
          },
          _count: {
            select: { attempts: true },
          },
        },
      });

      if (!quiz) {
        throw ApiError.notFound(`Quiz with ID ${id} not found.`);
      }

      const isInstructorOrAdmin =
        user.role === Role.ADMIN || (user.role === Role.INSTRUCTOR && quiz.course.instructorId === user.id);

      if (user.role === Role.INSTRUCTOR && !isInstructorOrAdmin) {
        throw ApiError.forbidden('You do not have permission to inspect this quiz definition.');
      }

      if (!isInstructorOrAdmin) {
        // Student path: Verify enrollment and publication status
        const enrollment = await prisma.enrollment.findUnique({
          where: {
            userId_courseId: {
              userId: user.id,
              courseId: quiz.courseId,
            },
          },
        });

        if (!enrollment || enrollment.status === 'DROPPED') {
          throw ApiError.forbidden(
            'Enrollment required. You must be actively enrolled in this course to view this assessment.',
            'ENROLLMENT_REQUIRED'
          );
        }

        if (quiz.publicationStatus !== PublicationStatus.PUBLISHED) {
          throw ApiError.badRequest('This quiz is not currently published for student attempts.');
        }

        // Student-safe questions: correct answers and explanation are stripped
        const safeQuestions = quiz.questions.map((q) => {
          let options: string[] = [];
          try {
            const parsed = JSON.parse(q.answerConfig);
            options = parsed.options || [];
          } catch {
            // ignore
          }

          return {
            id: q.id,
            questionType: q.questionType,
            questionText: q.questionText,
            marks: q.marks,
            ordering: q.ordering,
            options,
          };
        });

        // Count student's past attempts
        const studentPastAttempts = await prisma.quizAttempt.count({
          where: {
            quizId: id,
            studentId: user.id,
            status: { in: [AttemptStatus.SUBMITTED, AttemptStatus.EVALUATED, AttemptStatus.TIMED_OUT] },
          },
        });

        ApiResponse.success(res, {
          quiz: {
            id: quiz.id,
            courseId: quiz.courseId,
            title: quiz.title,
            instructions: quiz.instructions,
            timeLimitMinutes: quiz.timeLimitMinutes,
            maxAttempts: quiz.maxAttempts,
            attemptsUsed: studentPastAttempts,
            remainingAttempts: Math.max(0, quiz.maxAttempts - studentPastAttempts),
            totalQuestions: safeQuestions.length,
            totalMarks: quiz.questions.reduce((sum, q) => sum + q.marks, 0),
            questions: safeQuestions,
          },
        });
        return;
      }

      // Instructor/Admin path: Include full parsed answer configurations
      const questionsWithParsedConfig = quiz.questions.map((q) => {
        let parsedConfig: AnswerConfigPayload = { correctAnswers: [] };
        try {
          parsedConfig = JSON.parse(q.answerConfig);
        } catch {
          // ignore parsing error
        }

        return {
          id: q.id,
          questionType: q.questionType,
          questionText: q.questionText,
          marks: q.marks,
          ordering: q.ordering,
          options: parsedConfig.options || [],
          correctAnswers: parsedConfig.correctAnswers || [],
          explanation: parsedConfig.explanation || null,
          allowPartial: parsedConfig.allowPartial ?? false,
        };
      });

      ApiResponse.success(res, {
        quiz: {
          ...quiz,
          questions: questionsWithParsedConfig,
        },
      });
    } catch (err) {
      next(err);
    }
  },

  // Alias for backward compatibility
  async getQuizForInstructor(req: Request, res: Response, next: NextFunction): Promise<void> {
    return quizController.getQuizById(req, res, next);
  },

  // -----------------------------------------------------------
  // Question Management (Instructor / Admin)
  // -----------------------------------------------------------

  async addQuestion(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const quizId = req.params.quizId as string;
      const user = req.user!;
      const { questionText, questionType, marks, options, correctAnswers, explanation, allowPartial } = req.body;
      let ordering = req.body.ordering;

      const quiz = await prisma.quiz.findUnique({
        where: { id: quizId },
        include: { course: true },
      });

      if (!quiz) {
        throw ApiError.notFound(`Quiz with ID ${quizId} not found.`);
      }

      if (user.role === Role.INSTRUCTOR && quiz.course.instructorId !== user.id) {
        throw ApiError.forbidden('You do not have permission to add questions to this quiz.');
      }

      if (!ordering) {
        const lastQuestion = await prisma.question.findFirst({
          where: { quizId },
          orderBy: { ordering: 'desc' },
          select: { ordering: true },
        });
        ordering = (lastQuestion?.ordering ?? 0) + 1;
      } else {
        // Check ordering collision
        const existingWithOrdering = await prisma.question.findFirst({
          where: { quizId, ordering },
        });
        if (existingWithOrdering) {
          throw ApiError.badRequest(
            `Question with ordering ${ordering} already exists in this quiz. Please choose another ordering or reorder questions.`,
            'INVALID_ORDERING'
          );
        }
      }

      const answerConfig: AnswerConfigPayload = {
        options: options || [],
        correctAnswers: Array.isArray(correctAnswers) ? correctAnswers : [correctAnswers],
        explanation: explanation || undefined,
        allowPartial: allowPartial ?? false,
      };

      const question = await prisma.question.create({
        data: {
          quizId,
          questionText,
          questionType,
          marks: marks || 10,
          ordering,
          answerConfig: JSON.stringify(answerConfig),
        },
      });

      ApiResponse.success(
        res,
        {
          question: {
            id: question.id,
            quizId: question.quizId,
            questionText: question.questionText,
            questionType: question.questionType,
            marks: question.marks,
            ordering: question.ordering,
            options: answerConfig.options,
            correctAnswers: answerConfig.correctAnswers,
            explanation: answerConfig.explanation,
            allowPartial: answerConfig.allowPartial,
          },
        },
        'Question added successfully',
        201
      );
    } catch (err) {
      next(err);
    }
  },

  async updateQuestion(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const user = req.user!;
      const { questionText, questionType, marks, ordering, options, correctAnswers, explanation, allowPartial } =
        req.body;

      const question = await prisma.question.findUnique({
        where: { id },
        include: { quiz: { include: { course: true } } },
      });

      if (!question) {
        throw ApiError.notFound(`Question with ID ${id} not found.`);
      }

      if (user.role === Role.INSTRUCTOR && question.quiz.course.instructorId !== user.id) {
        throw ApiError.forbidden('You do not have permission to modify this question.');
      }

      // Check ordering collision if ordering changed
      if (ordering !== undefined && ordering !== question.ordering) {
        const existing = await prisma.question.findFirst({
          where: { quizId: question.quizId, ordering, NOT: { id } },
        });
        if (existing) {
          throw ApiError.badRequest(
            `Question with ordering ${ordering} already exists in this quiz.`,
            'INVALID_ORDERING'
          );
        }
      }

      let parsedConfig: AnswerConfigPayload = { correctAnswers: [] };
      try {
        parsedConfig = JSON.parse(question.answerConfig);
      } catch {
        // default fallback
      }

      const updatedConfig: AnswerConfigPayload = {
        options: options !== undefined ? options : parsedConfig.options,
        correctAnswers:
          correctAnswers !== undefined
            ? Array.isArray(correctAnswers)
              ? correctAnswers
              : [correctAnswers]
            : parsedConfig.correctAnswers,
        explanation: explanation !== undefined ? explanation : parsedConfig.explanation,
        allowPartial: allowPartial !== undefined ? allowPartial : parsedConfig.allowPartial,
      };

      const updated = await prisma.question.update({
        where: { id },
        data: {
          ...(questionText !== undefined && { questionText }),
          ...(questionType !== undefined && { questionType }),
          ...(marks !== undefined && { marks }),
          ...(ordering !== undefined && { ordering }),
          answerConfig: JSON.stringify(updatedConfig),
        },
      });

      ApiResponse.success(
        res,
        {
          question: {
            id: updated.id,
            quizId: updated.quizId,
            questionText: updated.questionText,
            questionType: updated.questionType,
            marks: updated.marks,
            ordering: updated.ordering,
            options: updatedConfig.options,
            correctAnswers: updatedConfig.correctAnswers,
            explanation: updatedConfig.explanation,
            allowPartial: updatedConfig.allowPartial,
          },
        },
        'Question updated successfully'
      );
    } catch (err) {
      next(err);
    }
  },

  async reorderQuestions(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const quizId = req.params.quizId as string;
      const user = req.user!;
      const { questions } = req.body as { questions: Array<{ questionId: string; ordering: number }> };

      const quiz = await prisma.quiz.findUnique({
        where: { id: quizId },
        include: { course: true },
      });

      if (!quiz) {
        throw ApiError.notFound(`Quiz with ID ${quizId} not found.`);
      }

      if (user.role === Role.INSTRUCTOR && quiz.course.instructorId !== user.id) {
        throw ApiError.forbidden('You do not have permission to reorder questions in this quiz.');
      }

      // Two-pass transaction to bypass PostgreSQL compound unique constraint @@unique([quizId, ordering])
      await prisma.$transaction(async (tx) => {
        // Pass 1: Assign temporary negative ordering
        for (let i = 0; i < questions.length; i++) {
          const item = questions[i]!;
          await tx.question.update({
            where: { id: item.questionId },
            data: { ordering: -(i + 1000) },
          });
        }

        // Pass 2: Assign target positive ordering
        for (const item of questions) {
          await tx.question.update({
            where: { id: item.questionId },
            data: { ordering: item.ordering },
          });
        }
      });

      const updatedQuestions = await prisma.question.findMany({
        where: { quizId },
        orderBy: { ordering: 'asc' },
      });

      ApiResponse.success(
        res,
        { questions: updatedQuestions },
        'Questions reordered successfully'
      );
    } catch (err) {
      next(err);
    }
  },

  async deleteQuestion(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const user = req.user!;

      const question = await prisma.question.findUnique({
        where: { id },
        include: { quiz: { include: { course: true } } },
      });

      if (!question) {
        throw ApiError.notFound(`Question with ID ${id} not found.`);
      }

      if (user.role === Role.INSTRUCTOR && question.quiz.course.instructorId !== user.id) {
        throw ApiError.forbidden('You do not have permission to delete this question.');
      }

      await prisma.question.delete({ where: { id } });

      ApiResponse.success(res, { id }, 'Question deleted successfully');
    } catch (err) {
      next(err);
    }
  },

  // -----------------------------------------------------------
  // Student Quiz Player & Assessment Auto-Grading Engine
  // -----------------------------------------------------------

  async startQuizAttempt(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = (req.params.quizId || req.params.id) as string;
      const user = req.user!;

      const quiz = await prisma.quiz.findUnique({
        where: { id },
        include: {
          course: { select: { id: true, title: true, publicationStatus: true } },
          questions: {
            orderBy: { ordering: 'asc' },
          },
        },
      });

      if (!quiz) {
        throw ApiError.notFound(`Quiz with ID ${id} not found.`);
      }

      // Check enrollment
      const enrollment = await prisma.enrollment.findUnique({
        where: {
          userId_courseId: {
            userId: user.id,
            courseId: quiz.courseId,
          },
        },
      });

      if (!enrollment || enrollment.status === 'DROPPED') {
        throw ApiError.forbidden(
          'You must be enrolled in the course to attempt this assessment.',
          'ENROLLMENT_REQUIRED'
        );
      }

      if (quiz.publicationStatus !== PublicationStatus.PUBLISHED && user.role === Role.STUDENT) {
        throw ApiError.badRequest('This quiz is not currently published for student attempts.');
      }

      // Check past attempts count
      const existingAttempts = await prisma.quizAttempt.findMany({
        where: {
          quizId: id,
          studentId: user.id,
        },
        orderBy: { attemptNumber: 'asc' },
      });

      // Check if there is an active in-progress attempt
      let activeAttempt = existingAttempts.find(
        (a) => a.status === AttemptStatus.IN_PROGRESS
      );

      if (activeAttempt) {
        // Verify time limit hasn't expired on server
        const elapsedMinutes = (Date.now() - activeAttempt.startedAt.getTime()) / (1000 * 60);
        if (elapsedMinutes > quiz.timeLimitMinutes + 2) {
          // Time expired, mark timed out
          await prisma.quizAttempt.update({
            where: { id: activeAttempt.id },
            data: { status: AttemptStatus.TIMED_OUT },
          });
          activeAttempt = undefined;
        }
      }

      if (!activeAttempt) {
        const completedAttemptsCount = existingAttempts.filter(
          (a) => a.status !== AttemptStatus.IN_PROGRESS
        ).length;

        if (completedAttemptsCount >= quiz.maxAttempts) {
          throw ApiError.forbidden(
            `You have reached the maximum allowed attempts (${quiz.maxAttempts}) for this quiz.`,
            'MAX_ATTEMPTS_REACHED'
          );
        }

        const nextAttemptNumber = existingAttempts.length + 1;
        const totalPossibleMarks = quiz.questions.reduce((sum, q) => sum + q.marks, 0);

        activeAttempt = await prisma.quizAttempt.create({
          data: {
            quizId: id,
            studentId: user.id,
            attemptNumber: nextAttemptNumber,
            status: AttemptStatus.IN_PROGRESS,
            maxScore: totalPossibleMarks,
          },
        });
      }

      // Strip ground truth answers for student quiz player
      const sanitizedQuestions = quiz.questions.map((q) => {
        let options: string[] = [];
        try {
          const cfg = JSON.parse(q.answerConfig);
          options = cfg.options || [];
        } catch {
          // ignore
        }

        return {
          id: q.id,
          questionType: q.questionType,
          questionText: q.questionText,
          marks: q.marks,
          ordering: q.ordering,
          options, // Ground-truth correctAnswers and explanation are strictly withheld
        };
      });

      ApiResponse.success(res, {
        attempt: {
          id: activeAttempt.id,
          attemptNumber: activeAttempt.attemptNumber,
          startedAt: activeAttempt.startedAt,
          timeLimitMinutes: quiz.timeLimitMinutes,
          remainingAttempts: Math.max(0, quiz.maxAttempts - activeAttempt.attemptNumber),
        },
        quiz: {
          id: quiz.id,
          title: quiz.title,
          instructions: quiz.instructions,
          timeLimitMinutes: quiz.timeLimitMinutes,
          totalQuestions: sanitizedQuestions.length,
          totalPossibleMarks: quiz.questions.reduce((sum, q) => sum + q.marks, 0),
        },
        questions: sanitizedQuestions,
      });
    } catch (err) {
      next(err);
    }
  },

  async saveDraftAnswers(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const attemptId = req.params.attemptId as string;
      const user = req.user!;
      const { answers } = req.body as {
        answers: Array<{ questionId: string; submittedAnswer: unknown }>;
      };

      const attempt = await prisma.quizAttempt.findUnique({
        where: { id: attemptId },
        include: { quiz: { include: { questions: true } } },
      });

      if (!attempt) {
        throw ApiError.notFound(`Quiz attempt with ID ${attemptId} not found.`);
      }

      if (attempt.studentId !== user.id) {
        throw ApiError.forbidden('You do not have permission to modify this attempt.');
      }

      if (attempt.status !== AttemptStatus.IN_PROGRESS) {
        throw ApiError.badRequest(
          `Cannot save answers. This attempt is already ${attempt.status.toLowerCase()}.`,
          'ATTEMPT_NOT_IN_PROGRESS'
        );
      }

      // Server-side deadline check
      const elapsedMinutes = (Date.now() - attempt.startedAt.getTime()) / (1000 * 60);
      if (elapsedMinutes > attempt.quiz.timeLimitMinutes + 2) {
        await prisma.quizAttempt.update({
          where: { id: attempt.id },
          data: { status: AttemptStatus.TIMED_OUT },
        });
        throw ApiError.badRequest(
          `Assessment time limit of ${attempt.quiz.timeLimitMinutes} minutes has expired.`,
          'TIME_LIMIT_EXCEEDED'
        );
      }

      // Validate question ownership (prevents tampering with foreign questions)
      const validQuestionIds = new Set(attempt.quiz.questions.map((q) => q.id));
      for (const ans of answers) {
        if (!validQuestionIds.has(ans.questionId)) {
          throw ApiError.badRequest(
            `Question ${ans.questionId} does not belong to this quiz assessment.`,
            'INVALID_QUESTION'
          );
        }
      }

      // Upsert draft answers atomically
      await prisma.$transaction(async (tx) => {
        for (const ans of answers) {
          await tx.quizAnswer.upsert({
            where: {
              attemptId_questionId: {
                attemptId: attempt.id,
                questionId: ans.questionId,
              },
            },
            create: {
              attemptId: attempt.id,
              questionId: ans.questionId,
              submittedAnswer: JSON.stringify(ans.submittedAnswer ?? ''),
              awardedMarks: 0,
              feedback: null,
            },
            update: {
              submittedAnswer: JSON.stringify(ans.submittedAnswer ?? ''),
            },
          });
        }
      });

      ApiResponse.success(
        res,
        {
          attemptId: attempt.id,
          savedCount: answers.length,
          savedAt: new Date().toISOString(),
        },
        'Draft answers saved successfully'
      );
    } catch (err) {
      next(err);
    }
  },

  async submitQuizAttempt(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user!;
      const attemptIdParam = req.params.attemptId as string | undefined;
      const quizIdParam = req.params.id as string | undefined;
      const bodyAttemptId = req.body?.attemptId as string | undefined;

      const targetAttemptId = attemptIdParam || bodyAttemptId;

      let attempt: any = null;

      if (targetAttemptId) {
        attempt = await prisma.quizAttempt.findUnique({
          where: { id: targetAttemptId },
          include: {
            quiz: {
              include: { questions: { orderBy: { ordering: 'asc' } } },
            },
          },
        });
      } else if (quizIdParam) {
        attempt = await prisma.quizAttempt.findFirst({
          where: {
            quizId: quizIdParam,
            studentId: user.id,
            status: AttemptStatus.IN_PROGRESS,
          },
          orderBy: { attemptNumber: 'desc' },
          include: {
            quiz: {
              include: { questions: { orderBy: { ordering: 'asc' } } },
            },
          },
        });
      }

      if (!attempt) {
        throw ApiError.badRequest('No active quiz attempt found to submit.');
      }

      if (attempt.studentId !== user.id) {
        throw ApiError.forbidden('You do not have permission to submit this attempt.');
      }

      // Safe duplicate submission handling
      if (attempt.status === AttemptStatus.EVALUATED) {
        const existingAnswers = await prisma.quizAnswer.findMany({
          where: { attemptId: attempt.id },
        });

        ApiResponse.success(
          res,
          {
            attemptId: attempt.id,
            quizId: attempt.quizId,
            status: attempt.status,
            score: attempt.score,
            maxScore: attempt.maxScore,
            percentage: attempt.percentage,
            isPassed: attempt.percentage >= 70,
            isLate: false,
            breakdown: existingAnswers.map((a) => ({
              questionId: a.questionId,
              awardedMarks: a.awardedMarks,
              feedback: a.feedback,
            })),
          },
          'Assessment already submitted and evaluated'
        );
        return;
      }

      if (attempt.status !== AttemptStatus.IN_PROGRESS) {
        throw ApiError.badRequest(
          `This quiz attempt has already been finalized with status ${attempt.status}.`
        );
      }

      const quiz = attempt.quiz;

      // Server-side deadline enforcement
      const elapsedMinutes = (Date.now() - attempt.startedAt.getTime()) / (1000 * 60);
      const isLate = elapsedMinutes > quiz.timeLimitMinutes + 2;

      // Merge answers: fetch existing draft answers + any newly submitted answers
      const submittedAnswersList =
        (req.body?.answers as Array<{ questionId: string; submittedAnswer: unknown }>) || [];

      // Validate question ownership
      const validQuestionIds = new Set(quiz.questions.map((q: any) => q.id));
      for (const ans of submittedAnswersList) {
        if (!validQuestionIds.has(ans.questionId)) {
          throw ApiError.badRequest(
            `Question ${ans.questionId} does not belong to this quiz assessment.`,
            'INVALID_QUESTION'
          );
        }
      }

      // Existing saved draft answers from DB
      const dbSavedAnswers = await prisma.quizAnswer.findMany({
        where: { attemptId: attempt.id },
      });

      const answersMap = new Map<string, unknown>();
      for (const dba of dbSavedAnswers) {
        try {
          answersMap.set(dba.questionId, JSON.parse(dba.submittedAnswer));
        } catch {
          answersMap.set(dba.questionId, dba.submittedAnswer);
        }
      }

      // Override with answers passed in the current request
      for (const ans of submittedAnswersList) {
        answersMap.set(ans.questionId, ans.submittedAnswer);
      }

      // Objective Grading Engine
      let totalAwardedMarks = 0.0;
      let totalPossibleMarks = 0.0;

      const evaluatedAnswersData: Array<{
        attemptId: string;
        questionId: string;
        submittedAnswer: string;
        awardedMarks: number;
        feedback: string;
      }> = [];

      for (const question of quiz.questions) {
        totalPossibleMarks += question.marks;
        const submitted = answersMap.get(question.id);

        let parsedConfig: AnswerConfigPayload = { correctAnswers: [] };
        try {
          parsedConfig = JSON.parse(question.answerConfig);
        } catch {
          // ignore
        }

        const correctSet = new Set(
          (parsedConfig.correctAnswers || []).map((ans) => String(ans).trim().toLowerCase())
        );

        let awardedMarks = 0;
        let isCorrect = false;

        if (submitted !== undefined && submitted !== null && !isLate) {
          if (Array.isArray(submitted)) {
            const submittedSet = new Set(
              submitted.map((s) => String(s).trim().toLowerCase())
            );

            if (parsedConfig.allowPartial && correctSet.size > 0) {
              // Partial scoring for multiple choice
              let correctCount = 0;
              let incorrectCount = 0;

              for (const item of submittedSet) {
                if (correctSet.has(item)) {
                  correctCount++;
                } else {
                  incorrectCount++;
                }
              }

              const netCorrect = Math.max(0, correctCount - incorrectCount);
              const fraction = netCorrect / correctSet.size;
              awardedMarks = Math.round(fraction * question.marks * 100) / 100;
              isCorrect = awardedMarks === question.marks;
            } else {
              // All-or-nothing matching
              if (
                submittedSet.size === correctSet.size &&
                [...submittedSet].every((s) => correctSet.has(s))
              ) {
                isCorrect = true;
                awardedMarks = question.marks;
              }
            }
          } else {
            // SINGLE_CHOICE, TRUE_FALSE, SHORT_ANSWER
            const normalized = String(submitted).trim().toLowerCase();
            if (correctSet.has(normalized)) {
              isCorrect = true;
              awardedMarks = question.marks;
            }
          }
        }

        // If timed out / late, award 0 marks
        if (isLate) {
          awardedMarks = 0;
        }

        totalAwardedMarks += awardedMarks;

        const explanation = parsedConfig.explanation;
        const feedback = isLate
          ? `Attempt timed out. (0 marks).`
          : isCorrect
          ? `Correct (+${awardedMarks} marks).${explanation ? ` Explanation: ${explanation}` : ''}`
          : awardedMarks > 0
          ? `Partially correct (+${awardedMarks}/${question.marks} marks).${explanation ? ` Explanation: ${explanation}` : ''}`
          : `Incorrect (0 marks).${explanation ? ` Correct answer explanation: ${explanation}` : ''}`;

        evaluatedAnswersData.push({
          attemptId: attempt.id,
          questionId: question.id,
          submittedAnswer: JSON.stringify(submitted ?? ''),
          awardedMarks,
          feedback,
        });
      }

      const scorePercentage =
        totalPossibleMarks > 0 ? (totalAwardedMarks / totalPossibleMarks) * 100 : 0;
      const roundedPercentage = Math.round(scorePercentage * 10) / 10;
      const isPassed = !isLate && roundedPercentage >= 70;

      // Commit evaluated answers and attempt in atomic transaction
      const finalAttempt = await prisma.$transaction(async (tx) => {
        for (const ansData of evaluatedAnswersData) {
          await tx.quizAnswer.upsert({
            where: {
              attemptId_questionId: {
                attemptId: ansData.attemptId,
                questionId: ansData.questionId,
              },
            },
            create: ansData,
            update: ansData,
          });
        }

        return tx.quizAttempt.update({
          where: { id: attempt.id },
          data: {
            status: isLate ? AttemptStatus.TIMED_OUT : AttemptStatus.EVALUATED,
            submittedAt: new Date(),
            score: totalAwardedMarks,
            maxScore: totalPossibleMarks,
            percentage: roundedPercentage,
          },
          include: { answers: true },
        });
      });

      logger.info('Quiz assessment evaluated successfully', {
        quizId: quiz.id,
        studentId: user.id,
        attemptId: finalAttempt.id,
        score: totalAwardedMarks,
        percentage: roundedPercentage,
        isPassed,
      });

      ApiResponse.success(
        res,
        {
          attemptId: finalAttempt.id,
          quizId: quiz.id,
          status: finalAttempt.status,
          score: totalAwardedMarks,
          maxScore: totalPossibleMarks,
          percentage: roundedPercentage,
          isPassed,
          isLate,
          breakdown: evaluatedAnswersData.map((a) => ({
            questionId: a.questionId,
            awardedMarks: a.awardedMarks,
            feedback: a.feedback,
          })),
        },
        'Assessment submitted and evaluated successfully'
      );
    } catch (err) {
      next(err);
    }
  },

  async getMyQuizAttempts(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const quizId = (req.params.quizId || req.params.id) as string | undefined;
      const user = req.user!;

      const whereClause: any = { studentId: user.id };
      if (quizId) {
        whereClause.quizId = quizId;
      }

      const attempts = await prisma.quizAttempt.findMany({
        where: whereClause,
        orderBy: { attemptNumber: 'desc' },
        include: {
          quiz: {
            select: {
              id: true,
              title: true,
              courseId: true,
              timeLimitMinutes: true,
              maxAttempts: true,
            },
          },
          answers: {
            select: {
              questionId: true,
              awardedMarks: true,
              feedback: true,
            },
          },
        },
      });

      ApiResponse.success(res, { attempts, total: attempts.length });
    } catch (err) {
      next(err);
    }
  },

  async getStudentQuizAttempts(req: Request, res: Response, next: NextFunction): Promise<void> {
    return quizController.getMyQuizAttempts(req, res, next);
  },

  async getQuizResultsForInstructor(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const quizId = (req.params.quizId || req.params.id) as string;
      const user = req.user!;

      const quiz = await prisma.quiz.findUnique({
        where: { id: quizId },
        include: {
          course: {
            select: { id: true, title: true, instructorId: true },
          },
        },
      });

      if (!quiz) {
        throw ApiError.notFound(`Quiz with ID ${quizId} not found.`);
      }

      if (user.role === Role.INSTRUCTOR && quiz.course.instructorId !== user.id) {
        throw ApiError.forbidden(
          'You do not have permission to view results for this course quiz.',
          'FORBIDDEN_RESOURCE'
        );
      }

      const attempts = await prisma.quizAttempt.findMany({
        where: { quizId },
        orderBy: { startedAt: 'desc' },
        include: {
          student: {
            select: { id: true, name: true, email: true },
          },
          answers: {
            select: {
              questionId: true,
              awardedMarks: true,
              feedback: true,
            },
          },
        },
      });

      const evaluatedAttempts = attempts.filter((a) => a.status === AttemptStatus.EVALUATED);
      const totalScoreSum = evaluatedAttempts.reduce((acc, a) => acc + a.percentage, 0);
      const averageScore =
        evaluatedAttempts.length > 0 ? Math.round((totalScoreSum / evaluatedAttempts.length) * 10) / 10 : 0;
      const passedCount = evaluatedAttempts.filter((a) => a.percentage >= 70).length;
      const passRate =
        evaluatedAttempts.length > 0 ? Math.round((passedCount / evaluatedAttempts.length) * 100) : 0;

      ApiResponse.success(res, {
        quiz: {
          id: quiz.id,
          title: quiz.title,
          courseId: quiz.courseId,
          courseTitle: quiz.course.title,
          timeLimitMinutes: quiz.timeLimitMinutes,
          maxAttempts: quiz.maxAttempts,
        },
        analytics: {
          totalAttempts: attempts.length,
          evaluatedCount: evaluatedAttempts.length,
          averageScore,
          passedCount,
          passRate,
        },
        attempts,
      });
    } catch (err) {
      next(err);
    }
  },

  async getAttemptById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const attemptId = req.params.attemptId as string;
      const user = req.user!;

      const attempt = await prisma.quizAttempt.findUnique({
        where: { id: attemptId },
        include: {
          quiz: {
            include: { course: true },
          },
          answers: true,
          student: {
            select: { id: true, name: true, email: true },
          },
        },
      });

      if (!attempt) {
        throw ApiError.notFound(`Quiz attempt with ID ${attemptId} not found.`);
      }

      const isOwner = attempt.studentId === user.id;
      const isCourseInstructor =
        user.role === Role.INSTRUCTOR && attempt.quiz.course.instructorId === user.id;
      const isAdmin = user.role === Role.ADMIN;

      if (!isOwner && !isCourseInstructor && !isAdmin) {
        throw ApiError.forbidden('You do not have permission to view this quiz attempt.');
      }

      ApiResponse.success(res, { attempt });
    } catch (err) {
      next(err);
    }
  },
};
