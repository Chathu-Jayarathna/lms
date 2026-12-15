import { Router } from 'express';
import { programmeController } from '../controllers/programmeController.js';
import { programmeEnrollmentController } from '../controllers/programmeEnrollmentController.js';
import { authenticateUser, optionalAuthenticateUser } from '../middlewares/auth.js';
import { requireRole } from '../middlewares/requireRole.js';
import { validate } from '../middlewares/validate.js';
import { Role } from '@prisma/client';
import {
  createProgrammeSchema,
  updateProgrammeSchema,
  programmeFilterSchema,
  assignProgrammeCoursesSchema,
  reorderProgrammesSchema,
  programmeEnrollmentRequestSchema,
} from '../validations/programmeValidation.js';

export const programmeRouter = Router();

// Public / Authenticated read routes (must register /filters before /:id)
programmeRouter.get(
  '/',
  optionalAuthenticateUser,
  validate({ query: programmeFilterSchema }),
  programmeController.getProgrammes
);

programmeRouter.get('/filters', optionalAuthenticateUser, programmeController.getProgrammeFilters);

programmeRouter.get('/:id', optionalAuthenticateUser, programmeController.getProgrammeById);

// Student: Submit programme enrollment request (requires Admin approval before learning access)
programmeRouter.post(
  '/:id/enroll-request',
  authenticateUser,
  requireRole(Role.STUDENT),
  validate(programmeEnrollmentRequestSchema),
  programmeEnrollmentController.requestProgrammeEnrollment
);

// Admin-only ordering, lifecycle, course assignment, creation, update, and deletion routes
programmeRouter.patch(
  '/reorder',
  authenticateUser,
  requireRole(Role.ADMIN),
  validate(reorderProgrammesSchema),
  programmeController.reorderProgrammes
);

programmeRouter.post(
  '/',
  authenticateUser,
  requireRole(Role.ADMIN),
  validate(createProgrammeSchema),
  programmeController.createProgramme
);

programmeRouter.put(
  '/:id',
  authenticateUser,
  requireRole(Role.ADMIN),
  validate(updateProgrammeSchema),
  programmeController.updateProgramme
);

programmeRouter.patch(
  '/:id',
  authenticateUser,
  requireRole(Role.ADMIN),
  validate(updateProgrammeSchema),
  programmeController.updateProgramme
);

programmeRouter.post(
  '/:id/publish',
  authenticateUser,
  requireRole(Role.ADMIN),
  programmeController.publishProgramme
);

programmeRouter.post(
  '/:id/unpublish',
  authenticateUser,
  requireRole(Role.ADMIN),
  programmeController.unpublishProgramme
);

programmeRouter.post(
  '/:id/archive',
  authenticateUser,
  requireRole(Role.ADMIN),
  programmeController.archiveProgramme
);

programmeRouter.put(
  '/:id/courses',
  authenticateUser,
  requireRole(Role.ADMIN),
  validate(assignProgrammeCoursesSchema),
  programmeController.assignCourses
);

programmeRouter.delete(
  '/:id/courses/:courseId',
  authenticateUser,
  requireRole(Role.ADMIN),
  programmeController.removeCourseFromProgramme
);

programmeRouter.delete(
  '/:id',
  authenticateUser,
  requireRole(Role.ADMIN),
  programmeController.deleteProgramme
);
