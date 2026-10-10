import { Request, Response, NextFunction } from 'express';
import { prisma } from '../lib/prisma.js';
import { aiService } from '../services/aiService.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';
import { AIRole, Role, PublicationStatus, EnrollmentStatus } from '@prisma/client';
import { logger } from '../utils/logger.js';

export const aiController = {
  /**
   * Validates course context and user authorization to reference it
   */
  async validateCourseContext(user: { id: string; role: Role }, courseId: string): Promise<string> {
    const course = await prisma.course.findUnique({ where: { id: courseId } });
    if (!course) {
      throw ApiError.notFound(`Course with ID ${courseId} not found.`);
    }

    if (user.role === Role.STUDENT) {
      if (course.publicationStatus !== PublicationStatus.PUBLISHED) {
        throw ApiError.notFound(`Course with ID ${courseId} not found.`);
      }
      const enrollment = await prisma.enrollment.findUnique({
        where: {
          userId_courseId: {
            userId: user.id,
            courseId: course.id,
          },
        },
      });
      if (!enrollment || enrollment.status !== EnrollmentStatus.ACTIVE) {
        throw ApiError.forbidden('Active enrollment required to access course learning materials context.');
      }
    } else if (user.role === Role.INSTRUCTOR) {
      if (course.instructorId !== user.id) {
        throw ApiError.forbidden('You can only consult on courses assigned to you.');
      }
    }

    return course.title;
  },

  /**
   * Validates lesson context and user authorization to reference it
   */
  async validateLessonContext(
    user: { id: string; role: Role },
    lessonId: string
  ): Promise<{ lessonTitle: string; lessonContent: string; courseTitle: string; courseId: string }> {
    const lesson = await prisma.lesson.findUnique({
      where: { id: lessonId },
      include: {
        module: {
          include: {
            course: true,
          },
        },
      },
    });

    if (!lesson) {
      throw ApiError.notFound(`Lesson with ID ${lessonId} not found.`);
    }

    const course = lesson.module.course;

    if (user.role === Role.STUDENT) {
      if (
        course.publicationStatus !== PublicationStatus.PUBLISHED ||
        lesson.publicationStatus !== PublicationStatus.PUBLISHED
      ) {
        throw ApiError.notFound(`Lesson with ID ${lessonId} not found.`);
      }
      const enrollment = await prisma.enrollment.findUnique({
        where: {
          userId_courseId: {
            userId: user.id,
            courseId: course.id,
          },
        },
      });
      if (!enrollment || enrollment.status !== EnrollmentStatus.ACTIVE) {
        throw ApiError.forbidden('Active enrollment required to access lesson learning materials context.');
      }
    } else if (user.role === Role.INSTRUCTOR) {
      if (course.instructorId !== user.id) {
        throw ApiError.forbidden('You can only access learning materials for courses assigned to you.');
      }
    }

    return {
      lessonTitle: lesson.title,
      lessonContent: `${lesson.title}: ${lesson.contentRef}`,
      courseTitle: course.title,
      courseId: course.id,
    };
  },

  /**
   * Helper: record conversation turn in database
   */
  async recordTurn(
    userId: string,
    userPrompt: string,
    assistantReply: string,
    courseId?: string,
    conversationId?: string,
    titleDefault = 'Academic Consultation'
  ): Promise<string> {
    let targetConvId = conversationId;

    if (targetConvId) {
      const existing = await prisma.aIConversation.findUnique({
        where: { id: targetConvId },
      });
      if (!existing) {
        throw ApiError.notFound(`Conversation with ID ${targetConvId} not found.`);
      }
      if (existing.userId !== userId) {
        throw ApiError.forbidden('You do not have permission to append to this conversation.');
      }
    } else {
      const newConv = await prisma.aIConversation.create({
        data: {
          userId,
          courseId: courseId || null,
          title: userPrompt.length > 50 ? `${userPrompt.substring(0, 47)}...` : userPrompt || titleDefault,
        },
      });
      targetConvId = newConv.id;
    }

    // Persist USER message and ASSISTANT message
    await prisma.aIMessage.createMany({
      data: [
        {
          conversationId: targetConvId,
          role: AIRole.USER,
          content: userPrompt,
        },
        {
          conversationId: targetConvId,
          role: AIRole.ASSISTANT,
          content: assistantReply,
        },
      ],
    });

    return targetConvId;
  },

  /**
   * 1. Multi-turn Academic Chat & Q&A (POST /api/ai/chat & POST /api/ai/qa)
   */
  async chat(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user!;
      const promptText = (req.body.message || req.body.question) as string;
      const { courseId, lessonId, conversationId } = req.body;

      let courseTitle: string | undefined;
      let lessonTitle: string | undefined;
      let lessonContent: string | undefined;
      let effectiveCourseId = courseId;

      if (lessonId) {
        const validatedLesson = await this.validateLessonContext(user, lessonId);
        lessonTitle = validatedLesson.lessonTitle;
        lessonContent = validatedLesson.lessonContent;
        courseTitle = validatedLesson.courseTitle;
        effectiveCourseId = validatedLesson.courseId;
      } else if (courseId) {
        courseTitle = await this.validateCourseContext(user, courseId);
      }

      const answer = await aiService.answerAcademicQuestion(promptText, {
        courseTitle,
        lessonTitle,
        lessonContent,
      });

      const convId = await this.recordTurn(
        user.id,
        promptText,
        answer,
        effectiveCourseId,
        conversationId,
        'Academic Conversation'
      );

      logger.info('AI Chat response completed', { userId: user.id, conversationId: convId });

      ApiResponse.success(res, {
        answer,
        conversationId: convId,
        courseContext: courseTitle || null,
        isGroundedInCourseMaterial: Boolean(courseTitle || lessonContent),
      });
    } catch (err) {
      next(err);
    }
  },

  async answerAcademicQuestion(req: Request, res: Response, next: NextFunction): Promise<void> {
    return this.chat(req, res, next);
  },

  /**
   * 2. Concept Explanation (POST /api/ai/explain)
   */
  async explainConcept(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user!;
      const { concept, courseId, conversationId } = req.body;

      let courseTitle: string | undefined;
      if (courseId) {
        courseTitle = await this.validateCourseContext(user, courseId);
      }

      const explanation = await aiService.explainConcept(concept, { courseTitle });

      const convId = await this.recordTurn(
        user.id,
        `Explain concept: ${concept}`,
        JSON.stringify(explanation),
        courseId,
        conversationId,
        `Concept: ${concept}`
      );

      logger.info('AI Concept Explanation generated', { userId: user.id, concept });

      ApiResponse.success(res, {
        explanation,
        conversationId: convId,
        courseContext: courseTitle || null,
      });
    } catch (err) {
      next(err);
    }
  },

  /**
   * 3. Content Summarization (POST /api/ai/summarize)
   */
  async summarizeContent(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user!;
      const { lessonId, conversationId } = req.body;
      let content = req.body.content as string | undefined;
      let lessonTitle: string | undefined;

      if (lessonId) {
        const validatedLesson = await this.validateLessonContext(user, lessonId);
        lessonTitle = validatedLesson.lessonTitle;
        if (!content) {
          content = validatedLesson.lessonContent;
        }
      }

      if (!content) {
        throw ApiError.badRequest('Please provide content or a valid lessonId to summarize.');
      }

      const summary = await aiService.summarizeContent(content, { lessonTitle });

      const convId = await this.recordTurn(
        user.id,
        `Summarize ${lessonTitle ? `lesson "${lessonTitle}"` : 'content'}`,
        JSON.stringify(summary),
        undefined,
        conversationId,
        `Summary: ${lessonTitle || 'Lesson Content'}`
      );

      logger.info('AI Content Summarization completed', { userId: user.id, lessonId });

      ApiResponse.success(res, {
        summary,
        conversationId: convId,
        lessonTitle: lessonTitle || null,
      });
    } catch (err) {
      next(err);
    }
  },

  /**
   * 4. Practice Quiz Generation (POST /api/ai/generate-quiz)
   */
  async generatePracticeQuiz(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user!;
      const { topic, count = 3, courseId } = req.body;

      if (courseId) {
        await this.validateCourseContext(user, courseId);
      }

      const practiceQuestions = await aiService.generatePracticeQuiz(topic, count);

      logger.info('AI Practice Quiz generated', { userId: user.id, topic, count });

      ApiResponse.success(res, {
        topic,
        totalQuestions: practiceQuestions.length,
        isPractice: true,
        disclaimer:
          'Practice questions are generated for formative self-study and are not recorded in official graded quizzes.',
        questions: practiceQuestions,
      });
    } catch (err) {
      next(err);
    }
  },

  /**
   * 5. Interaction History (GET & DELETE /api/ai/conversations)
   */
  async getConversations(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.id;

      const conversations = await prisma.aIConversation.findMany({
        where: { userId },
        orderBy: { updatedAt: 'desc' },
        include: {
          course: { select: { id: true, title: true } },
          _count: { select: { messages: true } },
        },
      });

      ApiResponse.success(res, { conversations, total: conversations.length });
    } catch (err) {
      next(err);
    }
  },

  async getConversationById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const user = req.user!;

      const conversation = await prisma.aIConversation.findUnique({
        where: { id },
        include: {
          course: { select: { id: true, title: true } },
          messages: {
            orderBy: { createdAt: 'asc' },
          },
        },
      });

      if (!conversation) {
        throw ApiError.notFound(`Conversation with ID ${id} not found.`);
      }

      if (conversation.userId !== user.id && user.role !== Role.ADMIN) {
        throw ApiError.forbidden('You do not have permission to view this conversation.');
      }

      ApiResponse.success(res, { conversation });
    } catch (err) {
      next(err);
    }
  },

  async deleteConversation(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const user = req.user!;

      const conversation = await prisma.aIConversation.findUnique({ where: { id } });
      if (!conversation) {
        throw ApiError.notFound(`Conversation with ID ${id} not found.`);
      }

      if (conversation.userId !== user.id && user.role !== Role.ADMIN) {
        throw ApiError.forbidden('You do not have permission to delete this conversation.');
      }

      await prisma.aIConversation.delete({ where: { id } });

      ApiResponse.success(res, { id }, 'Conversation deleted successfully');
    } catch (err) {
      next(err);
    }
  },
};
