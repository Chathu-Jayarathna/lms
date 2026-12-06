import { z } from 'zod';
import { AssignmentStatus, AttendanceStatus, SubmissionStatus } from '@prisma/client';

export const rubricCriterionInputSchema = z.object({
  title: z.string().trim().min(2, 'Criterion title is required.').max(120),
  description: z.string().trim().max(400).optional(),
  maxPoints: z.number().int().min(1).max(500),
});

export const createRubricSchema = z.object({
  title: z.string().trim().min(2, 'Rubric title must be at least 2 characters.').max(150),
  description: z.string().trim().max(500).optional(),
  criteria: z
    .array(rubricCriterionInputSchema)
    .min(1, 'Rubric must contain at least one criterion.')
    .max(20),
});

export const createAssignmentSchema = z.object({
  title: z.string().trim().min(3, 'Assignment title must be at least 3 characters.').max(180),
  instructions: z.string().trim().min(5, 'Instructions are required.').max(5000),
  moduleId: z.string().uuid().optional().nullable(),
  rubricId: z.string().uuid().optional().nullable(),
  maxScore: z.number().int().min(1).max(1000).optional().default(100),
  dueDate: z.string().datetime().optional().nullable(),
  assignmentCategory: z.string().trim().max(60).optional().default('PRACTICAL'),
  allowFileSubmission: z.boolean().optional().default(true),
  allowResubmission: z.boolean().optional().default(true),
  attachmentFileId: z.string().trim().max(120).optional().nullable(),
  attachmentUrl: z.string().trim().max(500).optional().nullable(),
  attachmentName: z.string().trim().max(240).optional().nullable(),
  status: z.nativeEnum(AssignmentStatus).optional().default(AssignmentStatus.DRAFT),
});

export const updateAssignmentSchema = z.object({
  title: z.string().trim().min(3).max(180).optional(),
  instructions: z.string().trim().min(5).max(5000).optional(),
  moduleId: z.string().uuid().optional().nullable(),
  rubricId: z.string().uuid().optional().nullable(),
  maxScore: z.number().int().min(1).max(1000).optional(),
  dueDate: z.string().datetime().optional().nullable(),
  assignmentCategory: z.string().trim().max(60).optional(),
  allowFileSubmission: z.boolean().optional(),
  allowResubmission: z.boolean().optional(),
  attachmentFileId: z.string().trim().max(120).optional().nullable(),
  attachmentUrl: z.string().trim().max(500).optional().nullable(),
  attachmentName: z.string().trim().max(240).optional().nullable(),
  status: z.nativeEnum(AssignmentStatus).optional(),
});

export const submitAssignmentSchema = z.object({
  submissionText: z.string().trim().max(10000).optional(),
  attachmentFileId: z.string().trim().max(120).optional(),
  attachmentUrl: z.string().trim().max(500).optional(),
});

export const gradeSubmissionSchema = z.object({
  score: z.number().min(0, 'Score cannot be negative.').max(1000).optional(),
  rubricScores: z
    .array(
      z.object({
        criterionId: z.string().min(1),
        title: z.string().optional(),
        pointsAwarded: z.number().min(0),
        comment: z.string().max(400).optional(),
      })
    )
    .optional(),
  feedback: z.string().trim().max(4000).optional(),
  feedbackAttachmentFileId: z.string().trim().max(120).optional().nullable(),
  feedbackAttachmentUrl: z.string().trim().max(500).optional().nullable(),
  status: z.nativeEnum(SubmissionStatus).optional().default(SubmissionStatus.GRADED),
});

export const createDiscussionPostSchema = z.object({
  title: z.string().trim().max(180).optional(),
  content: z.string().trim().min(2, 'Post content cannot be empty.').max(4000),
  lessonId: z.string().uuid().optional().nullable(),
  parentId: z.string().uuid().optional().nullable(),
});

export const moderateDiscussionSchema = z.object({
  isPinned: z.boolean().optional(),
  isResolved: z.boolean().optional(),
  isLocked: z.boolean().optional(),
});

export const createTrainingSessionSchema = z.object({
  title: z.string().trim().min(2, 'Session title is required.').max(180),
  description: z.string().trim().max(1000).optional(),
  cohortId: z.string().uuid().optional().nullable(),
  scheduledStart: z.string().datetime(),
  scheduledEnd: z.string().datetime(),
  meetingLink: z.string().trim().max(500).optional().nullable(),
  location: z.string().trim().max(250).optional().nullable(),
});

export const markAttendanceSchema = z.object({
  records: z
    .array(
      z.object({
        studentId: z.string().uuid(),
        status: z.nativeEnum(AttendanceStatus),
        notes: z.string().trim().max(400).optional().nullable(),
      })
    )
    .min(1, 'At least one attendance record is required.'),
});
