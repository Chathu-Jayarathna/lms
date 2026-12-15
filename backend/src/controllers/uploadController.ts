import { Request, Response, NextFunction } from 'express';
import { storageService, StoredFileCategory, StoredFileRecord } from '../services/storageService.js';
import { prisma } from '../lib/prisma.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';
import { PublicationStatus, Role } from '@prisma/client';
import {
  assertStudentProgrammeApprovalForCourse,
  isAssignedProgrammeTrainer,
} from '../services/courseAccessService.js';

const ALLOWED_MATERIAL_CATEGORIES = new Set<StoredFileCategory>([
  'COURSE_MATERIAL',
  'LESSON_ATTACHMENT',
  'ASSIGNMENT_ATTACHMENT',
]);

async function resolveAccessUser(req: Request, effectiveUserId?: string) {
  if (req.user) {
    return req.user;
  }
  if (!effectiveUserId) {
    return undefined;
  }
  const dbUser = await prisma.user.findUnique({
    where: { id: effectiveUserId },
    select: { id: true, name: true, email: true, role: true, accountStatus: true },
  });
  return dbUser && dbUser.accountStatus === 'ACTIVE' ? dbUser : undefined;
}

async function assertCourseInstructorOrAdmin(courseId: string, user: { id: string; role: Role }) {
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    select: { id: true, instructorId: true, programmeId: true },
  });
  if (!course) {
    throw ApiError.notFound(`Course with ID ${courseId} not found.`);
  }
  const isAssigned =
    user.role === Role.INSTRUCTOR &&
    course.instructorId !== user.id &&
    (await isAssignedProgrammeTrainer(user.id, course.programmeId));
  if (user.role === Role.INSTRUCTOR && course.instructorId !== user.id && !isAssigned) {
    throw ApiError.forbidden('You do not have permission to manage resources for this course.', 'FORBIDDEN_RESOURCE');
  }
  return course;
}

async function assertFileReadAccess(
  metadata: StoredFileRecord,
  accessUser: { id: string; role: Role } | undefined
): Promise<void> {
  if (!accessUser) {
    throw ApiError.unauthorized('Authentication required to access stored files.');
  }

  // Profile images are accessible to authenticated portal users (and admins), never anonymous public internet
  if (metadata.category === 'PROFILE_IMAGE') {
    return;
  }

  if (accessUser.role === Role.ADMIN) {
    return;
  }

  // Uploader always retains read access to files they uploaded (except other-instructor reassigned edge cases)
  if (metadata.uploaderId === accessUser.id) {
    return;
  }

  // Targeted trainer feedback attachment: ONLY the targeted recipient student, course instructor, or admin
  if (metadata.category === 'TRAINER_FEEDBACK') {
    if (metadata.recipientUserId && metadata.recipientUserId === accessUser.id) {
      return;
    }
    if (metadata.courseId && accessUser.role === Role.INSTRUCTOR) {
      const course = await prisma.course.findUnique({
        where: { id: metadata.courseId },
        select: { instructorId: true },
      });
      if (course && course.instructorId === accessUser.id) {
        return;
      }
    }
    throw ApiError.forbidden(
      'You do not have permission to access another learner\'s private trainer feedback attachment.',
      'FORBIDDEN_RESOURCE'
    );
  }

  if (metadata.courseId) {
    const course =
      typeof prisma.course?.findUnique === 'function'
        ? await prisma.course.findUnique({
            where: { id: metadata.courseId },
            select: { instructorId: true, programmeId: true, publicationStatus: true },
          })
        : null;

    if (accessUser.role === Role.INSTRUCTOR) {
      const isAssigned =
        course &&
        course.instructorId !== accessUser.id &&
        (await isAssignedProgrammeTrainer(accessUser.id, course.programmeId));
      if (course && (course.instructorId === accessUser.id || isAssigned)) {
        return;
      }
      throw ApiError.forbidden(
        'You do not have permission to download materials belonging to another instructor\'s course.',
        'FORBIDDEN_RESOURCE'
      );
    }

    // Student submissions are strictly private between the submitting student, course instructor, and admins
    if (metadata.isSubmission || metadata.category === 'STUDENT_SUBMISSION') {
      throw ApiError.forbidden(
        'You do not have permission to download another student\'s private assignment submission.',
        'FORBIDDEN_RESOURCE'
      );
    }

    if (course && course.publicationStatus === PublicationStatus.DRAFT) {
      throw ApiError.forbidden(
        'Course materials cannot be downloaded while the course is in draft status.',
        'COURSE_NOT_PUBLISHED'
      );
    }

    if (accessUser.role === Role.STUDENT) {
      await assertStudentProgrammeApprovalForCourse(accessUser, course?.programmeId);
    }

    const enrollment = await prisma.enrollment.findUnique({
      where: {
        userId_courseId: {
          userId: accessUser.id,
          courseId: metadata.courseId,
        },
      },
    });

    if (!enrollment || enrollment.status === 'DROPPED') {
      throw ApiError.forbidden(
        'Enrollment required. You must be actively enrolled in this course to download its learning materials.',
        'ENROLLMENT_REQUIRED'
      );
    }

    // Prevent enrolled students from downloading attachments of unpublished draft lessons
    if (metadata.lessonId && typeof prisma.lesson?.findUnique === 'function') {
      const lesson = await prisma.lesson.findUnique({
        where: { id: metadata.lessonId },
        select: { publicationStatus: true },
      });
      if (lesson && lesson.publicationStatus !== PublicationStatus.PUBLISHED) {
        throw ApiError.forbidden(
          'This lesson attachment is not yet published for student access.',
          'LESSON_UNPUBLISHED'
        );
      }
    }

    return;
  }

  throw ApiError.forbidden(
    'You do not have permission to access this private uploaded file.',
    'FORBIDDEN_RESOURCE'
  );
}

