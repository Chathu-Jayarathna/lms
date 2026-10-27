import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { tokenService } from '../src/services/tokenService.js';
import { notificationService } from '../src/services/notificationService.js';
import { emailService } from '../src/services/emailService.js';
import { Role, AccountStatus, NotificationType, EnrollmentStatus } from '@prisma/client';

vi.mock('../src/lib/prisma.js', () => {
  return {
    prisma: {
      user: {
        findUnique: vi.fn(),
        update: vi.fn(),
        count: vi.fn(),
      },
      course: {
        findUnique: vi.fn(),
      },
      enrollment: {
        findUnique: vi.fn(),
        findMany: vi.fn(),
      },
      quiz: {
        findUnique: vi.fn(),
        update: vi.fn(),
      },
      notification: {
        findMany: vi.fn(),
        findFirst: vi.fn(),
        count: vi.fn(),
        create: vi.fn(),
        createMany: vi.fn(),
        update: vi.fn(),
        updateMany: vi.fn(),
        delete: vi.fn(),
      },
      auditLog: {
        create: vi.fn(),
      },
    },
  };
});

describe('Notification Integration & API Service', () => {
  const studentUser = {
    id: 'student-uuid-1',
    name: 'Jane Doe',
    email: 'jane@example.com',
    role: Role.STUDENT,
    accountStatus: AccountStatus.ACTIVE,
  };

  const instructorUser = {
    id: 'instructor-uuid-1',
    name: 'Prof. John Smith',
    email: 'john@example.com',
    role: Role.INSTRUCTOR,
    accountStatus: AccountStatus.ACTIVE,
  };

  const adminUser = {
    id: 'admin-uuid-1',
    name: 'Admin User',
    email: 'admin@example.com',
    role: Role.ADMIN,
    accountStatus: AccountStatus.ACTIVE,
  };

  let studentToken: string;
  let instructorToken: string;
  let adminToken: string;

  beforeEach(() => {
    vi.clearAllMocks();
    emailService.clearSentEmails();
    studentToken = tokenService.signAuthToken(studentUser);
    instructorToken = tokenService.signAuthToken(instructorUser);
    adminToken = tokenService.signAuthToken(adminUser);

    (prisma.user.findUnique as any).mockImplementation(({ where }: any) => {
      if (where.id === studentUser.id) return Promise.resolve(studentUser);
      if (where.id === instructorUser.id) return Promise.resolve(instructorUser);
      if (where.id === adminUser.id) return Promise.resolve(adminUser);
      return Promise.resolve(null);
    });
  });

  describe('GET /api/v1/notifications', () => {
    it('should return notifications list and unread count for authenticated user', async () => {
      const mockNotifications = [
        {
          id: 'notif-1',
          recipientId: studentUser.id,
          type: NotificationType.COURSE,
          title: 'Enrollment Confirmed: Cloud Architecture',
          content: 'You have successfully enrolled.',
          isRead: false,
          createdAt: new Date(),
        },
        {
          id: 'notif-2',
          recipientId: studentUser.id,
          type: NotificationType.QUIZ,
          title: 'Assessment Results: Week 1 Quiz',
          content: 'You scored 90%.',
          isRead: true,
          createdAt: new Date(),
        },
      ];

      (prisma.notification.findMany as any).mockResolvedValue(mockNotifications);
      (prisma.notification.count as any)
        .mockResolvedValueOnce(2) // total matching
        .mockResolvedValueOnce(1); // unreadCount

      const res = await request(app)
        .get('/api/v1/notifications')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.notifications).toHaveLength(2);
      expect(res.body.data.unreadCount).toBe(1);
      expect(res.body.data.total).toBe(2);
    });

    it('should support legacy student route /api/v1/student/notifications', async () => {
      (prisma.notification.findMany as any).mockResolvedValue([]);
      (prisma.notification.count as any).mockResolvedValue(0);

      const res = await request(app)
        .get('/api/v1/student/notifications')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.notifications).toEqual([]);
    });

    it('should filter unread notifications when status=UNREAD is passed', async () => {
      (prisma.notification.findMany as any).mockResolvedValue([]);
      (prisma.notification.count as any).mockResolvedValue(0);

      const res = await request(app)
        .get('/api/v1/notifications?status=UNREAD')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(res.status).toBe(200);
      expect(prisma.notification.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            recipientId: studentUser.id,
            isRead: false,
          }),
        })
      );
    });

    it('should reject unauthenticated requests with 401', async () => {
      const res = await request(app).get('/api/v1/notifications');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });
  });

  describe('PATCH /api/v1/notifications/:id/read', () => {
    it('should mark a notification as read', async () => {
      const targetNotif = {
        id: 'notif-1',
        recipientId: studentUser.id,
        isRead: false,
      };

      (prisma.notification.findFirst as any).mockResolvedValue(targetNotif);
      (prisma.notification.update as any).mockResolvedValue({
        ...targetNotif,
        isRead: true,
      });

      const res = await request(app)
        .patch('/api/v1/notifications/notif-1/read')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(prisma.notification.update).toHaveBeenCalledWith({
        where: { id: 'notif-1' },
        data: { isRead: true },
      });
    });

    it('should return 404 if notification belongs to another user or does not exist', async () => {
      (prisma.notification.findFirst as any).mockResolvedValue(null);

      const res = await request(app)
        .patch('/api/v1/notifications/foreign-notif/read')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });
  });

  describe('POST /api/v1/notifications/read-all', () => {
    it('should mark all unread notifications as read for current user', async () => {
      (prisma.notification.updateMany as any).mockResolvedValue({ count: 5 });

      const res = await request(app)
        .post('/api/v1/notifications/read-all')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(prisma.notification.updateMany).toHaveBeenCalledWith({
        where: { recipientId: studentUser.id, isRead: false },
        data: { isRead: true },
      });
    });
  });

  describe('DELETE /api/v1/notifications/:id', () => {
    it('should delete a notification belonging to current user', async () => {
      (prisma.notification.findFirst as any).mockResolvedValue({
        id: 'notif-1',
        recipientId: studentUser.id,
      });
      (prisma.notification.delete as any).mockResolvedValue({ id: 'notif-1' });

      const res = await request(app)
        .delete('/api/v1/notifications/notif-1')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(prisma.notification.delete).toHaveBeenCalledWith({
        where: { id: 'notif-1' },
      });
    });
  });

  describe('Notification Deduplication Engine', () => {
    it('should prevent creating duplicate notifications within the deduplication window', async () => {
      const existingNotif = {
        id: 'existing-notif',
        recipientId: studentUser.id,
        type: NotificationType.COURSE,
        title: 'Enrollment Confirmed: Cloud Security',
        content: 'Original content',
        createdAt: new Date(),
      };

      (prisma.notification.findFirst as any).mockResolvedValue(existingNotif);

      const result = await notificationService.createNotification({
        recipientId: studentUser.id,
        type: NotificationType.COURSE,
        title: 'Enrollment Confirmed: Cloud Security',
        content: 'Retried enrollment attempt content',
        deduplicationWindowMinutes: 60,
      });

      expect(result).toEqual(existingNotif);
      expect(prisma.notification.create).not.toHaveBeenCalled();
    });

    it('should create notification if no duplicate exists within window', async () => {
      (prisma.notification.findFirst as any).mockResolvedValue(null);
      const newNotif = {
        id: 'new-notif-1',
        recipientId: studentUser.id,
        type: NotificationType.QUIZ,
        title: 'Assessment Results: Week 2 Quiz',
        content: 'You scored 85%.',
        isRead: false,
        createdAt: new Date(),
      };
      (prisma.notification.create as any).mockResolvedValue(newNotif);

      const result = await notificationService.createNotification({
        recipientId: studentUser.id,
        type: NotificationType.QUIZ,
        title: 'Assessment Results: Week 2 Quiz',
        content: 'You scored 85%.',
      });

      expect(result).toEqual(newNotif);
      expect(prisma.notification.create).toHaveBeenCalled();
    });
  });

  describe('Course Announcements & Broadcast', () => {
    it('should broadcast announcement to all active enrollees and dispatch emails', async () => {
      const mockCourse = {
        id: 'course-101',
        title: 'Full Stack Development',
        instructorId: instructorUser.id,
      };

      const mockEnrollments = [
        {
          userId: 'student-1',
          user: { id: 'student-1', name: 'Student 1', email: 's1@example.com' },
        },
        {
          userId: 'student-2',
          user: { id: 'student-2', name: 'Student 2', email: 's2@example.com' },
        },
        {
          userId: 'student-3',
          user: { id: 'student-3', name: 'Student 3', email: 's3@example.com' },
        },
      ];

      (prisma.course.findUnique as any).mockResolvedValue(mockCourse);
      (prisma.enrollment.findMany as any).mockResolvedValue(mockEnrollments);
      (prisma.notification.createMany as any).mockResolvedValue({ count: 3 });

      const res = await request(app)
        .post('/api/v1/courses/course-101/announcements')
        .set('Authorization', `Bearer ${instructorToken}`)
        .send({
          title: 'Class Postponed',
          content: 'Tomorrow session is rescheduled to Thursday 10 AM.',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.recipientsNotified).toBe(3);
      expect(prisma.notification.createMany).toHaveBeenCalledWith({
        data: expect.arrayContaining([
          expect.objectContaining({
            recipientId: 'student-1',
            type: NotificationType.ANNOUNCEMENT,
            title: 'Announcement: Class Postponed',
          }),
        ]),
      });

      // Assert multi-channel email delivery
      const sentEmails = emailService.getSentEmails();
      expect(sentEmails).toHaveLength(3);
      expect(sentEmails[0].recipient).toBe('s1@example.com');
      expect(sentEmails[0].subject).toContain('Full Stack Development');
      expect(sentEmails[0].subject).toContain('Class Postponed');
    });

    it('should reject announcement if non-assigned instructor attempts posting', async () => {
      (prisma.course.findUnique as any).mockResolvedValue({
        id: 'course-101',
        title: 'Full Stack Development',
        instructorId: 'another-instructor',
      });

      const res = await request(app)
        .post('/api/v1/courses/course-101/announcements')
        .set('Authorization', `Bearer ${instructorToken}`)
        .send({
          title: 'Unauthorized announcement',
          content: 'Test content',
        });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });
  });

  describe('GET /api/v1/courses/:id/announcements', () => {
    it('should allow enrolled student to list course announcements', async () => {
      (prisma.course.findUnique as any).mockResolvedValue({
        id: 'course-101',
        title: 'Full Stack Development',
        instructorId: instructorUser.id,
      });

      (prisma.enrollment.findUnique as any).mockResolvedValue({
        userId: studentUser.id,
        courseId: 'course-101',
        status: EnrollmentStatus.ACTIVE,
      });

      const mockItems = [
        {
          id: 'notif-a1',
          recipientId: studentUser.id,
          type: NotificationType.ANNOUNCEMENT,
          title: 'Announcement: Welcome',
          content: '[Full Stack Development] Welcome to the course!',
          createdAt: new Date(),
        },
      ];

      (prisma.notification.count as any).mockResolvedValue(1);
      (prisma.notification.findMany as any).mockResolvedValue(mockItems);

      const res = await request(app)
        .get('/api/v1/courses/course-101/announcements')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.announcements).toHaveLength(1);
      expect(res.body.data.courseTitle).toBe('Full Stack Development');
    });

    it('should forbid student who is not actively enrolled from reading announcements', async () => {
      (prisma.course.findUnique as any).mockResolvedValue({
        id: 'course-101',
        title: 'Full Stack Development',
        instructorId: instructorUser.id,
      });

      (prisma.enrollment.findUnique as any).mockResolvedValue(null);

      const res = await request(app)
        .get('/api/v1/courses/course-101/announcements')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.message).toContain('Active enrollment required');
    });

    it('should allow assigned instructor to list course announcements', async () => {
      (prisma.course.findUnique as any).mockResolvedValue({
        id: 'course-101',
        title: 'Full Stack Development',
        instructorId: instructorUser.id,
      });

      (prisma.notification.count as any).mockResolvedValue(0);
      (prisma.notification.findMany as any).mockResolvedValue([]);

      const res = await request(app)
        .get('/api/v1/courses/course-101/announcements')
        .set('Authorization', `Bearer ${instructorToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.announcements).toEqual([]);
    });

    it('should forbid unassigned instructor from reading course announcements', async () => {
      (prisma.course.findUnique as any).mockResolvedValue({
        id: 'course-101',
        title: 'Full Stack Development',
        instructorId: 'different-instructor',
      });

      const res = await request(app)
        .get('/api/v1/courses/course-101/announcements')
        .set('Authorization', `Bearer ${instructorToken}`);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it('should allow platform admin to list announcements for any course', async () => {
      (prisma.course.findUnique as any).mockResolvedValue({
        id: 'course-101',
        title: 'Full Stack Development',
        instructorId: instructorUser.id,
      });

      (prisma.notification.count as any).mockResolvedValue(0);
      (prisma.notification.findMany as any).mockResolvedValue([]);

      const res = await request(app)
        .get('/api/v1/courses/course-101/announcements')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('should return 404 if course does not exist', async () => {
      (prisma.course.findUnique as any).mockResolvedValue(null);

      const res = await request(app)
        .get('/api/v1/courses/non-existent-course/announcements')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });
  });

  describe('Email Delivery Service & Security Foundations', () => {
    it('should sanitize and escape untrusted user content in email templates to prevent XSS', async () => {
      const maliciousName = '<script>alert("xss")</script> Jane';
      const maliciousCourse = '<img src=x onerror=alert(1)> Cloud Engineering';

      const record = await emailService.sendEnrollmentConfirmationEmail({
        to: 'target@example.com',
        name: maliciousName,
        courseTitle: maliciousCourse,
      });

      expect(record.status).toBe('ACCEPTED');
      const lastEmail = emailService.getLastSentEmail();
      expect(lastEmail).not.toBeNull();
      // Ensure raw scripts/injections are escaped
      expect(lastEmail!.html).not.toContain('<script>');
      expect(lastEmail!.html).toContain('&lt;script&gt;');
      expect(lastEmail!.html).not.toContain('<img src=x');
      expect(lastEmail!.html).toContain('&lt;img src=x');
    });

    it('should enforce idempotency and avoid duplicate email dispatch when repeated', async () => {
      const options = {
        to: 'idempotent@example.com',
        subject: 'Idempotency Test',
        html: '<p>Test</p>',
        text: 'Test',
        template: 'CUSTOM_TEST',
        idempotencyKey: 'test-idem-key-12345',
      };

      const record1 = await emailService.sendEmail(options);
      expect(record1.status).toBe('ACCEPTED');
      expect(emailService.getSentEmails()).toHaveLength(1);

      // Repeat with same idempotencyKey
      const record2 = await emailService.sendEmail(options);
      expect(record2.id).toBe(record1.id);
      expect(emailService.getSentEmails()).toHaveLength(1); // Not duplicated
    });

    it('should track and report delivery telemetry via getStatus', async () => {
      await emailService.sendPasswordResetEmail({
        to: 'user@example.com',
        name: 'User',
        resetToken: 'reset-token-abc-123',
      });

      const status = emailService.getStatus();
      expect(status).toHaveProperty('provider');
      expect(typeof status.isConfigured).toBe('boolean');
      expect(status.totalDispatched).toBeGreaterThanOrEqual(1);
      expect(status.totalFailed).toBe(0);
    });

    it('should format assessment graded email correctly with feedback and scores', async () => {
      await emailService.sendAssessmentResultEmail({
        to: 'student@example.com',
        name: 'Jane Doe',
        quizTitle: 'Advanced TypeScript Assessment',
        attemptNumber: 1,
        score: 95,
        maxScore: 100,
        percentage: 95,
        isPassed: true,
        feedback: 'Excellent work on type narrowing.',
      });

      const lastEmail = emailService.getLastSentEmail();
      expect(lastEmail).not.toBeNull();
      expect(lastEmail!.recipient).toBe('student@example.com');
      expect(lastEmail!.subject).toContain('Advanced TypeScript Assessment');
      expect(lastEmail!.html).toContain('95%');
      expect(lastEmail!.html).toContain('PASSED');
      expect(lastEmail!.html).toContain('Excellent work on type narrowing.');
      expect(lastEmail!.text).toContain('Score: 95/100 (95%)');
    });

    it('should format account status email correctly with reason', async () => {
      await emailService.sendAccountStatusEmail({
        to: 'suspended@example.com',
        name: 'Suspended User',
        status: 'SUSPENDED',
        reason: 'Policy violation during quiz submission.',
      });

      const lastEmail = emailService.getLastSentEmail();
      expect(lastEmail).not.toBeNull();
      expect(lastEmail!.recipient).toBe('suspended@example.com');
      expect(lastEmail!.subject).toContain('SUSPENDED');
      expect(lastEmail!.html).toContain('Policy violation during quiz submission.');
      expect(lastEmail!.text).toContain('Reason: Policy violation during quiz submission.');
    });
  });

  describe('GET /api/v1/notifications/email-status', () => {
    it('should return email telemetry metadata for authenticated user', async () => {
      const res = await request(app)
        .get('/api/v1/notifications/email-status')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('provider');
      expect(res.body.data).toHaveProperty('isConfigured');
      expect(res.body.data).toHaveProperty('totalDispatched');
    });

    it('should reject unauthenticated request with 401', async () => {
      const res = await request(app).get('/api/v1/notifications/email-status');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });
  });

  describe('Domain Event Notifications & Communications Integration', () => {
    it('should dispatch password reset email on forgot-password request', async () => {
      (prisma.user.findUnique as any).mockImplementation(({ where }: any) => {
        if (where.email === 'jane@example.com') {
          return Promise.resolve({
            id: studentUser.id,
            name: studentUser.name,
            email: studentUser.email,
            passwordHash: '$2b$10$abcdefghijklmnopqrstuvwxyz1234567890',
            accountStatus: AccountStatus.ACTIVE,
          });
        }
        return Promise.resolve(null);
      });

      const res = await request(app)
        .post('/api/auth/forgot-password')
        .send({ email: 'jane@example.com' });

      expect(res.status).toBe(200);
      const sentEmails = emailService.getSentEmails();
      expect(sentEmails).toHaveLength(1);
      expect(sentEmails[0].recipient).toBe('jane@example.com');
      expect(sentEmails[0].subject).toContain('Password Reset Request');
    });

    it('should dispatch in-app notification and email on admin user status update', async () => {
      const targetUser = {
        id: 'target-student-1',
        name: 'Target Student',
        email: 'target@example.com',
        role: Role.STUDENT,
        accountStatus: AccountStatus.ACTIVE,
      };

      (prisma.user.findUnique as any).mockImplementation(({ where }: any) => {
        if (where.id === adminUser.id) return Promise.resolve(adminUser);
        if (where.id === targetUser.id) return Promise.resolve(targetUser);
        return Promise.resolve(null);
      });

      (prisma.user.update as any).mockResolvedValue({
        ...targetUser,
        accountStatus: AccountStatus.SUSPENDED,
      });

      const res = await request(app)
        .patch(`/api/v1/admin/users/${targetUser.id}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          status: AccountStatus.SUSPENDED,
          reason: 'Academic integrity investigation.',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      // Verify in-app notification creation
      expect(prisma.notification.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            recipientId: targetUser.id,
            type: NotificationType.SYSTEM,
            title: 'Account Status Updated: SUSPENDED',
          }),
        })
      );

      // Verify email dispatch
      const sentEmails = emailService.getSentEmails();
      expect(sentEmails.some((e) => e.recipient === 'target@example.com')).toBe(true);
      const statusEmail = sentEmails.find((e) => e.recipient === 'target@example.com');
      expect(statusEmail!.subject).toContain('SUSPENDED');
      expect(statusEmail!.html).toContain('Academic integrity investigation.');
    });

    it('should dispatch in-app notification on admin user role update', async () => {
      const targetUser = {
        id: 'target-instructor-1',
        name: 'Target User',
        email: 'target_inst@example.com',
        role: Role.STUDENT,
        accountStatus: AccountStatus.ACTIVE,
      };

      (prisma.user.findUnique as any).mockImplementation(({ where }: any) => {
        if (where.id === adminUser.id) return Promise.resolve(adminUser);
        if (where.id === targetUser.id) return Promise.resolve(targetUser);
        return Promise.resolve(null);
      });

      (prisma.user.update as any).mockResolvedValue({
        ...targetUser,
        role: Role.INSTRUCTOR,
      });

      const res = await request(app)
        .patch(`/api/v1/admin/users/${targetUser.id}/role`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          role: Role.INSTRUCTOR,
          reason: 'Promoted to course instructor.',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      expect(prisma.notification.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            recipientId: targetUser.id,
            type: NotificationType.SYSTEM,
            title: 'Account Role Updated: INSTRUCTOR',
          }),
        })
      );
    });

    it('should broadcast course announcement when an instructor publishes a quiz', async () => {
      const mockQuiz = {
        id: 'quiz-pub-1',
        title: 'Midterm Skills Assessment',
        courseId: 'course-101',
        questions: [{ id: 'q1', ordering: 1 }],
        course: {
          id: 'course-101',
          title: 'Full Stack Development',
          instructorId: instructorUser.id,
        },
      };

      (prisma.quiz.findUnique as any).mockResolvedValue(mockQuiz);
      (prisma.quiz.update as any).mockResolvedValue({
        ...mockQuiz,
        isPublished: true,
      });
      (prisma.course.findUnique as any).mockResolvedValue(mockQuiz.course);
      (prisma.enrollment.findMany as any).mockResolvedValue([
        {
          userId: studentUser.id,
          user: { id: studentUser.id, name: studentUser.name, email: studentUser.email },
        },
      ]);
      (prisma.notification.createMany as any).mockResolvedValue({ count: 1 });

      const res = await request(app)
        .post('/api/v1/quizzes/quiz-pub-1/publish')
        .set('Authorization', `Bearer ${instructorToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      // Verify notification broadcast
      expect(prisma.notification.createMany).toHaveBeenCalledWith({
        data: expect.arrayContaining([
          expect.objectContaining({
            recipientId: studentUser.id,
            type: NotificationType.ANNOUNCEMENT,
            title: 'Announcement: New Assessment Available: Midterm Skills Assessment',
          }),
        ]),
      });

      // Verify email broadcast
      const sentEmails = emailService.getSentEmails();
      expect(sentEmails.some((e) => e.recipient === studentUser.email)).toBe(true);
    });
  });
});

