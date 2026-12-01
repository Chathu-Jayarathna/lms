-- Additive Phase 1 Stabilization Schema Parity Migration
-- Preserves all existing data across the 15 normalized LMS tables.

ALTER TABLE "Lesson" ADD COLUMN IF NOT EXISTS "durationMinutes" INTEGER;

ALTER TABLE "QuizAttempt" ADD COLUMN IF NOT EXISTS "overallFeedback" TEXT;
ALTER TABLE "QuizAttempt" ADD COLUMN IF NOT EXISTS "gradedById" TEXT;
ALTER TABLE "QuizAttempt" ADD COLUMN IF NOT EXISTS "gradedAt" TIMESTAMP(3);

ALTER TABLE "Notification" ADD COLUMN IF NOT EXISTS "courseId" TEXT;
CREATE INDEX IF NOT EXISTS "Notification_courseId_idx" ON "Notification"("courseId");
