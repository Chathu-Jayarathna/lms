import { Request, Response, NextFunction } from 'express';
import {
  AssignmentStatus,
  EnrollmentStatus,
  NotificationType,
  PublicationStatus,
  Role,
  SubmissionStatus,
} from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';
import { assertActiveCourseAccess, assertCourseManager, instructorCourseScopeWhere } from '../utils/trainerAuth.js';
import { notificationService } from '../services/notificationService.js';
import { competencyService } from '../services/competencyService.js';
import { sanitizeCsvField } from './reportController.js';
import { logger } from '../utils/logger.js';

export const trainerWorkspaceController = {
  // -------------------------------------------------------------
  // 1. Rubrics Management
  // -------------------------------------------------------------

  async listCourseRubrics(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const courseId = req.params.courseId as string;
      const user = req.user!;
      await assertActiveCourseAccess(courseId, user);

      const rubrics = await prisma.rubric.findMany({
        where: { courseId },
        include: {
          criteria: { orderBy: { ordering: 'asc' } },
          _count: { select: { assignments: true } },
        },
        orderBy: { createdAt: 'desc' },
      });

      ApiResponse.success(res, { rubrics });
    } catch (err) {
      next(err);
    }
  },

  async createRubric(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const courseId = req.params.courseId as string;
      const user = req.user!;
      await assertCourseManager(courseId, user);

      const { title, description, criteria } = req.body as {
        title: string;
        description?: string;
        criteria: Array<{ title: string; description?: string; maxPoints: number }>;
      };

      const maxScore = criteria.reduce((sum, c) => sum + c.maxPoints, 0);

      const rubric = await prisma.$transaction(async (tx) => {
        const created = await tx.rubric.create({
          data: {
            courseId,
            createdById: user.id,
            title,
            description: description || null,
            maxScore,
            criteria: {
              create: criteria.map((c, idx) => ({
                title: c.title,
                description: c.description || null,
                maxPoints: c.maxPoints,
                ordering: idx,
              })),
            },
          },
          include: {
            criteria: { orderBy: { ordering: 'asc' } },
          },
        });
        return created;
      });

      ApiResponse.created(res, { rubric }, 'Grading rubric created successfully.');
    } catch (err) {
      next(err);
    }
  },

  async updateRubric(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const courseId = req.params.courseId as string;
      const rubricId = req.params.rubricId as string;
      const user = req.user!;
      await assertCourseManager(courseId, user);

      const existing = await prisma.rubric.findUnique({ where: { id: rubricId } });
      if (!existing || existing.courseId !== courseId) {
        throw ApiError.notFound('Grading rubric not found in this course.');
      }

      const { title, description, criteria } = req.body as {
        title: string;
        description?: string;
        criteria: Array<{ title: string; description?: string; maxPoints: number }>;
      };

      const maxScore = criteria.reduce((sum, c) => sum + c.maxPoints, 0);

      const rubric = await prisma.$transaction(async (tx) => {
        await tx.rubricCriterion.deleteMany({ where: { rubricId } });
        return tx.rubric.update({
          where: { id: rubricId },
          data: {
            title,
            description: description || null,
            maxScore,
            criteria: {
              create: criteria.map((c, idx) => ({
                title: c.title,
                description: c.description || null,
                maxPoints: c.maxPoints,
                ordering: idx,
              })),
            },
          },
          include: { criteria: { orderBy: { ordering: 'asc' } } },
        });
      });

      ApiResponse.success(res, { rubric }, 'Grading rubric updated successfully.');
    } catch (err) {
      next(err);
    }
  },

  async deleteRubric(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const courseId = req.params.courseId as string;
      const rubricId = req.params.rubricId as string;
      const user = req.user!;
      await assertCourseManager(courseId, user);

      const existing = await prisma.rubric.findUnique({ where: { id: rubricId } });
      if (!existing || existing.courseId !== courseId) {
        throw ApiError.notFound('Grading rubric not found in this course.');
      }

      await prisma.rubric.delete({ where: { id: rubricId } });
      ApiResponse.success(res, { deletedId: rubricId }, 'Grading rubric deleted.');
    } catch (err) {
      next(err);
    }
  },

  // -------------------------------------------------------------
  // 2. Assignments & Student Submissions
  // -------------------------------------------------------------

  async listCourseAssignments(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const courseId = req.params.courseId as string;
      const user = req.user!;
      const { isManager } = await assertActiveCourseAccess(courseId, user);

      const assignments = await prisma.assignment.findMany({
        where: {
          courseId,
          ...(!isManager ? { status: { in: [AssignmentStatus.PUBLISHED, AssignmentStatus.CLOSED] } } : {}),
        },
        include: {
          module: { select: { id: true, title: true } },
          rubric: {
            include: { criteria: { orderBy: { ordering: 'asc' } } },
          },
          ...(isManager
            ? {
                _count: { select: { submissions: true } },
                submissions: {
                  select: { id: true, status: true, studentId: true, score: true },
                },
              }
            : {
                submissions: {
                  where: { studentId: user.id },
                  include: {
                    gradedBy: { select: { id: true, name: true } },
                  },
                },
              }),
        },
        orderBy: [{ dueDate: 'asc' }, { createdAt: 'desc' }],
      });

      const formatted = assignments.map((a: any) => {
        if (isManager) {
          const pendingReviewCount = (a.submissions || []).filter(
            (s: any) => s.status === SubmissionStatus.SUBMITTED || s.status === SubmissionStatus.UNDER_REVIEW
          ).length;
          return {
            ...a,
            pendingReviewCount,
          };
        }
        const mySubmission = Array.isArray(a.submissions) ? a.submissions[0] || null : null;
        return {
          ...a,
          mySubmission: mySubmission
            ? {
                ...mySubmission,
                rubricScores: mySubmission.rubricScoresJson
                  ? JSON.parse(mySubmission.rubricScoresJson)
                  : [],
              }
            : null,
        };
      });

      ApiResponse.success(res, { assignments: formatted });
    } catch (err) {
      next(err);
    }
  },

  async listInstructorAssignments(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user!;
      const courseId = req.query.courseId as string | undefined;

      if (courseId) {
        await assertCourseManager(courseId, user);
      }

      const instructorScope = user.role === Role.INSTRUCTOR ? await instructorCourseScopeWhere(user) : undefined;
      const assignments = await prisma.assignment.findMany({
        where: {
          ...(courseId ? { courseId } : {}),
          ...(instructorScope ? { course: instructorScope } : {}),
        },
        include: {
          course: { select: { id: true, title: true } },
          module: { select: { id: true, title: true } },
          rubric: { include: { criteria: { orderBy: { ordering: 'asc' } } } },
          submissions: { select: { id: true, status: true, score: true } },
        },
        orderBy: { createdAt: 'desc' },
      });

      const formatted = assignments.map((a) => ({
        ...a,
        totalSubmissions: a.submissions.length,
        pendingReviewCount: a.submissions.filter(
          (s) => s.status === SubmissionStatus.SUBMITTED || s.status === SubmissionStatus.UNDER_REVIEW
        ).length,
        gradedCount: a.submissions.filter(
          (s) => s.status === SubmissionStatus.GRADED || s.status === SubmissionStatus.RETURNED
        ).length,
      }));

      ApiResponse.success(res, { assignments: formatted });
    } catch (err) {
      next(err);
    }
  },

  async listStudentAssignments(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.id;
      const enrollments = await prisma.enrollment.findMany({
        where: { userId, status: { not: EnrollmentStatus.DROPPED } },
        select: { courseId: true },
      });
      const courseIds = enrollments.map((e) => e.courseId);

      if (courseIds.length === 0) {
        ApiResponse.success(res, { assignments: [] });
        return;
      }

      const assignments = await prisma.assignment.findMany({
        where: {
          courseId: { in: courseIds },
          status: { in: [AssignmentStatus.PUBLISHED, AssignmentStatus.CLOSED] },
        },
        include: {
          course: { select: { id: true, title: true } },
          module: { select: { id: true, title: true } },
          rubric: { include: { criteria: { orderBy: { ordering: 'asc' } } } },
          submissions: {
            where: { studentId: userId },
            include: { gradedBy: { select: { id: true, name: true } } },
          },
        },
        orderBy: [{ dueDate: 'asc' }, { createdAt: 'desc' }],
      });

      const formatted = assignments.map((a) => {
        const sub = a.submissions[0] || null;
        return {
          ...a,
          mySubmission: sub
            ? {
                ...sub,
                rubricScores: sub.rubricScoresJson ? JSON.parse(sub.rubricScoresJson) : [],
              }
            : null,
        };
      });

      ApiResponse.success(res, { assignments: formatted });
    } catch (err) {
      next(err);
    }
  },

  async createAssignment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const courseId = req.params.courseId as string;
      const user = req.user!;
      const course = await assertCourseManager(courseId, user);

      const {
        title,
        instructions,
        moduleId,
        rubricId,
        maxScore,
        dueDate,
        assignmentCategory,
        allowFileSubmission,
        allowResubmission,
        attachmentFileId,
        attachmentUrl,
        attachmentName,
        status,
      } = req.body as {
        title: string;
        instructions: string;
        moduleId?: string | null;
        rubricId?: string | null;
        maxScore: number;
        dueDate?: string | null;
        assignmentCategory?: string;
        allowFileSubmission: boolean;
        allowResubmission?: boolean;
        attachmentFileId?: string | null;
        attachmentUrl?: string | null;
        attachmentName?: string | null;
        status: AssignmentStatus;
      };

      if (moduleId) {
        const mod = await prisma.module.findUnique({ where: { id: moduleId } });
        if (!mod || mod.courseId !== courseId) {
          throw ApiError.badRequest('Selected module does not belong to this course.');
        }
      }

      let resolvedMaxScore = maxScore;
      if (rubricId) {
        const rub = await prisma.rubric.findUnique({ where: { id: rubricId } });
        if (!rub || rub.courseId !== courseId) {
          throw ApiError.badRequest('Selected rubric does not belong to this course.');
        }
        resolvedMaxScore = rub.maxScore;
      }

      const resolvedAttachmentUrl =
        attachmentUrl ||
        (attachmentFileId ? `/api/v1/uploads/files/${attachmentFileId}/download` : null);

      const assignment = await prisma.assignment.create({
        data: {
          courseId,
          moduleId: moduleId || null,
          rubricId: rubricId || null,
          createdById: user.id,
          title,
          instructions,
          maxScore: resolvedMaxScore,
          dueDate: dueDate ? new Date(dueDate) : null,
          assignmentCategory: assignmentCategory || 'PRACTICAL',
          allowFileSubmission,
          allowResubmission: allowResubmission ?? true,
          attachmentFileId: attachmentFileId || null,
          attachmentUrl: resolvedAttachmentUrl,
          attachmentName: attachmentName || null,
          status,
        },
        include: {
          module: { select: { id: true, title: true } },
          rubric: { include: { criteria: { orderBy: { ordering: 'asc' } } } },
        },
      });

      if (status === AssignmentStatus.PUBLISHED) {
        const activeEnrollments = await prisma.enrollment.findMany({
          where: { courseId, status: { not: EnrollmentStatus.DROPPED } },
          select: { userId: true },
        });
        await Promise.all(
          activeEnrollments.map((enr) =>
            notificationService
              .createNotification({
                recipientId: enr.userId,
                senderId: user.id,
                courseId,
                type: NotificationType.COURSE,
                preferenceCategory: 'ASSESSMENT',
                title: `New Assignment: ${assignment.title}`,
                content: `A new assignment "${assignment.title}" has been published in "${course.title}".`,
              })
              .catch(() => {})
          )
        );
      }

      logger.info('Assignment created', { courseId, assignmentId: assignment.id, createdBy: user.id });
      ApiResponse.created(res, { assignment }, 'Assignment created successfully.');
    } catch (err) {
      next(err);
    }
  },

  async updateAssignment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const courseId = req.params.courseId as string;
      const assignmentId = req.params.assignmentId as string;
      const user = req.user!;
      const course = await assertCourseManager(courseId, user);

      const existing = await prisma.assignment.findUnique({ where: { id: assignmentId } });
      if (!existing || existing.courseId !== courseId) {
        throw ApiError.notFound('Assignment not found in this course.');
      }

      const body = req.body as {
        title?: string;
        instructions?: string;
        moduleId?: string | null;
        rubricId?: string | null;
        maxScore?: number;
        dueDate?: string | null;
        assignmentCategory?: string;
        allowFileSubmission?: boolean;
        allowResubmission?: boolean;
        attachmentFileId?: string | null;
        attachmentUrl?: string | null;
        attachmentName?: string | null;
        status?: AssignmentStatus;
      };

      const resolvedUpdateAttachmentUrl =
        body.attachmentUrl !== undefined
          ? body.attachmentUrl
          : body.attachmentFileId !== undefined
          ? body.attachmentFileId
            ? `/api/v1/uploads/files/${body.attachmentFileId}/download`
            : null
          : undefined;

      const updated = await prisma.assignment.update({
        where: { id: assignmentId },
        data: {
          ...(body.title !== undefined && { title: body.title }),
          ...(body.instructions !== undefined && { instructions: body.instructions }),
          ...(body.moduleId !== undefined && { moduleId: body.moduleId }),
          ...(body.rubricId !== undefined && { rubricId: body.rubricId }),
          ...(body.maxScore !== undefined && { maxScore: body.maxScore }),
          ...(body.dueDate !== undefined && { dueDate: body.dueDate ? new Date(body.dueDate) : null }),
          ...(body.assignmentCategory !== undefined && { assignmentCategory: body.assignmentCategory }),
          ...(body.allowFileSubmission !== undefined && { allowFileSubmission: body.allowFileSubmission }),
          ...(body.allowResubmission !== undefined && { allowResubmission: body.allowResubmission }),
          ...(body.attachmentFileId !== undefined && { attachmentFileId: body.attachmentFileId }),
          ...(resolvedUpdateAttachmentUrl !== undefined && { attachmentUrl: resolvedUpdateAttachmentUrl }),
          ...(body.attachmentName !== undefined && { attachmentName: body.attachmentName }),
          ...(body.status !== undefined && { status: body.status }),
        },
        include: {
          module: { select: { id: true, title: true } },
          rubric: { include: { criteria: { orderBy: { ordering: 'asc' } } } },
        },
      });

      if (existing.status !== AssignmentStatus.PUBLISHED && updated.status === AssignmentStatus.PUBLISHED) {
        const activeEnrollments = await prisma.enrollment.findMany({
          where: { courseId, status: { not: EnrollmentStatus.DROPPED } },
          select: { userId: true },
        });
        await Promise.all(
          activeEnrollments.map((enr) =>
            notificationService
              .createNotification({
                recipientId: enr.userId,
                senderId: user.id,
                courseId,
                type: NotificationType.COURSE,
                preferenceCategory: 'ASSESSMENT',
                title: `New Assignment: ${updated.title}`,
                content: `Assignment "${updated.title}" is now open in "${course.title}".`,
              })
              .catch(() => {})
          )
        );
      }

      ApiResponse.success(res, { assignment: updated }, 'Assignment updated successfully.');
    } catch (err) {
      next(err);
    }
  },

  async deleteAssignment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const courseId = req.params.courseId as string;
      const assignmentId = req.params.assignmentId as string;
      const user = req.user!;
      await assertCourseManager(courseId, user);

      const existing = await prisma.assignment.findUnique({ where: { id: assignmentId } });
      if (!existing || existing.courseId !== courseId) {
        throw ApiError.notFound('Assignment not found in this course.');
      }

      await prisma.assignment.delete({ where: { id: assignmentId } });
      ApiResponse.success(res, { deletedId: assignmentId }, 'Assignment deleted.');
    } catch (err) {
      next(err);
    }
  },

  async submitAssignment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const assignmentId = req.params.assignmentId as string;
      const user = req.user!;
      const { submissionText, attachmentFileId, attachmentUrl } = req.body as {
        submissionText?: string;
        attachmentFileId?: string;
        attachmentUrl?: string;
      };

      const assignment = await prisma.assignment.findUnique({
        where: { id: assignmentId },
        include: { course: { select: { id: true, title: true, instructorId: true } } },
      });
      if (!assignment) {
        throw ApiError.notFound(`Assignment ${assignmentId} not found.`);
      }

      if (req.params.courseId && assignment.courseId !== req.params.courseId) {
        throw ApiError.notFound('Assignment not found in the specified course.');
      }

      if (assignment.status !== AssignmentStatus.PUBLISHED) {
        throw ApiError.badRequest(
          'This assignment is not currently accepting submissions.',
          'ASSIGNMENT_NOT_OPEN'
        );
      }

      if (assignment.dueDate && Date.now() > assignment.dueDate.getTime()) {
        throw ApiError.forbidden(
          'The submission deadline for this assignment has passed.',
          'SUBMISSION_DEADLINE_PASSED'
        );
      }

      await assertActiveCourseAccess(assignment.courseId, user);

      if (!submissionText?.trim() && !attachmentFileId && !attachmentUrl?.trim()) {
        throw ApiError.badRequest(
          'Please include response text or attach a file before submitting.',
          'EMPTY_SUBMISSION'
        );
      }

      if (attachmentFileId && !assignment.allowFileSubmission) {
        throw ApiError.badRequest('File uploads are disabled for this assignment.');
      }

      const resolvedAttachmentUrl =
        attachmentUrl ||
        (attachmentFileId ? `/api/v1/uploads/files/${attachmentFileId}/download` : null);

      const existingSub = await prisma.assignmentSubmission.findUnique({
        where: {
          assignmentId_studentId: {
            assignmentId,
            studentId: user.id,
          },
        },
      });

      if (existingSub && !assignment.allowResubmission) {
        throw ApiError.forbidden(
          'Resubmission is disabled for this assignment.',
          'RESUBMISSION_NOT_ALLOWED'
        );
      }

      let historyArray: any[] = [];
      if (existingSub) {
        try {
          historyArray = existingSub.submissionHistoryJson
            ? JSON.parse(existingSub.submissionHistoryJson)
            : [];
        } catch {
          historyArray = [];
        }
        historyArray.push({
          attempt: existingSub.resubmissionCount + 1,
          submittedAt: existingSub.submittedAt.toISOString(),
          submissionText: existingSub.submissionText,
          attachmentUrl: existingSub.attachmentUrl,
          status: existingSub.status,
          score: existingSub.score,
          feedback: existingSub.feedback,
        });
      }

      const submission = await prisma.assignmentSubmission.upsert({
        where: {
          assignmentId_studentId: {
            assignmentId,
            studentId: user.id,
          },
        },
        update: {
          submissionText: submissionText?.trim() || null,
          attachmentFileId: attachmentFileId || null,
          attachmentUrl: resolvedAttachmentUrl,
          status: SubmissionStatus.SUBMITTED,
          resubmissionCount: existingSub ? existingSub.resubmissionCount + 1 : 0,
          submissionHistoryJson: existingSub ? JSON.stringify(historyArray) : null,
          submittedAt: new Date(),
        },
        create: {
          assignmentId,
          studentId: user.id,
          submissionText: submissionText?.trim() || null,
          attachmentFileId: attachmentFileId || null,
          attachmentUrl: resolvedAttachmentUrl,
          status: SubmissionStatus.SUBMITTED,
        },
      });

      if (assignment.course.instructorId !== user.id) {
        notificationService
          .createNotification({
            recipientId: assignment.course.instructorId,
            senderId: user.id,
            courseId: assignment.courseId,
            type: NotificationType.COURSE,
            preferenceCategory: 'ASSESSMENT',
            title: `Assignment Submitted: ${assignment.title}`,
            content: `${user.name} submitted "${assignment.title}" for review.`,
          })
          .catch(() => {});
      }

      ApiResponse.created(res, { submission }, 'Assignment submitted successfully.');
    } catch (err) {
      next(err);
    }
  },

  async listAssignmentSubmissions(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const assignmentId = req.params.assignmentId as string;
      const user = req.user!;

      const assignment = await prisma.assignment.findUnique({
        where: { id: assignmentId },
        include: {
          course: { select: { id: true, title: true, instructorId: true } },
          rubric: { include: { criteria: { orderBy: { ordering: 'asc' } } } },
        },
      });
      if (!assignment) {
        throw ApiError.notFound(`Assignment ${assignmentId} not found.`);
      }

      await assertCourseManager(assignment.courseId, user);

      const submissions = await prisma.assignmentSubmission.findMany({
        where: { assignmentId },
        include: {
          student: { select: { id: true, name: true, email: true } },
          gradedBy: { select: { id: true, name: true } },
        },
        orderBy: { submittedAt: 'desc' },
      });

      const formatted = submissions.map((s) => ({
        ...s,
        rubricScores: s.rubricScoresJson ? JSON.parse(s.rubricScoresJson) : [],
        submissionHistory: s.submissionHistoryJson ? JSON.parse(s.submissionHistoryJson) : [],
      }));

      ApiResponse.success(res, { assignment, submissions: formatted });
    } catch (err) {
      next(err);
    }
  },

  async gradeSubmission(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const submissionId = req.params.submissionId as string;
      const user = req.user!;

      const { score, rubricScores, feedback, feedbackAttachmentFileId, feedbackAttachmentUrl, status } =
        req.body as {
          score?: number;
          rubricScores?: Array<{
            criterionId: string;
            title?: string;
            pointsAwarded: number;
            comment?: string;
          }>;
          feedback?: string;
          feedbackAttachmentFileId?: string | null;
          feedbackAttachmentUrl?: string | null;
          status: SubmissionStatus;
        };

      const submission = await prisma.assignmentSubmission.findUnique({
        where: { id: submissionId },
        include: {
          assignment: {
            include: {
              course: { select: { id: true, title: true, instructorId: true } },
              rubric: { include: { criteria: true } },
            },
          },
          student: { select: { id: true, name: true, email: true } },
        },
      });

      if (!submission) {
        throw ApiError.notFound(`Submission ${submissionId} not found.`);
      }

      await assertCourseManager(submission.assignment.courseId, user);

      let finalScore = score;
      if (rubricScores && rubricScores.length > 0) {
        if (submission.assignment.rubric) {
          const criterionMap = new Map(
            submission.assignment.rubric.criteria.map((c) => [c.id, c])
          );
          for (const entry of rubricScores) {
            const criterion = criterionMap.get(entry.criterionId);
            if (criterion && entry.pointsAwarded > criterion.maxPoints) {
              throw ApiError.badRequest(
                `Awarded points (${entry.pointsAwarded}) exceed criterion maximum (${criterion.maxPoints}).`,
                'RUBRIC_SCORE_EXCEEDS_MAX'
              );
            }
          }
        }
        if (finalScore === undefined) {
          finalScore = rubricScores.reduce((sum, item) => sum + item.pointsAwarded, 0);
        }
      }

      if (finalScore === undefined) {
        throw ApiError.badRequest('Either numeric score or rubricScores breakdown must be supplied.');
      }

      if (finalScore > submission.assignment.maxScore) {
        throw ApiError.badRequest(
          `Score (${finalScore}) cannot exceed assignment max score (${submission.assignment.maxScore}).`,
          'SCORE_EXCEEDS_MAX'
        );
      }

      const resolvedFeedbackAttachmentUrl =
        feedbackAttachmentUrl !== undefined
          ? feedbackAttachmentUrl
          : feedbackAttachmentFileId !== undefined
          ? feedbackAttachmentFileId
            ? `/api/v1/uploads/files/${feedbackAttachmentFileId}/download`
            : null
          : undefined;

      const graded = await prisma.assignmentSubmission.update({
        where: { id: submissionId },
        data: {
          score: finalScore,
          rubricScoresJson: rubricScores ? JSON.stringify(rubricScores) : submission.rubricScoresJson,
          feedback: feedback !== undefined ? feedback || null : submission.feedback,
          ...(feedbackAttachmentFileId !== undefined && { feedbackAttachmentFileId }),
          ...(resolvedFeedbackAttachmentUrl !== undefined && {
            feedbackAttachmentUrl: resolvedFeedbackAttachmentUrl,
          }),
          status: status || SubmissionStatus.GRADED,
          gradedById: user.id,
          gradedAt: new Date(),
        },
        include: {
          student: { select: { id: true, name: true, email: true } },
          gradedBy: { select: { id: true, name: true } },
        },
      });

      await notificationService
        .createNotification({
          recipientId: submission.studentId,
          senderId: user.id,
          courseId: submission.assignment.courseId,
          type: NotificationType.COURSE,
          preferenceCategory: 'ASSESSMENT',
          title: `Assignment Graded: ${submission.assignment.title}`,
          content: `You scored ${finalScore}/${submission.assignment.maxScore}${
            feedback ? ` — Feedback: ${feedback}` : '.'
          }`,
        })
        .catch(() => {});

      const parsedRubricScores = graded.rubricScoresJson ? JSON.parse(graded.rubricScoresJson) : [];

      await competencyService.recordAssignmentCompetencyEvidence({
        submissionId: submission.id,
        assignmentId: submission.assignmentId,
        assignmentTitle: submission.assignment.title,
        courseId: submission.assignment.courseId,
        studentId: submission.studentId,
        evaluatorId: user.id,
        score: finalScore,
        maxScore: submission.assignment.maxScore,
        feedback: feedback !== undefined ? feedback || null : submission.feedback,
        rubricId: submission.assignment.rubricId ?? null,
        rubricCriteria: submission.assignment.rubric?.criteria ?? [],
        rubricScores: parsedRubricScores,
      });

      logger.info('Assignment submission graded', {
        submissionId,
        assignmentId: submission.assignmentId,
        gradedBy: user.id,
        score: finalScore,
      });

      ApiResponse.success(
        res,
        {
          submission: {
            ...graded,
            rubricScores: graded.rubricScoresJson ? JSON.parse(graded.rubricScoresJson) : [],
          },
        },
        'Submission graded and feedback sent to student.'
      );
    } catch (err) {
      next(err);
    }
  },

  // -------------------------------------------------------------
  // 3. Course Discussions & Moderation
  // -------------------------------------------------------------

  async listDiscussions(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const courseId = req.params.courseId as string;
      const user = req.user!;
      await assertActiveCourseAccess(courseId, user);

      const lessonId =
        typeof req.query.lessonId === 'string' && req.query.lessonId.trim().length > 0
          ? req.query.lessonId.trim()
          : undefined;

      const threads = await prisma.courseDiscussion.findMany({
        where: {
          courseId,
          parentId: null,
          ...(lessonId ? { lessonId } : {}),
        },
        include: {
          author: { select: { id: true, name: true, role: true } },
          lesson: { select: { id: true, title: true } },
          replies: {
            include: {
              author: { select: { id: true, name: true, role: true } },
            },
            orderBy: { createdAt: 'asc' },
          },
        },
        orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
      });

      ApiResponse.success(res, { discussions: threads });
    } catch (err) {
      next(err);
    }
  },

  async createDiscussionPost(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const courseId = req.params.courseId as string;
      const user = req.user!;
      const { course, isManager } = await assertActiveCourseAccess(courseId, user);

      const { title, content, lessonId, parentId } = req.body as {
        title?: string;
        content: string;
        lessonId?: string | null;
        parentId?: string | null;
      };

      const trimmedContent = content.trim();
      if (!trimmedContent) {
        throw ApiError.badRequest('Discussion content cannot be empty.');
      }

      if (lessonId) {
        const lesson = await prisma.lesson.findFirst({
          where: {
            id: lessonId,
            module: { courseId },
          },
          select: { id: true },
        });
        if (!lesson) {
          throw ApiError.badRequest('Selected lesson does not belong to this course.');
        }
      }

      let parentAuthorId: string | null = null;
      let parentTitle: string | null = null;
      if (parentId) {
        const parent = await prisma.courseDiscussion.findUnique({ where: { id: parentId } });
        if (!parent || parent.courseId !== courseId) {
          throw ApiError.notFound('Parent discussion thread not found.');
        }
        if (parent.isLocked && !isManager) {
          throw ApiError.forbidden('This discussion thread has been locked by the trainer.');
        }
        parentAuthorId = parent.authorId;
        parentTitle = parent.title;
      }

      // Guard against duplicate spam submissions within 60 seconds
      const recentWindow = new Date(Date.now() - 60 * 1000);
      const duplicateRecent = await prisma.courseDiscussion.findFirst({
        where: {
          courseId,
          authorId: user.id,
          parentId: parentId || null,
          content: trimmedContent,
          createdAt: { gte: recentWindow },
        },
      });
      if (duplicateRecent) {
        throw ApiError.tooManyRequests(
          'Duplicate discussion post detected. Please wait a moment before posting again.',
          'DUPLICATE_DISCUSSION_POST'
        );
      }

      const post = await prisma.courseDiscussion.create({
        data: {
          courseId,
          lessonId: lessonId || null,
          parentId: parentId || null,
          authorId: user.id,
          title: parentId ? null : title?.trim() || 'Course Question',
          content: trimmedContent,
        },
        include: {
          author: { select: { id: true, name: true, role: true } },
          lesson: { select: { id: true, title: true } },
        },
      });

      // Notify thread author on replies & notify course trainer on learner posts/replies
      if (parentAuthorId && parentAuthorId !== user.id) {
        notificationService
          .createNotification({
            recipientId: parentAuthorId,
            senderId: user.id,
            courseId,
            type: NotificationType.COURSE,
            preferenceCategory: 'DISCUSSION',
            title: `New Reply in Discussion: ${parentTitle || course.title}`,
            content: `${user.name} replied in "${course.title}": "${trimmedContent.slice(0, 140)}${trimmedContent.length > 140 ? '…' : ''}"`,
            deduplicationWindowMinutes: 1,
          })
          .catch(() => {});
      }

      if (course.instructorId && course.instructorId !== user.id && course.instructorId !== parentAuthorId) {
        notificationService
          .createNotification({
            recipientId: course.instructorId,
            senderId: user.id,
            courseId,
            type: NotificationType.COURSE,
            preferenceCategory: 'DISCUSSION',
            title: parentId
              ? `Course Discussion Reply: ${course.title}`
              : `New Course Discussion: ${post.title || course.title}`,
            content: `${user.name} posted in "${course.title}": "${trimmedContent.slice(0, 140)}${trimmedContent.length > 140 ? '…' : ''}"`,
            deduplicationWindowMinutes: 1,
          })
          .catch(() => {});
      }

      ApiResponse.created(res, { post }, 'Discussion post published.');
    } catch (err) {
      next(err);
    }
  },

  async moderateDiscussionPost(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const courseId = req.params.courseId as string;
      const discussionId = req.params.discussionId as string;
      const user = req.user!;
      await assertCourseManager(courseId, user);

      const existing = await prisma.courseDiscussion.findUnique({ where: { id: discussionId } });
      if (!existing || existing.courseId !== courseId) {
        throw ApiError.notFound('Discussion post not found.');
      }

      const { isPinned, isResolved, isLocked } = req.body as {
        isPinned?: boolean;
        isResolved?: boolean;
        isLocked?: boolean;
      };

      const updated = await prisma.courseDiscussion.update({
        where: { id: discussionId },
        data: {
          ...(isPinned !== undefined && { isPinned }),
          ...(isResolved !== undefined && { isResolved }),
          ...(isLocked !== undefined && { isLocked }),
        },
      });

      ApiResponse.success(res, { post: updated }, 'Discussion thread moderation updated.');
    } catch (err) {
      next(err);
    }
  },

  async deleteDiscussionPost(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const courseId = req.params.courseId as string;
      const discussionId = req.params.discussionId as string;
      const user = req.user!;
      const { isManager } = await assertActiveCourseAccess(courseId, user);

      const existing = await prisma.courseDiscussion.findUnique({
        where: { id: discussionId },
        include: {
          parent: { select: { isLocked: true } },
        },
      });
      if (!existing || existing.courseId !== courseId) {
        throw ApiError.notFound('Discussion post not found.');
      }

      if (!isManager) {
        if (existing.authorId !== user.id) {
          throw ApiError.forbidden('You can only delete your own discussion posts.');
        }
        if (existing.isLocked || existing.parent?.isLocked) {
          throw ApiError.forbidden('Locked discussion posts cannot be deleted by learners.');
        }
      }

      await prisma.courseDiscussion.delete({ where: { id: discussionId } });
      ApiResponse.success(res, { deletedId: discussionId }, 'Discussion post deleted.');
    } catch (err) {
      next(err);
    }
  },

  // -------------------------------------------------------------
  // 4. Training Schedules & Attendance Tracking
  // -------------------------------------------------------------

  async listTrainingSessions(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const courseId = req.params.courseId as string;
      const user = req.user!;
      const { isManager } = await assertActiveCourseAccess(courseId, user);

      const sessions = await prisma.trainingSession.findMany({
        where: { courseId },
        include: {
          cohort: { select: { id: true, name: true, code: true } },
          instructor: { select: { id: true, name: true } },
          attendanceRecords: isManager
            ? {
                include: { student: { select: { id: true, name: true, email: true } } },
              }
            : {
                where: { studentId: user.id },
              },
        },
        orderBy: { scheduledStart: 'asc' },
      });

      ApiResponse.success(res, { sessions });
    } catch (err) {
      next(err);
    }
  },

  async createTrainingSession(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const courseId = req.params.courseId as string;
      const user = req.user!;
      await assertCourseManager(courseId, user);

      const { title, description, cohortId, scheduledStart, scheduledEnd, meetingLink, location } =
        req.body as {
          title: string;
          description?: string;
          cohortId?: string | null;
          scheduledStart: string;
          scheduledEnd: string;
          meetingLink?: string | null;
          location?: string | null;
        };

      const start = new Date(scheduledStart);
      const end = new Date(scheduledEnd);
      if (end <= start) {
        throw ApiError.badRequest('scheduledEnd must be strictly after scheduledStart.');
      }

      const session = await prisma.trainingSession.create({
        data: {
          courseId,
          cohortId: cohortId || null,
          instructorId: user.id,
          title,
          description: description || null,
          scheduledStart: start,
          scheduledEnd: end,
          meetingLink: meetingLink || null,
          location: location || null,
        },
        include: {
          cohort: { select: { id: true, name: true, code: true } },
        },
      });

      ApiResponse.created(res, { session }, 'Training session scheduled successfully.');
    } catch (err) {
      next(err);
    }
  },

  async deleteTrainingSession(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const courseId = req.params.courseId as string;
      const sessionId = req.params.sessionId as string;
      const user = req.user!;
      await assertCourseManager(courseId, user);

      const existing = await prisma.trainingSession.findUnique({ where: { id: sessionId } });
      if (!existing || existing.courseId !== courseId) {
        throw ApiError.notFound('Training session not found in this course.');
      }

      await prisma.trainingSession.delete({ where: { id: sessionId } });
      ApiResponse.success(res, { deletedId: sessionId }, 'Training session deleted.');
    } catch (err) {
      next(err);
    }
  },

  async markSessionAttendance(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const courseId = req.params.courseId as string;
      const sessionId = req.params.sessionId as string;
      const user = req.user!;
      await assertCourseManager(courseId, user);

      const session = await prisma.trainingSession.findUnique({ where: { id: sessionId } });
      if (!session || session.courseId !== courseId) {
        throw ApiError.notFound('Training session not found in this course.');
      }

      const { records } = req.body as {
        records: Array<{ studentId: string; status: 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED'; notes?: string | null }>;
      };

      const enrolledIds = new Set(
        (
          await prisma.enrollment.findMany({
            where: { courseId, status: { not: EnrollmentStatus.DROPPED } },
            select: { userId: true },
          })
        ).map((e) => e.userId)
      );

      for (const rec of records) {
        if (!enrolledIds.has(rec.studentId)) {
          throw ApiError.forbidden(
            `Student ${rec.studentId} is not actively enrolled in this course.`,
            'STUDENT_NOT_ENROLLED'
          );
        }
      }

      const saved = await prisma.$transaction(async (tx) => {
        const results = [];
        for (const rec of records) {
          const row = await tx.sessionAttendance.upsert({
            where: {
              sessionId_studentId: {
                sessionId,
                studentId: rec.studentId,
              },
            },
            update: {
              status: rec.status,
              notes: rec.notes ?? null,
              markedById: user.id,
              markedAt: new Date(),
            },
            create: {
              sessionId,
              studentId: rec.studentId,
              status: rec.status,
              notes: rec.notes ?? null,
              markedById: user.id,
            },
            include: {
              student: { select: { id: true, name: true, email: true } },
            },
          });
          results.push(row);
        }
        return results;
      });

      ApiResponse.success(res, { attendanceRecords: saved }, 'Session attendance recorded.');
    } catch (err) {
      next(err);
    }
  },

  // -------------------------------------------------------------
  // 5. Individual Student Progress & Performance Report (Trainer-Scoped)
  // -------------------------------------------------------------

  async getIndividualStudentReport(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const courseId = req.params.courseId as string;
      const studentId = req.params.studentId as string;
      const user = req.user!;
      const course = await assertCourseManager(courseId, user);

      const enrollment = await prisma.enrollment.findUnique({
        where: { userId_courseId: { userId: studentId, courseId } },
        include: {
          user: { select: { id: true, name: true, email: true, accountStatus: true } },
        },
      });

      if (!enrollment) {
        throw ApiError.notFound('Student is not enrolled in this course.');
      }

      const [lessons, lessonProgressRows, quizAttempts, assignmentSubmissions, attendanceRows] =
        await Promise.all([
          prisma.lesson.findMany({
            where: { module: { courseId }, publicationStatus: PublicationStatus.PUBLISHED },
            select: { id: true, title: true, ordering: true, module: { select: { title: true } } },
            orderBy: { ordering: 'asc' },
          }),
          prisma.lessonProgress.findMany({
            where: { userId: studentId, lesson: { module: { courseId } } },
          }),
          prisma.quizAttempt.findMany({
            where: { studentId, quiz: { courseId } },
            include: { quiz: { select: { id: true, title: true, passingPercentage: true } } },
            orderBy: { startedAt: 'desc' },
          }),
          prisma.assignmentSubmission.findMany({
            where: { studentId, assignment: { courseId } },
            include: {
              assignment: { select: { id: true, title: true, maxScore: true, dueDate: true } },
            },
            orderBy: { submittedAt: 'desc' },
          }),
          prisma.sessionAttendance.findMany({
            where: { studentId, session: { courseId } },
            include: {
              session: { select: { id: true, title: true, scheduledStart: true } },
            },
            orderBy: { markedAt: 'desc' },
          }),
        ]);

      const progressMap = new Map(lessonProgressRows.map((p) => [p.lessonId, p]));
      const completedLessonsCount = lessons.filter((l) => progressMap.get(l.id)?.isCompleted).length;
      const progressPercentage =
        lessons.length > 0 ? Math.round((completedLessonsCount / lessons.length) * 100) : 0;

      const report = {
        course: { id: course.id, title: course.title },
        student: enrollment.user,
        enrollment: {
          status: enrollment.status,
          enrolledAt: enrollment.enrolledAt,
          completedAt: enrollment.completedAt,
          lastAccessedAt: enrollment.lastAccessedAt,
        },
        summary: {
          totalPublishedLessons: lessons.length,
          completedLessonsCount,
          progressPercentage,
          quizAttemptsCount: quizAttempts.length,
          assignmentsSubmittedCount: assignmentSubmissions.length,
          attendanceCount: attendanceRows.length,
          presentCount: attendanceRows.filter((a) => a.status === 'PRESENT' || a.status === 'LATE').length,
        },
        lessons: lessons.map((l) => {
          const p = progressMap.get(l.id);
          return {
            lessonId: l.id,
            title: l.title,
            moduleTitle: l.module.title,
            isCompleted: Boolean(p?.isCompleted),
            completedAt: p?.completedAt ?? null,
            viewCount: p?.viewCount ?? 0,
            lastViewedAt: p?.lastViewedAt ?? null,
          };
        }),
        quizAttempts,
        assignmentSubmissions: assignmentSubmissions.map((s) => ({
          ...s,
          rubricScores: s.rubricScoresJson ? JSON.parse(s.rubricScoresJson) : [],
        })),
        attendance: attendanceRows,
      };

      if (req.query.format === 'csv') {
        const headers = ['Student Name', 'Student Email', 'Course', 'Progress %', 'Completed Lessons', 'Total Lessons', 'Quiz Attempts', 'Assignments Submitted', 'Sessions Present'];
        const row = [
          sanitizeCsvField(report.student.name),
          sanitizeCsvField(report.student.email),
          sanitizeCsvField(report.course.title),
          sanitizeCsvField(`${report.summary.progressPercentage}%`),
          sanitizeCsvField(report.summary.completedLessonsCount),
          sanitizeCsvField(report.summary.totalPublishedLessons),
          sanitizeCsvField(report.summary.quizAttemptsCount),
          sanitizeCsvField(report.summary.assignmentsSubmittedCount),
          sanitizeCsvField(report.summary.presentCount),
        ];
        const csv = `${headers.join(',')}\n${row.join(',')}\n`;
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="student-report-${studentId}.csv"`);
        res.status(200).send(csv);
        return;
      }

      ApiResponse.success(res, { report });
    } catch (err) {
      next(err);
    }
  },
};
