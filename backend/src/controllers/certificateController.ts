import { Request, Response, NextFunction } from 'express';
import {
  CertificateStatus,
  CertificateTargetType,
  EnrollmentStatus,
  Role,
} from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';
import { certificateService } from '../services/certificateService.js';
import { assertCourseManager, canManageCourse, instructorCourseScopeWhere } from '../utils/trainerAuth.js';
import { parseDateRange } from './reportController.js';

export const certificateController = {
  // GET /api/v1/certificates/verify/:code (Public, zero PII)
  async verifyPublic(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const code = String(req.params.code || '');
      const verification = await certificateService.verifyPublicByCode(code);
      ApiResponse.success(res, { verification }, 'Certificate verification completed.');
    } catch (err) {
      next(err);
    }
  },

  // GET /api/v1/certificates/my (Authenticated learner's certificates + eligibility status)
  async getMyCertificates(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.id;

      const [certificates, enrollments] = await Promise.all([
        prisma.certificate.findMany({
          where: { studentId: userId },
          orderBy: { issuedAt: 'desc' },
          select: {
            id: true,
            certificateNumber: true,
            verificationCode: true,
            targetType: true,
            status: true,
            courseId: true,
            programmeId: true,
            recipientName: true,
            courseTitle: true,
            programmeTitle: true,
            issuerName: true,
            instructorName: true,
            completionPercentage: true,
            assessmentAverage: true,
            competencySummary: true,
            issuedAt: true,
            revokedAt: true,
            revocationReason: true,
          },
        }),
        prisma.enrollment.findMany({
          where: {
            userId,
            status: { in: [EnrollmentStatus.ACTIVE, EnrollmentStatus.COMPLETED] },
          },
          select: {
            courseId: true,
            course: { select: { programmeId: true } },
          },
        }),
      ]);

      const courseIds = Array.from(new Set(enrollments.map((e) => e.courseId)));
      const programmeIds = Array.from(
        new Set(
          enrollments
            .map((e) => e.course.programmeId)
            .filter((pid): pid is string => Boolean(pid))
        )
      );

      const [courseEligibilities, programmeEligibilities] = await Promise.all([
        Promise.all(
          courseIds.map((cid) => certificateService.evaluateCourseEligibility(userId, cid))
        ),
        Promise.all(
          programmeIds.map((pid) => certificateService.evaluateProgrammeEligibility(userId, pid))
        ),
      ]);

      ApiResponse.success(res, {
        certificates,
        courseEligibilities,
        programmeEligibilities,
      });
    } catch (err) {
      next(err);
    }
  },

  // GET /api/v1/certificates/courses/:courseId/eligibility
  async getCourseEligibility(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const courseId = String(req.params.courseId);
      const userId = req.user!.id;
      const eligibility = await certificateService.evaluateCourseEligibility(userId, courseId);
      ApiResponse.success(res, { eligibility });
    } catch (err) {
      next(err);
    }
  },

  // POST /api/v1/certificates/courses/:courseId/claim
  async claimCourseCertificate(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const courseId = String(req.params.courseId);
      const user = req.user!;
      const certificate = await certificateService.issueCourseCertificate({
        studentId: user.id,
        courseId,
        actorId: user.id,
        isAdminOrTrainer: user.role === Role.ADMIN,
      });

      ApiResponse.created(res, { certificate }, 'Course certificate issued successfully.');
    } catch (err) {
      next(err);
    }
  },

  // POST /api/v1/certificates/programmes/:programmeId/claim
  async claimProgrammeCertificate(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const programmeId = String(req.params.programmeId);
      const user = req.user!;
      const certificate = await certificateService.issueProgrammeCertificate({
        studentId: user.id,
        programmeId,
        actorId: user.id,
        isAdminOrTrainer: user.role === Role.ADMIN,
      });

      ApiResponse.created(res, { certificate }, 'Programme certificate issued successfully.');
    } catch (err) {
      next(err);
    }
  },

  // POST /api/v1/certificates/issue (Admin or Course Instructor issues eligible credential)
  async issueCertificate(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const actor = req.user!;
      const { studentId, targetType, courseId, programmeId } = req.body as {
        studentId: string;
        targetType: CertificateTargetType;
        courseId?: string;
        programmeId?: string;
      };

      if (targetType === CertificateTargetType.COURSE && courseId) {
        await assertCourseManager(courseId, actor);
        const certificate = await certificateService.issueCourseCertificate({
          studentId,
          courseId,
          actorId: actor.id,
          isAdminOrTrainer: true,
        });
        ApiResponse.created(res, { certificate }, 'Course certificate issued successfully.');
        return;
      }

      if (targetType === CertificateTargetType.PROGRAMME && programmeId) {
        if (actor.role !== Role.ADMIN) {
          throw ApiError.forbidden(
            'Only administrators can manually issue programme-level certificates.',
            'FORBIDDEN_RESOURCE'
          );
        }
        const certificate = await certificateService.issueProgrammeCertificate({
          studentId,
          programmeId,
          actorId: actor.id,
          isAdminOrTrainer: true,
        });
        ApiResponse.created(res, { certificate }, 'Programme certificate issued successfully.');
        return;
      }

      throw ApiError.badRequest('Invalid certificate issuance target.');
    } catch (err) {
      next(err);
    }
  },

  // GET /api/v1/certificates (Admin / Course Instructor management listing)
  async listCertificates(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const actor = req.user!;
      const { status, targetType, courseId, programmeId, search, startDate, endDate } = req.query as {
        status?: CertificateStatus;
        targetType?: CertificateTargetType;
        courseId?: string;
        programmeId?: string;
        search?: string;
        startDate?: string;
        endDate?: string;
      };

      const whereClause: Record<string, unknown> = {};
      if (status) whereClause.status = status;
      if (targetType) whereClause.targetType = targetType;
      if (courseId) whereClause.courseId = courseId;
      if (programmeId) whereClause.programmeId = programmeId;
      const dateRange = parseDateRange(startDate, endDate);
      if (dateRange) {
        whereClause.issuedAt = dateRange;
      }

      if (search) {
        whereClause.OR = [
          { certificateNumber: { contains: search, mode: 'insensitive' } },
          { verificationCode: { contains: search, mode: 'insensitive' } },
          { recipientName: { contains: search, mode: 'insensitive' } },
          { courseTitle: { contains: search, mode: 'insensitive' } },
        ];
      }

      if (actor.role === Role.INSTRUCTOR) {
        if (courseId) {
          await assertCourseManager(courseId, actor);
        } else {
          whereClause.course = await instructorCourseScopeWhere(actor);
        }
      }

      const certificates = await prisma.certificate.findMany({
        where: whereClause,
        orderBy: { issuedAt: 'desc' },
        select: {
          id: true,
          certificateNumber: true,
          verificationCode: true,
          targetType: true,
          status: true,
          studentId: true,
          courseId: true,
          programmeId: true,
          recipientName: true,
          courseTitle: true,
          programmeTitle: true,
          issuerName: true,
          instructorName: true,
          completionPercentage: true,
          assessmentAverage: true,
          competencySummary: true,
          issuedAt: true,
          revokedAt: true,
          revocationReason: true,
          student: {
            select: { id: true, name: true, email: true },
          },
        },
        take: 100,
      });

      ApiResponse.success(res, { certificates });
    } catch (err) {
      next(err);
    }
  },

  // GET /api/v1/certificates/:id/download (Authorized PDF download)
  async downloadCertificate(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      const actor = req.user!;

      const cert = await prisma.certificate.findUnique({
        where: { id },
        include: {
          course: { select: { id: true, instructorId: true, programmeId: true } },
        },
      });

      if (!cert) {
        throw ApiError.notFound('Certificate not found.');
      }

      const isAuthorized =
        actor.role === Role.ADMIN ||
        cert.studentId === actor.id ||
        (actor.role === Role.INSTRUCTOR && cert.course && (await canManageCourse(cert.course, actor)));

      if (!isAuthorized) {
        throw ApiError.forbidden(
          'You are not authorized to download this certificate.',
          'FORBIDDEN_RESOURCE'
        );
      }

      const pdfBuffer = certificateService.generateCertificatePdfBuffer(cert);
      const safeFileName = `${cert.certificateNumber.replace(/[^A-Z0-9-]/gi, '')}.pdf`;

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader('Content-Disposition', `attachment; filename="${safeFileName}"`);
      res.setHeader('Content-Length', String(pdfBuffer.length));
      res.status(200).send(pdfBuffer);
    } catch (err) {
      next(err);
    }
  },

  // POST /api/v1/certificates/:id/revoke (Admin or course Instructor)
  async revokeCertificate(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      const actor = req.user!;
      const { reason } = req.body as { reason: string };

      const revoked = await certificateService.revokeCertificate({
        certificateId: id,
        actor,
        reason,
      });

      ApiResponse.success(res, { certificate: revoked }, 'Certificate revoked successfully.');
    } catch (err) {
      next(err);
    }
  },

  // GET /api/v1/certificates/:id/audit (Admin or course Instructor audit trail)
  async getCertificateAudit(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      const actor = req.user!;

      const cert = await prisma.certificate.findUnique({
        where: { id },
        include: {
          course: { select: { id: true, instructorId: true, programmeId: true } },
        },
      });

      if (!cert) {
        throw ApiError.notFound('Certificate not found.');
      }

      const isAuthorized =
        actor.role === Role.ADMIN ||
        (actor.role === Role.INSTRUCTOR && cert.course && (await canManageCourse(cert.course, actor)));

      if (!isAuthorized) {
        throw ApiError.forbidden(
          'You do not have permission to view this certificate audit trail.',
          'FORBIDDEN_RESOURCE'
        );
      }

      const auditLogs = await prisma.auditLog.findMany({
        where: {
          entityType: 'Certificate',
          entityId: id,
        },
        include: {
          actor: { select: { id: true, name: true, role: true } },
        },
        orderBy: { createdAt: 'desc' },
      });

      ApiResponse.success(res, {
        certificate: {
          id: cert.id,
          certificateNumber: cert.certificateNumber,
          status: cert.status,
          issuedAt: cert.issuedAt,
          revokedAt: cert.revokedAt,
          revocationReason: cert.revocationReason,
        },
        auditLogs,
      });
    } catch (err) {
      next(err);
    }
  },
};
