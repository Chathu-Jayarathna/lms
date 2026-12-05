import { Request, Response, NextFunction } from 'express';
import {
  NotificationType,
  Role,
  TrainerApprovalStatus,
} from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';
import { notificationService } from '../services/notificationService.js';
import {
  updateOrganizationSchema,
  createDepartmentSchema,
  updateDepartmentSchema,
  createCohortSchema,
  updateCohortSchema,
  cohortMembersAssignSchema,
  programmeTrainerAssignSchema,
} from '../validations/organizationValidation.js';

async function ensureDefaultOrganization() {
  const existing = await prisma.organization.findFirst({
    orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
  });
  if (existing) return existing;

  return prisma.organization.create({
    data: {
      name: 'Thakral Global Learning Institute',
      slug: 'tgl-institute',
      code: 'TGL',
      description: 'Primary employability and workforce development training institute.',
      timezone: 'Asia/Kolkata',
      isDefault: true,
    },
  });
}

async function recordAudit(
  actorId: string,
  action: string,
  entityType: string,
  entityId: string,
  metadata: Record<string, unknown>
) {
  try {
    await prisma.auditLog.create({
      data: {
        actorId,
        action,
        entityType,
        entityId,
        metadata: JSON.stringify(metadata),
      },
    });
  } catch {
    // Non-blocking audit persistence
  }
}

function parseOptionalDate(value?: string | null): Date | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw ApiError.badRequest(`Invalid date format: "${value}".`, 'INVALID_DATE');
  }
  return parsed;
}

