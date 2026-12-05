import { z } from 'zod';

export const passwordValidation = z
  .string()
  .min(8, 'Password must be at least 8 characters long.')
  .max(100, 'Password cannot exceed 100 characters.')
  .refine((val) => /[A-Z]/.test(val), {
    message: 'Password must contain at least one uppercase letter.',
  })
  .refine((val) => /[a-z]/.test(val), {
    message: 'Password must contain at least one lowercase letter.',
  })
  .refine((val) => /[0-9]/.test(val), {
    message: 'Password must contain at least one number.',
  });

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters long.')
    .max(100, 'Name cannot exceed 100 characters.'),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Please provide a valid email address.')
    .max(255, 'Email cannot exceed 255 characters.'),
  password: passwordValidation,
  // Role escalation defense: public registration only permits STUDENT
  role: z
    .enum(['STUDENT', 'INSTRUCTOR', 'ADMIN'])
    .optional()
    .refine((role) => !role || role === 'STUDENT', {
      message: 'Privileged roles (Instructor, Admin) cannot be registered publicly.',
    }),
});

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, 'Please enter your email or username.')
    .max(255, 'Email or username cannot exceed 255 characters.'),
  password: z.string().min(1, 'Password is required.'),
});

export const forgotPasswordSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Please provide a valid email address.'),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(1, 'Password reset token is required.'),
  newPassword: passwordValidation,
});

export const updateProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters long.')
    .max(100, 'Name cannot exceed 100 characters.')
    .optional(),
  bio: z.string().trim().max(500, 'Bio cannot exceed 500 characters.').nullable().optional(),
  timezone: z.string().trim().min(2).max(64).optional(),
  dailyGoalMinutes: z.coerce.number().int().min(5).max(720).optional(),
  emailNotifications: z.boolean().optional(),
  studyReminders: z.boolean().optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required.'),
  newPassword: passwordValidation,
});
