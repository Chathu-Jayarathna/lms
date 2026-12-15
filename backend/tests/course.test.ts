import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { tokenService } from '../src/services/tokenService.js';
import { storageService } from '../src/services/storageService.js';
import {
  Role,
  AccountStatus,
  ProgrammeType,
  ProgrammeStatus,
  PublicationStatus,
  CourseApprovalStatus,
  ContentType,
  EnrollmentStatus,
} from '@prisma/client';

// Mock the Prisma database client for isolated course & curriculum tests
vi.mock('../src/lib/prisma.js', () => {
  return {
    prisma: {
      user: {
        findUnique: vi.fn(),
      },
      programme: {
        findMany: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      course: {
        count: vi.fn(),
        findMany: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      module: {
        count: vi.fn().mockResolvedValue(1),
        findMany: vi.fn(),
        findFirst: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        updateMany: vi.fn(),
        delete: vi.fn(),
      },
      lesson: {
        count: vi.fn().mockResolvedValue(1),
        findFirst: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        updateMany: vi.fn(),
        delete: vi.fn(),
      },
      enrollment: {
        count: vi.fn().mockResolvedValue(0),
        findMany: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      lessonProgress: {
        count: vi.fn(),
        findMany: vi.fn(),
        findUnique: vi.fn(),
        upsert: vi.fn(),
      },
      auditLog: {
        create: vi.fn().mockResolvedValue({ id: 'audit-uuid' }),
      },
      $transaction: vi.fn().mockImplementation((fn: any) => {
        if (typeof fn === 'function') {
          return fn(prisma);
        }
        return Promise.all(fn);
      }),
    },
    checkDatabaseConnection: vi.fn().mockResolvedValue({ isConnected: true, latencyMs: 2 }),
  };
});

describe('Course, Curriculum & Enrollment API Suite', () => {
  // Test Users
  const studentUser = {
    id: 'user-student-1',
    name: 'Student One',
    email: 'student@tgl.local',
    role: Role.STUDENT,
    accountStatus: AccountStatus.ACTIVE,
  };

  const instructorUser = {
    id: 'user-instructor-1',
    name: 'Instructor One',
    email: 'instructor@tgl.local',
    role: Role.INSTRUCTOR,
    accountStatus: AccountStatus.ACTIVE,
  };

  const otherInstructorUser = {
    id: 'user-instructor-2',
    name: 'Instructor Two',
    email: 'instructor2@tgl.local',
    role: Role.INSTRUCTOR,
    accountStatus: AccountStatus.ACTIVE,
  };

  const adminUser = {
    id: 'user-admin-1',
    name: 'Admin One',
    email: 'admin@tgl.local',
    role: Role.ADMIN,
    accountStatus: AccountStatus.ACTIVE,
  };

  // Auth Tokens
  const studentToken = tokenService.signAuthToken({
    id: studentUser.id,
    email: studentUser.email,
    role: studentUser.role,
  });

  const instructorToken = tokenService.signAuthToken({
    id: instructorUser.id,
    email: instructorUser.email,
    role: instructorUser.role,
  });

  const otherInstructorToken = tokenService.signAuthToken({
    id: otherInstructorUser.id,
    email: otherInstructorUser.email,
    role: otherInstructorUser.role,
  });

  const adminToken = tokenService.signAuthToken({
    id: adminUser.id,
    email: adminUser.email,
    role: adminUser.role,
  });

  // Test Entities
  const sampleProgramme = {
    id: 'prog-uuid-1',
    title: 'Employability Skills Acceleration',
    description: 'Core professional skills training for career readiness.',
    programmeType: ProgrammeType.ESDP,
    status: ProgrammeStatus.ACTIVE,
    createdAt: new Date(),
    updatedAt: new Date(),
    _count: { courses: 2 },
  };

  const sampleCourse = {
    id: 'course-uuid-1',
    title: 'Workplace Communication Mastery',
    description: 'Learn effective business writing and presentation skills.',
    programmeId: sampleProgramme.id,
    instructorId: instructorUser.id,
    publicationStatus: PublicationStatus.PUBLISHED,
    approvalStatus: CourseApprovalStatus.APPROVED,
    createdAt: new Date(),
    updatedAt: new Date(),
    instructor: { id: instructorUser.id, name: instructorUser.name, email: instructorUser.email },
    programme: { id: sampleProgramme.id, title: sampleProgramme.title, programmeType: sampleProgramme.programmeType },
    modules: [],
    quizzes: [],
    _count: { modules: 1, enrollments: 5, quizzes: 1 },
  };

  const sampleModule = {
    id: 'mod-uuid-1',
    courseId: sampleCourse.id,
    title: 'Module 1: Professional Writing',
    description: 'Mastering emails and memos.',
    ordering: 1,
    createdAt: new Date(),
    updatedAt: new Date(),
    course: sampleCourse,
    lessons: [],
  };

  const sampleLesson = {
    id: 'lesson-uuid-1',
    moduleId: sampleModule.id,
    title: 'Lesson 1.1: Business Email Etiquette',
    contentType: ContentType.VIDEO,
    contentRef: 'https://cdn.tgl.local/videos/email-etiquette.mp4',
    ordering: 1,
    publicationStatus: PublicationStatus.PUBLISHED,
    createdAt: new Date(),
    updatedAt: new Date(),
    module: {
      ...sampleModule,
      course: sampleCourse,
    },
  };

  const validUUID1 = 'a0000000-0000-0000-0000-000000000001';
  const validUUID2 = 'b0000000-0000-0000-0000-000000000002';

  beforeEach(() => {
    vi.clearAllMocks();

    // Default mock behavior for user lookups during authentication
    (prisma.user.findUnique as any).mockImplementation(({ where }: { where: { id: string } }) => {
      if (where.id === studentUser.id) return Promise.resolve(studentUser);
      if (where.id === instructorUser.id) return Promise.resolve(instructorUser);
      if (where.id === otherInstructorUser.id || where.id === validUUID2) {
        return Promise.resolve({ ...otherInstructorUser, id: where.id });
      }
      if (where.id === adminUser.id) return Promise.resolve(adminUser);
      return Promise.resolve(null);
    });
  });

  // -------------------------------------------------------------
  // 1. Programme Management API
  // -------------------------------------------------------------
  describe('Programme Management (/api/v1/programmes)', () => {
    it('GET /api/v1/programmes should list active programmes for public users', async () => {
      (prisma.programme.findMany as any).mockResolvedValue([sampleProgramme]);

      const response = await request(app).get('/api/v1/programmes');

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.programmes).toHaveLength(1);
      expect(response.body.data.programmes[0].title).toBe(sampleProgramme.title);
    });

    it('GET /api/v1/programmes/:id should return details of an active programme', async () => {
      (prisma.programme.findUnique as any).mockResolvedValue({
        ...sampleProgramme,
        courses: [sampleCourse],
      });

      const response = await request(app).get(`/api/v1/programmes/${sampleProgramme.id}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.programme.id).toBe(sampleProgramme.id);
    });

    it('GET /api/v1/programmes/:id should return 404 when programme not found', async () => {
      (prisma.programme.findUnique as any).mockResolvedValue(null);

      const response = await request(app).get('/api/v1/programmes/non-existent-id');

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
    });

    it('POST /api/v1/programmes should create a programme when authorized as ADMIN', async () => {
      (prisma.programme.create as any).mockResolvedValue(sampleProgramme);

      const response = await request(app)
        .post('/api/v1/programmes')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          title: 'Corporate Leadership Programme',
          description: 'Executive development programme for mid-level managers.',
          programmeType: ProgrammeType.CORPORATE,
          status: ProgrammeStatus.ACTIVE,
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.programme.id).toBe(sampleProgramme.id);
    });

    it('POST /api/v1/programmes should reject creation by INSTRUCTOR with 403 Forbidden', async () => {
      const response = await request(app)
        .post('/api/v1/programmes')
        .set('Authorization', `Bearer ${instructorToken}`)
        .send({
          title: 'Unauthorized Programme',
          description: 'This should not be allowed.',
          programmeType: ProgrammeType.GOVERNMENT,
        });

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('FORBIDDEN');
    });

    it('POST /api/v1/programmes should reject invalid input with 422 Unprocessable Entity', async () => {
      const response = await request(app)
        .post('/api/v1/programmes')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          title: 'AB', // < 3 characters
          description: 'Too short', // < 10 characters
        });

      expect(response.status).toBe(422);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('PATCH /api/v1/programmes/:id should update a programme when authorized as ADMIN', async () => {
      (prisma.programme.findUnique as any).mockResolvedValue(sampleProgramme);
      (prisma.programme.update as any).mockResolvedValue({
        ...sampleProgramme,
        title: 'Updated Programme Title',
      });

      const response = await request(app)
        .patch(`/api/v1/programmes/${sampleProgramme.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          title: 'Updated Programme Title',
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.programme.title).toBe('Updated Programme Title');
    });

    it('PATCH /api/v1/programmes/:id should reject update by STUDENT with 403 Forbidden', async () => {
      const response = await request(app)
        .patch(`/api/v1/programmes/${sampleProgramme.id}`)
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          title: 'Student Attempted Edit',
        });

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
    });

    it('DELETE /api/v1/programmes/:id should allow ADMIN to delete programme', async () => {
      (prisma.programme.findUnique as any).mockResolvedValue(sampleProgramme);
      (prisma.programme.delete as any).mockResolvedValue(sampleProgramme);

      const response = await request(app)
        .delete(`/api/v1/programmes/${sampleProgramme.id}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.id).toBe(sampleProgramme.id);
    });
  });

  // -------------------------------------------------------------
  // 2. Course Catalogue & CRUD API
  // -------------------------------------------------------------
  describe('Course Catalogue & Management (/api/v1/courses)', () => {
    it('GET /api/v1/courses should return paginated list of published courses', async () => {
      (prisma.course.count as any).mockResolvedValue(1);
      (prisma.course.findMany as any).mockResolvedValue([sampleCourse]);

      const response = await request(app).get('/api/v1/courses');

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.items).toHaveLength(1);
      expect(response.body.data.pagination.total).toBe(1);
    });

    it('POST /api/v1/courses should allow an INSTRUCTOR to create a course', async () => {
      (prisma.course.create as any).mockResolvedValue(sampleCourse);

      const response = await request(app)
        .post('/api/v1/courses')
        .set('Authorization', `Bearer ${instructorToken}`)
        .send({
          title: 'Workplace Communication Mastery',
          description: 'Learn effective business writing and presentation skills.',
          publicationStatus: PublicationStatus.PUBLISHED,
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.course.title).toBe(sampleCourse.title);
    });

    it('POST /api/v1/courses should reject STUDENT attempting to create a course with 403 Forbidden', async () => {
      const response = await request(app)
        .post('/api/v1/courses')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          title: 'Student Attempt Course',
          description: 'Should fail role check.',
        });

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
    });

    it('PUT /api/v1/courses/:id should reject INSTRUCTOR modifying another instructor course', async () => {
      (prisma.course.findUnique as any).mockResolvedValue(sampleCourse); // owned by instructorUser

      const response = await request(app)
        .put(`/api/v1/courses/${sampleCourse.id}`)
        .set('Authorization', `Bearer ${otherInstructorToken}`)
        .send({
          title: 'Unauthorized Modification',
        });

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
    });

    it('PUT /api/v1/courses/:id should allow owner INSTRUCTOR to modify their course', async () => {
      (prisma.course.findUnique as any).mockResolvedValue(sampleCourse);
      (prisma.course.update as any).mockResolvedValue({
        ...sampleCourse,
        title: 'Updated Workplace Communication',
      });

      const response = await request(app)
        .put(`/api/v1/courses/${sampleCourse.id}`)
        .set('Authorization', `Bearer ${instructorToken}`)
        .send({
          title: 'Updated Workplace Communication',
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.course.title).toBe('Updated Workplace Communication');
    });

    it('GET /api/v1/courses/:id should mask lesson contentRef for non-enrolled students', async () => {
      const courseWithModules = {
        ...sampleCourse,
        modules: [
          {
            ...sampleModule,
            lessons: [sampleLesson],
          },
        ],
      };

      (prisma.course.findUnique as any).mockResolvedValue(courseWithModules);
      (prisma.enrollment.findUnique as any).mockResolvedValue(null); // Not enrolled

      const response = await request(app)
        .get(`/api/v1/courses/${sampleCourse.id}`)
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data.course.enrollment.isEnrolled).toBe(false);
      expect(response.body.data.course.enrollment.hasContentAccess).toBe(false);

      // Verify content protection: contentRef is null and lesson is marked locked
      const returnedLesson = response.body.data.course.modules[0].lessons[0];
      expect(returnedLesson.contentRef).toBeNull();
      expect(returnedLesson.isLocked).toBe(true);
    });

    it('GET /api/v1/courses/:id should return 404 when course does not exist', async () => {
      (prisma.course.findUnique as any).mockResolvedValue(null);

      const response = await request(app)
        .get('/api/v1/courses/missing-course-id')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
    });

    it('GET /api/v1/courses/:id should return 404 when draft course is accessed by a student', async () => {
      (prisma.course.findUnique as any).mockResolvedValue({
        ...sampleCourse,
        publicationStatus: PublicationStatus.DRAFT,
      });

      const response = await request(app)
        .get(`/api/v1/courses/${sampleCourse.id}`)
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
    });

    it('GET /api/v1/courses/:id should allow author INSTRUCTOR to view their own draft course', async () => {
      (prisma.course.findUnique as any).mockResolvedValue({
        ...sampleCourse,
        publicationStatus: PublicationStatus.DRAFT,
      });

      const response = await request(app)
        .get(`/api/v1/courses/${sampleCourse.id}`)
        .set('Authorization', `Bearer ${instructorToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.course.id).toBe(sampleCourse.id);
    });

    it('POST /api/v1/courses should reject invalid input with 422 VALIDATION_ERROR', async () => {
      const response = await request(app)
        .post('/api/v1/courses')
        .set('Authorization', `Bearer ${instructorToken}`)
        .send({
          title: 'AB', // < 3 characters
          description: 'Valid long description here',
        });

      expect(response.status).toBe(422);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('POST /api/v1/courses should reject non-existent programmeId with 400 Bad Request', async () => {
      (prisma.programme.findUnique as any).mockResolvedValue(null);

      const response = await request(app)
        .post('/api/v1/courses')
        .set('Authorization', `Bearer ${instructorToken}`)
        .send({
          title: 'Valid Course Title',
          description: 'Valid long description here',
          programmeId: validUUID1,
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain('does not exist');
    });

    it('POST /api/v1/courses should allow ADMIN to assign an explicit instructor', async () => {
      (prisma.course.create as any).mockResolvedValue({
        ...sampleCourse,
        instructorId: validUUID2,
      });

      const response = await request(app)
        .post('/api/v1/courses')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          title: 'Admin Assigned Course',
          description: 'Course created by admin with explicit instructor assignment.',
          instructorId: validUUID2,
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.course.instructorId).toBe(validUUID2);
    });

    it('PATCH /api/v1/courses/:id should allow author INSTRUCTOR to update their course', async () => {
      (prisma.course.findUnique as any).mockResolvedValue(sampleCourse);
      (prisma.course.update as any).mockResolvedValue({
        ...sampleCourse,
        title: 'PATCH Updated Title',
      });

      const response = await request(app)
        .patch(`/api/v1/courses/${sampleCourse.id}`)
        .set('Authorization', `Bearer ${instructorToken}`)
        .send({
          title: 'PATCH Updated Title',
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.course.title).toBe('PATCH Updated Title');
    });

    it('PATCH /api/v1/courses/:id should reject cross-instructor update with 403 Forbidden', async () => {
      (prisma.course.findUnique as any).mockResolvedValue(sampleCourse);

      const response = await request(app)
        .patch(`/api/v1/courses/${sampleCourse.id}`)
        .set('Authorization', `Bearer ${otherInstructorToken}`)
        .send({
          title: 'Unauthorized PATCH Title',
        });

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
    });

    it('PATCH /api/v1/courses/:id should reject non-admin trying to reassign instructorId with 403 Forbidden', async () => {
      (prisma.course.findUnique as any).mockResolvedValue(sampleCourse);

      const response = await request(app)
        .patch(`/api/v1/courses/${sampleCourse.id}`)
        .set('Authorization', `Bearer ${instructorToken}`)
        .send({
          instructorId: validUUID2,
        });

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
    });

    it('PATCH /api/v1/courses/:id should allow ADMIN to reassign instructorId', async () => {
      (prisma.course.findUnique as any).mockResolvedValue(sampleCourse);
      (prisma.course.update as any).mockResolvedValue({
        ...sampleCourse,
        instructorId: validUUID2,
      });

      const response = await request(app)
        .patch(`/api/v1/courses/${sampleCourse.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          instructorId: validUUID2,
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.course.instructorId).toBe(validUUID2);
    });

    it('POST /api/v1/courses/:id/publish should reject INSTRUCTOR self-publishing without Admin approval (403 COURSE_APPROVAL_REQUIRED)', async () => {
      (prisma.course.findUnique as any).mockResolvedValue({
        ...sampleCourse,
        publicationStatus: PublicationStatus.DRAFT,
        approvalStatus: CourseApprovalStatus.NONE,
      });

      const response = await request(app)
        .post(`/api/v1/courses/${sampleCourse.id}/publish`)
        .set('Authorization', `Bearer ${instructorToken}`);

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('COURSE_APPROVAL_REQUIRED');
    });

    it('POST /api/v1/courses/:id/publish should allow ADMIN to publish an APPROVED course', async () => {
      (prisma.course.findUnique as any).mockResolvedValue({
        ...sampleCourse,
        publicationStatus: PublicationStatus.DRAFT,
        approvalStatus: CourseApprovalStatus.APPROVED,
      });
      (prisma.course.update as any).mockResolvedValue({
        ...sampleCourse,
        publicationStatus: PublicationStatus.PUBLISHED,
        approvalStatus: CourseApprovalStatus.APPROVED,
      });

      const response = await request(app)
        .post(`/api/v1/courses/${sampleCourse.id}/publish`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.course.publicationStatus).toBe(PublicationStatus.PUBLISHED);
    });

    it('POST /api/v1/courses/:id/publish should reject publishing a non-approved/pending course with 400 COURSE_MUST_BE_APPROVED_FIRST', async () => {
      (prisma.course.findUnique as any).mockResolvedValue({
        ...sampleCourse,
        publicationStatus: PublicationStatus.DRAFT,
        approvalStatus: CourseApprovalStatus.PENDING_REVIEW,
      });

      const response = await request(app)
        .post(`/api/v1/courses/${sampleCourse.id}/publish`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('COURSE_MUST_BE_APPROVED_FIRST');
    });

    it('POST /api/v1/courses/:id/publish should reject cross-instructor attempt with 403 Forbidden', async () => {
      (prisma.course.findUnique as any).mockResolvedValue(sampleCourse);

      const response = await request(app)
        .post(`/api/v1/courses/${sampleCourse.id}/publish`)
        .set('Authorization', `Bearer ${otherInstructorToken}`);

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
    });

    it('POST /api/v1/courses/:id/publish should reject publishing a course with 0 modules (COURSE_EMPTY_MODULES)', async () => {
      (prisma.course.findUnique as any).mockResolvedValue({
        ...sampleCourse,
        publicationStatus: PublicationStatus.DRAFT,
        approvalStatus: CourseApprovalStatus.APPROVED,
      });
      (prisma.module.count as any).mockResolvedValue(0);

      const response = await request(app)
        .post(`/api/v1/courses/${sampleCourse.id}/publish`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('COURSE_EMPTY_MODULES');
      expect(response.body.error.message).toContain('at least one module');

      // Reset mock
      (prisma.module.count as any).mockResolvedValue(1);
    });

    it('POST /api/v1/courses/:id/publish should reject publishing a course with 0 lessons (COURSE_EMPTY_LESSONS)', async () => {
      (prisma.course.findUnique as any).mockResolvedValue({
        ...sampleCourse,
        publicationStatus: PublicationStatus.DRAFT,
        approvalStatus: CourseApprovalStatus.APPROVED,
      });
      (prisma.module.count as any).mockResolvedValue(1);
      (prisma.lesson.count as any).mockResolvedValue(0);

      const response = await request(app)
        .post(`/api/v1/courses/${sampleCourse.id}/publish`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('COURSE_EMPTY_LESSONS');
      expect(response.body.error.message).toContain('at least one lesson');

      // Reset mock
      (prisma.lesson.count as any).mockResolvedValue(1);
    });

    it('PATCH /api/v1/courses/:id should reject transitioning to PUBLISHED if course has 0 modules', async () => {
      (prisma.course.findUnique as any).mockResolvedValue({
        ...sampleCourse,
        publicationStatus: PublicationStatus.DRAFT,
        approvalStatus: CourseApprovalStatus.APPROVED,
      });
      (prisma.module.count as any).mockResolvedValue(0);

      const response = await request(app)
        .patch(`/api/v1/courses/${sampleCourse.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          publicationStatus: PublicationStatus.PUBLISHED,
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('COURSE_EMPTY_MODULES');

      // Reset mock
      (prisma.module.count as any).mockResolvedValue(1);
    });

    it('POST /api/v1/courses/:id/unpublish should allow ADMIN to revert course to DRAFT', async () => {
      (prisma.course.findUnique as any).mockResolvedValue(sampleCourse);
      (prisma.course.update as any).mockResolvedValue({
        ...sampleCourse,
        publicationStatus: PublicationStatus.DRAFT,
      });

      const response = await request(app)
        .post(`/api/v1/courses/${sampleCourse.id}/unpublish`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.course.publicationStatus).toBe(PublicationStatus.DRAFT);
    });

    it('POST /api/v1/courses/:id/archive should allow ADMIN to archive course', async () => {
      (prisma.course.findUnique as any).mockResolvedValue(sampleCourse);
      (prisma.course.update as any).mockResolvedValue({
        ...sampleCourse,
        publicationStatus: PublicationStatus.ARCHIVED,
      });

      const response = await request(app)
        .post(`/api/v1/courses/${sampleCourse.id}/archive`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.course.publicationStatus).toBe(PublicationStatus.ARCHIVED);
    });

    it('DELETE /api/v1/courses/:id should reject cross-instructor deletion with 403 Forbidden', async () => {
      (prisma.course.findUnique as any).mockResolvedValue(sampleCourse);

      const response = await request(app)
        .delete(`/api/v1/courses/${sampleCourse.id}`)
        .set('Authorization', `Bearer ${otherInstructorToken}`);

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
    });

    it('DELETE /api/v1/courses/:id should allow author INSTRUCTOR to delete course', async () => {
      (prisma.course.findUnique as any).mockResolvedValue(sampleCourse);
      (prisma.course.delete as any).mockResolvedValue(sampleCourse);

      const response = await request(app)
        .delete(`/api/v1/courses/${sampleCourse.id}`)
        .set('Authorization', `Bearer ${instructorToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.id).toBe(sampleCourse.id);
    });

    it('DELETE /api/v1/courses/:id should reject deletion when course has active enrollments', async () => {
      (prisma.course.findUnique as any).mockResolvedValue(sampleCourse);
      (prisma.enrollment.count as any).mockResolvedValueOnce(3);

      const response = await request(app)
        .delete(`/api/v1/courses/${sampleCourse.id}`)
        .set('Authorization', `Bearer ${instructorToken}`);

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('COURSE_HAS_ENROLLMENTS');
    });

    it('GET /api/courses should support non-versioned catalogue route identically', async () => {
      (prisma.course.count as any).mockResolvedValue(1);
      (prisma.course.findMany as any).mockResolvedValue([sampleCourse]);

      const response = await request(app).get('/api/courses');

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.items).toHaveLength(1);
    });
  });

  // -------------------------------------------------------------
  // 3. Module & Lesson Management
  // -------------------------------------------------------------
  describe('Curriculum Management (Modules & Lessons)', () => {
    it('POST /api/v1/courses/:courseId/modules should create a module with auto-ordering', async () => {
      (prisma.course.findUnique as any).mockResolvedValue(sampleCourse);
      (prisma.module.findFirst as any).mockResolvedValue(null); // No previous modules
      (prisma.module.create as any).mockResolvedValue(sampleModule);

      const response = await request(app)
        .post(`/api/v1/courses/${sampleCourse.id}/modules`)
        .set('Authorization', `Bearer ${instructorToken}`)
        .send({
          title: 'Module 1: Professional Writing',
          description: 'Mastering emails and memos.',
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.module.title).toBe(sampleModule.title);
    });

    it('GET /api/v1/courses/:courseId/modules should return ordered modules with lessons', async () => {
      (prisma.course.findUnique as any).mockResolvedValue(sampleCourse);
      (prisma.module.findMany as any).mockResolvedValue([
        {
          ...sampleModule,
          lessons: [sampleLesson],
        },
      ]);

      const response = await request(app)
        .get(`/api/v1/courses/${sampleCourse.id}/modules`)
        .set('Authorization', `Bearer ${instructorToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.modules).toHaveLength(1);
      expect(response.body.data.modules[0].lessons).toHaveLength(1);
    });

    it('POST /api/v1/courses/:courseId/modules should reject duplicate module ordering with 400 Bad Request', async () => {
      (prisma.course.findUnique as any).mockResolvedValue(sampleCourse);
      (prisma.module.findFirst as any).mockResolvedValue(sampleModule); // ordering 1 already exists

      const response = await request(app)
        .post(`/api/v1/courses/${sampleCourse.id}/modules`)
        .set('Authorization', `Bearer ${instructorToken}`)
        .send({
          title: 'Duplicate Order Module',
          ordering: 1,
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('INVALID_ORDERING');
    });

    it('PATCH /api/v1/modules/:moduleId should update module metadata', async () => {
      (prisma.module.findUnique as any).mockResolvedValue({
        ...sampleModule,
        course: sampleCourse,
      });
      (prisma.module.update as any).mockResolvedValue({
        ...sampleModule,
        title: 'Updated Module Title',
      });

      const response = await request(app)
        .patch(`/api/v1/modules/${sampleModule.id}`)
        .set('Authorization', `Bearer ${instructorToken}`)
        .send({
          title: 'Updated Module Title',
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.module.title).toBe('Updated Module Title');
    });

    it('PATCH /api/v1/modules/:moduleId should reject cross-instructor update with 403 Forbidden', async () => {
      (prisma.module.findUnique as any).mockResolvedValue({
        ...sampleModule,
        course: sampleCourse,
      });

      const response = await request(app)
        .patch(`/api/v1/modules/${sampleModule.id}`)
        .set('Authorization', `Bearer ${otherInstructorToken}`)
        .send({
          title: 'Unauthorized Module Title',
        });

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
    });

    it('POST /api/v1/modules/:moduleId/publish should publish module and cascade to lessons', async () => {
      (prisma.module.findUnique as any).mockResolvedValue({
        ...sampleModule,
        course: sampleCourse,
      });
      (prisma.lesson.updateMany as any).mockResolvedValue({ count: 2 });

      const response = await request(app)
        .post(`/api/v1/modules/${sampleModule.id}/publish`)
        .set('Authorization', `Bearer ${instructorToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.status).toBe(PublicationStatus.PUBLISHED);
    });

    it('POST /api/v1/modules/:moduleId/archive should archive module and cascade to lessons', async () => {
      (prisma.module.findUnique as any).mockResolvedValue({
        ...sampleModule,
        course: sampleCourse,
      });
      (prisma.lesson.updateMany as any).mockResolvedValue({ count: 2 });

      const response = await request(app)
        .post(`/api/v1/modules/${sampleModule.id}/archive`)
        .set('Authorization', `Bearer ${instructorToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.status).toBe(PublicationStatus.ARCHIVED);
    });

    it('POST /api/v1/courses/:courseId/modules/reorder should atomically reorder modules', async () => {
      (prisma.course.findUnique as any).mockResolvedValue(sampleCourse);
      (prisma.module.update as any).mockResolvedValue(sampleModule);

      const response = await request(app)
        .post(`/api/v1/courses/${sampleCourse.id}/modules/reorder`)
        .set('Authorization', `Bearer ${instructorToken}`)
        .send({
          modules: [
            { moduleId: sampleModule.id, ordering: 2 },
          ],
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });

    it('POST /api/v1/modules/:moduleId/lessons should create a lesson with validated content type', async () => {
      (prisma.module.findUnique as any).mockResolvedValue({
        ...sampleModule,
        course: sampleCourse,
      });
      (prisma.lesson.findFirst as any).mockResolvedValue(null);
      (prisma.lesson.create as any).mockResolvedValue(sampleLesson);

      const response = await request(app)
        .post(`/api/v1/modules/${sampleModule.id}/lessons`)
        .set('Authorization', `Bearer ${instructorToken}`)
        .send({
          title: 'Lesson 1.1: Business Email Etiquette',
          contentType: ContentType.VIDEO,
          contentRef: 'https://cdn.tgl.local/videos/email-etiquette.mp4',
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.lesson.title).toBe(sampleLesson.title);
    });

    it('POST /api/v1/modules/:moduleId/lessons should reject invalid lesson ordering when position is already taken', async () => {
      (prisma.module.findUnique as any).mockResolvedValue({
        ...sampleModule,
        course: sampleCourse,
      });
      (prisma.lesson.findFirst as any).mockResolvedValue(sampleLesson); // ordering 1 already taken

      const response = await request(app)
        .post(`/api/v1/modules/${sampleModule.id}/lessons`)
        .set('Authorization', `Bearer ${instructorToken}`)
        .send({
          title: 'Conflict Lesson',
          contentType: ContentType.ARTICLE,
          contentRef: 'Some article text',
          ordering: 1,
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('INVALID_ORDERING');
    });

    it('PATCH /api/v1/lessons/:id should update lesson attributes', async () => {
      (prisma.lesson.findUnique as any).mockResolvedValue({
        ...sampleLesson,
        module: { course: sampleCourse },
      });
      (prisma.lesson.update as any).mockResolvedValue({
        ...sampleLesson,
        title: 'Updated Lesson Title',
      });

      const response = await request(app)
        .patch(`/api/v1/lessons/${sampleLesson.id}`)
        .set('Authorization', `Bearer ${instructorToken}`)
        .send({
          title: 'Updated Lesson Title',
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.lesson.title).toBe('Updated Lesson Title');
    });

    it('POST /api/v1/lessons/:id/publish and /archive should toggle lesson publication status', async () => {
      (prisma.lesson.findUnique as any).mockResolvedValue({
        ...sampleLesson,
        module: { course: sampleCourse },
      });
      (prisma.lesson.update as any).mockResolvedValue({
        ...sampleLesson,
        publicationStatus: PublicationStatus.ARCHIVED,
      });

      const response = await request(app)
        .post(`/api/v1/lessons/${sampleLesson.id}/archive`)
        .set('Authorization', `Bearer ${instructorToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.lesson.publicationStatus).toBe(PublicationStatus.ARCHIVED);
    });

    it('POST /api/v1/modules/:moduleId/lessons/reorder should reorder lessons inside a module', async () => {
      (prisma.module.findUnique as any).mockResolvedValue({
        ...sampleModule,
        course: sampleCourse,
      });
      (prisma.lesson.update as any).mockResolvedValue(sampleLesson);

      const response = await request(app)
        .post(`/api/v1/modules/${sampleModule.id}/lessons/reorder`)
        .set('Authorization', `Bearer ${instructorToken}`)
        .send({
          lessons: [
            { lessonId: sampleLesson.id, ordering: 2 },
          ],
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });

    it('DELETE /api/v1/modules/:moduleId should delete module', async () => {
      (prisma.module.findUnique as any).mockResolvedValue({
        ...sampleModule,
        course: sampleCourse,
      });
      (prisma.module.delete as any).mockResolvedValue(sampleModule);

      const response = await request(app)
        .delete(`/api/v1/modules/${sampleModule.id}`)
        .set('Authorization', `Bearer ${instructorToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.id).toBe(sampleModule.id);
    });

    it('GET /api/v1/lessons/:id should reject non-enrolled students with 403 ENROLLMENT_REQUIRED', async () => {
      (prisma.lesson.findUnique as any).mockResolvedValue(sampleLesson);
      (prisma.enrollment.findUnique as any).mockResolvedValue(null); // Not enrolled

      const response = await request(app)
        .get(`/api/v1/lessons/${sampleLesson.id}`)
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(403);
      expect(response.body.error.code).toBe('ENROLLMENT_REQUIRED');
    });

    it('GET /api/v1/lessons/:id should return learning materials to enrolled students', async () => {
      (prisma.lesson.findUnique as any).mockResolvedValue(sampleLesson);
      (prisma.enrollment.findUnique as any).mockResolvedValue({
        id: 'enroll-1',
        userId: studentUser.id,
        courseId: sampleCourse.id,
        status: EnrollmentStatus.ACTIVE,
      });
      (prisma.lessonProgress.findUnique as any).mockResolvedValue({
        isCompleted: true,
        completedAt: new Date(),
      });

      const response = await request(app)
        .get(`/api/v1/lessons/${sampleLesson.id}`)
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.lesson.contentRef).toBe(sampleLesson.contentRef);
      expect(response.body.data.lesson.isCompleted).toBe(true);
    });
  });

  // -------------------------------------------------------------
  // 4. Course Enrollment & Progress Tracking
  // -------------------------------------------------------------
  describe('Enrollment & Dynamic Progress Tracking', () => {
    it('POST /api/v1/courses/:courseId/enroll should successfully enroll student', async () => {
      (prisma.course.findUnique as any).mockResolvedValue(sampleCourse);
      (prisma.enrollment.findUnique as any).mockResolvedValue(null); // Not already enrolled
      (prisma.enrollment.create as any).mockResolvedValue({
        id: 'enroll-new',
        userId: studentUser.id,
        courseId: sampleCourse.id,
        status: EnrollmentStatus.ACTIVE,
        enrolledAt: new Date(),
      });

      const response = await request(app)
        .post(`/api/v1/courses/${sampleCourse.id}/enroll`)
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.enrollment.status).toBe(EnrollmentStatus.ACTIVE);
    });

    it('POST /api/v1/courses/:courseId/enroll should reject duplicate enrollment with 409 Conflict', async () => {
      (prisma.course.findUnique as any).mockResolvedValue(sampleCourse);
      (prisma.enrollment.findUnique as any).mockResolvedValue({
        id: 'enroll-existing',
        userId: studentUser.id,
        courseId: sampleCourse.id,
        status: EnrollmentStatus.ACTIVE,
      });

      const response = await request(app)
        .post(`/api/v1/courses/${sampleCourse.id}/enroll`)
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(409);
      expect(response.body.error.code).toBe('ALREADY_ENROLLED');
    });

    it('POST /api/v1/courses/:courseId/enroll should reject enrollment if user account is suspended', async () => {
      (prisma.course.findUnique as any).mockResolvedValue(sampleCourse);
      const suspendedStudent = {
        ...studentUser,
        id: validUUID1,
        accountStatus: AccountStatus.SUSPENDED,
      };
      (prisma.user.findUnique as any).mockImplementation(({ where }: { where: { id: string } }) => {
        if (where.id === suspendedStudent.id) return Promise.resolve(suspendedStudent);
        if (where.id === adminUser.id) return Promise.resolve(adminUser);
        return Promise.resolve(studentUser);
      });

      const response = await request(app)
        .post(`/api/v1/courses/${sampleCourse.id}/enroll`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ userId: suspendedStudent.id });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('ACCOUNT_INACTIVE');
    });

    it('POST /api/v1/courses/:courseId/drop should successfully withdraw student from active course', async () => {
      (prisma.enrollment.findUnique as any).mockResolvedValue({
        id: 'enroll-existing',
        userId: studentUser.id,
        courseId: sampleCourse.id,
        status: EnrollmentStatus.ACTIVE,
        course: { id: sampleCourse.id, title: sampleCourse.title },
      });
      (prisma.enrollment.update as any).mockResolvedValue({
        id: 'enroll-existing',
        userId: studentUser.id,
        courseId: sampleCourse.id,
        status: EnrollmentStatus.DROPPED,
      });

      const response = await request(app)
        .post(`/api/v1/courses/${sampleCourse.id}/drop`)
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.enrollment.status).toBe(EnrollmentStatus.DROPPED);
    });

    it('POST /api/v1/courses/:courseId/drop should reject withdrawing from a completed course', async () => {
      (prisma.enrollment.findUnique as any).mockResolvedValue({
        id: 'enroll-existing',
        userId: studentUser.id,
        courseId: sampleCourse.id,
        status: EnrollmentStatus.COMPLETED,
        course: { id: sampleCourse.id, title: sampleCourse.title },
      });

      const response = await request(app)
        .post(`/api/v1/courses/${sampleCourse.id}/drop`)
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('COURSE_ALREADY_COMPLETED');
    });

    it('POST /api/v1/courses/:courseId/drop should reject withdrawing from an already dropped course', async () => {
      (prisma.enrollment.findUnique as any).mockResolvedValue({
        id: 'enroll-existing',
        userId: studentUser.id,
        courseId: sampleCourse.id,
        status: EnrollmentStatus.DROPPED,
        course: { id: sampleCourse.id, title: sampleCourse.title },
      });

      const response = await request(app)
        .post(`/api/v1/courses/${sampleCourse.id}/drop`)
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('ALREADY_DROPPED');
    });

    it('POST /api/v1/courses/:courseId/enroll should reactivate a DROPPED enrollment back to ACTIVE', async () => {
      (prisma.course.findUnique as any).mockResolvedValue(sampleCourse);
      (prisma.enrollment.findUnique as any).mockResolvedValue({
        id: 'enroll-existing',
        userId: studentUser.id,
        courseId: sampleCourse.id,
        status: EnrollmentStatus.DROPPED,
      });
      (prisma.enrollment.update as any).mockResolvedValue({
        id: 'enroll-existing',
        userId: studentUser.id,
        courseId: sampleCourse.id,
        status: EnrollmentStatus.ACTIVE,
        enrolledAt: new Date(),
      });

      const response = await request(app)
        .post(`/api/v1/courses/${sampleCourse.id}/enroll`)
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.enrollment.status).toBe(EnrollmentStatus.ACTIVE);
    });

    it('POST /api/v1/courses/:courseId/enroll should reject re-enrolling in a COMPLETED course', async () => {
      (prisma.course.findUnique as any).mockResolvedValue(sampleCourse);
      (prisma.enrollment.findUnique as any).mockResolvedValue({
        id: 'enroll-existing',
        userId: studentUser.id,
        courseId: sampleCourse.id,
        status: EnrollmentStatus.COMPLETED,
      });

      const response = await request(app)
        .post(`/api/v1/courses/${sampleCourse.id}/enroll`)
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('COURSE_ALREADY_COMPLETED');
    });

    it('POST /api/v1/courses/:courseId/lessons/:lessonId/complete should record progress and complete course', async () => {
      (prisma.enrollment.findUnique as any).mockResolvedValue({
        id: 'enroll-existing',
        userId: studentUser.id,
        courseId: sampleCourse.id,
        status: EnrollmentStatus.ACTIVE,
      });
      (prisma.lesson.findUnique as any).mockResolvedValue(sampleLesson);
      (prisma.lessonProgress.upsert as any).mockResolvedValue({
        id: 'prog-1',
        userId: studentUser.id,
        lessonId: sampleLesson.id,
        isCompleted: true,
        completedAt: new Date(),
      });
      // 1 total lesson, 1 completed lesson -> 100% completion
      (prisma.lesson.count as any).mockResolvedValue(1);
      (prisma.lessonProgress.count as any).mockResolvedValue(1);
      (prisma.enrollment.update as any).mockResolvedValue({
        id: 'enroll-existing',
        status: EnrollmentStatus.COMPLETED,
        completedAt: new Date(),
      });

      const response = await request(app)
        .post(`/api/v1/courses/${sampleCourse.id}/lessons/${sampleLesson.id}/complete`)
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.progressPercentage).toBe(100);
      expect(response.body.data.isCourseCompleted).toBe(true);
      expect(prisma.enrollment.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: EnrollmentStatus.COMPLETED }),
        })
      );
    });

    it('GET /api/v1/courses/enrolled/me should return enrolled courses with progress breakdown', async () => {
      const enrollmentRecord = {
        id: 'enroll-1',
        userId: studentUser.id,
        status: EnrollmentStatus.ACTIVE,
        enrolledAt: new Date(),
        completedAt: null,
        course: {
          ...sampleCourse,
          modules: [
            {
              lessons: [{ id: 'l-1' }, { id: 'l-2' }],
            },
          ],
        },
      };

      (prisma.enrollment.findMany as any).mockResolvedValue([enrollmentRecord]);
      (prisma.lessonProgress.count as any).mockResolvedValue(1); // 1 out of 2 completed (50%)

      const response = await request(app)
        .get('/api/v1/courses/enrolled/me')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.enrollments).toHaveLength(1);
      expect(response.body.data.enrollments[0].progressPercentage).toBe(50);
      expect(response.body.data.enrollments[0].completedLessonsCount).toBe(1);
      expect(response.body.data.enrollments[0].totalLessonsCount).toBe(2);
    });

    it('POST /api/v1/courses/:courseId/enroll should reject enrollment in unpublished draft course', async () => {
      (prisma.course.findUnique as any).mockResolvedValue({
        ...sampleCourse,
        publicationStatus: PublicationStatus.DRAFT,
      });

      const response = await request(app)
        .post(`/api/v1/courses/${sampleCourse.id}/enroll`)
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain('not currently published');
    });

    it('POST /api/v1/courses/:courseId/enroll should derive student identity from server principal', async () => {
      (prisma.course.findUnique as any).mockResolvedValue(sampleCourse);
      (prisma.enrollment.findUnique as any).mockResolvedValue(null);
      (prisma.enrollment.create as any).mockImplementation(({ data }: any) => {
        expect(data.userId).toBe(studentUser.id); // Must ignore untrusted browser-supplied userId
        return Promise.resolve({
          id: 'enroll-safe',
          userId: studentUser.id,
          courseId: sampleCourse.id,
          status: EnrollmentStatus.ACTIVE,
          enrolledAt: new Date(),
        });
      });

      const response = await request(app)
        .post(`/api/v1/courses/${sampleCourse.id}/enroll`)
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          userId: 'c0000000-0000-4000-8000-000000000000',
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.enrollment.userId).toBe(studentUser.id);
    });

    it('GET /api/v1/student/courses should return enrolled courses for authenticated student', async () => {
      (prisma.enrollment.findMany as any).mockResolvedValue([
        {
          id: 'enroll-1',
          userId: studentUser.id,
          status: EnrollmentStatus.ACTIVE,
          enrolledAt: new Date(),
          completedAt: null,
          course: {
            ...sampleCourse,
            modules: [{ lessons: [{ id: 'l-1' }] }],
          },
        },
      ]);
      (prisma.lessonProgress.count as any).mockResolvedValue(1);

      const response = await request(app)
        .get('/api/v1/student/courses')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.enrollments).toHaveLength(1);
    });

    it('GET /api/v1/student/lessons/:lessonId should return lesson content for enrolled student', async () => {
      (prisma.lesson.findUnique as any).mockResolvedValue(sampleLesson);
      (prisma.enrollment.findUnique as any).mockResolvedValue({
        id: 'enroll-1',
        userId: studentUser.id,
        courseId: sampleCourse.id,
        status: EnrollmentStatus.ACTIVE,
      });
      (prisma.lessonProgress.findUnique as any).mockResolvedValue({
        isCompleted: false,
      });

      const response = await request(app)
        .get(`/api/v1/student/lessons/${sampleLesson.id}`)
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.lesson.id).toBe(sampleLesson.id);
    });

    it('GET /api/v1/student/lessons/:lessonId should reject non-enrolled student with 403 ENROLLMENT_REQUIRED', async () => {
      (prisma.lesson.findUnique as any).mockResolvedValue(sampleLesson);
      (prisma.enrollment.findUnique as any).mockResolvedValue(null); // not enrolled

      const response = await request(app)
        .get(`/api/v1/student/lessons/${sampleLesson.id}`)
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(403);
      expect(response.body.error.code).toBe('ENROLLMENT_REQUIRED');
    });

    it('POST /api/v1/lessons/:lessonId/complete should mark lesson complete directly', async () => {
      (prisma.lesson.findUnique as any).mockResolvedValue(sampleLesson);
      (prisma.enrollment.findUnique as any).mockResolvedValue({
        id: 'enroll-1',
        userId: studentUser.id,
        courseId: sampleCourse.id,
        status: EnrollmentStatus.ACTIVE,
      });
      (prisma.lessonProgress.upsert as any).mockResolvedValue({
        id: 'prog-direct',
        userId: studentUser.id,
        lessonId: sampleLesson.id,
        isCompleted: true,
        completedAt: new Date(),
      });
      (prisma.lesson.count as any).mockResolvedValue(1);
      (prisma.lessonProgress.count as any).mockResolvedValue(1);
      (prisma.enrollment.update as any).mockResolvedValue({
        id: 'enroll-1',
        status: EnrollmentStatus.COMPLETED,
      });

      const response = await request(app)
        .post(`/api/v1/lessons/${sampleLesson.id}/complete`)
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.isCourseCompleted).toBe(true);
    });
  });

  // -------------------------------------------------------------
  // 5. Instructor Course & Enrollment Roster Management
  // -------------------------------------------------------------
  describe('Instructor Course & Enrollment Roster Management (/api/v1/instructor/courses & /api/v1/courses/:id/enrollments)', () => {
    it('GET /api/v1/instructor/courses should list courses assigned to authenticated instructor', async () => {
      (prisma.course.count as any).mockResolvedValue(1);
      (prisma.course.findMany as any).mockResolvedValue([sampleCourse]);

      const response = await request(app)
        .get('/api/v1/instructor/courses')
        .set('Authorization', `Bearer ${instructorToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.items).toHaveLength(1);
      expect(response.body.data.items[0].id).toBe(sampleCourse.id);
    });

    it('GET /api/v1/instructor/courses should reject STUDENT with 403 Forbidden', async () => {
      const response = await request(app)
        .get('/api/v1/instructor/courses')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
    });

    it('GET /api/v1/instructor/courses should allow ADMIN to view courses', async () => {
      (prisma.course.count as any).mockResolvedValue(1);
      (prisma.course.findMany as any).mockResolvedValue([sampleCourse]);

      const response = await request(app)
        .get('/api/v1/instructor/courses')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.items).toHaveLength(1);
    });

    it('GET /api/v1/courses/:id/enrollments should return student roster with progress for assigned instructor', async () => {
      const courseWithModules = {
        ...sampleCourse,
        modules: [
          {
            lessons: [{ id: 'lesson-1' }],
          },
        ],
      };

      const mockEnrollment = {
        id: 'enroll-1',
        userId: studentUser.id,
        courseId: sampleCourse.id,
        status: EnrollmentStatus.ACTIVE,
        enrolledAt: new Date(),
        completedAt: null,
        user: studentUser,
      };

      (prisma.course.findUnique as any).mockResolvedValue(courseWithModules);
      (prisma.enrollment.findMany as any).mockResolvedValue([mockEnrollment]);
      (prisma.lessonProgress.count as any).mockResolvedValue(1);

      const response = await request(app)
        .get(`/api/v1/courses/${sampleCourse.id}/enrollments`)
        .set('Authorization', `Bearer ${instructorToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.courseId).toBe(sampleCourse.id);
      expect(response.body.data.totalEnrollments).toBe(1);
      expect(response.body.data.enrollments[0].student.id).toBe(studentUser.id);
      expect(response.body.data.enrollments[0].progressPercentage).toBe(100);
    });

    it('GET /api/v1/courses/:id/enrollments should reject cross-instructor access with 403 Forbidden', async () => {
      (prisma.course.findUnique as any).mockResolvedValue(sampleCourse);

      const response = await request(app)
        .get(`/api/v1/courses/${sampleCourse.id}/enrollments`)
        .set('Authorization', `Bearer ${otherInstructorToken}`);

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain('permission');
    });

    it('GET /api/v1/courses/:id/enrollments should reject STUDENT access with 403 Forbidden', async () => {
      const response = await request(app)
        .get(`/api/v1/courses/${sampleCourse.id}/enrollments`)
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
    });

    it('GET /api/v1/courses/:id/enrollments should return 404 when course does not exist', async () => {
      (prisma.course.findUnique as any).mockResolvedValue(null);

      const response = await request(app)
        .get('/api/v1/courses/missing-course-id/enrollments')
        .set('Authorization', `Bearer ${instructorToken}`);

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
    });
  });

  // -------------------------------------------------------------
  // 6. Secure Learning Material Storage & Uploads (/api/v1/uploads)
  // -------------------------------------------------------------
  describe('Secure Learning Material Storage & Uploads (/api/v1/uploads)', () => {
    let uploadedFileId = '';

    it('POST /api/v1/uploads/materials should allow instructor to upload valid PDF document', async () => {
      (prisma.course.findUnique as any).mockResolvedValue(sampleCourse);

      const response = await request(app)
        .post('/api/v1/uploads/materials')
        .set('Authorization', `Bearer ${instructorToken}`)
        .field('courseId', sampleCourse.id)
        .attach('file', Buffer.from('%PDF-1.4 Mock PDF Content'), {
          filename: 'syllabus.pdf',
          contentType: 'application/pdf',
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.file).toBeDefined();
      expect(response.body.data.file.mimeType).toBe('application/pdf');
      expect(response.body.data.file.courseId).toBe(sampleCourse.id);
      expect(response.body.data.file.downloadUrl).toContain('/download');

      uploadedFileId = response.body.data.file.fileId;
    });

    it('POST /api/v1/uploads/materials should reject executable upload (.exe / .sh) with 400 Bad Request', async () => {
      (prisma.course.findUnique as any).mockResolvedValue(sampleCourse);

      const response = await request(app)
        .post('/api/v1/uploads/materials')
        .set('Authorization', `Bearer ${instructorToken}`)
        .field('courseId', sampleCourse.id)
        .attach('file', Buffer.from('#!/bin/bash\necho dangerous'), {
          filename: 'exploit.sh',
          contentType: 'application/x-sh',
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain('Executable file type (.sh) is strictly prohibited');
    });

    it('POST /api/v1/uploads/materials should reject student attempt to upload with 403 Forbidden', async () => {
      const response = await request(app)
        .post('/api/v1/uploads/materials')
        .set('Authorization', `Bearer ${studentToken}`)
        .field('courseId', sampleCourse.id)
        .attach('file', Buffer.from('%PDF-1.4 Mock PDF Content'), {
          filename: 'cheatsheet.pdf',
          contentType: 'application/pdf',
        });

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
    });

    it('GET /api/v1/uploads/files/:fileId/download should reject non-enrolled student with 403 ENROLLMENT_REQUIRED', async () => {
      (prisma.enrollment.findUnique as any).mockResolvedValue(null);

      const response = await request(app)
        .get(`/api/v1/uploads/files/${uploadedFileId}/download`)
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(403);
      expect(response.body.error.code).toBe('ENROLLMENT_REQUIRED');
    });

    it('GET /api/v1/uploads/files/:fileId/download should allow enrolled student to download material', async () => {
      (prisma.enrollment.findUnique as any).mockResolvedValue({
        id: 'enroll-1',
        userId: studentUser.id,
        courseId: sampleCourse.id,
        status: EnrollmentStatus.ACTIVE,
      });

      const response = await request(app)
        .get(`/api/v1/uploads/files/${uploadedFileId}/download`)
        .set('Authorization', `Bearer ${studentToken}`);

      expect(response.status).toBe(200);
      expect(response.headers['content-type']).toBe('application/pdf');
    });

    it('storageService should persist metadata to disk sidecar and survive in-memory cache clearing / server restart', async () => {
      // 1. Verify file was saved in previous test and has an ID
      expect(uploadedFileId).toBeTruthy();

      // 2. Clear in-memory cache to simulate server restart / process recycle
      storageService.clearMemoryCache?.();

      // 3. getFile should rehydrate from disk sidecar (.meta.json)
      const retrieved = await storageService.getFile(uploadedFileId);
      expect(retrieved).not.toBeNull();
      expect(retrieved?.metadata.fileId).toBe(uploadedFileId);
      expect(retrieved?.metadata.mimeType).toBe('application/pdf');
      expect(retrieved?.buffer.toString()).toContain('%PDF-1.4 Mock PDF Content');

      // 4. Downloading via HTTP endpoint should succeed even after memory purge
      (prisma.enrollment.findUnique as any).mockResolvedValue({
        id: 'enroll-1',
        userId: studentUser.id,
        courseId: sampleCourse.id,
        status: EnrollmentStatus.ACTIVE,
      });

      const httpRes = await request(app)
        .get(`/api/v1/uploads/files/${uploadedFileId}/download`)
        .set('Authorization', `Bearer ${studentToken}`);

      expect(httpRes.status).toBe(200);
      expect(httpRes.headers['content-type']).toBe('application/pdf');

      // 5. Cleanup: deleteFile should remove both physical asset and sidecar file
      const deleted = await storageService.deleteFile(uploadedFileId);
      expect(deleted).toBe(true);
      const postDelete = await storageService.getFile(uploadedFileId);
      expect(postDelete).toBeNull();
    });
  });
});


