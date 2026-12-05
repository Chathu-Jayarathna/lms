-- Phase 7: Student Learning Experience (Bookmarks, Study History, Resume Lesson & Personal Preferences)
-- Strictly additive migration preserving existing records.

-- 1. Create LearningActivityEvent enum
DO $$ BEGIN
    CREATE TYPE "LearningActivityEvent" AS ENUM (
        'COURSE_ENROLLED',
        'LESSON_VIEWED',
        'LESSON_COMPLETED',
        'RESOURCE_DOWNLOADED',
        'BOOKMARK_ADDED',
        'QUIZ_SUBMITTED'
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- 2. Personal learning settings on User
ALTER TABLE "User"
    ADD COLUMN IF NOT EXISTS "bio" TEXT,
    ADD COLUMN IF NOT EXISTS "timezone" TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    ADD COLUMN IF NOT EXISTS "dailyGoalMinutes" INTEGER NOT NULL DEFAULT 30,
    ADD COLUMN IF NOT EXISTS "emailNotifications" BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN IF NOT EXISTS "studyReminders" BOOLEAN NOT NULL DEFAULT true;

-- 3. Resume-learning pointer on Enrollment
ALTER TABLE "Enrollment"
    ADD COLUMN IF NOT EXISTS "lastAccessedAt" TIMESTAMP(3),
    ADD COLUMN IF NOT EXISTS "lastLessonId" TEXT;

CREATE INDEX IF NOT EXISTS "Enrollment_lastLessonId_idx" ON "Enrollment"("lastLessonId");

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Enrollment_lastLessonId_fkey') THEN
        ALTER TABLE "Enrollment"
        ADD CONSTRAINT "Enrollment_lastLessonId_fkey"
        FOREIGN KEY ("lastLessonId") REFERENCES "Lesson"("id")
        ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;

-- 4. Study tracking columns on LessonProgress
ALTER TABLE "LessonProgress"
    ADD COLUMN IF NOT EXISTS "lastViewedAt" TIMESTAMP(3),
    ADD COLUMN IF NOT EXISTS "viewCount" INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS "timeSpentSeconds" INTEGER NOT NULL DEFAULT 0;

-- 5. LessonBookmark table
CREATE TABLE IF NOT EXISTS "LessonBookmark" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "lessonId" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LessonBookmark_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "LessonBookmark_userId_lessonId_key" ON "LessonBookmark"("userId", "lessonId");
CREATE INDEX IF NOT EXISTS "LessonBookmark_userId_idx" ON "LessonBookmark"("userId");
CREATE INDEX IF NOT EXISTS "LessonBookmark_courseId_idx" ON "LessonBookmark"("courseId");
CREATE INDEX IF NOT EXISTS "LessonBookmark_lessonId_idx" ON "LessonBookmark"("lessonId");

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LessonBookmark_userId_fkey') THEN
        ALTER TABLE "LessonBookmark"
        ADD CONSTRAINT "LessonBookmark_userId_fkey"
        FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LessonBookmark_lessonId_fkey') THEN
        ALTER TABLE "LessonBookmark"
        ADD CONSTRAINT "LessonBookmark_lessonId_fkey"
        FOREIGN KEY ("lessonId") REFERENCES "Lesson"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LessonBookmark_courseId_fkey') THEN
        ALTER TABLE "LessonBookmark"
        ADD CONSTRAINT "LessonBookmark_courseId_fkey"
        FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

-- 6. LearningActivity table
CREATE TABLE IF NOT EXISTS "LearningActivity" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "courseId" TEXT,
    "lessonId" TEXT,
    "activityType" "LearningActivityEvent" NOT NULL,
    "title" TEXT NOT NULL,
    "metadata" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LearningActivity_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "LearningActivity_userId_createdAt_idx" ON "LearningActivity"("userId", "createdAt");
CREATE INDEX IF NOT EXISTS "LearningActivity_courseId_idx" ON "LearningActivity"("courseId");
CREATE INDEX IF NOT EXISTS "LearningActivity_activityType_idx" ON "LearningActivity"("activityType");

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LearningActivity_userId_fkey') THEN
        ALTER TABLE "LearningActivity"
        ADD CONSTRAINT "LearningActivity_userId_fkey"
        FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LearningActivity_courseId_fkey') THEN
        ALTER TABLE "LearningActivity"
        ADD CONSTRAINT "LearningActivity_courseId_fkey"
        FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LearningActivity_lessonId_fkey') THEN
        ALTER TABLE "LearningActivity"
        ADD CONSTRAINT "LearningActivity_lessonId_fkey"
        FOREIGN KEY ("lessonId") REFERENCES "Lesson"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;
