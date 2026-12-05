import { Router } from 'express';
import { Role } from '@prisma/client';
import { competencyController } from '../controllers/competencyController.js';
import { authenticateUser } from '../middlewares/auth.js';
import { requireRole } from '../middlewares/requireRole.js';
import { validate } from '../middlewares/validate.js';
import { createCompetencyMappingSchema } from '../validations/competencyValidation.js';

export const competencyRouter = Router();

competencyRouter.use(authenticateUser);

// View active employability competency framework (accessible to Students, Trainers, Admins)
competencyRouter.get('/', competencyController.listCompetencies);

// Inspect curriculum/assessment competency mappings
competencyRouter.get('/mappings', competencyController.listMappings);

// Map competency to Programme (Admin) or Course/Module/Lesson/Assignment/Quiz/Rubric (Authorized Trainer or Admin)
competencyRouter.post(
  '/mappings',
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  validate(createCompetencyMappingSchema),
  competencyController.createMapping
);

// Remove a competency mapping
competencyRouter.delete(
  '/mappings/:mappingId',
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  competencyController.deleteMapping
);
