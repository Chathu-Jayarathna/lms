import { Role, EnrollmentStatus } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { ApiError } from '../utils/apiError.js';
import {
  assertStudentProgrammeApprovalForCourse,
  getAssignedProgrammeIdsForTrainer,
  isAssignedProgrammeTrainer,
  validateEntityIdParam,
} from '../services/courseAccessService.js';

export interface AuthActor {
  id: string;
  role: Role;
}

/**
 * Checks in-memory course object (`instructorId`, optional `programmeId`) against ADMIN, owner INSTRUCTOR,
 * or explicitly assigned ProgrammeTrainer / active Cohort lead trainer.
 */
export async function canManageCourse(
  course: { instructorId: string; programmeId?: string | null },
  user: AuthActor
): Promise<boolean> {
  if (user.role === Role.ADMIN) return true;
  if (user.role !== Role.INSTRUCTOR) return false;
  if (course.instructorId === user.id) return true;
  return isAssignedProgrammeTrainer(user.id, course.programmeId ?? null);
}

/**
 * Builds a Prisma `where` scope for course queries visible to an instructor
 * (authored courses OR courses within assigned programmes / lead cohorts).
 */
export async function instructorCourseScopeWhere(user: AuthActor): Promise<Record<string, unknown>> {
  if (user.role === Role.ADMIN) return {};
  const assignedProgrammeIds = await getAssignedProgrammeIdsForTrainer(user.id);
  if (assignedProgrammeIds.length === 0) {
    return { instructorId: user.id };
  }
  return {
    OR: [{ instructorId: user.id }, { programmeId: { in: assignedProgrammeIds } }],
  };
}

/**
 * Ensures the caller is either an ADMIN, the course's instructorId owner,
 * or an explicitly assigned ProgrammeTrainer / active Cohort lead trainer.
 * Throws 404 if the course does not exist, or 403 FORBIDDEN_RESOURCE otherwise.
 */
export async function assertCourseManager(courseId: string, user: AuthActor) {
  const validCourseId = validateEntityIdParam(courseId, 'Course');
  const course = await prisma.course.findUnique({
    where: { id: validCourseId },
    select: {
      id: true,
      title: true,
      instructorId: true,
      programmeId: true,
      publicationStatus: true,
    },
  });

  if (!course) {
    throw ApiError.notFound(`Course with ID ${validCourseId} not found.`);
  }

  const isAssignedTrainer =
    user.role === Role.INSTRUCTOR &&
    course.instructorId !== user.id &&
    (await isAssignedProgrammeTrainer(user.id, course.programmeId));

  if (user.role !== Role.ADMIN && course.instructorId !== user.id && !isAssignedTrainer) {
    throw ApiError.forbidden(
      'You do not have permission to access or manage this course.',
      'FORBIDDEN_RESOURCE'
    );
  }

  return course;
}

/**
 * Ensures a student has an active (or completed) non-dropped enrollment in the given course,
 * or that the caller is an ADMIN, owner INSTRUCTOR, or assigned ProgrammeTrainer.
 */
export async function assertActiveCourseAccess(courseId: string, user: AuthActor) {
  const validCourseId = validateEntityIdParam(courseId, 'Course');
  const course = await prisma.course.findUnique({
    where: { id: validCourseId },
    select: {
      id: true,
      title: true,
      instructorId: true,
      programmeId: true,
      publicationStatus: true,
    },
  });

  if (!course) {
    throw ApiError.notFound(`Course with ID ${validCourseId} not found.`);
  }

  const isAssignedTrainer =
    user.role === Role.INSTRUCTOR &&
    course.instructorId !== user.id &&
    (await isAssignedProgrammeTrainer(user.id, course.programmeId));

  if (user.role === Role.ADMIN || course.instructorId === user.id || isAssignedTrainer) {
    return { course, isManager: true };
  }

  if (user.role === Role.INSTRUCTOR) {
    throw ApiError.forbidden(
      'You do not have permission to access another trainer\'s course.',
      'FORBIDDEN_RESOURCE'
    );
  }

  if (user.role === Role.STUDENT) {
    await assertStudentProgrammeApprovalForCourse(user, course.programmeId);
  }

  const enrollment = await prisma.enrollment.findUnique({
    where: {
      userId_courseId: {
        userId: user.id,
        courseId: validCourseId,
      },
    },
  });

  if (!enrollment || enrollment.status === EnrollmentStatus.DROPPED) {
    throw ApiError.forbidden(
      'Active course enrollment is required for this resource.',
      'ENROLLMENT_REQUIRED'
    );
  }

  return { course, enrollment, isManager: false };
}
