import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { tokenService } from '../src/services/tokenService.js';
import { Role, AccountStatus } from '@prisma/client';

// Mock prisma for isolated integration tests
vi.mock('../src/lib/prisma.js', () => {
  return {
    prisma: {
      user: {
        findMany: vi.fn(),
        findUnique: vi.fn(),
        count: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      programme: {
        count: vi.fn(),
        findMany: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      course: {
        count: vi.fn(),
        findMany: vi.fn(),
      },
      enrollment: {
        count: vi.fn(),
        findMany: vi.fn(),
      },
      quiz: {
        count: vi.fn(),
      },
      quizAttempt: {
        count: vi.fn(),
        findMany: vi.fn(),
      },
      auditLog: {
        create: vi.fn().mockResolvedValue({ id: 'audit-log-uuid' }),
        findMany: vi.fn().mockResolvedValue([]),
        count: vi.fn().mockResolvedValue(0),
      },
    },
    checkDatabaseConnection: vi.fn().mockResolvedValue({ isConnected: true, latencyMs: 3 }),
  };
});

describe('Administrator Workspace & Access Governance Test Suite', () => {
  const mockAdminUser = {
    id: 'admin-uuid-1',
    name: 'Chief Admin',
    email: 'admin@tgl.local',
    role: Role.ADMIN,
    accountStatus: AccountStatus.ACTIVE,
  };

  const mockAdminUser2 = {
    id: 'admin-uuid-2',
    name: 'Deputy Admin',
    email: 'admin2@tgl.local',
    role: Role.ADMIN,
    accountStatus: AccountStatus.ACTIVE,
  };

  const mockInstructorUser = {
    id: 'inst-uuid-1',
    name: 'Trainer Jane',
    email: 'jane@tgl.local',
    role: Role.INSTRUCTOR,
    accountStatus: AccountStatus.ACTIVE,
  };

  const mockStudentUser = {
    id: 'student-uuid-1',
    name: 'Learner Sam',
    email: 'sam@tgl.local',
    role: Role.STUDENT,
    accountStatus: AccountStatus.ACTIVE,
  };

  const mockTargetStudent = {
    id: 'u-target-1',
    name: 'Target Student',
    email: 'target@test.local',
    role: Role.STUDENT,
    accountStatus: AccountStatus.ACTIVE,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  let adminToken: string;
  let instructorToken: string;
  let studentToken: string;

  beforeEach(() => {
    vi.clearAllMocks();
    adminToken = tokenService.signAuthToken(mockAdminUser);
    instructorToken = tokenService.signAuthToken(mockInstructorUser);
    studentToken = tokenService.signAuthToken(mockStudentUser);

    // Default lookup for authenticateUser middleware
    (prisma.user.findUnique as any).mockImplementation(({ where }: { where: { id: string } }) => {
      if (where.id === mockAdminUser.id) return Promise.resolve(mockAdminUser);
      if (where.id === mockAdminUser2.id) return Promise.resolve(mockAdminUser2);
      if (where.id === mockInstructorUser.id) return Promise.resolve(mockInstructorUser);
      if (where.id === mockStudentUser.id) return Promise.resolve(mockStudentUser);
      if (where.id === mockTargetStudent.id) return Promise.resolve(mockTargetStudent);
      return Promise.resolve(null);
    });
  });

  // -------------------------------------------------------------
  // 1. Administrative Route Access Enforcement & Role Boundaries
  // -------------------------------------------------------------
  describe('Authorization & Role Boundary Guards', () => {
    it('should reject unauthenticated requests to administrative endpoints with 401 Unauthorized', async () => {
      const res = await request(app).get('/api/v1/admin/dashboard');

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('should reject student requests to administrative endpoints with 403 Forbidden', async () => {
      const res = await request(app)
        .get('/api/v1/admin/dashboard')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(['FORBIDDEN', 'FORBIDDEN_RESOURCE']).toContain(res.body.error.code);
    });

    it('should reject instructor requests to administrative endpoints with 403 Forbidden', async () => {
      const res = await request(app)
        .get('/api/v1/admin/users')
        .set('Authorization', `Bearer ${instructorToken}`);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(['FORBIDDEN', 'FORBIDDEN_RESOURCE']).toContain(res.body.error.code);
    });

    it('should prevent public users from self-assigning ADMIN role during registration', async () => {
      const res = await request(app).post('/api/v1/auth/register').send({
        name: 'Hacker User',
        email: 'hacker@example.com',
        password: 'Password123!',
        role: 'ADMIN',
      });

      // Zod validation rejects privileged roles in public registration with 422
      expect([400, 422]).toContain(res.status);
      expect(res.body.success).toBe(false);
    });
  });

  // -------------------------------------------------------------
  // 2. Administrator Dashboard Aggregates
  // -------------------------------------------------------------
  describe('GET /api/v1/admin/dashboard', () => {
    it('should return system-wide aggregate KPI metrics from actual database counts', async () => {
      vi.mocked(prisma.user.count).mockResolvedValue(45);
      vi.mocked(prisma.programme.count).mockResolvedValue(6);
      vi.mocked(prisma.course.count).mockResolvedValue(18);
      vi.mocked(prisma.enrollment.count).mockResolvedValue(120);
      vi.mocked(prisma.quiz.count).mockResolvedValue(10);
      vi.mocked(prisma.quizAttempt.count).mockResolvedValue(85);
      (prisma.quizAttempt.findMany as any).mockResolvedValue([
        {
          id: 'att-1',
          percentage: 85,
          submittedAt: new Date(),
          student: { id: 's-1', name: 'Learner One', email: 'l@test.local' },
          quiz: { id: 'q-1', title: 'Quiz 1' },
        },
      ]);
      vi.mocked(prisma.enrollment.findMany).mockResolvedValue([]);

      const res = await request(app)
        .get('/api/v1/admin/dashboard')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.users.totalUsers).toBe(45);
      expect(res.body.data.programmes.totalProgrammes).toBe(6);
      expect(res.body.data.courses.totalCourses).toBe(18);
      expect(res.body.data.enrollments.totalEnrollments).toBe(120);
      expect(res.body.data.assessments.averageAssessmentScore).toBe(85);
    });
  });

  // -------------------------------------------------------------
  // 3. User Directory & Details Management
  // -------------------------------------------------------------
  describe('User Directory & Profile Oversight', () => {
    it('should list paginated users without exposing password hashes or credentials', async () => {
      const mockUsersList = [
        {
          id: 'u-1',
          name: 'Alice Learner',
          email: 'alice@test.local',
          role: Role.STUDENT,
          accountStatus: AccountStatus.ACTIVE,
          createdAt: new Date(),
          updatedAt: new Date(),
          _count: { enrollments: 3, authoredCourses: 0, quizAttempts: 2 },
        },
      ];

      vi.mocked(prisma.user.count).mockResolvedValue(1);
      vi.mocked(prisma.user.findMany).mockResolvedValue(mockUsersList as any);

      const res = await request(app)
        .get('/api/v1/admin/users?page=1&limit=20&role=STUDENT')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.items).toHaveLength(1);
      expect(res.body.data.items[0].name).toBe('Alice Learner');
      // Verify passwordHash is omitted
      expect(res.body.data.items[0].passwordHash).toBeUndefined();
    });

    it('should allow admin to inspect user details and historical activity', async () => {
      const mockDetail = {
        id: 'u-target-1',
        name: 'Alice Learner',
        email: 'alice@test.local',
        role: Role.STUDENT,
        accountStatus: AccountStatus.ACTIVE,
        createdAt: new Date(),
        updatedAt: new Date(),
        enrollments: [],
        authoredCourses: [],
        auditLogs: [],
        _count: { enrollments: 0, authoredCourses: 0, quizAttempts: 0, notifications: 0 },
      };

      (prisma.user.findUnique as any).mockImplementation(({ where }: { where: { id: string } }) => {
        if (where.id === mockAdminUser.id) return Promise.resolve(mockAdminUser);
        if (where.id === 'u-target-1') return Promise.resolve(mockDetail);
        return Promise.resolve(null);
      });

      const res = await request(app)
        .get('/api/v1/admin/users/u-target-1')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.email).toBe('alice@test.local');
      expect(res.body.data.user.passwordHash).toBeUndefined();
    });

    it('should allow an administrator to create a new user and log audit trail', async () => {
      (prisma.user.findUnique as any).mockImplementation(({ where }: { where: { id?: string; email?: string } }) => {
        if (where.id === mockAdminUser.id) return Promise.resolve(mockAdminUser);
        if (where.email === 'newinst@tgl.local') return Promise.resolve(null);
        return Promise.resolve(null);
      });

      vi.mocked(prisma.user.create).mockResolvedValue({
        id: 'new-user-uuid',
        name: 'New Instructor',
        email: 'newinst@tgl.local',
        role: Role.INSTRUCTOR,
        accountStatus: AccountStatus.ACTIVE,
        createdAt: new Date(),
      } as any);

      const res = await request(app)
        .post('/api/v1/admin/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'New Instructor',
          email: 'newinst@tgl.local',
          password: 'Password123!',
          role: 'INSTRUCTOR',
          accountStatus: 'ACTIVE',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.email).toBe('newinst@tgl.local');
      expect(prisma.auditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            actorId: 'admin-uuid-1',
            action: 'USER_CREATED_BY_ADMIN',
            entityId: 'new-user-uuid',
          }),
        })
      );
    });

    it('should reject user creation when email already exists with 409 conflict', async () => {
      (prisma.user.findUnique as any).mockImplementation(({ where }: { where: { id?: string; email?: string } }) => {
        if (where.id === mockAdminUser.id) return Promise.resolve(mockAdminUser);
        if (where.email === 'sam@tgl.local') return Promise.resolve(mockStudentUser);
        return Promise.resolve(null);
      });

      const res = await request(app)
        .post('/api/v1/admin/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Duplicate Learner',
          email: 'sam@tgl.local',
          password: 'Password123!',
          role: 'STUDENT',
        });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('EMAIL_EXISTS');
    });
  });

  // -------------------------------------------------------------
  // 4. Account Status Transitions & Audit Logging
  // -------------------------------------------------------------
  describe('PATCH /api/v1/admin/users/:id/status', () => {
    it('should successfully update user account status and record audit log', async () => {
      (prisma.user.findUnique as any).mockImplementation(({ where }: { where: { id: string } }) => {
        if (where.id === mockAdminUser.id) return Promise.resolve(mockAdminUser);
        if (where.id === mockTargetStudent.id) return Promise.resolve(mockTargetStudent);
        return Promise.resolve(null);
      });

      vi.mocked(prisma.user.update).mockResolvedValue({
        id: mockTargetStudent.id,
        name: mockTargetStudent.name,
        email: mockTargetStudent.email,
        role: Role.STUDENT,
        accountStatus: AccountStatus.SUSPENDED,
        updatedAt: new Date(),
      } as any);

      const res = await request(app)
        .patch(`/api/v1/admin/users/${mockTargetStudent.id}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'SUSPENDED', reason: 'Violation of academic code of conduct' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.accountStatus).toBe('SUSPENDED');
      expect(prisma.auditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            actorId: 'admin-uuid-1',
            action: 'USER_STATUS_UPDATED',
            entityId: mockTargetStudent.id,
          }),
        })
      );
    });

    it('should prevent an administrator from suspending or deactivating their own account', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/users/${mockAdminUser.id}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'SUSPENDED', reason: 'Self-test' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('SELF_DEACTIVATION_PREVENTED');
    });

    it('should prevent deactivating or suspending the last remaining active administrator account', async () => {
      (prisma.user.findUnique as any).mockImplementation(({ where }: { where: { id: string } }) => {
        if (where.id === mockAdminUser.id) return Promise.resolve(mockAdminUser);
        if (where.id === mockAdminUser2.id) return Promise.resolve(mockAdminUser2);
        return Promise.resolve(null);
      });

      // Mock only 1 active admin exists
      vi.mocked(prisma.user.count).mockResolvedValue(1);

      const res = await request(app)
        .patch(`/api/v1/admin/users/${mockAdminUser2.id}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'SUSPENDED', reason: 'Attempting to suspend last admin' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('LAST_ADMIN_PROTECTED');
    });

    it('should allow deactivating another administrator when multiple active administrators exist', async () => {
      (prisma.user.findUnique as any).mockImplementation(({ where }: { where: { id: string } }) => {
        if (where.id === mockAdminUser.id) return Promise.resolve(mockAdminUser);
        if (where.id === mockAdminUser2.id) return Promise.resolve(mockAdminUser2);
        return Promise.resolve(null);
      });

      // 2 active admins exist
      vi.mocked(prisma.user.count).mockResolvedValue(2);
      vi.mocked(prisma.user.update).mockResolvedValue({
        id: mockAdminUser2.id,
        name: mockAdminUser2.name,
        email: mockAdminUser2.email,
        role: Role.ADMIN,
        accountStatus: AccountStatus.SUSPENDED,
        updatedAt: new Date(),
      } as any);

      const res = await request(app)
        .patch(`/api/v1/admin/users/${mockAdminUser2.id}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'SUSPENDED', reason: 'Administrative retirement' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.accountStatus).toBe('SUSPENDED');
    });
  });

  // -------------------------------------------------------------
  // 5. Role Assignment & Demotion Prevention
  // -------------------------------------------------------------
  describe('PATCH /api/v1/admin/users/:id/role', () => {
    it('should promote a student to an instructor and record audit log', async () => {
      (prisma.user.findUnique as any).mockImplementation(({ where }: { where: { id: string } }) => {
        if (where.id === mockAdminUser.id) return Promise.resolve(mockAdminUser);
        if (where.id === mockTargetStudent.id) return Promise.resolve(mockTargetStudent);
        return Promise.resolve(null);
      });

      vi.mocked(prisma.user.update).mockResolvedValue({
        id: mockTargetStudent.id,
        name: mockTargetStudent.name,
        email: mockTargetStudent.email,
        role: Role.INSTRUCTOR,
        accountStatus: AccountStatus.ACTIVE,
        updatedAt: new Date(),
      } as any);

      const res = await request(app)
        .patch(`/api/v1/admin/users/${mockTargetStudent.id}/role`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ role: 'INSTRUCTOR' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.role).toBe('INSTRUCTOR');
      expect(prisma.auditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            actorId: 'admin-uuid-1',
            action: 'USER_ROLE_UPDATED',
            entityId: mockTargetStudent.id,
          }),
        })
      );
    });

    it('should prevent an administrator from demoting their own role', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/users/${mockAdminUser.id}/role`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ role: 'STUDENT' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('SELF_DEMOTION_PREVENTED');
    });

    it('should prevent demoting the last remaining active administrator account', async () => {
      (prisma.user.findUnique as any).mockImplementation(({ where }: { where: { id: string } }) => {
        if (where.id === mockAdminUser.id) return Promise.resolve(mockAdminUser);
        if (where.id === mockAdminUser2.id) return Promise.resolve(mockAdminUser2);
        return Promise.resolve(null);
      });

      // Mock only 1 active admin exists
      vi.mocked(prisma.user.count).mockResolvedValue(1);

      const res = await request(app)
        .patch(`/api/v1/admin/users/${mockAdminUser2.id}/role`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ role: 'INSTRUCTOR' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('LAST_ADMIN_PROTECTED');
    });

    it('should allow demoting an administrator when multiple active administrators exist', async () => {
      (prisma.user.findUnique as any).mockImplementation(({ where }: { where: { id: string } }) => {
        if (where.id === mockAdminUser.id) return Promise.resolve(mockAdminUser);
        if (where.id === mockAdminUser2.id) return Promise.resolve(mockAdminUser2);
        return Promise.resolve(null);
      });

      // 2 active admins exist
      vi.mocked(prisma.user.count).mockResolvedValue(2);
      vi.mocked(prisma.user.update).mockResolvedValue({
        id: mockAdminUser2.id,
        name: mockAdminUser2.name,
        email: mockAdminUser2.email,
        role: Role.INSTRUCTOR,
        accountStatus: AccountStatus.ACTIVE,
        updatedAt: new Date(),
      } as any);

      const res = await request(app)
        .patch(`/api/v1/admin/users/${mockAdminUser2.id}/role`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ role: 'INSTRUCTOR' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.role).toBe('INSTRUCTOR');
    });
  });

  // -------------------------------------------------------------
  // 6. Reports Access (Enrollments, Completions, Assessments)
  // -------------------------------------------------------------
  describe('Administrative Reporting Endpoints', () => {
    it('should return paginated enrollment reports for admin', async () => {
      vi.mocked(prisma.enrollment.count).mockResolvedValue(10);
      vi.mocked(prisma.enrollment.findMany).mockResolvedValue([
        {
          id: 'enr-1',
          enrolledAt: new Date(),
          status: 'ACTIVE',
          completedAt: null,
          user: { id: 'u-1', name: 'Learner', email: 'l@test.local' },
          course: { id: 'c-1', title: 'Vocational Ethics', programmeId: 'p-1', programme: { id: 'p-1', title: 'ESDP' } },
        },
      ] as any);

      const res = await request(app)
        .get('/api/v1/admin/reports/enrollments?page=1&limit=10')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.items).toHaveLength(1);
      expect(res.body.data.summary.totalCount).toBe(10);
    });

    it('should reject non-admin access to enrollment reports', async () => {
      const res = await request(app)
        .get('/api/v1/admin/reports/enrollments')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(res.status).toBe(403);
    });
  });

  // -------------------------------------------------------------
  // 7. System Health & Infrastructure Telemetry (Secrets Omitted)
  // -------------------------------------------------------------
  describe('GET /api/v1/admin/system/status', () => {
    it('should return server and database status without exposing secrets or keys', async () => {
      const res = await request(app)
        .get('/api/v1/admin/system/status')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.server.status).toBe('online');
      expect(res.body.data.database.status).toBe('healthy');
      expect(res.body.data.aiService.status).toBeDefined();

      // Crucial: Secrets, passwords, or raw API keys must never be exposed
      const stringified = JSON.stringify(res.body);
      expect(stringified).not.toContain('passwordHash');
      expect(stringified).not.toContain('OPENAI_API_KEY');
      expect(stringified).not.toContain('DATABASE_URL');
      expect(stringified).not.toContain('JWT_SECRET');
    });
  });

  // -------------------------------------------------------------
  // 8. Security Audit Log Viewer & Access Enforcement
  // -------------------------------------------------------------
  describe('GET /api/v1/admin/audit-logs', () => {
    it('should return paginated audit logs for administrators', async () => {
      const mockLogs = [
        {
          id: 'log-1',
          action: 'USER_ROLE_UPDATED',
          entityType: 'User',
          entityId: 'u-1',
          metadata: JSON.stringify({ previousRole: 'STUDENT', newRole: 'INSTRUCTOR' }),
          createdAt: new Date(),
          actor: { id: 'admin-uuid-1', name: 'Chief Admin', email: 'admin@tgl.local', role: Role.ADMIN },
        },
      ];

      vi.mocked(prisma.auditLog.count).mockResolvedValue(1);
      vi.mocked(prisma.auditLog.findMany).mockResolvedValue(mockLogs as any);

      const res = await request(app)
        .get('/api/v1/admin/audit-logs?page=1&limit=20&action=USER_ROLE_UPDATED')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.items).toHaveLength(1);
      expect(res.body.data.items[0].action).toBe('USER_ROLE_UPDATED');
      expect(res.body.data.pagination.total).toBe(1);
    });

    it('should reject student and instructor access to audit logs with 403 Forbidden', async () => {
      const studentRes = await request(app)
        .get('/api/v1/admin/audit-logs')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(studentRes.status).toBe(403);
      expect(studentRes.body.success).toBe(false);

      const instructorRes = await request(app)
        .get('/api/v1/admin/audit-logs')
        .set('Authorization', `Bearer ${instructorToken}`);

      expect(instructorRes.status).toBe(403);
      expect(instructorRes.body.success).toBe(false);
    });
  });
});
