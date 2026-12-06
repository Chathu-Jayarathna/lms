import { Router } from 'express';
import { Role } from '@prisma/client';
import { certificateController } from '../controllers/certificateController.js';
import { authenticateUser } from '../middlewares/auth.js';
import { requireRole } from '../middlewares/requireRole.js';
import { validate } from '../middlewares/validate.js';
import {
  certificateListFilterSchema,
  issueCertificateSchema,
  revokeCertificateSchema,
} from '../validations/certificateValidation.js';

export const certificateRouter = Router();

// Public credential verification (zero PII returned)
certificateRouter.get('/verify/:code', certificateController.verifyPublic);

// Learner personal certificates & eligibility status
certificateRouter.get('/my', authenticateUser, certificateController.getMyCertificates);
certificateRouter.get(
  '/courses/:courseId/eligibility',
  authenticateUser,
  certificateController.getCourseEligibility
);
certificateRouter.post(
  '/courses/:courseId/claim',
  authenticateUser,
  certificateController.claimCourseCertificate
);
certificateRouter.post(
  '/programmes/:programmeId/claim',
  authenticateUser,
  certificateController.claimProgrammeCertificate
);

// Authorized admin & trainer certificate management
certificateRouter.get(
  '/',
  authenticateUser,
  requireRole(Role.ADMIN, Role.INSTRUCTOR),
  validate({ query: certificateListFilterSchema }),
  certificateController.listCertificates
);
certificateRouter.post(
  '/issue',
  authenticateUser,
  requireRole(Role.ADMIN, Role.INSTRUCTOR),
  validate(issueCertificateSchema),
  certificateController.issueCertificate
);

// Certificate PDF download & governance actions
certificateRouter.get('/:id/download', authenticateUser, certificateController.downloadCertificate);
certificateRouter.post(
  '/:id/revoke',
  authenticateUser,
  requireRole(Role.ADMIN, Role.INSTRUCTOR),
  validate(revokeCertificateSchema),
  certificateController.revokeCertificate
);
certificateRouter.get(
  '/:id/audit',
  authenticateUser,
  requireRole(Role.ADMIN, Role.INSTRUCTOR),
  certificateController.getCertificateAudit
);
