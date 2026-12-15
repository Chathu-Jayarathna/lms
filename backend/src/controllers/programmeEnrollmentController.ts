import { Request, Response, NextFunction } from 'express';
import {
  AccountStatus,
  NotificationType,
  ProgrammeEnrollmentStatus,
  ProgrammeStatus,
  Role,
} from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';
import { logger } from '../utils/logger.js';
import { notificationService } from '../services/notificationService.js';
import { validateEntityIdParam } from '../services/courseAccessService.js';
import {
  adminProgrammeEnrollmentFilterSchema,
  adminRejectProgrammeEnrollmentSchema,
  programmeEnrollmentRequestSchema,
} from '../validations/programmeValidation.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type EffectiveProgrammeEnrollmentStatus =
  | 'NOT_ENROLLED'
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED';

export function formatProgrammeEnrollmentStatusLabel(
  status: EffectiveProgrammeEnrollmentStatus | string | null | undefined
): string {
  switch (status) {
    case 'PENDING':
      return 'Pending Approval';
    case 'APPROVED':
      return 'Approved';
    case 'REJECTED':
      return 'Rejected';
    default:
      return 'Not Enrolled';
  }
}

export function serializeProgrammeEnrollment(record: any) {
  if (!record) {
    return {
      id: null,
      status: 'NOT_ENROLLED' as EffectiveProgrammeEnrollmentStatus,
      statusLabel: 'Not Enrolled',
      requestedAt: null,
      reviewedAt: null,
      approvedAt: null,
      rejectionReason: null,
      requestNotes: null,
      submissionCount: 0,
      reviewedBy: null,
    };
  }
  return {
    ...record,
    statusLabel: formatProgrammeEnrollmentStatusLabel(record.status),
  };
}

async function recordEnrollmentAudit(
  actorId: string,
  action: string,
  entityId: string,
  metadata: Record<string, unknown>
): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        actorId,
        action,
        entityType: 'ProgrammeEnrollment',
        entityId,
        metadata: JSON.stringify(metadata),
      },
    });
  } catch {
    // Non-blocking audit logging
  }
}

