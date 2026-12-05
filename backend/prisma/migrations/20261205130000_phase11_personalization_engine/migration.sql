-- Phase 11: Personalized Learning Path, Prerequisites, Learning Goals & Recommendation Dismissals
-- Additive, idempotent migration preserving all existing data.

DO $$ BEGIN
    CREATE TYPE "LearningGoalType" AS ENUM (
        'COURSE_COMPLETION',
        'COMPETENCY_TARGET',
        'ASSESSMENT_SCORE',
        'LESSONS_COMPLETED',
        'CUSTOM'
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE "LearningGoalStatus" AS ENUM ('ACTIVE', 'COMPLETED', 'ARCHIVED');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "CoursePrerequisite" (
    "id" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "prerequisiteCourseId" TEXT NOT NULL,
    "isMandatory" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CoursePrerequisite_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "CoursePrerequisite_courseId_prerequisiteCourseId_key"
    ON "CoursePrerequisite"("courseId", "prerequisiteCourseId");
CREATE INDEX IF NOT EXISTS "CoursePrerequisite_courseId_idx" ON "CoursePrerequisite"("courseId");
CREATE INDEX IF NOT EXISTS "CoursePrerequisite_prerequisiteCourseId_idx" ON "CoursePrerequisite"("prerequisiteCourseId");

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CoursePrerequisite_courseId_fkey') THEN
        ALTER TABLE "CoursePrerequisite"
            ADD CONSTRAINT "CoursePrerequisite_courseId_fkey"
            FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CoursePrerequisite_prerequisiteCourseId_fkey') THEN
        ALTER TABLE "CoursePrerequisite"
            ADD CONSTRAINT "CoursePrerequisite_prerequisiteCourseId_fkey"
            FOREIGN KEY ("prerequisiteCourseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS "LearningGoal" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "goalType" "LearningGoalType" NOT NULL DEFAULT 'CUSTOM',
    "targetCourseId" TEXT,
    "targetCompetencyId" TEXT,
    "targetValue" INTEGER NOT NULL DEFAULT 100,
    "targetDate" TIMESTAMP(3),
    "status" "LearningGoalStatus" NOT NULL DEFAULT 'ACTIVE',
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LearningGoal_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "LearningGoal_studentId_status_idx" ON "LearningGoal"("studentId", "status");
CREATE INDEX IF NOT EXISTS "LearningGoal_targetCourseId_idx" ON "LearningGoal"("targetCourseId");
CREATE INDEX IF NOT EXISTS "LearningGoal_targetCompetencyId_idx" ON "LearningGoal"("targetCompetencyId");

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LearningGoal_studentId_fkey') THEN
        ALTER TABLE "LearningGoal"
            ADD CONSTRAINT "LearningGoal_studentId_fkey"
            FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LearningGoal_targetCourseId_fkey') THEN
        ALTER TABLE "LearningGoal"
            ADD CONSTRAINT "LearningGoal_targetCourseId_fkey"
            FOREIGN KEY ("targetCourseId") REFERENCES "Course"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LearningGoal_targetCompetencyId_fkey') THEN
        ALTER TABLE "LearningGoal"
            ADD CONSTRAINT "LearningGoal_targetCompetencyId_fkey"
            FOREIGN KEY ("targetCompetencyId") REFERENCES "Competency"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS "RecommendationDismissal" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "recommendationKey" TEXT NOT NULL,
    "recommendationType" TEXT NOT NULL,
    "reasonNote" TEXT,
    "dismissedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "RecommendationDismissal_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "RecommendationDismissal_studentId_recommendationKey_key"
    ON "RecommendationDismissal"("studentId", "recommendationKey");
CREATE INDEX IF NOT EXISTS "RecommendationDismissal_studentId_idx" ON "RecommendationDismissal"("studentId");

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'RecommendationDismissal_studentId_fkey') THEN
        ALTER TABLE "RecommendationDismissal"
            ADD CONSTRAINT "RecommendationDismissal_studentId_fkey"
            FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;
