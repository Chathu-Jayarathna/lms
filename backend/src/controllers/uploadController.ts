import { Request, Response, NextFunction } from 'express';
import { storageService } from '../services/storageService.js';
import { prisma } from '../lib/prisma.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';
import { Role } from '@prisma/client';

export const uploadController = {
  async uploadMaterial(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user!;
      const file = req.file;

      if (!file) {
        throw ApiError.badRequest('No file uploaded. Please supply a file with key "file".');
      }

      const courseId = req.body.courseId as string | undefined;

      // If courseId is provided, verify course exists and caller has authority
      if (courseId) {
        const course = await prisma.course.findUnique({ where: { id: courseId } });
        if (!course) {
          throw ApiError.notFound(`Course with ID ${courseId} not found.`);
        }

        if (user.role === Role.INSTRUCTOR && course.instructorId !== user.id) {
          throw ApiError.forbidden('You do not have permission to upload materials for this course.');
        }
      }

      const stored = await storageService.saveFile(
        file.buffer,
        file.originalname,
        file.mimetype,
        {
          uploaderId: user.id,
          courseId,
        }
      );

      ApiResponse.success(
        res,
        {
          file: stored,
        },
        'Learning material uploaded successfully',
        201
      );
    } catch (err) {
      next(err);
    }
  },

  async downloadFile(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const fileId = req.params.fileId as string;
      const user = req.user;

      const fileData = await storageService.getFile(fileId);
      if (!fileData) {
        throw ApiError.notFound(`Requested file with ID ${fileId} not found.`);
      }

      const { buffer, metadata } = fileData;

      // Access control check if file is associated with a specific course
      if (metadata.courseId) {
        if (!user) {
          throw ApiError.unauthorized('Authentication required to download course materials.');
        }

        const isOwner = user.role === Role.INSTRUCTOR || user.role === Role.ADMIN;
        let hasAccess = isOwner;

        if (!hasAccess) {
          const enrollment = await prisma.enrollment.findUnique({
            where: {
              userId_courseId: {
                userId: user.id,
                courseId: metadata.courseId,
              },
            },
          });

          if (enrollment && enrollment.status !== 'DROPPED') {
            hasAccess = true;
          }
        }

        if (!hasAccess) {
          throw ApiError.forbidden(
            'Enrollment required. You must be actively enrolled in this course to download its learning materials.',
            'ENROLLMENT_REQUIRED'
          );
        }
      }

      res.setHeader('Content-Type', metadata.mimeType);
      res.setHeader('Content-Length', metadata.sizeBytes);
      res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(metadata.originalName)}"`);
      res.setHeader('X-Content-Type-Options', 'nosniff');

      res.send(buffer);
    } catch (err) {
      next(err);
    }
  },
};