export const adminOrganizationController = {
  // -------------------------------------------------------------
  // 1. Organization Profile & Overview
  // -------------------------------------------------------------

  async getOrganization(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const org = await ensureDefaultOrganization();
      const [departments, cohorts, trainerCounts] = await Promise.all([
        prisma.department.findMany({
          where: { organizationId: org.id },
          include: {
            _count: { select: { users: true, programmes: true, cohorts: true } },
          },
          orderBy: { name: 'asc' },
        }),
        prisma.cohort.findMany({
          where: { OR: [{ organizationId: org.id }, { organizationId: null }] },
          include: {
            department: { select: { id: true, name: true, code: true } },
            programme: { select: { id: true, title: true, programmeType: true } },
            leadTrainer: { select: { id: true, name: true, email: true } },
            _count: { select: { members: true } },
          },
          orderBy: { createdAt: 'desc' },
        }),
        prisma.user.groupBy({
          by: ['trainerApprovalStatus'],
          where: { role: Role.INSTRUCTOR },
          _count: { _all: true },
        }),
      ]);

      const trainersSummary = {
        approved: 0,
        pending: 0,
        rejected: 0,
      };
      for (const row of trainerCounts) {
        if (row.trainerApprovalStatus === TrainerApprovalStatus.APPROVED) {
          trainersSummary.approved = row._count._all;
        } else if (row.trainerApprovalStatus === TrainerApprovalStatus.PENDING) {
          trainersSummary.pending = row._count._all;
        } else if (row.trainerApprovalStatus === TrainerApprovalStatus.REJECTED) {
          trainersSummary.rejected = row._count._all;
        }
      }

      // Include student accounts requesting trainer approval if any exist
      const pendingCandidatesCount = await prisma.user.count({
        where: { trainerApprovalStatus: TrainerApprovalStatus.PENDING },
      });
      trainersSummary.pending = pendingCandidatesCount;

      ApiResponse.success(res, {
        organization: org,
        departments,
        cohorts,
        trainersSummary,
        multiOrganizationModel: 'single_institute_with_departments',
      });
    } catch (err) {
      next(err);
    }
  },

  async updateOrganization(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = updateOrganizationSchema.parse(req.body);
      const admin = req.user!;
      const org = await ensureDefaultOrganization();

      const updated = await prisma.organization.update({
        where: { id: org.id },
        data: {
          name: data.name,
          code: data.code ?? null,
          description: data.description ?? null,
          contactEmail: data.contactEmail || null,
          contactPhone: data.contactPhone ?? null,
          website: data.website ?? null,
          address: data.address ?? null,
          ...(data.timezone && { timezone: data.timezone }),
        },
      });

      await recordAudit(admin.id, 'ORGANIZATION_PROFILE_UPDATED', 'Organization', updated.id, {
        name: updated.name,
        code: updated.code,
        timezone: updated.timezone,
      });

      ApiResponse.success(res, { organization: updated }, 'Organization profile updated successfully.');
    } catch (err) {
      next(err);
    }
  },

  // -------------------------------------------------------------
  // 2. Departments Management
  // -------------------------------------------------------------

  async listDepartments(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const org = await ensureDefaultOrganization();
      const departments = await prisma.department.findMany({
        where: { organizationId: org.id },
        include: {
          _count: { select: { users: true, programmes: true, cohorts: true } },
        },
        orderBy: { name: 'asc' },
      });
      ApiResponse.success(res, { departments });
    } catch (err) {
      next(err);
    }
  },

  async createDepartment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = createDepartmentSchema.parse(req.body);
      const admin = req.user!;
      const org = await ensureDefaultOrganization();

      const existing = await prisma.department.findFirst({
        where: {
          organizationId: org.id,
          name: { equals: data.name, mode: 'insensitive' },
        },
      });
      if (existing) {
        throw ApiError.conflict(`Department "${data.name}" already exists.`, 'DEPARTMENT_EXISTS');
      }

      const department = await prisma.department.create({
        data: {
          organizationId: org.id,
          name: data.name,
          code: data.code ?? null,
          description: data.description ?? null,
          headTrainerId: data.headTrainerId ?? null,
          isActive: data.isActive ?? true,
        },
        include: {
          _count: { select: { users: true, programmes: true, cohorts: true } },
        },
      });

      await recordAudit(admin.id, 'DEPARTMENT_CREATED', 'Department', department.id, {
        name: department.name,
        code: department.code,
      });

      ApiResponse.created(res, { department }, 'Department created successfully.');
    } catch (err) {
      next(err);
    }
  },

  async updateDepartment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const data = updateDepartmentSchema.parse(req.body);
      const admin = req.user!;

      const existing = await prisma.department.findUnique({ where: { id } });
      if (!existing) {
        throw ApiError.notFound(`Department with ID ${id} not found.`);
      }

      const department = await prisma.department.update({
        where: { id },
        data: {
          ...(data.name !== undefined && { name: data.name }),
          ...(data.code !== undefined && { code: data.code }),
          ...(data.description !== undefined && { description: data.description }),
          ...(data.headTrainerId !== undefined && { headTrainerId: data.headTrainerId }),
          ...(data.isActive !== undefined && { isActive: data.isActive }),
        },
        include: {
          _count: { select: { users: true, programmes: true, cohorts: true } },
        },
      });

      await recordAudit(admin.id, 'DEPARTMENT_UPDATED', 'Department', department.id, {
        name: department.name,
        isActive: department.isActive,
      });

      ApiResponse.success(res, { department }, 'Department updated successfully.');
    } catch (err) {
      next(err);
    }
  },

  async deleteDepartment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const admin = req.user!;

      const existing = await prisma.department.findUnique({ where: { id } });
      if (!existing) {
        throw ApiError.notFound(`Department with ID ${id} not found.`);
      }

      await prisma.department.delete({ where: { id } });
      await recordAudit(admin.id, 'DEPARTMENT_DELETED', 'Department', id, { name: existing.name });

      ApiResponse.success(res, { deletedId: id }, 'Department deleted successfully.');
    } catch (err) {
      next(err);
    }
  },

  // -------------------------------------------------------------
  // 3. Cohorts, Batches & Training Groups
  // -------------------------------------------------------------

  async listCohorts(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const programmeId = req.query.programmeId as string | undefined;
      const departmentId = req.query.departmentId as string | undefined;
      const status = req.query.status as string | undefined;

      const whereClause: any = {};
      if (programmeId) whereClause.programmeId = programmeId;
      if (departmentId) whereClause.departmentId = departmentId;
      if (status) whereClause.status = status;

      const cohorts = await prisma.cohort.findMany({
        where: whereClause,
        include: {
          department: { select: { id: true, name: true, code: true } },
          programme: { select: { id: true, title: true, programmeType: true } },
          leadTrainer: { select: { id: true, name: true, email: true } },
          _count: { select: { members: true } },
        },
        orderBy: { createdAt: 'desc' },
      });

      ApiResponse.success(res, { cohorts });
    } catch (err) {
      next(err);
    }
  },

  async getCohortById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const cohort = await prisma.cohort.findUnique({
        where: { id },
        include: {
          department: { select: { id: true, name: true, code: true } },
          programme: { select: { id: true, title: true, programmeType: true } },
          leadTrainer: { select: { id: true, name: true, email: true } },
          members: {
            include: {
              user: {
                select: {
                  id: true,
                  name: true,
                  email: true,
                  role: true,
                  accountStatus: true,
                  department: { select: { id: true, name: true } },
                },
              },
            },
            orderBy: { joinedAt: 'desc' },
          },
        },
      });

      if (!cohort) {
        throw ApiError.notFound(`Cohort with ID ${id} not found.`);
      }

      ApiResponse.success(res, { cohort });
    } catch (err) {
      next(err);
    }
  },

  async createCohort(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = createCohortSchema.parse(req.body);
      const admin = req.user!;
      const org = await ensureDefaultOrganization();

      if (data.programmeId) {
        const prog = await prisma.programme.findUnique({ where: { id: data.programmeId } });
        if (!prog) throw ApiError.notFound(`Programme with ID ${data.programmeId} not found.`);
      }
      if (data.departmentId) {
        const dept = await prisma.department.findUnique({ where: { id: data.departmentId } });
        if (!dept) throw ApiError.notFound(`Department with ID ${data.departmentId} not found.`);
      }
      if (data.leadTrainerId) {
        const trainer = await prisma.user.findUnique({ where: { id: data.leadTrainerId } });
        if (!trainer || (trainer.role !== Role.INSTRUCTOR && trainer.role !== Role.ADMIN)) {
          throw ApiError.badRequest('Lead trainer must be an active instructor or administrator.', 'INVALID_TRAINER');
        }
      }

      const cohort = await prisma.cohort.create({
        data: {
          organizationId: org.id,
          departmentId: data.departmentId ?? null,
          programmeId: data.programmeId ?? null,
          leadTrainerId: data.leadTrainerId ?? null,
          name: data.name,
          code: data.code ?? null,
          cohortType: data.cohortType,
          status: data.status,
          description: data.description ?? null,
          startDate: parseOptionalDate(data.startDate) ?? null,
          endDate: parseOptionalDate(data.endDate) ?? null,
          maxCapacity: data.maxCapacity ?? null,
        },
        include: {
          department: { select: { id: true, name: true, code: true } },
          programme: { select: { id: true, title: true, programmeType: true } },
          leadTrainer: { select: { id: true, name: true, email: true } },
          _count: { select: { members: true } },
        },
      });

      await recordAudit(admin.id, 'COHORT_CREATED', 'Cohort', cohort.id, {
        name: cohort.name,
        cohortType: cohort.cohortType,
        programmeId: cohort.programmeId,
      });

      ApiResponse.created(res, { cohort }, 'Cohort created successfully.');
    } catch (err) {
      next(err);
    }
  },

  async updateCohort(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const data = updateCohortSchema.parse(req.body);
      const admin = req.user!;

      const existing = await prisma.cohort.findUnique({ where: { id } });
      if (!existing) {
        throw ApiError.notFound(`Cohort with ID ${id} not found.`);
      }

      const cohort = await prisma.cohort.update({
        where: { id },
        data: {
          ...(data.name !== undefined && { name: data.name }),
          ...(data.code !== undefined && { code: data.code }),
          ...(data.cohortType !== undefined && { cohortType: data.cohortType }),
          ...(data.status !== undefined && { status: data.status }),
          ...(data.description !== undefined && { description: data.description }),
          ...(data.programmeId !== undefined && { programmeId: data.programmeId }),
          ...(data.departmentId !== undefined && { departmentId: data.departmentId }),
          ...(data.leadTrainerId !== undefined && { leadTrainerId: data.leadTrainerId }),
          ...(data.startDate !== undefined && { startDate: parseOptionalDate(data.startDate) }),
          ...(data.endDate !== undefined && { endDate: parseOptionalDate(data.endDate) }),
          ...(data.maxCapacity !== undefined && { maxCapacity: data.maxCapacity }),
        },
        include: {
          department: { select: { id: true, name: true, code: true } },
          programme: { select: { id: true, title: true, programmeType: true } },
          leadTrainer: { select: { id: true, name: true, email: true } },
          _count: { select: { members: true } },
        },
      });

      await recordAudit(admin.id, 'COHORT_UPDATED', 'Cohort', cohort.id, {
        name: cohort.name,
        status: cohort.status,
      });

      ApiResponse.success(res, { cohort }, 'Cohort updated successfully.');
    } catch (err) {
      next(err);
    }
  },

  async deleteCohort(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const admin = req.user!;
      const existing = await prisma.cohort.findUnique({ where: { id } });
      if (!existing) throw ApiError.notFound(`Cohort with ID ${id} not found.`);

      await prisma.cohort.delete({ where: { id } });
      await recordAudit(admin.id, 'COHORT_DELETED', 'Cohort', id, { name: existing.name });

      ApiResponse.success(res, { deletedId: id }, 'Cohort deleted successfully.');
    } catch (err) {
      next(err);
    }
  },

  async assignCohortMembers(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const cohortId = req.params.id as string;
      const { userIds, status, notes } = cohortMembersAssignSchema.parse(req.body);
      const admin = req.user!;

      const cohort = await prisma.cohort.findUnique({
        where: { id: cohortId },
        include: { _count: { select: { members: true } } },
      });
      if (!cohort) {
        throw ApiError.notFound(`Cohort with ID ${cohortId} not found.`);
      }

      const users = await prisma.user.findMany({
        where: { id: { in: userIds } },
        select: { id: true, name: true, email: true },
      });
      if (users.length === 0) {
        throw ApiError.notFound('None of the specified users were found.');
      }

      if (cohort.maxCapacity) {
        const existingMemberIds = new Set(
          (
            await prisma.cohortMember.findMany({
              where: { cohortId, userId: { in: users.map((u) => u.id) } },
              select: { userId: true },
            })
          ).map((m) => m.userId)
        );
        const netNewCount = users.filter((u) => !existingMemberIds.has(u.id)).length;
        if (cohort._count.members + netNewCount > cohort.maxCapacity) {
          throw ApiError.badRequest(
            `Assigning ${netNewCount} member(s) exceeds cohort capacity (${cohort.maxCapacity}).`,
            'COHORT_CAPACITY_EXCEEDED'
          );
        }
      }

      const memberships = await prisma.$transaction(async (tx) => {
        const results = [];
        for (const u of users) {
          const item = await tx.cohortMember.upsert({
            where: { cohortId_userId: { cohortId, userId: u.id } },
            update: { status, notes: notes ?? undefined },
            create: { cohortId, userId: u.id, status, notes: notes ?? null },
            include: {
              user: { select: { id: true, name: true, email: true, role: true } },
            },
          });
          results.push(item);
        }
        return results;
      });

      await recordAudit(admin.id, 'COHORT_MEMBERS_ASSIGNED', 'Cohort', cohortId, {
        cohortName: cohort.name,
        userIds: users.map((u) => u.id),
        status,
      });

      for (const u of users) {
        notificationService
          .createNotification({
            recipientId: u.id,
            type: NotificationType.SYSTEM,
            title: `Assigned to ${cohort.name}`,
            content: `You have been assigned to training group "${cohort.name}" (${cohort.cohortType}).`,
          })
          .catch(() => {});
      }

      ApiResponse.success(
        res,
        { cohortId, memberships, assignedCount: memberships.length },
        `Assigned ${memberships.length} member(s) to ${cohort.name}.`
      );
    } catch (err) {
      next(err);
    }
  },

  async removeCohortMember(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const cohortId = req.params.id as string;
      const userId = req.params.userId as string;
      const admin = req.user!;

      const existing = await prisma.cohortMember.findUnique({
        where: { cohortId_userId: { cohortId, userId } },
      });
      if (!existing) {
        throw ApiError.notFound('User is not a member of this cohort.');
      }

      await prisma.cohortMember.delete({
        where: { cohortId_userId: { cohortId, userId } },
      });

      await recordAudit(admin.id, 'COHORT_MEMBER_REMOVED', 'Cohort', cohortId, { userId });

      ApiResponse.success(res, { cohortId, userId }, 'Member removed from cohort.');
    } catch (err) {
      next(err);
    }
  },

  // -------------------------------------------------------------
  // 4. Programme Trainer Assignments
  // -------------------------------------------------------------

  async listProgrammeTrainers(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const programmeId = req.params.programmeId as string;
      const programme = await prisma.programme.findUnique({ where: { id: programmeId } });
      if (!programme) {
        throw ApiError.notFound(`Programme with ID ${programmeId} not found.`);
      }

      const assignments = await prisma.programmeTrainer.findMany({
        where: { programmeId },
        include: {
          trainer: {
            select: {
              id: true,
              name: true,
              email: true,
              role: true,
              accountStatus: true,
              trainerApprovalStatus: true,
              department: { select: { id: true, name: true } },
            },
          },
        },
        orderBy: { assignedAt: 'asc' },
      });

      ApiResponse.success(res, { programmeId, assignments });
    } catch (err) {
      next(err);
    }
  },

  async assignProgrammeTrainer(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const programmeId = req.params.programmeId as string;
      const { trainerId, assignmentRole } = programmeTrainerAssignSchema.parse(req.body);
      const admin = req.user!;

      const programme = await prisma.programme.findUnique({ where: { id: programmeId } });
      if (!programme) {
        throw ApiError.notFound(`Programme with ID ${programmeId} not found.`);
      }

      const trainer = await prisma.user.findUnique({
        where: { id: trainerId },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          accountStatus: true,
          trainerApprovalStatus: true,
        },
      });
      if (!trainer) {
        throw ApiError.notFound(`Trainer user with ID ${trainerId} not found.`);
      }
      if (trainer.role !== Role.INSTRUCTOR && trainer.role !== Role.ADMIN) {
        throw ApiError.badRequest(
          'Only users with the INSTRUCTOR or ADMIN role can be assigned to a programme.',
          'INVALID_TRAINER_ROLE'
        );
      }
      if (
        trainer.role === Role.INSTRUCTOR &&
        (trainer.trainerApprovalStatus === TrainerApprovalStatus.PENDING ||
          trainer.trainerApprovalStatus === TrainerApprovalStatus.REJECTED)
      ) {
        throw ApiError.badRequest(
          'Trainer must be approved before being assigned to a training programme.',
          'TRAINER_NOT_APPROVED'
        );
      }

      const assignment = await prisma.programmeTrainer.upsert({
        where: { programmeId_trainerId: { programmeId, trainerId } },
        update: { assignmentRole, assignedById: admin.id },
        create: {
          programmeId,
          trainerId,
          assignmentRole,
          assignedById: admin.id,
        },
        include: {
          trainer: {
            select: {
              id: true,
              name: true,
              email: true,
              role: true,
              trainerApprovalStatus: true,
            },
          },
          programme: { select: { id: true, title: true } },
        },
      });

      await recordAudit(admin.id, 'PROGRAMME_TRAINER_ASSIGNED', 'Programme', programmeId, {
        programmeTitle: programme.title,
        trainerId,
        trainerEmail: trainer.email,
        assignmentRole,
      });

      notificationService
        .createNotification({
          recipientId: trainerId,
          type: NotificationType.SYSTEM,
          title: `Assigned to Programme: ${programme.title}`,
          content: `You have been assigned as ${assignmentRole.replace('_', ' ')} for "${programme.title}".`,
        })
        .catch(() => {});

      ApiResponse.created(
        res,
        { assignment },
        `Trainer assigned to "${programme.title}" successfully.`
      );
    } catch (err) {
      next(err);
    }
  },

  async removeProgrammeTrainer(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const programmeId = req.params.programmeId as string;
      const trainerId = req.params.trainerId as string;
      const admin = req.user!;

      const existing = await prisma.programmeTrainer.findUnique({
        where: { programmeId_trainerId: { programmeId, trainerId } },
      });
      if (!existing) {
        throw ApiError.notFound('Trainer assignment not found for this programme.');
      }

      await prisma.programmeTrainer.delete({
        where: { programmeId_trainerId: { programmeId, trainerId } },
      });

      await recordAudit(admin.id, 'PROGRAMME_TRAINER_REMOVED', 'Programme', programmeId, { trainerId });

      ApiResponse.success(res, { programmeId, trainerId }, 'Trainer unassigned from programme.');
    } catch (err) {
      next(err);
    }
  },
};
