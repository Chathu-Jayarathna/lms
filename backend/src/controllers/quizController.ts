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
}

export const quizController = {
  // -----------------------------------------------------------
  // Quiz Authoring & Management (Instructor / Admin)
  // -----------------------------------------------------------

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
      const id = req.params.id as string;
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

  async deleteQuiz(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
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

  async getQuizForInstructor(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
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

      if (user.role === Role.INSTRUCTOR && quiz.course.instructorId !== user.id) {
        throw ApiError.forbidden('You do not have permission to inspect this quiz definition.');
      }

      // Parse answerConfig for instructor inspection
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

  // -----------------------------------------------------------
  // Question Management (Instructor / Admin)
  // -----------------------------------------------------------

  async addQuestion(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const quizId = req.params.quizId as string;
      const user = req.user!;
      const { questionText, questionType, marks, options, correctAnswers, explanation } = req.body;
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
      }

      const answerConfig: AnswerConfigPayload = {
        options: options || [],
        correctAnswers: Array.isArray(correctAnswers) ? correctAnswers : [correctAnswers],
        explanation: explanation || undefined,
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
      const { questionText, questionType, marks, ordering, options, correctAnswers, explanation } =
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
          },
        },
        'Question updated successfully'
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
      const id = req.params.id as string;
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
        // Verify time limit hasn't expired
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
          options, // Ground-truth correctAnswers and explanation are completely withheld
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

  async submitQuizAttempt(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const user = req.user!;
      const { attemptId, answers } = req.body as {
        attemptId?: string;
        answers: Array<{ questionId: string; submittedAnswer: unknown }>;
      };

      const quiz = await prisma.quiz.findUnique({
        where: { id },
        include: {
          questions: true,
        },
      });

      if (!quiz) {
        throw ApiError.notFound(`Quiz with ID ${id} not found.`);
      }

      // Find the in-progress attempt to evaluate
      let attempt = attemptId
        ? await prisma.quizAttempt.findUnique({ where: { id: attemptId } })
        : await prisma.quizAttempt.findFirst({
            where: {
              quizId: id,
              studentId: user.id,
              status: AttemptStatus.IN_PROGRESS,
            },
            orderBy: { attemptNumber: 'desc' },
          });

      if (!attempt || attempt.studentId !== user.id) {
        throw ApiError.badRequest('No active quiz attempt found to submit.');
      }

      if (attempt.status !== AttemptStatus.IN_PROGRESS) {
        throw ApiError.badRequest('This quiz attempt has already been submitted or finalized.');
      }

      // Check timer expiration with a 2-minute latency tolerance
      const elapsedMinutes = (Date.now() - attempt.startedAt.getTime()) / (1000 * 60);
      const isLate = elapsedMinutes > quiz.timeLimitMinutes + 2;

      // Auto-grading engine: match submitted answers against ground truth answerConfig
      let totalAwardedMarks = 0.0;
      let totalPossibleMarks = 0.0;
      const answersMap = new Map(answers.map((a) => [a.questionId, a.submittedAnswer]));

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

        let isCorrect = false;

        if (submitted !== undefined && submitted !== null) {
          if (Array.isArray(submitted)) {
            // MULTIPLE_CHOICE: check if submitted array matches correct answers
            const submittedSet = new Set(
              submitted.map((s) => String(s).trim().toLowerCase())
            );
            if (
              submittedSet.size === correctSet.size &&
              [...submittedSet].every((s) => correctSet.has(s))
            ) {
              isCorrect = true;
            }
          } else {
            // SINGLE_CHOICE, TRUE_FALSE, SHORT_ANSWER
            const normalizedSubmitted = String(submitted).trim().toLowerCase();
            if (correctSet.has(normalizedSubmitted)) {
              isCorrect = true;
            }
          }
        }

        const awarded = isCorrect ? question.marks : 0;
        totalAwardedMarks += awarded;

        const explanation = parsedConfig.explanation;
        const feedback = isCorrect
          ? `Correct (+${awarded} marks).${explanation ? ` Explanation: ${explanation}` : ''}`
          : `Incorrect (0 marks).${explanation ? ` Correct answer explanation: ${explanation}` : ''}`;

        evaluatedAnswersData.push({
          attemptId: attempt.id,
          questionId: question.id,
          submittedAnswer: JSON.stringify(submitted ?? ''),
          awardedMarks: awarded,
          feedback,
        });
      }

      const scorePercentage =
        totalPossibleMarks > 0 ? (totalAwardedMarks / totalPossibleMarks) * 100 : 0;
      const roundedPercentage = Math.round(scorePercentage * 10) / 10;
      const isPassed = roundedPercentage >= 70; // 70% passing threshold for employability certification

      // Atomically commit assessment results inside a database transaction
      const finalAttempt = await prisma.$transaction(async (tx) => {
        // 1. Create answers records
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

        // 2. Finalize attempt record
        return tx.quizAttempt.update({
          where: { id: attempt.id },
          data: {
            status: isLate ? AttemptStatus.TIMED_OUT : AttemptStatus.EVALUATED,
            submittedAt: new Date(),
            score: totalAwardedMarks,
            maxScore: totalPossibleMarks,
            percentage: roundedPercentage,
          },
          include: {
            answers: true,
          },
        });
      });

      logger.info('Quiz assessment evaluated successfully', {
        quizId: id,
        studentId: user.id,
        attemptId: attempt.id,
        score: totalAwardedMarks,
        percentage: roundedPercentage,
        isPassed,
      });

      ApiResponse.success(
        res,
        {
          attemptId: finalAttempt.id,
          quizId: id,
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
      const id = req.params.id as string;
      const userId = req.user!.id;

      const attempts = await prisma.quizAttempt.findMany({
        where: {
          quizId: id,
          studentId: userId,
        },
        orderBy: { attemptNumber: 'desc' },
        include: {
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
};
