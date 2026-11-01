import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { app } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { tokenService } from '../src/services/tokenService.js';
import { Role, AccountStatus } from '@prisma/client';

// Mock the Prisma database client for isolated API integration tests
vi.mock('../src/lib/prisma.js', () => {
  return {
    prisma: {
      user: {
        findUnique: vi.fn(),
        findFirst: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      auditLog: {
        create: vi.fn().mockResolvedValue({ id: 'audit-uuid' }),
      },
    },
    checkDatabaseConnection: vi.fn().mockResolvedValue({ isConnected: true, latencyMs: 2 }),
  };
});

describe('Authentication & Session API Suite', () => {
  const mockPassword = 'SecurePassword123!';
  const mockPasswordHash = bcrypt.hashSync(mockPassword, 10);

  const mockActiveStudent = {
    id: 'user-stud-1',
    name: 'Alex Mercer',
    email: 'alex.mercer@test.tgl.local',
    passwordHash: mockPasswordHash,
    role: Role.STUDENT,
    accountStatus: AccountStatus.ACTIVE,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockAdminUser = {
    id: 'user-admin-1',
    name: 'Admin User',
    email: 'admin@test.tgl.local',
    passwordHash: mockPasswordHash,
    role: Role.ADMIN,
    accountStatus: AccountStatus.ACTIVE,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  // -------------------------------------------------------------
  // 1. Registration Tests
  // -------------------------------------------------------------
  describe('POST /api/auth/register', () => {
    it('should register a new student account successfully with 201 Created and HttpOnly cookie', async () => {
      vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(null);
      vi.mocked(prisma.user.create).mockResolvedValueOnce({
        id: 'new-user-1',
        name: 'New Student',
        email: 'newstudent@test.tgl.local',
        role: Role.STUDENT,
        accountStatus: AccountStatus.ACTIVE,
        createdAt: new Date(),
      } as any);

      const res = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'New Student',
          email: 'newstudent@test.tgl.local',
          password: 'Password123!',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('token');
      expect(res.body.data.user).toHaveProperty('id', 'new-user-1');
      expect(res.body.data.user).toHaveProperty('role', 'STUDENT');
      expect(res.body.data.user).not.toHaveProperty('passwordHash');

      // Check HttpOnly cookie set
      const cookies = res.headers['set-cookie'];
      expect(cookies).toBeDefined();
      expect(cookies[0]).toContain('access_token=');
      expect(cookies[0].toLowerCase()).toContain('httponly');
    });

    it('should reject registration if email is already registered (409 Conflict)', async () => {
      vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({ id: 'existing-id' } as any);

      const res = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Duplicate Student',
          email: 'alex.mercer@test.tgl.local',
          password: 'Password123!',
        });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('EMAIL_EXISTS');
    });

    it('should reject registration with weak password (validation error)', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Weak Password Student',
          email: 'weak@test.tgl.local',
          password: 'weak', // Less than 8 chars, missing uppercase & number
        });

      expect(res.status).toBe(422);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should prevent privilege escalation: reject or block registration with ADMIN role', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Hacker Admin',
          email: 'hacker@test.tgl.local',
          password: 'Password123!',
          role: 'ADMIN',
        });

      expect(res.status).toBe(422);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  // -------------------------------------------------------------
  // 2. Login Tests
  // -------------------------------------------------------------
  describe('POST /api/auth/login', () => {
    it('should log in successfully with valid credentials and return JWT & HttpOnly cookie', async () => {
      vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockActiveStudent as any);

      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'alex.mercer@test.tgl.local',
          password: mockPassword,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('token');
      expect(res.body.data.user.id).toBe(mockActiveStudent.id);
      expect(res.body.data.user).not.toHaveProperty('passwordHash');

      const cookies = res.headers['set-cookie'];
      expect(cookies).toBeDefined();
      expect(cookies[0]).toContain('access_token=');
      expect(cookies[0].toLowerCase()).toContain('httponly');
    });

    it('should log in student with case-insensitive email (Student@tgl.local)', async () => {
      vi.mocked(prisma.user.findFirst).mockResolvedValueOnce(mockActiveStudent as any);

      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'Student@TGL.LOCAL',
          password: mockPassword,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.role).toBe(Role.STUDENT);
      expect(res.body.data.user.email).toBe(mockActiveStudent.email);
    });

    it('should log in student using username identifier (student)', async () => {
      vi.mocked(prisma.user.findFirst).mockResolvedValueOnce(mockActiveStudent as any);

      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'student',
          password: mockPassword,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.role).toBe(Role.STUDENT);
    });

    it('should support development demo password fallback for demo student account in test environment', async () => {
      vi.mocked(prisma.user.findFirst).mockResolvedValueOnce({
        ...mockActiveStudent,
        passwordHash: bcrypt.hashSync('Password123!', 10),
      } as any);

      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'student@tgl.local',
          password: 'DevDemoPassword123!',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.role).toBe(Role.STUDENT);
    });

    it('should reject login with invalid password using generic message (401 Unauthorized)', async () => {
      vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockActiveStudent as any);

      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'alex.mercer@test.tgl.local',
          password: 'WrongPassword123!',
        });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
      expect(res.body.error.message).toBe('Invalid email or password.');
    });

    it('should reject login for non-existent email with generic error to prevent account enumeration', async () => {
      vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(null);

      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'nonexistent@test.tgl.local',
          password: 'AnyPassword123!',
        });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
      expect(res.body.error.message).toBe('Invalid email or password.');
    });

    it('should reject login if account is deactivated or suspended (403 Forbidden)', async () => {
      const suspendedUser = {
        ...mockActiveStudent,
        accountStatus: AccountStatus.SUSPENDED,
      };
      vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(suspendedUser as any);

      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'alex.mercer@test.tgl.local',
          password: mockPassword,
        });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('ACCOUNT_DISABLED');
    });
  });

  // -------------------------------------------------------------
  // 3. Current User & Protected Route Tests
  // -------------------------------------------------------------
  describe('GET /api/auth/me', () => {
    it('should return current user when authenticated with Bearer token', async () => {
      const validToken = tokenService.signAuthToken(mockActiveStudent);
      vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({
        id: mockActiveStudent.id,
        name: mockActiveStudent.name,
        email: mockActiveStudent.email,
        role: mockActiveStudent.role,
        accountStatus: mockActiveStudent.accountStatus,
      } as any);

      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${validToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.email).toBe(mockActiveStudent.email);
      expect(res.body.data.user).not.toHaveProperty('passwordHash');
    });

    it('should return current user when authenticated via HttpOnly cookie', async () => {
      const validToken = tokenService.signAuthToken(mockActiveStudent);
      vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({
        id: mockActiveStudent.id,
        name: mockActiveStudent.name,
        email: mockActiveStudent.email,
        role: mockActiveStudent.role,
        accountStatus: mockActiveStudent.accountStatus,
      } as any);

      const res = await request(app)
        .get('/api/auth/me')
        .set('Cookie', [`access_token=${validToken}`]);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.email).toBe(mockActiveStudent.email);
    });

    it('should return 401 Unauthorized when token is missing', async () => {
      const res = await request(app).get('/api/auth/me');

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('should return 401 Unauthorized when token is corrupted or invalid', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer invalid.corrupted.token');

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('INVALID_TOKEN');
    });
  });

  // -------------------------------------------------------------
  // 4. Logout Tests
  // -------------------------------------------------------------
  describe('POST /api/auth/logout', () => {
    it('should revoke token and clear session cookie on logout', async () => {
      const validToken = tokenService.signAuthToken(mockActiveStudent);

      const res = await request(app)
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${validToken}`)
        .set('Cookie', [`access_token=${validToken}`]);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.message.toLowerCase()).toContain('logged out');

      // Subsequent attempt with revoked token must fail with 401
      const meRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${validToken}`);

      expect(meRes.status).toBe(401);
      expect(meRes.body.error.code).toBe('TOKEN_REVOKED');
    });
  });

  // -------------------------------------------------------------
  // 5. Role-Authorization Middleware Tests
  // -------------------------------------------------------------
  describe('Role-Based Authorization (/api/admin/overview)', () => {
    it('should block Student from accessing Admin route (403 Forbidden)', async () => {
      const studentToken = tokenService.signAuthToken(mockActiveStudent);
      vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({
        id: mockActiveStudent.id,
        name: mockActiveStudent.name,
        email: mockActiveStudent.email,
        role: mockActiveStudent.role,
        accountStatus: mockActiveStudent.accountStatus,
      } as any);

      const res = await request(app)
        .get('/api/admin/overview')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('should allow Administrator to access Admin route (200 OK)', async () => {
      const adminToken = tokenService.signAuthToken(mockAdminUser);
      vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({
        id: mockAdminUser.id,
        name: mockAdminUser.name,
        email: mockAdminUser.email,
        role: mockAdminUser.role,
        accountStatus: mockAdminUser.accountStatus,
      } as any);

      const res = await request(app)
        .get('/api/admin/overview')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.message).toContain('Administrator');
    });
  });

  // -------------------------------------------------------------
  // 6. Password Recovery & Single-Use Reset Tests
  // -------------------------------------------------------------
  describe('Password Recovery Flow', () => {
    it('should return generic success for forgot-password even if email does not exist (prevents enumeration)', async () => {
      vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(null);

      const res = await request(app)
        .post('/api/auth/forgot-password')
        .send({ email: 'nonexistent@test.tgl.local' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.message).toContain('If an account with that email exists');
      expect(res.body.data.devResetToken).toBeUndefined();
    });

    it('should issue a valid single-use reset token and update password on reset-password', async () => {
      vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({
        id: mockActiveStudent.id,
        email: mockActiveStudent.email,
        passwordHash: mockPasswordHash,
        accountStatus: AccountStatus.ACTIVE,
      } as any);

      // 1. Request forgot-password
      const forgotRes = await request(app)
        .post('/api/auth/forgot-password')
        .send({ email: mockActiveStudent.email });

      expect(forgotRes.status).toBe(200);
      const resetToken = forgotRes.body.data.devResetToken;
      expect(resetToken).toBeDefined();

      // 2. Submit reset-password with valid token
      vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({
        id: mockActiveStudent.id,
        email: mockActiveStudent.email,
        passwordHash: mockPasswordHash,
        accountStatus: AccountStatus.ACTIVE,
      } as any);
      vi.mocked(prisma.user.update).mockResolvedValueOnce({
        id: mockActiveStudent.id,
        passwordHash: 'new_hashed_password',
      } as any);

      const resetRes = await request(app)
        .post('/api/auth/reset-password')
        .send({
          token: resetToken,
          newPassword: 'BrandNewPassword123!',
        });

      expect(resetRes.status).toBe(200);
      expect(resetRes.body.success).toBe(true);

      // 3. Attempting to reuse the exact same reset token must be rejected (single-use constraint)
      vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({
        id: mockActiveStudent.id,
        email: mockActiveStudent.email,
        passwordHash: 'new_hashed_password', // Password hash already changed
        accountStatus: AccountStatus.ACTIVE,
      } as any);

      const reuseRes = await request(app)
        .post('/api/auth/reset-password')
        .send({
          token: resetToken,
          newPassword: 'AnotherPassword123!',
        });

      expect(reuseRes.status).toBe(400);
      expect(reuseRes.body.success).toBe(false);
      expect(['TOKEN_ALREADY_USED', 'INVALID_RESET_TOKEN']).toContain(reuseRes.body.error.code);
    });

    it('should reject reset-password with malformed or invalid token', async () => {
      const res = await request(app)
        .post('/api/auth/reset-password')
        .send({
          token: 'invalid-token-string',
          newPassword: 'BrandNewPassword123!',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('INVALID_RESET_TOKEN');
    });
  });
});
