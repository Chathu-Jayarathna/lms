import { Router } from 'express';
import { Role } from '@prisma/client';
import { authenticateUser, optionalAuthenticateUser } from '../middlewares/auth.js';
import { requireRole } from '../middlewares/requireRole.js';
import { validate } from '../middlewares/validate.js';
import { learningPathController } from '../controllers/learningPathController.js';
import { createLearningPathSchema, updateLearningPathSchema } from '../validations/learningPathValidation.js';

export const learningPathRouter = Router();

learningPathRouter.get('/', optionalAuthenticateUser, learningPathController.listLearningPaths);
learningPathRouter.get('/:id', optionalAuthenticateUser, learningPathController.getLearningPathById);

learningPathRouter.post(
  '/',
  authenticateUser,
  requireRole(Role.ADMIN, Role.INSTRUCTOR),
  validate(createLearningPathSchema),
  learningPathController.createLearningPath
);

learningPathRouter.patch(
  '/:id',
  authenticateUser,
  requireRole(Role.ADMIN, Role.INSTRUCTOR),
  validate(updateLearningPathSchema),
  learningPathController.updateLearningPath
);

learningPathRouter.delete(
  '/:id',
  authenticateUser,
  requireRole(Role.ADMIN),
  learningPathController.deleteLearningPath
);