export const programmeEnrollmentController = {
  /**
   * Student: List all own programme enrollment requests & statuses.
   * GET /api/v1/student/programme-enrollments
   */
  async getMyProgrammeEnrollments(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const user = req.user!;
      const rows = await prisma.programmeEnrollment.findMany({
        where: { studentId: user.id },
        include: {
          programme: {
            select: {
              id: true,
              code: true,
              title: true,
              shortDescription: true,
              certificationCategory: true,
              certificationLevel: true,
              estimatedDurationHours: true,
              status: true,
              _count: { select: { courses: true, certifications: true } },
            },
          },
          reviewedBy: {
            select: { id: true, name: true },
          },
          history: {
            orderBy: { createdAt: 'desc' },
            take: 10,
            include: {
              actor: { select: { id: true, name: true, role: true } },
            },
          },
        },
        orderBy: [{ updatedAt: 'desc' }, { requestedAt: 'desc' }],
      });

      const enrollments = rows.map(serializeProgrammeEnrollment);
      const approvedProgrammeIds = enrollments
        .filter((e) => e.status === ProgrammeEnrollmentStatus.APPROVED)
        .map((e) => e.programmeId);

      ApiResponse.success(res, {
        enrollments,
        approvedProgrammeIds,
        summary: {
          total: enrollments.length,
          approvedCount: enrollments.filter((e) => e.status === ProgrammeEnrollmentStatus.APPROVED).length,
          pendingCount: enrollments.filter((e) => e.status === ProgrammeEnrollmentStatus.PENDING).length,
          rejectedCount: enrollments.filter((e) => e.status === ProgrammeEnrollmentStatus.REJECTED).length,
          hasApprovedProgramme: approvedProgrammeIds.length > 0,
        },
      });
    } catch (err) {
      next(err);
    }
  },

  /**
   * Student: Submit a programme enrollment request.
   * POST /api/v1/programmes/:id/enroll-request
   * POST /api/v1/student/programmes/:id/enroll-request
   */
  async requestProgrammeEnrollment(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const user = req.user!;
      const idOrCode = validateEntityIdParam(req.params.id || req.params.programmeId, 'Programme');
      const { requestNotes } = programmeEnrollmentRequestSchema.parse(req.body ?? {});

      if (user.role !== Role.STUDENT) {
        throw ApiError.forbidden(
          'Only student accounts can submit programme enrollment requests.',
          'STUDENT_ROLE_REQUIRED'
        );
      }

      const studentRecord = await prisma.user.findUnique({
        where: { id: user.id },
        select: { id: true, name: true, email: true, role: true, accountStatus: true },
      });
      if (!studentRecord || studentRecord.accountStatus !== AccountStatus.ACTIVE) {
        throw ApiError.forbidden(
          'Your account must be active before submitting a programme enrollment request.',
          'ACCOUNT_INACTIVE'
        );
      }

      const programme = await prisma.programme.findUnique({
        where: UUID_REGEX.test(idOrCode) ? { id: idOrCode } : { code: idOrCode },
        select: {
          id: true,
          code: true,
          title: true,
          status: true,
        },
      });

      if (!programme) {
        throw ApiError.notFound(`Programme with ID ${idOrCode} not found.`);
      }

      if (programme.status !== ProgrammeStatus.ACTIVE) {
        throw ApiError.badRequest(
          'Enrollment requests can only be submitted for currently active published programmes.',
          'PROGRAMME_NOT_AVAILABLE'
        );
      }

      const now = new Date();

      const { record, isResubmission } = await prisma.$transaction(async (tx) => {
        const existing = await tx.programmeEnrollment.findUnique({
          where: {
            studentId_programmeId: {
              studentId: user.id,
              programmeId: programme.id,
            },
          },
        });

        if (existing) {
          if (existing.status === ProgrammeEnrollmentStatus.PENDING) {
            throw ApiError.conflict(
              `You already have a pending enrollment request for "${programme.title}" submitted on ${existing.requestedAt.toLocaleDateString()}.`,
              'PROGRAMME_ENROLLMENT_ALREADY_PENDING'
            );
          }

          if (existing.status === ProgrammeEnrollmentStatus.APPROVED) {
            throw ApiError.conflict(
              `You are already approved for "${programme.title}".`,
              'PROGRAMME_ALREADY_APPROVED'
            );
          }

          // Re-submit previously rejected request safely
          const updated = await tx.programmeEnrollment.update({
            where: { id: existing.id },
            data: {
              status: ProgrammeEnrollmentStatus.PENDING,
              requestNotes: requestNotes ?? null,
              requestedAt: now,
              reviewedById: null,
              reviewedAt: null,
              rejectionReason: null,
              approvedAt: null,
              submissionCount: { increment: 1 },
            },
            include: {
              programme: {
                select: {
                  id: true,
                  code: true,
                  title: true,
                  certificationCategory: true,
                  certificationLevel: true,
                },
              },
              student: {
                select: { id: true, name: true, email: true },
              },
            },
          });

          await tx.programmeEnrollmentHistory.create({
            data: {
              programmeEnrollmentId: updated.id,
              action: 'RESUBMITTED',
              fromStatus: existing.status,
              toStatus: ProgrammeEnrollmentStatus.PENDING,
              actorId: user.id,
              reason: requestNotes ?? null,
            },
          });

          return { record: updated, isResubmission: true };
        }

        const created = await tx.programmeEnrollment.create({
          data: {
            studentId: user.id,
            programmeId: programme.id,
            status: ProgrammeEnrollmentStatus.PENDING,
            requestNotes: requestNotes ?? null,
            requestedAt: now,
            submissionCount: 1,
          },
          include: {
            programme: {
              select: {
                id: true,
                code: true,
                title: true,
                certificationCategory: true,
                certificationLevel: true,
              },
            },
            student: {
              select: { id: true, name: true, email: true },
            },
          },
        });

        await tx.programmeEnrollmentHistory.create({
          data: {
            programmeEnrollmentId: created.id,
            action: 'SUBMITTED',
            fromStatus: null,
            toStatus: ProgrammeEnrollmentStatus.PENDING,
            actorId: user.id,
            reason: requestNotes ?? null,
          },
        });

        return { record: created, isResubmission: false };
      });

      await recordEnrollmentAudit(
        user.id,
        isResubmission ? 'PROGRAMME_ENROLLMENT_RESUBMITTED' : 'PROGRAMME_ENROLLMENT_REQUESTED',
        record.id,
        {
          studentId: user.id,
          programmeId: programme.id,
          programmeTitle: programme.title,
          status: record.status,
          submissionCount: record.submissionCount,
        }
      );

      // Notify all active Administrators and confirm to the requesting student
      try {
        const activeAdmins = await prisma.user.findMany({
          where: {
            role: Role.ADMIN,
            accountStatus: AccountStatus.ACTIVE,
          },
          select: { id: true },
        });

        const formattedDate = now.toISOString();
        const adminReviewUrl = `/admin/enrollments?status=PENDING&requestId=${record.id}`;

        await Promise.all(
          activeAdmins.map((admin) =>
            notificationService.createNotification({
              recipientId: admin.id,
              senderId: user.id,
              type: NotificationType.SYSTEM,
              preferenceCategory: 'SYSTEM',
              bypassPreferences: true,
              actionUrl: adminReviewUrl,
              deduplicationKey: `prog_enroll_req:${record.id}:${record.submissionCount}`,
              deduplicationWindowMinutes: 60 * 24,
              title: `${isResubmission ? 'Resubmitted' : 'New'} Programme Enrollment Request: ${programme.title}`,
              content: `Student ${studentRecord.name} (${studentRecord.email}, ID: ${studentRecord.id}) requested enrollment in "${programme.title}" on ${now.toLocaleString()}. Status: Pending Approval.`,
              metadata: {
                eventType: 'PROGRAMME_ENROLLMENT_REQUESTED',
                requestId: record.id,
                studentId: studentRecord.id,
                studentName: studentRecord.name,
                studentEmail: studentRecord.email,
                programmeId: programme.id,
                programmeTitle: programme.title,
                requestedAt: formattedDate,
                status: ProgrammeEnrollmentStatus.PENDING,
              },
            })
          )
        );

        await notificationService.createNotification({
          recipientId: user.id,
          type: NotificationType.SYSTEM,
          preferenceCategory: 'SYSTEM',
          bypassPreferences: true,
          actionUrl: `/student/programmes/${programme.id}`,
          deduplicationKey: `prog_enroll_ack:${record.id}:${record.submissionCount}`,
          deduplicationWindowMinutes: 60 * 24,
          title: `Enrollment Request Submitted: ${programme.title}`,
          content: `Your request to enroll in "${programme.title}" was submitted on ${now.toLocaleString()} and is currently Pending Approval by an Administrator.`,
          metadata: {
            eventType: 'PROGRAMME_ENROLLMENT_SUBMITTED',
            requestId: record.id,
            programmeId: programme.id,
            programmeTitle: programme.title,
            requestedAt: formattedDate,
            status: ProgrammeEnrollmentStatus.PENDING,
          },
        });
      } catch (notifErr) {
        logger.warn('Non-blocking notification error on programme enrollment request', {
          requestId: record.id,
          error: notifErr instanceof Error ? notifErr.message : String(notifErr),
        });
      }

      logger.info('Programme enrollment request submitted', {
        requestId: record.id,
        studentId: user.id,
        programmeId: programme.id,
        isResubmission,
      });

      const payload = {
        enrollmentRequest: serializeProgrammeEnrollment(record),
      };

      if (isResubmission) {
        ApiResponse.success(
          res,
          payload,
          `Enrollment request for "${programme.title}" has been resubmitted and is now pending administrator approval.`
        );
        return;
      }

      ApiResponse.created(
        res,
        payload,
        `Enrollment request for "${programme.title}" submitted and awaiting administrator approval.`
      );
    } catch (err) {
      next(err);
    }
  },

  /**
   * Admin: List, search, and filter all programme enrollment requests + summary stats.
   * GET /api/v1/admin/programme-enrollments
   */
  async adminListProgrammeEnrollments(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { status, programmeId, search, page, limit } = adminProgrammeEnrollmentFilterSchema.parse(
        req.query
      );
      const skip = (page - 1) * limit;

      const whereClause: Record<string, any> = {};
      if (status && status !== 'ALL') {
        whereClause.status = status as ProgrammeEnrollmentStatus;
      }
      if (programmeId) {
        whereClause.programmeId = programmeId;
      }
      if (search && search.trim()) {
        const q = search.trim();
        whereClause.OR = [
          { student: { name: { contains: q, mode: 'insensitive' } } },
          { student: { email: { contains: q, mode: 'insensitive' } } },
          { studentId: { contains: q, mode: 'insensitive' } },
          { programme: { title: { contains: q, mode: 'insensitive' } } },
          { programme: { code: { contains: q, mode: 'insensitive' } } },
        ];
      }

      const [total, items, pendingCount, approvedCount, rejectedCount] = await Promise.all([
        prisma.programmeEnrollment.count({ where: whereClause }),
        prisma.programmeEnrollment.findMany({
          where: whereClause,
          include: {
            student: {
              select: {
                id: true,
                name: true,
                email: true,
                accountStatus: true,
                createdAt: true,
              },
            },
            programme: {
              select: {
                id: true,
                code: true,
                title: true,
                certificationCategory: true,
                certificationLevel: true,
                status: true,
              },
            },
            reviewedBy: {
              select: { id: true, name: true, email: true },
            },
            history: {
              orderBy: { createdAt: 'desc' },
              include: {
                actor: { select: { id: true, name: true, role: true } },
              },
            },
          },
          orderBy: [{ requestedAt: 'desc' }, { createdAt: 'desc' }],
          skip,
          take: limit,
        }),
        prisma.programmeEnrollment.count({ where: { status: ProgrammeEnrollmentStatus.PENDING } }),
        prisma.programmeEnrollment.count({ where: { status: ProgrammeEnrollmentStatus.APPROVED } }),
        prisma.programmeEnrollment.count({ where: { status: ProgrammeEnrollmentStatus.REJECTED } }),
      ]);

      const requests = items.map(serializeProgrammeEnrollment);
      const totalPages = Math.max(1, Math.ceil(total / limit));

      ApiResponse.success(res, {
        requests,
        summary: {
          total: pendingCount + approvedCount + rejectedCount,
          pending: pendingCount,
          approved: approvedCount,
          rejected: rejectedCount,
        },
        pagination: {
          page,
          limit,
          total,
          totalPages,
        },
      });
    } catch (err) {
      next(err);
    }
  },

  /**
   * Admin: View full details and decision history for a single enrollment request.
   * GET /api/v1/admin/programme-enrollments/:requestId
   */
  async adminGetProgrammeEnrollmentById(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const requestId = validateEntityIdParam(req.params.requestId, 'Enrollment request');

      const record = await prisma.programmeEnrollment.findUnique({
        where: { id: requestId },
        include: {
          student: {
            select: {
              id: true,
              name: true,
              email: true,
              role: true,
              accountStatus: true,
              createdAt: true,
            },
          },
          programme: {
            select: {
              id: true,
              code: true,
              title: true,
              shortDescription: true,
              certificationCategory: true,
              certificationLevel: true,
              status: true,
              _count: { select: { courses: true, certifications: true } },
            },
          },
          reviewedBy: {
            select: { id: true, name: true, email: true },
          },
          history: {
            orderBy: { createdAt: 'desc' },
            include: {
              actor: { select: { id: true, name: true, email: true, role: true } },
            },
          },
        },
      });

      if (!record) {
        throw ApiError.notFound(`Programme enrollment request with ID ${requestId} not found.`);
      }

      ApiResponse.success(res, {
        request: serializeProgrammeEnrollment(record),
      });
    } catch (err) {
      next(err);
    }
  },

  /**
   * Admin: Approve a pending programme enrollment request atomically.
   * POST /api/v1/admin/programme-enrollments/:requestId/approve
   */
  async adminApproveProgrammeEnrollment(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const requestId = validateEntityIdParam(req.params.requestId, 'Enrollment request');
      const admin = req.user!;
      const now = new Date();

      const updated = await prisma.$transaction(async (tx) => {
        const existing = await tx.programmeEnrollment.findUnique({
          where: { id: requestId },
          include: {
            student: { select: { id: true, name: true, email: true } },
            programme: { select: { id: true, code: true, title: true } },
          },
        });

        if (!existing) {
          throw ApiError.notFound(`Programme enrollment request with ID ${requestId} not found.`);
        }

        if (existing.status !== ProgrammeEnrollmentStatus.PENDING) {
          throw ApiError.conflict(
            `This enrollment request is already ${existing.status} and cannot be approved again.`,
            'REQUEST_ALREADY_PROCESSED'
          );
        }

        const transition = await tx.programmeEnrollment.updateMany({
          where: {
            id: requestId,
            status: ProgrammeEnrollmentStatus.PENDING,
          },
          data: {
            status: ProgrammeEnrollmentStatus.APPROVED,
            reviewedById: admin.id,
            reviewedAt: now,
            approvedAt: now,
            rejectionReason: null,
          },
        });

        if (transition.count === 0) {
          throw ApiError.conflict(
            'This enrollment request was already processed by another review action.',
            'REQUEST_ALREADY_PROCESSED'
          );
        }

        await tx.programmeEnrollmentHistory.create({
          data: {
            programmeEnrollmentId: requestId,
            action: 'APPROVED',
            fromStatus: ProgrammeEnrollmentStatus.PENDING,
            toStatus: ProgrammeEnrollmentStatus.APPROVED,
            actorId: admin.id,
          },
        });

        return tx.programmeEnrollment.findUnique({
          where: { id: requestId },
          include: {
            student: { select: { id: true, name: true, email: true } },
            programme: { select: { id: true, code: true, title: true } },
            reviewedBy: { select: { id: true, name: true, email: true } },
            history: {
              orderBy: { createdAt: 'desc' },
              include: { actor: { select: { id: true, name: true, role: true } } },
            },
          },
        });
      });

      if (!updated) {
        throw ApiError.notFound(`Programme enrollment request with ID ${requestId} not found.`);
      }

      await recordEnrollmentAudit(admin.id, 'PROGRAMME_ENROLLMENT_APPROVED', requestId, {
        studentId: updated.studentId,
        programmeId: updated.programmeId,
        programmeTitle: updated.programme.title,
        reviewedAt: now.toISOString(),
      });

      try {
        await notificationService.createNotification({
          recipientId: updated.studentId,
          senderId: admin.id,
          type: NotificationType.SYSTEM,
          preferenceCategory: 'SYSTEM',
          bypassPreferences: true,
          actionUrl: `/student/programmes/${updated.programmeId}`,
          deduplicationKey: `prog_enroll_approved:${requestId}:${updated.submissionCount}`,
          deduplicationWindowMinutes: 60 * 24,
          title: `Programme Enrollment Approved: ${updated.programme.title}`,
          content: `Congratulations! Your enrollment request for "${updated.programme.title}" was approved on ${now.toLocaleString()}. You now have access to enrol in its courses and open learning materials.`,
          metadata: {
            eventType: 'PROGRAMME_ENROLLMENT_APPROVED',
            requestId,
            programmeId: updated.programmeId,
            programmeTitle: updated.programme.title,
            status: ProgrammeEnrollmentStatus.APPROVED,
            reviewedAt: now.toISOString(),
          },
        });
      } catch (notifErr) {
        logger.warn('Non-blocking notification error on approval', {
          requestId,
          error: notifErr instanceof Error ? notifErr.message : String(notifErr),
        });
      }

      logger.info('Programme enrollment approved', {
        requestId,
        adminId: admin.id,
        studentId: updated.studentId,
        programmeId: updated.programmeId,
      });

      ApiResponse.success(
        res,
        { request: serializeProgrammeEnrollment(updated) },
        `Programme enrollment approved for ${updated.student.name}.`
      );
    } catch (err) {
      next(err);
    }
  },

  /**
   * Admin: Reject a pending programme enrollment request with optional reason.
   * POST /api/v1/admin/programme-enrollments/:requestId/reject
   */
  async adminRejectProgrammeEnrollment(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const requestId = validateEntityIdParam(req.params.requestId, 'Enrollment request');
      const { reason } = adminRejectProgrammeEnrollmentSchema.parse(req.body ?? {});
      const normalizedReason = reason && reason.trim().length > 0 ? reason.trim() : null;
      const admin = req.user!;
      const now = new Date();

      const updated = await prisma.$transaction(async (tx) => {
        const existing = await tx.programmeEnrollment.findUnique({
          where: { id: requestId },
          include: {
            student: { select: { id: true, name: true, email: true } },
            programme: { select: { id: true, code: true, title: true } },
          },
        });

        if (!existing) {
          throw ApiError.notFound(`Programme enrollment request with ID ${requestId} not found.`);
        }

        if (existing.status !== ProgrammeEnrollmentStatus.PENDING) {
          throw ApiError.conflict(
            `This enrollment request is already ${existing.status} and cannot be rejected.`,
            'REQUEST_ALREADY_PROCESSED'
          );
        }

        const transition = await tx.programmeEnrollment.updateMany({
          where: {
            id: requestId,
            status: ProgrammeEnrollmentStatus.PENDING,
          },
          data: {
            status: ProgrammeEnrollmentStatus.REJECTED,
            reviewedById: admin.id,
            reviewedAt: now,
            approvedAt: null,
            rejectionReason: normalizedReason,
          },
        });

        if (transition.count === 0) {
          throw ApiError.conflict(
            'This enrollment request was already processed by another review action.',
            'REQUEST_ALREADY_PROCESSED'
          );
        }

        await tx.programmeEnrollmentHistory.create({
          data: {
            programmeEnrollmentId: requestId,
            action: 'REJECTED',
            fromStatus: ProgrammeEnrollmentStatus.PENDING,
            toStatus: ProgrammeEnrollmentStatus.REJECTED,
            actorId: admin.id,
            reason: normalizedReason,
          },
        });

        return tx.programmeEnrollment.findUnique({
          where: { id: requestId },
          include: {
            student: { select: { id: true, name: true, email: true } },
            programme: { select: { id: true, code: true, title: true } },
            reviewedBy: { select: { id: true, name: true, email: true } },
            history: {
              orderBy: { createdAt: 'desc' },
              include: { actor: { select: { id: true, name: true, role: true } } },
            },
          },
        });
      });

      if (!updated) {
        throw ApiError.notFound(`Programme enrollment request with ID ${requestId} not found.`);
      }

      await recordEnrollmentAudit(admin.id, 'PROGRAMME_ENROLLMENT_REJECTED', requestId, {
        studentId: updated.studentId,
        programmeId: updated.programmeId,
        programmeTitle: updated.programme.title,
        reason: normalizedReason,
        reviewedAt: now.toISOString(),
      });

      try {
        await notificationService.createNotification({
          recipientId: updated.studentId,
          senderId: admin.id,
          type: NotificationType.SYSTEM,
          preferenceCategory: 'SYSTEM',
          bypassPreferences: true,
          actionUrl: `/student/programmes/${updated.programmeId}`,
          deduplicationKey: `prog_enroll_rejected:${requestId}:${updated.submissionCount}`,
          deduplicationWindowMinutes: 60 * 24,
          title: `Programme Enrollment Update: ${updated.programme.title}`,
          content: `Your enrollment request for "${updated.programme.title}" was not approved (${now.toLocaleString()}).${normalizedReason ? ` Reason: ${normalizedReason}` : ''} You may review the decision details and resubmit a request or explore another programme.`,
          metadata: {
            eventType: 'PROGRAMME_ENROLLMENT_REJECTED',
            requestId,
            programmeId: updated.programmeId,
            programmeTitle: updated.programme.title,
            status: ProgrammeEnrollmentStatus.REJECTED,
            rejectionReason: normalizedReason,
            reviewedAt: now.toISOString(),
          },
        });
      } catch (notifErr) {
        logger.warn('Non-blocking notification error on rejection', {
          requestId,
          error: notifErr instanceof Error ? notifErr.message : String(notifErr),
        });
      }

      logger.info('Programme enrollment rejected', {
        requestId,
        adminId: admin.id,
        studentId: updated.studentId,
        programmeId: updated.programmeId,
      });

      ApiResponse.success(
        res,
        { request: serializeProgrammeEnrollment(updated) },
        `Programme enrollment request rejected for ${updated.student.name}.`
      );
    } catch (err) {
      next(err);
    }
  },
};
