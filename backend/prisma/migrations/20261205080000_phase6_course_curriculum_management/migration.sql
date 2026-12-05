-- Phase 6: Course & Curriculum Management, Versioning, Resources & Learning Paths
-- Strictly additive migration preserving existing records.

-- 1. Create Phase 6 enums idempotently
DO $$ BEGIN
    CREATE TYPE "DifficultyLevel" AS ENUM ('BEGINNER', 'INTERMEDIATE', 'ADVANCED');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE "CourseVisibility" AS ENUM ('PUBLIC', 'ENROLLED_ONLY', 'COHORT_ONLY', 'PRIVATE');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE "EnrollmentMode" AS ENUM ('SELF_ENROLL', 'ADMIN_ONLY', 'COHORT_RESTRICTED', 'CLOSED');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE "CourseApprovalStatus" AS ENUM ('NONE', 'PENDING_REVIEW', 'APPROVED', 'REJECTED', 'CHANGES_REQUESTED');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE "LessonActivityType" AS ENUM ('READING', 'VIDEO_LECTURE', 'EXERCISE', 'LAB', 'DISCUSSION', 'QUIZ_PREP', 'DOWNLOADABLE');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE "ModuleCompletionRequirement" AS ENUM ('ALL_LESSONS', 'LESSONS_AND_QUIZ', 'MINIMUM_PERCENT');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE "LessonCompletionRequirement" AS ENUM ('VIEW_OR_MARK', 'RESOURCE_DOWNLOAD', 'PASS_QUIZ');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE "ResourceType" AS ENUM ('FILE', 'LINK', 'VIDEO', 'DOCUMENT');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- 2. Extend Course table additively
ALTER TABLE "Course"
    ADD COLUMN IF NOT EXISTS "category" TEXT,
    ADD COLUMN IF NOT EXISTS "learningObjectives" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    ADD COLUMN IF NOT EXISTS "prerequisites" TEXT,
    ADD COLUMN IF NOT EXISTS "difficultyLevel" "DifficultyLevel" NOT NULL DEFAULT 'BEGINNER',
    ADD COLUMN IF NOT EXISTS "estimatedDurationMinutes" INTEGER,
    ADD COLUMN IF NOT EXISTS "visibility" "CourseVisibility" NOT NULL DEFAULT 'PUBLIC',
    ADD COLUMN IF NOT EXISTS "enrollmentMode" "EnrollmentMode" NOT NULL DEFAULT 'SELF_ENROLL',
    ADD COLUMN IF NOT EXISTS "maxEnrollments" INTEGER,
    ADD COLUMN IF NOT EXISTS "enrollmentDeadline" TIMESTAMP(3),
    ADD COLUMN IF NOT EXISTS "approvalStatus" "CourseApprovalStatus" NOT NULL DEFAULT 'NONE',
    ADD COLUMN IF NOT EXISTS "submittedForApprovalAt" TIMESTAMP(3),
    ADD COLUMN IF NOT EXISTS "reviewedAt" TIMESTAMP(3),
    ADD COLUMN IF NOT EXISTS "reviewedById" TEXT,
    ADD COLUMN IF NOT EXISTS "reviewFeedback" TEXT,
    ADD COLUMN IF NOT EXISTS "version" INTEGER NOT NULL DEFAULT 1,
    ADD COLUMN IF NOT EXISTS "isDemo" BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS "Course_category_idx" ON "Course"("category");
CREATE INDEX IF NOT EXISTS "Course_difficultyLevel_idx" ON "Course"("difficultyLevel");
CREATE INDEX IF NOT EXISTS "Course_visibility_idx" ON "Course"("visibility");
CREATE INDEX IF NOT EXISTS "Course_approvalStatus_idx" ON "Course"("approvalStatus");

-- Backfill already-published courses as APPROVED cleanly without altering drafts
UPDATE "Course"
SET "approvalStatus" = 'APPROVED',
    "reviewedAt" = COALESCE("reviewedAt", CURRENT_TIMESTAMP)
WHERE "publicationStatus" = 'PUBLISHED' AND "approvalStatus" = 'NONE';

-- 3. Extend Module table additively
ALTER TABLE "Module"
    ADD COLUMN IF NOT EXISTS "learningObjectives" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    ADD COLUMN IF NOT EXISTS "estimatedDurationMinutes" INTEGER,
    ADD COLUMN IF NOT EXISTS "completionRequirement" "ModuleCompletionRequirement" NOT NULL DEFAULT 'ALL_LESSONS';

