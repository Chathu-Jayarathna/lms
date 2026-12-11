import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { prisma, checkDatabaseConnection } from '../lib/prisma.js';
import { passwordService } from '../services/passwordService.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';
import { env } from '../config/env.js';
import {
  Role,
  AccountStatus,
  NotificationType,
  TrainerApprovalStatus,
  EnrollmentStatus,
  CohortMemberStatus,
} from '@prisma/client';
import { notificationService } from '../services/notificationService.js';
import { emailService } from '../services/emailService.js';
import { aiService } from '../services/aiService.js';
import {
  adminUserFilterSchema,
  adminCreateUserSchema,
  adminUpdateStatusSchema,
  adminUpdateRoleSchema,
  adminTrainerApprovalSchema,
  adminAssignDepartmentSchema,
  adminBulkUserActionSchema,
  adminUpdateEnrollmentStatusSchema,
  adminResetPasswordSchema,
  adminRenameCourseCategorySchema,
} from '../validations/adminUserValidation.js';

export const adminUserController = {
  // -------------------------------------------------------------
  // 1. Paginated User Directory with Search & Filtering
  // -------------------------------------------------------------

  async getUsers(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = adminUserFilterSchema.parse(req.query);
      const {
        page,
        limit,
        search,
        role,
        status,
        trainerApprovalStatus,
        departmentId,
        organizationId,
        cohortId,
        sortBy,
        sortOrder,
      } = query;

      const whereClause: any = {};

      if (role) {
        whereClause.role = role;
      }

      if (status) {
        whereClause.accountStatus = status;
      }

      if (trainerApprovalStatus) {
        whereClause.trainerApprovalStatus = trainerApprovalStatus;
      }

      if (departmentId) {
        whereClause.departmentId = departmentId;
      }

      if (organizationId) {
        whereClause.organizationId = organizationId;
      }

      if (cohortId) {
        whereClause.cohortMemberships = {
          some: { cohortId },
        };
      }

      if (search) {
        whereClause.OR = [
          { name: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } },
        ];
      }

      // Aggregate counts for summary tiles
      const [
        totalCount,
        studentsCount,
        instructorsCount,
        adminsCount,
        activeCount,
        suspendedCount,
        inactiveCount,
        pendingTrainersCount,
      ] = await Promise.all([
        prisma.user.count({ where: whereClause }),
        prisma.user.count({ where: { ...whereClause, role: Role.STUDENT } }),
        prisma.user.count({ where: { ...whereClause, role: Role.INSTRUCTOR } }),
        prisma.user.count({ where: { ...whereClause, role: Role.ADMIN } }),
        prisma.user.count({ where: { ...whereClause, accountStatus: AccountStatus.ACTIVE } }),
        prisma.user.count({ where: { ...whereClause, accountStatus: AccountStatus.SUSPENDED } }),
        prisma.user.count({ where: { ...whereClause, accountStatus: AccountStatus.INACTIVE } }),
        prisma.user.count({
          where: {
            ...whereClause,
            trainerApprovalStatus: TrainerApprovalStatus.PENDING,
          },
        }),
      ]);

      const users = await prisma.user.findMany({
        where: whereClause,
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          accountStatus: true,
          trainerApprovalStatus: true,
          trainerApprovedAt: true,
          organizationId: true,
          departmentId: true,
          department: {
            select: { id: true, name: true, code: true },
          },
          cohortMemberships: {
            select: {
              id: true,
              status: true,
              cohort: {
                select: { id: true, name: true, code: true, cohortType: true },
              },
            },
            take: 5,
          },
          lastLoginAt: true,
          createdAt: true,
          updatedAt: true,
          _count: {
            select: {
              enrollments: true,
              authoredCourses: true,
              quizAttempts: true,
              cohortMemberships: true,
              programmeAssignments: true,
            },
          },
        },
        orderBy: { [sortBy]: sortOrder },
        skip: (page - 1) * limit,
        take: limit,
      });

      ApiResponse.success(res, {
        summary: {
          totalCount,
          studentsCount,
          instructorsCount,
          adminsCount,
          activeCount,
          suspendedCount,
          inactiveCount,
          pendingTrainersCount,
        },
        pagination: {
          page,
          limit,
          total: totalCount,
          totalPages: Math.ceil(totalCount / limit) || 1,
        },
        items: users,
      });
    } catch (err) {
      next(err);
    }
  },

  // -------------------------------------------------------------
  // 2. Single User Details & History
  // -------------------------------------------------------------

  async getUserById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;

      const user = await prisma.user.findUnique({
        where: { id },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          accountStatus: true,
          trainerApprovalStatus: true,
          trainerApprovedAt: true,
          trainerApprovedById: true,
          trainerApprovalNote: true,
          organizationId: true,
          departmentId: true,
          organization: {
            select: { id: true, name: true, slug: true, code: true },
          },
          department: {
            select: { id: true, name: true, code: true },
          },
          cohortMemberships: {
            select: {
              id: true,
              status: true,
              joinedAt: true,
              notes: true,
              cohort: {
                select: {
                  id: true,
                  name: true,
                  code: true,
                  cohortType: true,
                  status: true,
                  programme: {
                    select: { id: true, title: true },
                  },
                },
              },
            },
            orderBy: { joinedAt: 'desc' },
            take: 20,
          },
          programmeAssignments: {
            select: {
              id: true,
              assignmentRole: true,
              assignedAt: true,
              programme: {
                select: { id: true, title: true, programmeType: true, status: true },
              },
            },
            orderBy: { assignedAt: 'desc' },
            take: 20,
          },
          lastLoginAt: true,
          createdAt: true,
          updatedAt: true,
          enrollments: {
            select: {
              id: true,
              status: true,
              enrolledAt: true,
              completedAt: true,
              course: {
                select: { id: true, title: true, publicationStatus: true },
              },
            },
            orderBy: { enrolledAt: 'desc' },
            take: 20,
          },
          authoredCourses: {
            select: {
              id: true,
              title: true,
              publicationStatus: true,
              createdAt: true,
              _count: { select: { enrollments: true, modules: true } },
            },
            orderBy: { createdAt: 'desc' },
            take: 10,
          },
          auditLogs: {
            select: {
              id: true,
              action: true,
              entityType: true,
              entityId: true,
              metadata: true,
              createdAt: true,
            },
            orderBy: { createdAt: 'desc' },
            take: 15,
          },
          _count: {
            select: {
              enrollments: true,
              authoredCourses: true,
              quizAttempts: true,
              notifications: true,
              cohortMemberships: true,
              programmeAssignments: true,
            },
          },
        },
      });

      if (!user) {
        throw ApiError.notFound(`User with ID ${id} not found.`);
      }

      // Include administrative audit events targeting this user as entityId alongside user-initiated logs
      let targetedAuditLogs: Array<{
        id: string;
        action: string;
        entityType: string;
        entityId: string;
        metadata: string | null;
        createdAt: Date;
        actor?: { id: string; name: string; email: string; role: Role } | null;
      }> = [];
      try {
        if (typeof prisma.auditLog?.findMany === 'function') {
          targetedAuditLogs = await prisma.auditLog.findMany({
            where: {
              OR: [
                { actorId: id },
                { entityType: 'User', entityId: id },
              ],
            },
            include: {
              actor: { select: { id: true, name: true, email: true, role: true } },
            },
            orderBy: { createdAt: 'desc' },
            take: 25,
          });
        }
      } catch {
        // Fallback safely to user.auditLogs when mocked
      }

      ApiResponse.success(res, {
        user: {
          ...user,
          activityHistory: targetedAuditLogs.length > 0 ? targetedAuditLogs : (user as any).auditLogs ?? [],
        },
      });
    } catch (err) {
      next(err);
    }
  },

  // -------------------------------------------------------------
  // 3. Administrator Direct User Creation
  // -------------------------------------------------------------

  async createUser(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const validatedData = adminCreateUserSchema.parse(req.body);
      const {
        name,
        email,
        password,
        role,
        accountStatus,
        trainerApprovalStatus,
        organizationId,
        departmentId,
      } = validatedData;
      const admin = req.user!;

      // Check email collision
      const existingUser = await prisma.user.findUnique({
        where: { email },
        select: { id: true },
      });

      if (existingUser) {
        throw ApiError.conflict('An account with this email address already exists.', 'EMAIL_EXISTS');
      }

      let resolvedOrganizationId = organizationId ?? undefined;
      if (departmentId) {
        const dept = await prisma.department.findUnique({
          where: { id: departmentId },
          select: { id: true, organizationId: true },
        });
        if (!dept) {
          throw ApiError.notFound(`Department with ID ${departmentId} not found.`);
        }
        resolvedOrganizationId = resolvedOrganizationId ?? dept.organizationId;
      }

      const resolvedTrainerStatus =
        trainerApprovalStatus ??
        (role === Role.INSTRUCTOR ? TrainerApprovalStatus.APPROVED : TrainerApprovalStatus.NONE);

      const passwordHash = await passwordService.hashPassword(password);

      const newUser = await prisma.user.create({
        data: {
          name,
          email,
          passwordHash,
          role,
          accountStatus,
          ...(resolvedTrainerStatus !== TrainerApprovalStatus.NONE && {
            trainerApprovalStatus: resolvedTrainerStatus,
            ...(resolvedTrainerStatus === TrainerApprovalStatus.APPROVED && {
              trainerApprovedAt: new Date(),
              trainerApprovedById: admin.id,
            }),
          }),
          ...(resolvedOrganizationId && { organizationId: resolvedOrganizationId }),
          ...(departmentId && { departmentId }),
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          accountStatus: true,
          trainerApprovalStatus: true,
          organizationId: true,
          departmentId: true,
          createdAt: true,
        },
      });

      // Security audit logging
      try {
        await prisma.auditLog.create({
          data: {
            actorId: admin.id,
            action: 'USER_CREATED_BY_ADMIN',
            entityType: 'User',
            entityId: newUser.id,
            metadata: JSON.stringify({
              role: newUser.role,
              email: newUser.email,
              accountStatus: newUser.accountStatus,
              trainerApprovalStatus: resolvedTrainerStatus,
              departmentId: departmentId ?? null,
            }),
          },
        });
      } catch {
        // Non-blocking audit error
      }

      ApiResponse.created(res, { user: newUser }, 'User account created successfully.');
    } catch (err) {
      next(err);
    }
  },

  // -------------------------------------------------------------
  // 4. Account Status Transition Management
  // -------------------------------------------------------------

  async updateUserStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const targetId = req.params.id as string;
      const { status, reason } = adminUpdateStatusSchema.parse(req.body);
      const admin = req.user!;

      const targetUser = await prisma.user.findUnique({
        where: { id: targetId },
        select: { id: true, name: true, email: true, role: true, accountStatus: true },
      });

      if (!targetUser) {
        throw ApiError.notFound(`User with ID ${targetId} not found.`);
      }

      // Guard: An administrator cannot suspend or deactivate their own active account
      if (admin.id === targetId && status !== AccountStatus.ACTIVE) {
        throw ApiError.badRequest(
          'Administrators cannot suspend or deactivate their own active account.',
          'SELF_DEACTIVATION_PREVENTED'
        );
      }

      // Guard: Cannot deactivate or suspend the last remaining active administrator account
      if (targetUser.role === Role.ADMIN && status !== AccountStatus.ACTIVE) {
        const activeAdminCount = await prisma.user.count({
          where: { role: Role.ADMIN, accountStatus: AccountStatus.ACTIVE },
        });
        if (activeAdminCount <= 1) {
          throw ApiError.badRequest(
            'Cannot deactivate or suspend the last remaining active administrator account.',
            'LAST_ADMIN_PROTECTED'
          );
        }
      }

      const updatedUser = await prisma.user.update({
        where: { id: targetId },
        data: { accountStatus: status },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          accountStatus: true,
          updatedAt: true,
        },
      });

      // Record administrative audit trail
      try {
        await prisma.auditLog.create({
          data: {
            actorId: admin.id,
            action: 'USER_STATUS_UPDATED',
            entityType: 'User',
            entityId: targetId,
            metadata: JSON.stringify({
              previousStatus: targetUser.accountStatus,
              newStatus: status,
              reason: reason ?? null,
            }),
          },
        });
      } catch {
        // Non-blocking audit error
      }

      // Notify target user of account status update
      try {
        await notificationService.createNotification({
          recipientId: targetId,
          type: NotificationType.SYSTEM,
          title: `Account Status Updated: ${status}`,
          content: `Your account status has been updated to ${status}.${reason ? ` Reason: ${reason}` : ''}`,
        });

        if (targetUser.email) {
          emailService
            .sendAccountStatusEmail({
              to: targetUser.email,
              name: targetUser.name,
              status,
              reason: reason ?? undefined,
            })
            .catch(() => {});
        }
      } catch {
        // Non-blocking
      }

      ApiResponse.success(res, { user: updatedUser }, `Account status successfully updated to ${status}.`);
    } catch (err) {
      next(err);
    }
  },

  // -------------------------------------------------------------
  // 5. Role Assignment & Escalation Prevention
  // -------------------------------------------------------------

  async updateUserRole(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const targetId = req.params.id as string;
      const { role } = adminUpdateRoleSchema.parse(req.body);
      const admin = req.user!;

      const targetUser = await prisma.user.findUnique({
        where: { id: targetId },
        select: { id: true, name: true, email: true, role: true, accountStatus: true },
      });

      if (!targetUser) {
        throw ApiError.notFound(`User with ID ${targetId} not found.`);
      }

      // Guard: An administrator cannot demote their own administrative role
      if (admin.id === targetId && role !== Role.ADMIN) {
        throw ApiError.badRequest(
          'Administrators cannot demote their own administrative role.',
          'SELF_DEMOTION_PREVENTED'
        );
      }

      // Guard: Cannot demote the last remaining active administrator account
      if (targetUser.role === Role.ADMIN && role !== Role.ADMIN && targetUser.accountStatus === AccountStatus.ACTIVE) {
        const activeAdminCount = await prisma.user.count({
          where: { role: Role.ADMIN, accountStatus: AccountStatus.ACTIVE },
        });
        if (activeAdminCount <= 1) {
          throw ApiError.badRequest(
            'Cannot demote the last remaining active administrator account.',
            'LAST_ADMIN_PROTECTED'
          );
        }
      }

      const updatedUser = await prisma.user.update({
        where: { id: targetId },
        data: {
          role,
          ...(role === Role.INSTRUCTOR && {
            trainerApprovalStatus: TrainerApprovalStatus.APPROVED,
            trainerApprovedAt: new Date(),
            trainerApprovedById: admin.id,
          }),
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          accountStatus: true,
          trainerApprovalStatus: true,
          updatedAt: true,
        },
      });

      // Record administrative audit trail
      try {
        await prisma.auditLog.create({
          data: {
            actorId: admin.id,
            action: 'USER_ROLE_UPDATED',
            entityType: 'User',
            entityId: targetId,
            metadata: JSON.stringify({
              previousRole: targetUser.role,
              newRole: role,
            }),
          },
        });
      } catch {
        // Non-blocking audit error
      }

      // Notify target user of role change
      try {
        await notificationService.createNotification({
          recipientId: targetId,
          type: NotificationType.SYSTEM,
          title: `Account Role Updated: ${role}`,
          content: `Your platform account role has been updated to ${role}.`,
        });
      } catch {
        // Non-blocking
      }

      ApiResponse.success(res, { user: updatedUser }, `User role successfully updated to ${role}.`);
    } catch (err) {
      next(err);
    }
  },

  // -------------------------------------------------------------
  // 5b. Trainer Approval Workflow (Approve / Reject / Pending)
  // -------------------------------------------------------------

  async updateTrainerApproval(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const targetId = req.params.id as string;
      const { status, note } = adminTrainerApprovalSchema.parse(req.body);
      const admin = req.user!;

      const targetUser = await prisma.user.findUnique({
        where: { id: targetId },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          accountStatus: true,
          trainerApprovalStatus: true,
        },
      });

      if (!targetUser) {
        throw ApiError.notFound(`User with ID ${targetId} not found.`);
      }

      if (admin.id === targetId && status === TrainerApprovalStatus.REJECTED) {
        throw ApiError.badRequest(
          'Administrators cannot reject their own account.',
          'SELF_REJECTION_PREVENTED'
        );
      }

      // Approving a candidate promotes STUDENT -> INSTRUCTOR automatically if not already ADMIN/INSTRUCTOR
      const nextRole =
        status === TrainerApprovalStatus.APPROVED && targetUser.role === Role.STUDENT
          ? Role.INSTRUCTOR
          : status === TrainerApprovalStatus.REJECTED && targetUser.role === Role.INSTRUCTOR
            ? Role.INSTRUCTOR
            : targetUser.role;

      const updatedUser = await prisma.user.update({
        where: { id: targetId },
        data: {
          role: nextRole,
          trainerApprovalStatus: status,
          trainerApprovedAt: status === TrainerApprovalStatus.APPROVED ? new Date() : null,
          trainerApprovedById: status === TrainerApprovalStatus.APPROVED ? admin.id : null,
          trainerApprovalNote: note ?? null,
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          accountStatus: true,
          trainerApprovalStatus: true,
          trainerApprovedAt: true,
          trainerApprovalNote: true,
          updatedAt: true,
        },
      });

      try {
        await prisma.auditLog.create({
          data: {
            actorId: admin.id,
            action: `TRAINER_APPROVAL_${status}`,
            entityType: 'User',
            entityId: targetId,
            metadata: JSON.stringify({
              previousRole: targetUser.role,
              newRole: updatedUser.role,
              previousApprovalStatus: targetUser.trainerApprovalStatus,
              newApprovalStatus: status,
              note: note ?? null,
            }),
          },
        });
      } catch {
        // Non-blocking audit
      }

      try {
        await notificationService.createNotification({
          recipientId: targetId,
          type: NotificationType.SYSTEM,
          title:
            status === TrainerApprovalStatus.APPROVED
              ? 'Trainer Application Approved'
              : `Trainer Application Status: ${status}`,
          content:
            status === TrainerApprovalStatus.APPROVED
              ? 'Your trainer account has been approved by an administrator. You may now author courses and manage cohorts.'
              : `Your trainer approval status was set to ${status}.${note ? ` Note: ${note}` : ''}`,
        });
      } catch {
        // Non-blocking notification
      }

      ApiResponse.success(
        res,
        { user: updatedUser },
        `Trainer approval status successfully updated to ${status}.`
      );
    } catch (err) {
      next(err);
    }
  },

  // -------------------------------------------------------------
  // 5c. Department Assignment & Bulk User Operations
  // -------------------------------------------------------------

  async assignUserDepartment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const targetId = req.params.id as string;
      const { departmentId } = adminAssignDepartmentSchema.parse(req.body);
      const admin = req.user!;

      const targetUser = await prisma.user.findUnique({
        where: { id: targetId },
        select: { id: true, departmentId: true, organizationId: true },
      });
      if (!targetUser) {
        throw ApiError.notFound(`User with ID ${targetId} not found.`);
      }

      let nextOrgId = targetUser.organizationId;
      if (departmentId) {
        const dept = await prisma.department.findUnique({
          where: { id: departmentId },
          select: { id: true, name: true, organizationId: true },
        });
        if (!dept) {
          throw ApiError.notFound(`Department with ID ${departmentId} not found.`);
        }
        nextOrgId = dept.organizationId;
      }

      const updatedUser = await prisma.user.update({
        where: { id: targetId },
        data: {
          departmentId,
          organizationId: nextOrgId,
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          departmentId: true,
          organizationId: true,
          department: { select: { id: true, name: true, code: true } },
        },
      });

      try {
        await prisma.auditLog.create({
          data: {
            actorId: admin.id,
            action: 'USER_DEPARTMENT_UPDATED',
            entityType: 'User',
            entityId: targetId,
            metadata: JSON.stringify({
              previousDepartmentId: targetUser.departmentId,
              newDepartmentId: departmentId,
            }),
          },
        });
      } catch {
        // Non-blocking
      }

      ApiResponse.success(res, { user: updatedUser }, 'User department updated successfully.');
    } catch (err) {
      next(err);
    }
  },

  async resetUserPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const targetId = req.params.id as string;
      const { newPassword, reason } = adminResetPasswordSchema.parse(req.body ?? {});
      const admin = req.user!;

      const targetUser = await prisma.user.findUnique({
        where: { id: targetId },
        select: { id: true, name: true, email: true, role: true, accountStatus: true },
      });

      if (!targetUser) {
        throw ApiError.notFound(`User with ID ${targetId} not found.`);
      }

      // Generate strong temporary password if admin did not specify one explicitly
      const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
      const lower = 'abcdefghijkmnopqrstuvwxyz';
      const digits = '23456789';
      const all = `${upper}${lower}${digits}!@#$`;
      let generatedPassword = newPassword;
      let wasGenerated = false;
      if (!generatedPassword) {
        wasGenerated = true;
        const chars = [
          upper[crypto.randomInt(upper.length)]!,
          lower[crypto.randomInt(lower.length)]!,
          digits[crypto.randomInt(digits.length)]!,
          '!',
        ];
        for (let i = 0; i < 8; i++) {
          chars.push(all[crypto.randomInt(all.length)]!);
        }
        // Shuffle uniformly
        for (let i = chars.length - 1; i > 0; i--) {
          const j = crypto.randomInt(i + 1);
          [chars[i], chars[j]] = [chars[j]!, chars[i]!];
        }
        generatedPassword = chars.join('');
      }

      const passwordHash = await passwordService.hashPassword(generatedPassword);
      await prisma.user.update({
        where: { id: targetId },
        data: { passwordHash },
      });

      try {
        await prisma.auditLog.create({
          data: {
            actorId: admin.id,
            action: 'ADMIN_PASSWORD_RESET',
            entityType: 'User',
            entityId: targetId,
            metadata: JSON.stringify({
              targetEmail: targetUser.email,
              wasGenerated,
              reason: reason || 'Administrator password reset assistance',
            }),
          },
        });
      } catch {
        // Non-blocking audit log
      }

      try {
        await notificationService.createNotification({
          recipientId: targetId,
          senderId: admin.id,
          type: NotificationType.SYSTEM,
          title: 'Account Password Reset by Administrator',
          content: 'An administrator has reset your account password. Please sign in and update your password in Profile & Security.',
        });
      } catch {
        // Non-blocking notification
      }

      ApiResponse.success(
        res,
        {
          userId: targetUser.id,
          email: targetUser.email,
          temporaryPassword: generatedPassword,
          wasGenerated,
        },
        'User password reset successfully.'
      );
    } catch (err) {
      next(err);
    }
  },

  async bulkUserAction(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { userIds, action, departmentId, cohortId, reason } = adminBulkUserActionSchema.parse(req.body);
      const admin = req.user!;

      const targetUsers = await prisma.user.findMany({
        where: { id: { in: userIds } },
        select: { id: true, role: true, accountStatus: true, trainerApprovalStatus: true },
      });

      if (targetUsers.length === 0) {
        throw ApiError.notFound('No matching users were found for the bulk operation.');
      }

      // Guard self deactivation and last active admin deactivation
      if (action === 'SUSPEND' || action === 'DEACTIVATE') {
        if (userIds.includes(admin.id)) {
          throw ApiError.badRequest(
            'Administrators cannot suspend or deactivate their own account in a bulk operation.',
            'SELF_DEACTIVATION_PREVENTED'
          );
        }

        const targetedAdminIds = targetUsers
          .filter((u) => u.role === Role.ADMIN && u.accountStatus === AccountStatus.ACTIVE)
          .map((u) => u.id);

        if (targetedAdminIds.length > 0) {
          const remainingActiveAdmins = await prisma.user.count({
            where: {
              role: Role.ADMIN,
              accountStatus: AccountStatus.ACTIVE,
              id: { notIn: targetedAdminIds },
            },
          });
          if (remainingActiveAdmins < 1) {
            throw ApiError.badRequest(
              'Cannot suspend or deactivate all remaining active administrator accounts.',
              'LAST_ADMIN_PROTECTED'
            );
          }
        }
      }

      let affectedCount = 0;

      if (action === 'ACTIVATE' || action === 'SUSPEND' || action === 'DEACTIVATE') {
        const nextStatus =
          action === 'ACTIVATE'
            ? AccountStatus.ACTIVE
            : action === 'SUSPEND'
              ? AccountStatus.SUSPENDED
              : AccountStatus.INACTIVE;

        const result = await prisma.user.updateMany({
          where: { id: { in: targetUsers.map((u) => u.id) } },
          data: { accountStatus: nextStatus },
        });
        affectedCount = result.count;
      } else if (action === 'APPROVE_TRAINERS') {
        const result = await prisma.user.updateMany({
          where: { id: { in: targetUsers.map((u) => u.id) } },
          data: {
            role: Role.INSTRUCTOR,
            trainerApprovalStatus: TrainerApprovalStatus.APPROVED,
            trainerApprovedAt: new Date(),
            trainerApprovedById: admin.id,
          },
        });
        affectedCount = result.count;
      } else if (action === 'ASSIGN_DEPARTMENT') {
        let orgId: string | undefined;
        if (departmentId) {
          const dept = await prisma.department.findUnique({
            where: { id: departmentId },
            select: { id: true, organizationId: true },
          });
          if (!dept) {
            throw ApiError.notFound(`Department with ID ${departmentId} not found.`);
          }
          orgId = dept.organizationId;
        }
        const result = await prisma.user.updateMany({
          where: { id: { in: targetUsers.map((u) => u.id) } },
          data: {
            departmentId: departmentId ?? null,
            ...(orgId ? { organizationId: orgId } : {}),
          },
        });
        affectedCount = result.count;
      } else if (action === 'ASSIGN_COHORT' && cohortId) {
        const cohort = await prisma.cohort.findUnique({
          where: { id: cohortId },
          select: { id: true, name: true },
        });
        if (!cohort) {
          throw ApiError.notFound(`Cohort with ID ${cohortId} not found.`);
        }

        await prisma.$transaction(async (tx) => {
          for (const u of targetUsers) {
            await tx.cohortMember.upsert({
              where: { cohortId_userId: { cohortId, userId: u.id } },
              update: { status: CohortMemberStatus.ACTIVE },
              create: { cohortId, userId: u.id, status: CohortMemberStatus.ACTIVE },
            });
          }
        });
        affectedCount = targetUsers.length;
      }

      try {
        await prisma.auditLog.create({
          data: {
            actorId: admin.id,
            action: `BULK_USER_${action}`,
            entityType: 'User',
            entityId: targetUsers[0]?.id ?? admin.id,
            metadata: JSON.stringify({
              userIds: targetUsers.map((u) => u.id),
              affectedCount,
              departmentId: departmentId ?? null,
              cohortId: cohortId ?? null,
              reason: reason ?? null,
            }),
          },
        });
      } catch {
        // Non-blocking audit
      }

      ApiResponse.success(
        res,
        { action, affectedCount, userIds: targetUsers.map((u) => u.id) },
        `Bulk action ${action} applied to ${affectedCount} user(s).`
      );
    } catch (err) {
      next(err);
    }
  },

  // -------------------------------------------------------------
  // 5d. Administrative Student Enrollment Status Governance
  // -------------------------------------------------------------

  async updateEnrollmentStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const enrollmentId = req.params.enrollmentId as string;
      const { status, reason } = adminUpdateEnrollmentStatusSchema.parse(req.body);
      const admin = req.user!;

      const existing = await prisma.enrollment.findUnique({
        where: { id: enrollmentId },
        include: {
          course: { select: { id: true, title: true } },
          user: { select: { id: true, name: true } },
        },
      });

      if (!existing) {
        throw ApiError.notFound(`Enrollment with ID ${enrollmentId} not found.`);
      }

      const updated = await prisma.enrollment.update({
        where: { id: enrollmentId },
        data: {
          status,
          completedAt:
            status === EnrollmentStatus.COMPLETED
              ? existing.completedAt ?? new Date()
              : status === EnrollmentStatus.ACTIVE
                ? null
                : existing.completedAt,
        },
        include: {
          course: { select: { id: true, title: true, publicationStatus: true } },
        },
      });

      try {
        await prisma.auditLog.create({
          data: {
            actorId: admin.id,
            action: 'ENROLLMENT_STATUS_UPDATED_BY_ADMIN',
            entityType: 'Enrollment',
            entityId: enrollmentId,
            metadata: JSON.stringify({
              userId: existing.userId,
              courseId: existing.courseId,
              previousStatus: existing.status,
              newStatus: status,
              reason: reason ?? null,
            }),
          },
        });
      } catch {
        // Non-blocking
      }

      try {
        await notificationService.createNotification({
          recipientId: existing.userId,
          type: NotificationType.COURSE,
          title: `Enrollment Status Updated: ${existing.course.title}`,
          content: `Your enrollment in "${existing.course.title}" is now marked ${status}.${reason ? ` Note: ${reason}` : ''}`,
        });
      } catch {
        // Non-blocking
      }

      ApiResponse.success(res, { enrollment: updated }, `Enrollment status updated to ${status}.`);
    } catch (err) {
      next(err);
    }
  },

  // -------------------------------------------------------------
  // 6. Security Audit Log Viewer
  // -------------------------------------------------------------

  async getAuditLogs(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const page = Math.max(1, parseInt((req.query.page as string) || '1', 10));
      const limit = Math.min(100, Math.max(1, parseInt((req.query.limit as string) || '20', 10)));
      const action = req.query.action as string | undefined;
      const entityType = req.query.entityType as string | undefined;

      const whereClause: any = {};
      if (action) whereClause.action = action;
      if (entityType) whereClause.entityType = entityType;

      const [totalCount, logs] = await Promise.all([
        prisma.auditLog.count({ where: whereClause }),
        prisma.auditLog.findMany({
          where: whereClause,
          include: {
            actor: {
              select: { id: true, name: true, email: true, role: true },
            },
          },
          orderBy: { createdAt: 'desc' },
          skip: (page - 1) * limit,
          take: limit,
        }),
      ]);

      ApiResponse.success(res, {
        pagination: {
          page,
          limit,
          total: totalCount,
          totalPages: Math.ceil(totalCount / limit) || 1,
        },
        items: logs,
      });
    } catch (err) {
      next(err);
    }
  },

  // -------------------------------------------------------------
  // 7. System Health & Infrastructure Telemetry (Secrets Omitted)
  // -------------------------------------------------------------

  async getSystemHealthAndConfig(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const dbHealth = await checkDatabaseConnection();
      const memUsage = process.memoryUsage();

      ApiResponse.success(res, {
        server: {
          status: 'online',
          environment: env.NODE_ENV,
          service: 'tgl-lms-backend',
          version: '1.0.0',
          uptimeSeconds: Math.floor(process.uptime()),
          nodeVersion: process.version,
          platform: process.platform,
          memory: {
            rssMb: Math.round((memUsage.rss / 1024 / 1024) * 10) / 10,
            heapUsedMb: Math.round((memUsage.heapUsed / 1024 / 1024) * 10) / 10,
            heapTotalMb: Math.round((memUsage.heapTotal / 1024 / 1024) * 10) / 10,
          },
        },
        database: {
          status: dbHealth.isConnected ? 'healthy' : 'disconnected',
          latencyMs: dbHealth.latencyMs ?? null,
        },
        aiService: {
          status: aiService.isConfigured() ? 'operational' : 'unconfigured',
          provider: aiService.getProvider(),
          model: aiService.getModel(),
          isConfigured: aiService.isConfigured(),
        },
        security: {
          sessionStrategy: 'HttpOnly Cookie & Bearer JWT',
          tokenLifetimeHours: 24,
          corsEnforced: true,
          rateLimitingActive: true,
        },
      });
    } catch (err) {
      next(err);
    }
  },

  async renameCourseCategory(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const admin = req.user!;
      const { oldCategory, newCategory } = adminRenameCourseCategorySchema.parse(req.body ?? {});
      const normalizedNew = newCategory && newCategory.trim().length > 0 ? newCategory.trim() : null;

      const result = await prisma.course.updateMany({
        where: { category: { equals: oldCategory, mode: 'insensitive' } },
        data: { category: normalizedNew },
      });

      if (result.count === 0) {
        throw ApiError.notFound(`No courses found using category "${oldCategory}".`);
      }

      try {
        await prisma.auditLog.create({
          data: {
            actorId: admin.id,
            action: 'ADMIN_CATEGORY_RENAME',
            entityType: 'CourseCategory',
            entityId: oldCategory,
            metadata: JSON.stringify({
              oldCategory,
              newCategory: normalizedNew,
              updatedCoursesCount: result.count,
            }),
          },
        });
      } catch {
        // Non-blocking
      }

      ApiResponse.success(
        res,
        { oldCategory, newCategory: normalizedNew, updatedCount: result.count },
        normalizedNew
          ? `Renamed category "${oldCategory}" to "${normalizedNew}" across ${result.count} course(s).`
          : `Cleared category "${oldCategory}" across ${result.count} course(s).`
      );
    } catch (err) {
      next(err);
    }
  },
};
