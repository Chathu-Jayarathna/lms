import { Router } from 'express';
import multer from 'multer';
import { uploadController } from '../controllers/uploadController.js';
import { authenticateUser, optionalAuthenticateUser } from '../middlewares/auth.js';
import { requireRole } from '../middlewares/requireRole.js';
import { Role } from '@prisma/client';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 25 * 1024 * 1024, // 25 MB max
  },
});

export const uploadRouter = Router();

// Upload course learning material (Author Instructor or Admin)
uploadRouter.post(
  '/materials',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  upload.single('file'),
  uploadController.uploadMaterial
);

// Download learning material with access control
uploadRouter.get(
  '/files/:fileId/download',
  optionalAuthenticateUser,
  uploadController.downloadFile
);
