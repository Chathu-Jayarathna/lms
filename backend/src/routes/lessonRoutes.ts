import { Router } from 'express';
import { curriculumController } from '../controllers/curriculumController.js';
import { enrollmentController } from '../controllers/enrollmentController.js';
import { authenticateUser } from '../middlewares/auth.js';
import { requireRole } from '../middlewares/requireRole.js';
import { validate } from '../middlewares/validate.js';
import { Role } from '@prisma/client';
import { updateLessonSchema, createLessonResourceSchema } from '../validations/curriculumValidation.js';

export const lessonRouter = Router();

// View single lesson details & learning materials (Enrolled Student, Author Instructor, or Admin)
lessonRouter.get('/:id', authenticateUser, curriculumController.getLessonById);

// Update lesson content or metadata via PUT or PATCH (Author Instructor or Admin)
lessonRouter.put(
  '/:id',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  validate(updateLessonSchema),
  curriculumController.updateLesson
);

lessonRouter.patch(
  '/:id',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  validate(updateLessonSchema),
  curriculumController.updateLesson
);

// Publish lesson (Author Instructor or Admin)
lessonRouter.post(
  '/:id/publish',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  curriculumController.publishLesson
);

// Archive lesson (Author Instructor or Admin)
lessonRouter.post(
  '/:id/archive',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  curriculumController.archiveLesson
);

// Student: Mark lesson as completed (enforces course enrollment)
lessonRouter.post(
  '/:id/complete',
  authenticateUser,
  enrollmentController.markLessonComplete
);

// Delete lesson (Author Instructor or Admin)
lessonRouter.delete(
  '/:id',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  curriculumController.deleteLesson
);

// Attach or remove supplementary learning resources (files, documents, videos, links)
lessonRouter.post(
  '/:id/resources',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  validate(createLessonResourceSchema),
  curriculumController.addLessonResource
);

lessonRouter.delete(
  '/:id/resources/:resourceId',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  curriculumController.deleteLessonResource
);
