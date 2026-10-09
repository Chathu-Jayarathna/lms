import { Router } from 'express';
import { curriculumController } from '../controllers/curriculumController.js';
import { authenticateUser } from '../middlewares/auth.js';
import { requireRole } from '../middlewares/requireRole.js';
import { validate } from '../middlewares/validate.js';
import { Role } from '@prisma/client';
import { updateLessonSchema } from '../validations/curriculumValidation.js';

export const lessonRouter = Router();

// View single lesson details & learning materials (Enrolled Student, Author Instructor, or Admin)
lessonRouter.get('/:id', authenticateUser, curriculumController.getLessonById);

// Update lesson content or metadata (Author Instructor or Admin)
lessonRouter.put(
  '/:id',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  validate(updateLessonSchema),
  curriculumController.updateLesson
);

// Delete lesson (Author Instructor or Admin)
lessonRouter.delete(
  '/:id',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  curriculumController.deleteLesson
);
