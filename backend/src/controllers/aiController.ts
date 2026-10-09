import { Request, Response, NextFunction } from 'express';
import { prisma } from '../lib/prisma.js';
import { aiService } from '../services/aiService.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';
import { AIRole, Role } from '@prisma/client';
import { logger } from '../utils/logger.js';

export const aiController = {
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
      if (!existing || existing.userId !== userId) {
        targetConvId = undefined;
      }
    }

    if (!targetConvId) {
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
   * 1. Academic Q&A
   */
  async answerAcademicQuestion(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user!;
      const { question, courseId, lessonId, conversationId } = req.body;

      let courseTitle: string | undefined;
      let lessonContent: string | undefined;

      if (courseId) {
        const course = await prisma.course.findUnique({ where: { id: courseId } });
        if (course) courseTitle = course.title;
      }

      if (lessonId) {
        const lesson = await prisma.lesson.findUnique({ where: { id: lessonId } });
        if (lesson) lessonContent = `${lesson.title}: ${lesson.contentRef}`;
      }

      const answer = await aiService.answerAcademicQuestion(question, {
        courseTitle,
        lessonContent,
      });

      const convId = await this.recordTurn(
        user.id,
        question,
        answer,
        courseId,
        conversationId,
        'Academic Question'
      );

      logger.info('AI Academic Q&A completed', { userId: user.id, conversationId: convId });

      ApiResponse.success(res, {
        answer,
        conversationId: convId,
        courseContext: courseTitle || null,
      });
    } catch (err) {
      next(err);
    }
  },

  /**
   * 2. Concept Explanation
   */
  async explainConcept(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user!;
      const { concept, courseId, conversationId } = req.body;

      let courseTitle: string | undefined;
      if (courseId) {
        const course = await prisma.course.findUnique({ where: { id: courseId } });
        if (course) courseTitle = course.title;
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
      });
    } catch (err) {
      next(err);
    }
  },

  /**
   * 3. Content Summarization
   */
  async summarizeContent(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user!;
      const { lessonId, conversationId } = req.body;
      let content = req.body.content as string | undefined;
      let lessonTitle: string | undefined;

      if (lessonId) {
        const lesson = await prisma.lesson.findUnique({ where: { id: lessonId } });
        if (lesson) {
          lessonTitle = lesson.title;
          if (!content) {
            content = lesson.contentRef;
          }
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
      });
    } catch (err) {
      next(err);
    }
  },

  /**
   * 4. Practice Quiz Generation
   */
  async generatePracticeQuiz(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user!;
      const { topic, count = 3 } = req.body;

      const practiceQuestions = await aiService.generatePracticeQuiz(topic, count);

      logger.info('AI Practice Quiz generated', { userId: user.id, topic, count });

      ApiResponse.success(res, {
        topic,
        totalQuestions: practiceQuestions.length,
        questions: practiceQuestions,
      });
    } catch (err) {
      next(err);
    }
  },

  /**
   * 5. Interaction History (FR-05.6)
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
