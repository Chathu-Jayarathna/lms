import { Router } from 'express';
import { curriculumController } from '../controllers/curriculumController.js';
import { authenticateUser } from '../middlewares/auth.js';
import { requireRole } from '../middlewares/requireRole.js';
import { validate } from '../middlewares/validate.js';
import { Role } from '@prisma/client';
import {
  updateModuleSchema,
  createLessonSchema,
  reorderLessonsSchema,
} from '../validations/curriculumValidation.js';

export const moduleRouter = Router();

// Update module (Author Instructor or Admin)
moduleRouter.patch(
  '/:moduleId',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  validate(updateModuleSchema),
  curriculumController.updateModule
);

// Publish module (sets all lessons to PUBLISHED)
moduleRouter.post(
  '/:moduleId/publish',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  curriculumController.publishModule
);

// Archive module (sets all lessons to ARCHIVED)
moduleRouter.post(
  '/:moduleId/archive',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  curriculumController.archiveModule
);

// Create lesson inside a specific module (Author Instructor or Admin)
moduleRouter.post(
  '/:moduleId/lessons',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  validate(createLessonSchema),
  curriculumController.createLesson
);

// Reorder lessons in a module (Author Instructor or Admin)
moduleRouter.post(
  '/:moduleId/lessons/reorder',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  validate(reorderLessonsSchema),
  curriculumController.reorderLessons
);

// Delete module (Author Instructor or Admin)
moduleRouter.delete(
  '/:moduleId',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  curriculumController.deleteModule
);
