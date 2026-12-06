export type Role = 'STUDENT' | 'INSTRUCTOR' | 'ADMIN';
export type AccountStatus = 'ACTIVE' | 'SUSPENDED' | 'INACTIVE';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  accountStatus: AccountStatus;
  avatarFileId?: string | null;
  avatarUrl?: string | null;
  bio?: string | null;
  timezone?: string;
  dailyGoalMinutes?: number;
  emailNotifications?: boolean;
  studyReminders?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface AuthResponseData {
  token: string;
  user: User;
}

export interface CurrentUserResponseData {
  user: User;
}