async function assertFileManageAccess(
  metadata: StoredFileRecord,
  user: { id: string; role: Role }
): Promise<void> {
  if (user.role === Role.ADMIN || metadata.uploaderId === user.id) {
    return;
  }
  if (metadata.courseId && user.role === Role.INSTRUCTOR) {
    const course = await prisma.course.findUnique({
      where: { id: metadata.courseId },
      select: { instructorId: true },
    });
    if (course && course.instructorId === user.id) {
      return;
    }
  }
  throw ApiError.forbidden('You do not have permission to modify or delete this file.', 'FORBIDDEN_RESOURCE');
}

function buildSafeContentDisposition(originalName: string): string {
  const asciiFallback = originalName.replace(/[^\x20-\x7E]/g, '_').replace(/["\\;]/g, '_');
  const encoded = encodeURIComponent(originalName);
  return `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encoded}`;
}

export const uploadController = {
  async uploadMaterial(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user!;
      const file = req.file;

      if (!file) {
        throw ApiError.badRequest('No file uploaded. Please supply a file with key "file".');
      }

      const courseId = req.body.courseId as string | undefined;
      const lessonId = req.body.lessonId as string | undefined;
      const assignmentId = req.body.assignmentId as string | undefined;
      const versionOfFileId = req.body.versionOfFileId as string | undefined;
      const requestedCategory = req.body.category as StoredFileCategory | undefined;
      const retentionDaysRaw = req.body.retentionDays ? parseInt(String(req.body.retentionDays), 10) : undefined;

      const category: StoredFileCategory =
        requestedCategory && ALLOWED_MATERIAL_CATEGORIES.has(requestedCategory)
          ? requestedCategory
          : lessonId
          ? 'LESSON_ATTACHMENT'
          : assignmentId
          ? 'ASSIGNMENT_ATTACHMENT'
          : 'COURSE_MATERIAL';

      if (courseId) {
        await assertCourseInstructorOrAdmin(courseId, user);
      }

      const stored = await storageService.saveFile(file.buffer, file.originalname, file.mimetype, {
        uploaderId: user.id,
        courseId,
        lessonId,
        assignmentId,
        category,
        versionOfFileId,
        retentionDays: retentionDaysRaw && !isNaN(retentionDaysRaw) && retentionDaysRaw > 0 ? retentionDaysRaw : undefined,
      });

      ApiResponse.success(res, { file: stored }, 'Learning material uploaded successfully', 201);
    } catch (err) {
      next(err);
    }
  },

  async uploadSubmission(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user!;
      const file = req.file;

      if (!file) {
        throw ApiError.badRequest('No submission file uploaded. Please supply a file with key "file".');
      }

      const courseId = req.body.courseId as string | undefined;
      const assignmentId = req.body.assignmentId as string | undefined;
      const versionOfFileId = req.body.versionOfFileId as string | undefined;

      if (!courseId) {
        throw ApiError.badRequest('courseId is required when uploading an assignment submission.');
      }

      const course = await prisma.course.findUnique({ where: { id: courseId } });
      if (!course) {
        throw ApiError.notFound(`Course with ID ${courseId} not found.`);
      }

      if (user.role !== Role.ADMIN && course.instructorId !== user.id) {
        if (user.role === Role.STUDENT) {
          await assertStudentProgrammeApprovalForCourse(user, course.programmeId);
        }
        const enrollment = await prisma.enrollment.findUnique({
          where: { userId_courseId: { userId: user.id, courseId } },
        });
        if (!enrollment || enrollment.status === 'DROPPED') {
          throw ApiError.forbidden(
            'Active course enrollment is required to upload assignment submissions.',
            'ENROLLMENT_REQUIRED'
          );
        }
      }

      const stored = await storageService.saveFile(file.buffer, file.originalname, file.mimetype, {
        uploaderId: user.id,
        courseId,
        assignmentId,
        versionOfFileId,
        category: 'STUDENT_SUBMISSION',
        isSubmission: true,
      });

      ApiResponse.success(res, { file: stored }, 'Assignment submission file uploaded successfully', 201);
    } catch (err) {
      next(err);
    }
  },

  async uploadFeedbackAttachment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user!;
      const file = req.file;
      if (!file) {
        throw ApiError.badRequest('No feedback attachment file uploaded. Supply key "file".');
      }

      const courseId = req.body.courseId as string | undefined;
      const submissionId = req.body.submissionId as string | undefined;
      let recipientUserId = req.body.recipientUserId as string | undefined;

      if (!courseId) {
        throw ApiError.badRequest('courseId is required for trainer feedback attachments.');
      }

      await assertCourseInstructorOrAdmin(courseId, user);

      if (submissionId && !recipientUserId && typeof (prisma as any).assignmentSubmission?.findUnique === 'function') {
        const sub = await (prisma as any).assignmentSubmission
          .findUnique({ where: { id: submissionId }, select: { studentId: true } })
          .catch(() => null);
        if (sub?.studentId) {
          recipientUserId = sub.studentId;
        }
      }

      const stored = await storageService.saveFile(file.buffer, file.originalname, file.mimetype, {
        uploaderId: user.id,
        courseId,
        submissionId,
        recipientUserId,
        category: 'TRAINER_FEEDBACK',
      });

      ApiResponse.success(res, { file: stored }, 'Trainer feedback attachment uploaded successfully', 201);
    } catch (err) {
      next(err);
    }
  },

  async uploadProfileImage(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user!;
      const file = req.file;
      if (!file) {
        throw ApiError.badRequest('No profile image uploaded. Supply key "file".');
      }

      const stored = await storageService.saveFile(file.buffer, file.originalname, file.mimetype, {
        uploaderId: user.id,
        category: 'PROFILE_IMAGE',
        versionOfFileId: user.avatarFileId || undefined,
      });

      await prisma.user.update({
        where: { id: user.id },
        data: {
          avatarFileId: stored.fileId,
          avatarUrl: stored.downloadUrl,
        },
      });

      ApiResponse.success(
        res,
        {
          file: stored,
          avatarUrl: stored.downloadUrl,
        },
        'Profile image uploaded successfully',
        201
      );
    } catch (err) {
      next(err);
    }
  },

  async uploadNewVersion(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user!;
      const file = req.file;
      const baseFileId = req.params.fileId as string;

      if (!file) {
        throw ApiError.badRequest('No file uploaded for new version.');
      }

      const existing = await storageService.getMetadata(baseFileId);
      if (!existing) {
        throw ApiError.notFound(`Base file ${baseFileId} not found.`);
      }

      await assertFileManageAccess(existing, user);

      const stored = await storageService.saveFile(file.buffer, file.originalname, file.mimetype, {
        uploaderId: user.id,
        courseId: existing.courseId,
        lessonId: existing.lessonId,
        assignmentId: existing.assignmentId,
        submissionId: existing.submissionId,
        recipientUserId: existing.recipientUserId,
        isSubmission: existing.isSubmission,
        category: existing.category,
        versionOfFileId: baseFileId,
        retentionDays: existing.retentionDays,
      });

      ApiResponse.success(res, { file: stored }, `Uploaded file version v${stored.versionNumber}`, 201);
    } catch (err) {
      next(err);
    }
  },

  async getFileMetadata(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const fileId = req.params.fileId as string;
      const metadata =
        (await storageService.getMetadata(fileId)) ?? (await storageService.getFile(fileId))?.metadata;
      if (!metadata) {
        throw ApiError.notFound(`Requested file with ID ${fileId} not found.`);
      }

      await assertFileReadAccess(metadata, req.user);
      ApiResponse.success(res, { file: metadata });
    } catch (err) {
      next(err);
    }
  },

  async listFileVersions(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const fileId = req.params.fileId as string;
      const metadata =
        (await storageService.getMetadata(fileId)) ?? (await storageService.getFile(fileId))?.metadata;
      if (!metadata) {
        throw ApiError.notFound(`Requested file with ID ${fileId} not found.`);
      }

      await assertFileReadAccess(metadata, req.user);
      const versions = await storageService.listVersions(fileId);
      ApiResponse.success(res, { versions });
    } catch (err) {
      next(err);
    }
  },

  async listCourseResources(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user!;
      const courseId = req.params.courseId as string;

      const course = await prisma.course.findUnique({
        where: { id: courseId },
        select: { id: true, instructorId: true, programmeId: true },
      });
      if (!course) {
        throw ApiError.notFound(`Course with ID ${courseId} not found.`);
      }

      const isAssignedTrainer =
        user.role === Role.INSTRUCTOR &&
        course.instructorId !== user.id &&
        (await isAssignedProgrammeTrainer(user.id, course.programmeId));
      const isManager =
        user.role === Role.ADMIN ||
        (user.role === Role.INSTRUCTOR && (course.instructorId === user.id || isAssignedTrainer));
      if (!isManager) {
        if (user.role === Role.INSTRUCTOR) {
          throw ApiError.forbidden('You do not have permission to view resources for this course.', 'FORBIDDEN_RESOURCE');
        }
        if (user.role === Role.STUDENT) {
          await assertStudentProgrammeApprovalForCourse(user, course.programmeId);
        }
        const enrollment = await prisma.enrollment.findUnique({
          where: { userId_courseId: { userId: user.id, courseId } },
        });
        if (!enrollment || enrollment.status === 'DROPPED') {
          throw ApiError.forbidden(
            'Active enrollment required to list course resources.',
            'ENROLLMENT_REQUIRED'
          );
        }
      }

      const allCourseFiles = await storageService.listCourseFiles(courseId);
      const visibleFiles = isManager
        ? allCourseFiles
        : allCourseFiles.filter(
            (f) =>
              (f.category === 'COURSE_MATERIAL' ||
                f.category === 'LESSON_ATTACHMENT' ||
                f.category === 'ASSIGNMENT_ATTACHMENT' ||
                f.uploaderId === user.id ||
                (f.category === 'TRAINER_FEEDBACK' && f.recipientUserId === user.id))
          );

      ApiResponse.success(res, { files: visibleFiles });
    } catch (err) {
      next(err);
    }
  },

  async downloadFile(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const fileId = req.params.fileId as string;
      if (!fileId || !/^[a-zA-Z0-9_-]+$/.test(fileId)) {
        throw ApiError.badRequest('Invalid file identifier format.', 'INVALID_FILE_ID');
      }

      const token = req.query.token as string | undefined;
      let effectiveUserId: string | undefined = req.user?.id;

      if (token) {
        const tokenResult = storageService.verifySignedDownloadToken(fileId, token);
        if (!tokenResult.isValid) {
          throw ApiError.unauthorized(tokenResult.error || 'Invalid or expired download token.');
        }
        effectiveUserId = tokenResult.userId;
      }

      const metadata =
        (await storageService.getMetadata(fileId)) ?? (await storageService.getFile(fileId))?.metadata;
      if (!metadata) {
        throw ApiError.notFound(`Requested file with ID ${fileId} not found.`);
      }

      const accessUser = await resolveAccessUser(req, effectiveUserId);
      await assertFileReadAccess(metadata, accessUser);

      res.setHeader('Content-Type', metadata.mimeType);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader('Content-Disposition', buildSafeContentDisposition(metadata.originalName));
      res.setHeader('Accept-Ranges', 'bytes');

      const range = req.headers.range;
      const totalSize = metadata.sizeBytes;
      let parsedRange: { start: number; end: number } | undefined;

      if (range) {
        const parts = range.replace(/bytes=/, '').split('-');
        const start = parseInt(parts[0] || '0', 10);
        const end = parts[1] ? parseInt(parts[1], 10) : totalSize - 1;

        if (isNaN(start) || start >= totalSize || (parts[1] && (isNaN(end) || end < start))) {
          res.setHeader('Content-Range', `bytes */${totalSize}`);
          res.status(416).send('Requested Range Not Satisfiable');
          return;
        }
        parsedRange = { start, end };
      }

      // Prefer zero-copy disk streaming when physical file exists, with buffer fallback for mocked test doubles
      if (typeof storageService.getFileStream === 'function') {
        const streamed = await storageService.getFileStream(fileId, parsedRange);
        if (streamed) {
          if (parsedRange) {
            const chunkSize = parsedRange.end - parsedRange.start + 1;
            res.status(206);
            res.setHeader('Content-Range', `bytes ${parsedRange.start}-${parsedRange.end}/${totalSize}`);
            res.setHeader('Content-Length', chunkSize);
          } else {
            res.status(200);
            res.setHeader('Content-Length', totalSize);
          }
          streamed.stream.on('error', (streamErr) => {
            if (!res.headersSent) {
              next(streamErr);
            } else {
              res.destroy(streamErr);
            }
          });
          streamed.stream.pipe(res);
          return;
        }
      }

      const fileData = await storageService.getFile(fileId);
      if (!fileData) {
        throw ApiError.notFound(`Requested file with ID ${fileId} not found.`);
      }

      const { buffer } = fileData;
      if (parsedRange) {
        const chunkSize = parsedRange.end - parsedRange.start + 1;
        const slicedBuffer = buffer.subarray(parsedRange.start, parsedRange.end + 1);
        res.status(206);
        res.setHeader('Content-Range', `bytes ${parsedRange.start}-${parsedRange.end}/${totalSize}`);
        res.setHeader('Content-Length', chunkSize);
        res.send(slicedBuffer);
        return;
      }

      res.setHeader('Content-Length', totalSize);
      res.status(200).send(buffer);
    } catch (err) {
      next(err);
    }
  },

  async getSignedDownloadUrl(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user!;
      const fileId = req.params.fileId as string;

      if (!fileId || !/^[a-zA-Z0-9_-]+$/.test(fileId)) {
        throw ApiError.badRequest('Invalid file identifier format.', 'INVALID_FILE_ID');
      }

      const metadata =
        (await storageService.getMetadata(fileId)) ?? (await storageService.getFile(fileId))?.metadata;
      if (!metadata) {
        throw ApiError.notFound(`Requested file with ID ${fileId} not found.`);
      }

      await assertFileReadAccess(metadata, user);

      const token = storageService.generateSignedDownloadToken(fileId, user.id, 3600);
      const signedUrl = `/api/v1/uploads/files/${fileId}/download?token=${token}`;

      if (typeof prisma.learningActivity?.create === 'function') {
        prisma.learningActivity
          .create({
            data: {
              userId: user.id,
              courseId: metadata.courseId ?? null,
              activityType: 'RESOURCE_DOWNLOADED',
              title: `Accessed downloadable material: ${metadata.originalName}`,
              metadata: JSON.stringify({ fileId, mimeType: metadata.mimeType }),
            },
          })
          .catch(() => {});
      }

      ApiResponse.success(
        res,
        {
          fileId,
          signedUrl,
          expiresInSeconds: 3600,
          expiresAt: new Date(Date.now() + 3600 * 1000).toISOString(),
        },
        'Signed download URL generated successfully'
      );
    } catch (err) {
      next(err);
    }
  },

  async deleteFile(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user!;
      const fileId = req.params.fileId as string;
      const permanent = req.query.permanent === 'true';

      if (!fileId || !/^[a-zA-Z0-9_-]+$/.test(fileId)) {
        throw ApiError.badRequest('Invalid file identifier format.', 'INVALID_FILE_ID');
      }

      const metadata = await storageService.getMetadata(fileId, { includeDeleted: permanent });
      if (!metadata) {
        throw ApiError.notFound(`Requested file with ID ${fileId} not found.`);
      }

      await assertFileManageAccess(metadata, user);

      if (permanent) {
        await storageService.deleteFile(fileId);
      } else {
        await storageService.softDeleteFile(fileId, user.id);
      }

      if (metadata.category === 'PROFILE_IMAGE' && user.avatarFileId === fileId) {
        await prisma.user
          .update({
            where: { id: user.id },
            data: { avatarFileId: null, avatarUrl: null },
          })
          .catch(() => {});
      }

      ApiResponse.success(
        res,
        { fileId, deleted: true, permanent },
        permanent ? 'File permanently purged from storage.' : 'File moved to soft-deleted retention state.'
      );
    } catch (err) {
      next(err);
    }
  },

  async cleanupOrphanedFiles(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await storageService.cleanupOrphanedFiles();
      ApiResponse.success(
        res,
        result,
        `Orphan & retention cleanup complete: ${result.cleanedCount} items purged.`
      );
    } catch (err) {
      next(err);
    }
  },
};
