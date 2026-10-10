import { Router } from 'express';
import { programmeController } from '../controllers/programmeController.js';
import { authenticateUser, optionalAuthenticateUser } from '../middlewares/auth.js';
import { requireRole } from '../middlewares/requireRole.js';
import { validate } from '../middlewares/validate.js';
import { Role } from '@prisma/client';
import {
  createProgrammeSchema,
  updateProgrammeSchema,
  programmeFilterSchema,
} from '../validations/programmeValidation.js';

export const programmeRouter = Router();

// Public / Authenticated read routes
programmeRouter.get(
  '/',
  optionalAuthenticateUser,
  validate({ query: programmeFilterSchema }),
  programmeController.getProgrammes
);

programmeRouter.get('/:id', optionalAuthenticateUser, programmeController.getProgrammeById);

// Admin-only creation, update, and deletion routes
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

programmeRouter.delete(
  '/:id',
  authenticateUser,
  requireRole(Role.ADMIN),
  programmeController.deleteProgramme
);
