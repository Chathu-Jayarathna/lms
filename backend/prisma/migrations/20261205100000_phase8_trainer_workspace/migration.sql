-- Phase 8: Complete Trainer & Instructor Workspace
-- Additive migration preserving all existing data and workflows.

-- 1. Enums
DO $$ BEGIN
    CREATE TYPE "AssignmentStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'CLOSED');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE "SubmissionStatus" AS ENUM ('SUBMITTED', 'UNDER_REVIEW', 'GRADED', 'RETURNED');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE "AttendanceStatus" AS ENUM ('PRESENT', 'ABSENT', 'LATE', 'EXCUSED');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- 2. Rubric & RubricCriterion
CREATE TABLE IF NOT EXISTS "Rubric" (
    "id" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "maxScore" INTEGER NOT NULL DEFAULT 100,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Rubric_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "Rubric_courseId_idx" ON "Rubric"("courseId");
CREATE INDEX IF NOT EXISTS "Rubric_createdById_idx" ON "Rubric"("createdById");

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Rubric_courseId_fkey') THEN
        ALTER TABLE "Rubric"
        ADD CONSTRAINT "Rubric_courseId_fkey"
        FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Rubric_createdById_fkey') THEN
        ALTER TABLE "Rubric"
        ADD CONSTRAINT "Rubric_createdById_fkey"
        FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS "RubricCriterion" (
    "id" TEXT NOT NULL,
    "rubricId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "maxPoints" INTEGER NOT NULL,
    "ordering" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "RubricCriterion_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "RubricCriterion_rubricId_idx" ON "RubricCriterion"("rubricId");

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'RubricCriterion_rubricId_fkey') THEN
        ALTER TABLE "RubricCriterion"
        ADD CONSTRAINT "RubricCriterion_rubricId_fkey"
        FOREIGN KEY ("rubricId") REFERENCES "Rubric"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

-- 3. Assignment & AssignmentSubmission
CREATE TABLE IF NOT EXISTS "Assignment" (
    "id" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "moduleId" TEXT,
    "rubricId" TEXT,
    "createdById" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "instructions" TEXT NOT NULL,
    "maxScore" INTEGER NOT NULL DEFAULT 100,
    "dueDate" TIMESTAMP(3),
    "allowFileSubmission" BOOLEAN NOT NULL DEFAULT true,
    "status" "AssignmentStatus" NOT NULL DEFAULT 'DRAFT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Assignment_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "Assignment_courseId_idx" ON "Assignment"("courseId");
CREATE INDEX IF NOT EXISTS "Assignment_moduleId_idx" ON "Assignment"("moduleId");
CREATE INDEX IF NOT EXISTS "Assignment_rubricId_idx" ON "Assignment"("rubricId");
CREATE INDEX IF NOT EXISTS "Assignment_status_idx" ON "Assignment"("status");
CREATE INDEX IF NOT EXISTS "Assignment_dueDate_idx" ON "Assignment"("dueDate");

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Assignment_courseId_fkey') THEN
        ALTER TABLE "Assignment"
        ADD CONSTRAINT "Assignment_courseId_fkey"
        FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Assignment_moduleId_fkey') THEN
        ALTER TABLE "Assignment"
        ADD CONSTRAINT "Assignment_moduleId_fkey"
        FOREIGN KEY ("moduleId") REFERENCES "Module"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Assignment_rubricId_fkey') THEN
        ALTER TABLE "Assignment"
        ADD CONSTRAINT "Assignment_rubricId_fkey"
        FOREIGN KEY ("rubricId") REFERENCES "Rubric"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Assignment_createdById_fkey') THEN
        ALTER TABLE "Assignment"
        ADD CONSTRAINT "Assignment_createdById_fkey"
        FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS "AssignmentSubmission" (
    "id" TEXT NOT NULL,
    "assignmentId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "gradedById" TEXT,
    "submissionText" TEXT,
    "attachmentFileId" TEXT,
    "attachmentUrl" TEXT,
    "status" "SubmissionStatus" NOT NULL DEFAULT 'SUBMITTED',
    "score" DOUBLE PRECISION,
    "rubricScoresJson" TEXT,
    "feedback" TEXT,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "gradedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AssignmentSubmission_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "AssignmentSubmission_assignmentId_studentId_key" ON "AssignmentSubmission"("assignmentId", "studentId");
CREATE INDEX IF NOT EXISTS "AssignmentSubmission_assignmentId_idx" ON "AssignmentSubmission"("assignmentId");
CREATE INDEX IF NOT EXISTS "AssignmentSubmission_studentId_idx" ON "AssignmentSubmission"("studentId");
CREATE INDEX IF NOT EXISTS "AssignmentSubmission_status_idx" ON "AssignmentSubmission"("status");

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'AssignmentSubmission_assignmentId_fkey') THEN
        ALTER TABLE "AssignmentSubmission"
        ADD CONSTRAINT "AssignmentSubmission_assignmentId_fkey"
        FOREIGN KEY ("assignmentId") REFERENCES "Assignment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'AssignmentSubmission_studentId_fkey') THEN
        ALTER TABLE "AssignmentSubmission"
        ADD CONSTRAINT "AssignmentSubmission_studentId_fkey"
        FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'AssignmentSubmission_gradedById_fkey') THEN
        ALTER TABLE "AssignmentSubmission"
        ADD CONSTRAINT "AssignmentSubmission_gradedById_fkey"
        FOREIGN KEY ("gradedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;

-- 4. CourseDiscussion
CREATE TABLE IF NOT EXISTS "CourseDiscussion" (
    "id" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "lessonId" TEXT,
    "authorId" TEXT NOT NULL,
    "parentId" TEXT,
    "title" TEXT,
    "content" TEXT NOT NULL,
    "isPinned" BOOLEAN NOT NULL DEFAULT false,
    "isResolved" BOOLEAN NOT NULL DEFAULT false,
    "isLocked" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CourseDiscussion_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "CourseDiscussion_courseId_createdAt_idx" ON "CourseDiscussion"("courseId", "createdAt");
CREATE INDEX IF NOT EXISTS "CourseDiscussion_lessonId_idx" ON "CourseDiscussion"("lessonId");
CREATE INDEX IF NOT EXISTS "CourseDiscussion_parentId_idx" ON "CourseDiscussion"("parentId");
CREATE INDEX IF NOT EXISTS "CourseDiscussion_authorId_idx" ON "CourseDiscussion"("authorId");

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CourseDiscussion_courseId_fkey') THEN
        ALTER TABLE "CourseDiscussion"
        ADD CONSTRAINT "CourseDiscussion_courseId_fkey"
        FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CourseDiscussion_lessonId_fkey') THEN
        ALTER TABLE "CourseDiscussion"
        ADD CONSTRAINT "CourseDiscussion_lessonId_fkey"
        FOREIGN KEY ("lessonId") REFERENCES "Lesson"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CourseDiscussion_authorId_fkey') THEN
        ALTER TABLE "CourseDiscussion"
        ADD CONSTRAINT "CourseDiscussion_authorId_fkey"
        FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CourseDiscussion_parentId_fkey') THEN
        ALTER TABLE "CourseDiscussion"
        ADD CONSTRAINT "CourseDiscussion_parentId_fkey"
        FOREIGN KEY ("parentId") REFERENCES "CourseDiscussion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

-- 5. TrainingSession & SessionAttendance
CREATE TABLE IF NOT EXISTS "TrainingSession" (
    "id" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "cohortId" TEXT,
    "instructorId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "scheduledStart" TIMESTAMP(3) NOT NULL,
    "scheduledEnd" TIMESTAMP(3) NOT NULL,
    "meetingLink" TEXT,
    "location" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TrainingSession_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "TrainingSession_courseId_scheduledStart_idx" ON "TrainingSession"("courseId", "scheduledStart");
CREATE INDEX IF NOT EXISTS "TrainingSession_cohortId_idx" ON "TrainingSession"("cohortId");
CREATE INDEX IF NOT EXISTS "TrainingSession_instructorId_idx" ON "TrainingSession"("instructorId");

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'TrainingSession_courseId_fkey') THEN
        ALTER TABLE "TrainingSession"
        ADD CONSTRAINT "TrainingSession_courseId_fkey"
        FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'TrainingSession_cohortId_fkey') THEN
        ALTER TABLE "TrainingSession"
        ADD CONSTRAINT "TrainingSession_cohortId_fkey"
        FOREIGN KEY ("cohortId") REFERENCES "Cohort"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'TrainingSession_instructorId_fkey') THEN
        ALTER TABLE "TrainingSession"
        ADD CONSTRAINT "TrainingSession_instructorId_fkey"
        FOREIGN KEY ("instructorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS "SessionAttendance" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "markedById" TEXT,
    "status" "AttendanceStatus" NOT NULL DEFAULT 'PRESENT',
    "notes" TEXT,
    "markedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SessionAttendance_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "SessionAttendance_sessionId_studentId_key" ON "SessionAttendance"("sessionId", "studentId");
CREATE INDEX IF NOT EXISTS "SessionAttendance_sessionId_idx" ON "SessionAttendance"("sessionId");
CREATE INDEX IF NOT EXISTS "SessionAttendance_studentId_idx" ON "SessionAttendance"("studentId");
CREATE INDEX IF NOT EXISTS "SessionAttendance_status_idx" ON "SessionAttendance"("status");

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'SessionAttendance_sessionId_fkey') THEN
        ALTER TABLE "SessionAttendance"
        ADD CONSTRAINT "SessionAttendance_sessionId_fkey"
        FOREIGN KEY ("sessionId") REFERENCES "TrainingSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'SessionAttendance_studentId_fkey') THEN
        ALTER TABLE "SessionAttendance"
        ADD CONSTRAINT "SessionAttendance_studentId_fkey"
        FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'SessionAttendance_markedById_fkey') THEN
        ALTER TABLE "SessionAttendance"
        ADD CONSTRAINT "SessionAttendance_markedById_fkey"
        FOREIGN KEY ("markedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;
