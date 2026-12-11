import { Request, Response, NextFunction } from 'express';
import { CompetencySourceType, CompetencyStatus, EnrollmentStatus, Role } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { ApiError } from '../utils/apiError.js';
import { readCache } from '../utils/ttlCache.js';
import { env } from '../config/env.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { assertActiveCourseAccess, assertCourseManager } from '../utils/trainerAuth.js';
import {
  competencyService,
  statusFromScorePercentage,
} from '../services/competencyService.js';
import { sanitizeCsvField } from './reportController.js';
import { logger } from '../utils/logger.js';

async function resolveCourseIdForMappingTarget(input: {
  programmeId?: string | null;
  courseId?: string | null;
  moduleId?: string | null;
  lessonId?: string | null;
  assignmentId?: string | null;
  quizId?: string | null;
  rubricId?: string | null;
  rubricCriterionId?: string | null;
}): Promise<{ courseId: string | null; isProgrammeLevel: boolean }> {
  if (input.programmeId) {
    const prog = await prisma.programme.findUnique({
      where: { id: input.programmeId },
      select: { id: true },
    });
    if (!prog) throw ApiError.notFound(`Programme ${input.programmeId} not found.`);
    return { courseId: null, isProgrammeLevel: true };
  }
  if (input.courseId) {
    return { courseId: input.courseId, isProgrammeLevel: false };
  }
  if (input.moduleId) {
    const mod = await prisma.module.findUnique({
      where: { id: input.moduleId },
      select: { courseId: true },
    });
    if (!mod) throw ApiError.notFound(`Module ${input.moduleId} not found.`);
    return { courseId: mod.courseId, isProgrammeLevel: false };
  }
  if (input.lessonId) {
    const lesson = await prisma.lesson.findUnique({
      where: { id: input.lessonId },
      select: { module: { select: { courseId: true } } },
    });
    if (!lesson) throw ApiError.notFound(`Lesson ${input.lessonId} not found.`);
    return { courseId: lesson.module.courseId, isProgrammeLevel: false };
  }
  if (input.assignmentId) {
    const assignment = await prisma.assignment.findUnique({
      where: { id: input.assignmentId },
      select: { courseId: true },
    });
    if (!assignment) throw ApiError.notFound(`Assignment ${input.assignmentId} not found.`);
    return { courseId: assignment.courseId, isProgrammeLevel: false };
  }
  if (input.quizId) {
    const quiz = await prisma.quiz.findUnique({
      where: { id: input.quizId },
      select: { courseId: true },
    });
    if (!quiz) throw ApiError.notFound(`Quiz ${input.quizId} not found.`);
    return { courseId: quiz.courseId, isProgrammeLevel: false };
  }
  if (input.rubricId) {
    const rubric = await prisma.rubric.findUnique({
      where: { id: input.rubricId },
      select: { courseId: true },
    });
    if (!rubric) throw ApiError.notFound(`Rubric ${input.rubricId} not found.`);
    return { courseId: rubric.courseId, isProgrammeLevel: false };
  }
  if (input.rubricCriterionId) {
    const crit = await prisma.rubricCriterion.findUnique({
      where: { id: input.rubricCriterionId },
      select: { rubric: { select: { courseId: true } } },
    });
    if (!crit) throw ApiError.notFound(`Rubric criterion ${input.rubricCriterionId} not found.`);
    return { courseId: crit.rubric.courseId, isProgrammeLevel: false };
  }
  return { courseId: null, isProgrammeLevel: false };
}