-- 4. Extend Lesson table additively
ALTER TABLE "Lesson"
    ADD COLUMN IF NOT EXISTS "description" TEXT,
    ADD COLUMN IF NOT EXISTS "learningObjectives" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    ADD COLUMN IF NOT EXISTS "activityType" "LessonActivityType" NOT NULL DEFAULT 'READING',
    ADD COLUMN IF NOT EXISTS "completionRequirement" "LessonCompletionRequirement" NOT NULL DEFAULT 'VIEW_OR_MARK';

-- 5. Extend Quiz table with optional Module link
ALTER TABLE "Quiz"
    ADD COLUMN IF NOT EXISTS "moduleId" TEXT;

CREATE INDEX IF NOT EXISTS "Quiz_moduleId_idx" ON "Quiz"("moduleId");

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Quiz_moduleId_fkey') THEN
        ALTER TABLE "Quiz"
        ADD CONSTRAINT "Quiz_moduleId_fkey"
        FOREIGN KEY ("moduleId") REFERENCES "Module"("id")
        ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;

-- 6. Create CourseVersion table
CREATE TABLE IF NOT EXISTS "CourseVersion" (
    "id" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "versionNumber" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "summaryNote" TEXT,
    "snapshotJson" TEXT NOT NULL,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CourseVersion_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "CourseVersion_courseId_versionNumber_key" ON "CourseVersion"("courseId", "versionNumber");
CREATE INDEX IF NOT EXISTS "CourseVersion_courseId_idx" ON "CourseVersion"("courseId");

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CourseVersion_courseId_fkey') THEN
        ALTER TABLE "CourseVersion"
        ADD CONSTRAINT "CourseVersion_courseId_fkey"
        FOREIGN KEY ("courseId") REFERENCES "Course"("id")
        ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

-- 7. Create LessonResource table
CREATE TABLE IF NOT EXISTS "LessonResource" (
    "id" TEXT NOT NULL,
    "lessonId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "resourceType" "ResourceType" NOT NULL DEFAULT 'LINK',
    "url" TEXT NOT NULL,
    "mimeType" TEXT,
    "fileSizeBytes" INTEGER,
    "ordering" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LessonResource_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "LessonResource_lessonId_idx" ON "LessonResource"("lessonId");

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LessonResource_lessonId_fkey') THEN
        ALTER TABLE "LessonResource"
        ADD CONSTRAINT "LessonResource_lessonId_fkey"
        FOREIGN KEY ("lessonId") REFERENCES "Lesson"("id")
        ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

-- 8. Create LearningPath & LearningPathCourse tables
CREATE TABLE IF NOT EXISTS "LearningPath" (
    "id" TEXT NOT NULL,
    "programmeId" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "difficultyLevel" "DifficultyLevel" NOT NULL DEFAULT 'BEGINNER',
    "estimatedHours" INTEGER,
    "status" "PublicationStatus" NOT NULL DEFAULT 'PUBLISHED',
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LearningPath_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "LearningPath_programmeId_idx" ON "LearningPath"("programmeId");
CREATE INDEX IF NOT EXISTS "LearningPath_status_idx" ON "LearningPath"("status");

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LearningPath_programmeId_fkey') THEN
        ALTER TABLE "LearningPath"
        ADD CONSTRAINT "LearningPath_programmeId_fkey"
        FOREIGN KEY ("programmeId") REFERENCES "Programme"("id")
        ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS "LearningPathCourse" (
    "id" TEXT NOT NULL,
    "learningPathId" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "stepOrder" INTEGER NOT NULL,
    "isRequired" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "LearningPathCourse_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "LearningPathCourse_learningPathId_courseId_key" ON "LearningPathCourse"("learningPathId", "courseId");
CREATE UNIQUE INDEX IF NOT EXISTS "LearningPathCourse_learningPathId_stepOrder_key" ON "LearningPathCourse"("learningPathId", "stepOrder");
CREATE INDEX IF NOT EXISTS "LearningPathCourse_learningPathId_idx" ON "LearningPathCourse"("learningPathId");
CREATE INDEX IF NOT EXISTS "LearningPathCourse_courseId_idx" ON "LearningPathCourse"("courseId");

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LearningPathCourse_learningPathId_fkey') THEN
        ALTER TABLE "LearningPathCourse"
        ADD CONSTRAINT "LearningPathCourse_learningPathId_fkey"
        FOREIGN KEY ("learningPathId") REFERENCES "LearningPath"("id")
        ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LearningPathCourse_courseId_fkey') THEN
        ALTER TABLE "LearningPathCourse"
        ADD CONSTRAINT "LearningPathCourse_courseId_fkey"
        FOREIGN KEY ("courseId") REFERENCES "Course"("id")
        ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;
