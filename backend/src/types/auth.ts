import { Role, AccountStatus, TrainerApprovalStatus } from '@prisma/client';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  accountStatus: AccountStatus;
  trainerApprovalStatus?: TrainerApprovalStatus;
  organizationId?: string | null;
  departmentId?: string | null;
  avatarFileId?: string | null;
  avatarUrl?: string | null;
  bio?: string | null;
  timezone?: string;
  dailyGoalMinutes?: number;
  emailNotifications?: boolean;
  studyReminders?: boolean;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
      token?: string;
    }
  }
}