export const competencyController = {
  // -----------------------------------------------------------
  // Framework & Curriculum Mapping Endpoints
  // -----------------------------------------------------------

  async listCompetencies(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const includeInactive =
        req.query.includeInactive === 'true' && req.user?.role === Role.ADMIN;

      const cacheKey = `competencies:${includeInactive ? 'all' : 'active'}`;
      if (env.NODE_ENV !== 'test') {
        const cached = readCache.get(cacheKey);
        if (cached) {
          ApiResponse.success(res, cached, 'Employability competencies retrieved successfully');
          return;
        }
      }

      const competencies = await prisma.competency.findMany({
        where: includeInactive ? {} : { isActive: true },
        orderBy: { code: 'asc' },
        include: {
          _count: {
            select: {
              mappings: true,
              evidences: true,
            },
          },
        },
      });

      const payload = {
        competencies: competencies.map((c) => ({
          ...c,
          performanceLevels: c.performanceLevelsJson
            ? JSON.parse(c.performanceLevelsJson)
            : null,
        })),
      };

      if (env.NODE_ENV !== 'test') {
        readCache.set(cacheKey, payload, 60000);
      }

      ApiResponse.success(res, payload, 'Employability competencies retrieved successfully');
    } catch (err) {
      next(err);
    }
  },

  async createCompetency(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const {
        code,
        name,
        description,
        learningOutcomes,
        observableBehaviors,
        assessmentCriteria,
        performanceLevels,
        evidenceRequirements,
        isActive,
      } = req.body;

      const normalizedCode = String(code).trim().toUpperCase();
      const existing = await prisma.competency.findUnique({
        where: { code: normalizedCode },
      });
      if (existing) {
        throw ApiError.conflict(`Competency with code "${normalizedCode}" already exists.`);
      }

      const created = await prisma.competency.create({
        data: {
          code: normalizedCode,
          name,
          description,
          learningOutcomes,
          observableBehaviors,
          assessmentCriteria,
          performanceLevelsJson: performanceLevels ? JSON.stringify(performanceLevels) : null,
          evidenceRequirements,
          isActive: isActive ?? true,
        },
      });

      readCache.invalidatePrefix('competencies:');
      ApiResponse.created(
        res,
        {
          competency: {
            ...created,
            performanceLevels: created.performanceLevelsJson
              ? JSON.parse(created.performanceLevelsJson)
              : null,
          },
        },
        'Employability competency created successfully'
      );
    } catch (err) {
      next(err);
    }
  },

  async updateCompetency(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const existing = await prisma.competency.findUnique({ where: { id } });
      if (!existing) {
        throw ApiError.notFound(`Competency ${id} not found.`);
      }

      const {
        code,
        name,
        description,
        learningOutcomes,
        observableBehaviors,
        assessmentCriteria,
        performanceLevels,
        evidenceRequirements,
        isActive,
      } = req.body;

      const updated = await prisma.competency.update({
        where: { id },
        data: {
          ...(code !== undefined ? { code: String(code).trim().toUpperCase() } : {}),
          ...(name !== undefined ? { name } : {}),
          ...(description !== undefined ? { description } : {}),
          ...(learningOutcomes !== undefined ? { learningOutcomes } : {}),
          ...(observableBehaviors !== undefined ? { observableBehaviors } : {}),
          ...(assessmentCriteria !== undefined ? { assessmentCriteria } : {}),
          ...(performanceLevels !== undefined
            ? { performanceLevelsJson: JSON.stringify(performanceLevels) }
            : {}),
          ...(evidenceRequirements !== undefined ? { evidenceRequirements } : {}),
          ...(isActive !== undefined ? { isActive } : {}),
        },
      });

      readCache.invalidatePrefix('competencies:');
      ApiResponse.success(
        res,
        {
          competency: {
            ...updated,
            performanceLevels: updated.performanceLevelsJson
              ? JSON.parse(updated.performanceLevelsJson)
              : null,
          },
        },
        'Employability competency updated successfully'
      );
    } catch (err) {
      next(err);
    }
  },

  async listMappings(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const {
        competencyId,
        programmeId,
        courseId,
        moduleId,
        lessonId,
        assignmentId,
        quizId,
        rubricId,
        rubricCriterionId,
      } = req.query as Record<string, string | undefined>;

      const mappings = await prisma.competencyMapping.findMany({
        where: {
          ...(competencyId ? { competencyId } : {}),
          ...(programmeId ? { programmeId } : {}),
          ...(courseId ? { courseId } : {}),
          ...(moduleId ? { moduleId } : {}),
          ...(lessonId ? { lessonId } : {}),
          ...(assignmentId ? { assignmentId } : {}),
          ...(quizId ? { quizId } : {}),
          ...(rubricId ? { rubricId } : {}),
          ...(rubricCriterionId ? { rubricCriterionId } : {}),
        },
        include: {
          competency: { select: { id: true, code: true, name: true, description: true } },
          programme: { select: { id: true, title: true } },
          course: { select: { id: true, title: true } },
          module: { select: { id: true, title: true } },
          lesson: { select: { id: true, title: true } },
          assignment: { select: { id: true, title: true } },
          quiz: { select: { id: true, title: true } },
          rubric: { select: { id: true, title: true } },
          rubricCriterion: { select: { id: true, title: true, maxPoints: true } },
        },
        orderBy: { createdAt: 'desc' },
      });

      ApiResponse.success(res, { mappings }, 'Competency mappings retrieved');
    } catch (err) {
      next(err);
    }
  },

  async createMapping(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user!;
      const body = req.body;

      const competency = await prisma.competency.findUnique({
        where: { id: body.competencyId },
        select: { id: true, code: true, name: true },
      });
      if (!competency) {
        throw ApiError.notFound(`Competency ${body.competencyId} not found.`);
      }

      const resolved = await resolveCourseIdForMappingTarget(body);
      if (resolved.isProgrammeLevel) {
        if (user.role !== Role.ADMIN) {
          throw ApiError.forbidden(
            'Only administrators may map competencies directly at the programme level.',
            'FORBIDDEN_RESOURCE'
          );
        }
      } else if (resolved.courseId) {
        await assertCourseManager(resolved.courseId, user);
      }

      // Check for duplicate exact target mapping
      const duplicate = await prisma.competencyMapping.findFirst({
        where: {
          competencyId: body.competencyId,
          programmeId: body.programmeId ?? null,
          courseId: body.courseId ?? null,
          moduleId: body.moduleId ?? null,
          lessonId: body.lessonId ?? null,
          assignmentId: body.assignmentId ?? null,
          quizId: body.quizId ?? null,
          rubricId: body.rubricId ?? null,
          rubricCriterionId: body.rubricCriterionId ?? null,
        },
        include: {
          competency: { select: { id: true, code: true, name: true } },
        },
      });

      if (duplicate) {
        ApiResponse.success(res, { mapping: duplicate }, 'Competency mapping already exists');
        return;
      }

      const mapping = await prisma.competencyMapping.create({
        data: {
          competencyId: body.competencyId,
          programmeId: body.programmeId ?? null,
          courseId: body.courseId ?? null,
          moduleId: body.moduleId ?? null,
          lessonId: body.lessonId ?? null,
          assignmentId: body.assignmentId ?? null,
          quizId: body.quizId ?? null,
          rubricId: body.rubricId ?? null,
          rubricCriterionId: body.rubricCriterionId ?? null,
          targetWeight: body.targetWeight ?? 1,
          notes: body.notes ?? null,
        },
        include: {
          competency: { select: { id: true, code: true, name: true, description: true } },
        },
      });

      readCache.invalidatePrefix('competencies:');
      ApiResponse.created(res, { mapping }, 'Competency mapped successfully');
    } catch (err) {
      next(err);
    }
  },

  async deleteMapping(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user!;
      const mappingId = req.params.mappingId as string;

      const existing = await prisma.competencyMapping.findUnique({
        where: { id: mappingId },
      });
      if (!existing) {
        throw ApiError.notFound(`Competency mapping ${mappingId} not found.`);
      }

      const resolved = await resolveCourseIdForMappingTarget(existing);
      if (resolved.isProgrammeLevel) {
        if (user.role !== Role.ADMIN) {
          throw ApiError.forbidden(
            'Only administrators may remove programme-level competency mappings.',
            'FORBIDDEN_RESOURCE'
          );
        }
      } else if (resolved.courseId) {
        await assertCourseManager(resolved.courseId, user);
      }

      await prisma.competencyMapping.delete({ where: { id: mappingId } });
      ApiResponse.success(res, null, 'Competency mapping removed');
    } catch (err) {
      next(err);
    }
  },

  // -----------------------------------------------------------
  // Student Competency Profile & Portfolio Evidence
  // -----------------------------------------------------------

  async getStudentCompetencies(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const studentId = req.user!.id;
      const data = await competencyService.getStudentCompetencyDashboardData(studentId);
      ApiResponse.success(res, data, 'Student employability competency profile retrieved');
    } catch (err) {
      next(err);
    }
  },

  async submitStudentEvidence(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user!;
      const competencyId = req.params.competencyId as string;
      const { title, courseId, artifactUrl, reflection } = req.body;

      const competency = await prisma.competency.findUnique({
        where: { id: competencyId },
        select: { id: true, isActive: true, name: true },
      });
      if (!competency || !competency.isActive) {
        throw ApiError.notFound(`Active competency ${competencyId} not found.`);
      }

      if (courseId) {
        await assertActiveCourseAccess(courseId, user);
      }

      // Self-submitted portfolio artifacts record as DEVELOPING until verified by trainer or graded evaluation
      const result = await competencyService.upsertEvidenceAndRecalculate({
        studentId: user.id,
        competencyId,
        courseId: courseId ?? null,
        sourceType: CompetencySourceType.STUDENT_EVIDENCE,
        title,
        scorePercentage: null,
        achievedStatus: CompetencyStatus.DEVELOPING,
        feedback: reflection,
        artifactUrl: artifactUrl || null,
      });

      readCache.invalidatePrefix('competencies:');
      ApiResponse.created(
        res,
        result,
        'Portfolio evidence recorded for trainer review (status: Developing until verified).'
      );
    } catch (err) {
      next(err);
    }
  },

  // -----------------------------------------------------------
  // Trainer Competency Assessment & Feedback
  // -----------------------------------------------------------

  async getCourseStudentCompetencies(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const user = req.user!;
      const courseId = req.params.courseId as string;
      const studentId = req.params.studentId as string;

      await assertCourseManager(courseId, user);

      const enrollment = await prisma.enrollment.findUnique({
        where: { userId_courseId: { userId: studentId, courseId } },
        select: { status: true },
      });
      if (!enrollment || enrollment.status === EnrollmentStatus.DROPPED) {
        throw ApiError.notFound('Student is not actively enrolled in this course.');
      }

      const data = await competencyService.getCourseStudentCompetencyReport(
        courseId,
        studentId
      );

      ApiResponse.success(res, data, 'Student course competency profile retrieved');
    } catch (err) {
      next(err);
    }
  },

  async evaluateStudentCompetency(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const user = req.user!;
      const courseId = req.params.courseId as string;
      const studentId = req.params.studentId as string;
      const {
        competencyId,
        scorePercentage,
        achievedStatus,
        rubricLevel,
        title,
        feedback,
        sourceEvidenceId,
      } = req.body;

      const course = await assertCourseManager(courseId, user);

      const enrollment = await prisma.enrollment.findUnique({
        where: { userId_courseId: { userId: studentId, courseId } },
        select: { status: true },
      });
      if (!enrollment || enrollment.status === EnrollmentStatus.DROPPED) {
        throw ApiError.notFound('Student is not actively enrolled in this course.');
      }

      const competency = await prisma.competency.findUnique({
        where: { id: competencyId },
        select: { id: true, name: true, isActive: true },
      });
      if (!competency) {
        throw ApiError.notFound(`Competency ${competencyId} not found.`);
      }

      const resolvedStatus =
        achievedStatus ??
        (scorePercentage !== undefined
          ? statusFromScorePercentage(scorePercentage)
          : CompetencyStatus.DEVELOPING);

      const resolvedScore =
        scorePercentage !== undefined
          ? scorePercentage
          : resolvedStatus === CompetencyStatus.DEMONSTRATED
          ? 90
          : resolvedStatus === CompetencyStatus.DEVELOPING
          ? 60
          : 0;

      const result = await competencyService.upsertEvidenceAndRecalculate({
        studentId,
        competencyId,
        courseId,
        evaluatorId: user.id,
        sourceType: CompetencySourceType.TRAINER_EVALUATION,
        sourceId: sourceEvidenceId || undefined,
        title:
          title ||
          `Trainer Evaluation (${course.title}): ${competency.name}`,
        scorePercentage: resolvedScore,
        rubricLevel: rubricLevel ?? null,
        achievedStatus: resolvedStatus,
        feedback,
      });

      await competencyService.notifyStudentCompetencyEvaluation({
        studentId,
        competencyName: competency.name,
        achievedStatus: resolvedStatus,
        feedback,
      });

      logger.info('Trainer competency evaluation recorded', {
        courseId,
        studentId,
        competencyId,
        evaluatorId: user.id,
        achievedStatus: resolvedStatus,
      });

      readCache.invalidatePrefix('competencies:');
      ApiResponse.created(res, result, 'Competency evaluation and feedback recorded.');
    } catch (err) {
      next(err);
    }
  },

  // -----------------------------------------------------------
  // Admin Organization Competency Attainment Report
  // -----------------------------------------------------------

  async getOrganizationReport(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const programmeId = req.query.programmeId as string | undefined;
      const departmentId = req.query.departmentId as string | undefined;
      const courseId = req.query.courseId as string | undefined;
      const startDate = req.query.startDate as string | undefined;
      const endDate = req.query.endDate as string | undefined;
      const format = (req.query.format as string | undefined)?.toLowerCase();

      const report = await competencyService.getOrganizationCompetencyReport({
        programmeId,
        departmentId,
        courseId,
        startDate,
        endDate,
      });

      if (format === 'csv') {
        const headers = [
          'Code',
          'Competency',
          'Total Learners',
          'Demonstrated',
          'Developing',
          'Not Yet Demonstrated',
          'Attainment Rate (%)',
          'Average Proficiency (%)',
          'Verified Evidence Count',
        ];
        const rows = report.competencyBreakdown.map((r) => [
          sanitizeCsvField(r.code),
          sanitizeCsvField(r.name),
          sanitizeCsvField(r.totalStudents),
          sanitizeCsvField(r.demonstratedCount),
          sanitizeCsvField(r.developingCount),
          sanitizeCsvField(r.notYetDemonstratedCount),
          sanitizeCsvField(`${r.attainmentRate}%`),
          sanitizeCsvField(`${r.avgProficiency}%`),
          sanitizeCsvField(r.evidenceCount),
        ]);

        const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader(
          'Content-Disposition',
          'attachment; filename="employability-competency-report.csv"'
        );
        res.status(200).send(csvContent);
        return;
      }

      ApiResponse.success(
        res,
        report,
        'Organization employability competency report generated'
      );
    } catch (err) {
      next(err);
    }
  },
};
