import { Router } from 'express';
import multer from 'multer';
import { uploadController } from '../controllers/uploadController.js';
import { authenticateUser, optionalAuthenticateUser } from '../middlewares/auth.js';
import { requireRole } from '../middlewares/requireRole.js';
import { uploadRateLimiter } from '../middlewares/rateLimiter.js';
import { env } from '../config/env.js';
import { Role } from '@prisma/client';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.STORAGE_MAX_FILE_BYTES || 25 * 1024 * 1024,
  },
});

const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.STORAGE_AVATAR_MAX_BYTES || 5 * 1024 * 1024,
  },
});

export const uploadRouter = Router();

// Upload course material, lesson attachment, or assignment attachment (Author Instructor or Admin)
uploadRouter.post(
  '/materials',
  uploadRateLimiter,
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  upload.single('file'),
  uploadController.uploadMaterial
);

// Upload student assignment submission (Enrolled Student, Author Instructor, or Admin)
uploadRouter.post(
  '/submissions',
  uploadRateLimiter,
  authenticateUser,
  upload.single('file'),
  uploadController.uploadSubmission
);

// Upload trainer feedback attachment for a student submission (Course Instructor or Admin)
uploadRouter.post(
  '/feedback',
  uploadRateLimiter,
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  upload.single('file'),
  uploadController.uploadFeedbackAttachment
);

// Upload authenticated user's profile image (max 5 MB, PNG/JPEG/GIF/WEBP only)
uploadRouter.post(
  '/profile-image',
  uploadRateLimiter,
  authenticateUser,
  avatarUpload.single('file'),
  uploadController.uploadProfileImage
);

// Upload a new version of an existing authorized file
uploadRouter.post(
  '/files/:fileId/versions',
  uploadRateLimiter,
  authenticateUser,
  upload.single('file'),
  uploadController.uploadNewVersion
);

// Retrieve authorized file metadata (checksum, scan status, version, retention)
uploadRouter.get(
  '/files/:fileId/metadata',
  authenticateUser,
  uploadController.getFileMetadata
);

// Retrieve file version history for authorized users
uploadRouter.get(
  '/files/:fileId/versions',
  authenticateUser,
  uploadController.listFileVersions
);

// List stored resources for a course scoped by role authorization
uploadRouter.get(
  '/courses/:courseId/resources',
  authenticateUser,
  uploadController.listCourseResources
);

// Download learning material or attachment with access control (supports token query param and Range streaming)
uploadRouter.get(
  '/files/:fileId/download',
  optionalAuthenticateUser,
  uploadController.downloadFile
);

// Generate expiring signed download URL (Authorized user only)
uploadRouter.post(
  '/files/:fileId/signed-url',
  authenticateUser,
  uploadController.getSignedDownloadUrl
);

// Soft-delete or permanently purge a stored file (Uploader, Course Instructor, or Admin)
uploadRouter.delete(
  '/files/:fileId',
  authenticateUser,
  uploadController.deleteFile
);

// Administrative cleanup of orphaned/expired binaries and metadata sidecars
uploadRouter.post(
  '/cleanup',
  authenticateUser,
  requireRole(Role.ADMIN),
  uploadController.cleanupOrphanedFiles
);
