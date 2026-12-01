-- Phase 2 Architecture & Database Integrity Additive Migration
-- Non-destructive, idempotent, preserves 100% of existing data and tables.

-- 1. Justified audit & domain configuration columns on existing tables
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "lastLoginAt" TIMESTAMP(3);
ALTER TABLE "Module" ADD COLUMN IF NOT EXISTS "publicationStatus" "PublicationStatus" NOT NULL DEFAULT 'PUBLISHED';
ALTER TABLE "Quiz" ADD COLUMN IF NOT EXISTS "passingPercentage" INTEGER NOT NULL DEFAULT 70;
ALTER TABLE "Notification" ADD COLUMN IF NOT EXISTS "senderId" TEXT;

-- 2. Persistent JWT revocation store for session invalidation across restarts
CREATE TABLE IF NOT EXISTS "RevokedToken" (
    "jti" TEXT NOT NULL,
    "userId" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RevokedToken_pkey" PRIMARY KEY ("jti")
);

CREATE INDEX IF NOT EXISTS "RevokedToken_expiresAt_idx" ON "RevokedToken"("expiresAt");
CREATE INDEX IF NOT EXISTS "RevokedToken_userId_idx" ON "RevokedToken"("userId");

-- 3. Composite performance & audit indexes on high-traffic query paths
CREATE INDEX IF NOT EXISTS "Enrollment_courseId_status_idx" ON "Enrollment"("courseId", "status");
CREATE INDEX IF NOT EXISTS "Enrollment_userId_status_idx" ON "Enrollment"("userId", "status");
CREATE INDEX IF NOT EXISTS "Module_publicationStatus_idx" ON "Module"("publicationStatus");
CREATE INDEX IF NOT EXISTS "LessonProgress_userId_isCompleted_idx" ON "LessonProgress"("userId", "isCompleted");
CREATE INDEX IF NOT EXISTS "QuizAttempt_studentId_status_idx" ON "QuizAttempt"("studentId", "status");
CREATE INDEX IF NOT EXISTS "QuizAttempt_quizId_status_idx" ON "QuizAttempt"("quizId", "status");
CREATE INDEX IF NOT EXISTS "QuizAttempt_gradedById_idx" ON "QuizAttempt"("gradedById");
CREATE INDEX IF NOT EXISTS "AIConversation_userId_updatedAt_idx" ON "AIConversation"("userId", "updatedAt");
CREATE INDEX IF NOT EXISTS "Notification_recipientId_isRead_createdAt_idx" ON "Notification"("recipientId", "isRead", "createdAt");
CREATE INDEX IF NOT EXISTS "Notification_senderId_idx" ON "Notification"("senderId");
CREATE INDEX IF NOT EXISTS "AuditLog_entityType_entityId_idx" ON "AuditLog"("entityType", "entityId");
CREATE INDEX IF NOT EXISTS "AuditLog_entityId_idx" ON "AuditLog"("entityId");

-- 4. Referential integrity constraints (idempotent, guarded against missing constraints)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'QuizAttempt_gradedById_fkey') THEN
    ALTER TABLE "QuizAttempt"
      ADD CONSTRAINT "QuizAttempt_gradedById_fkey"
      FOREIGN KEY ("gradedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Notification_courseId_fkey') THEN
    ALTER TABLE "Notification"
      ADD CONSTRAINT "Notification_courseId_fkey"
      FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Notification_senderId_fkey') THEN
    ALTER TABLE "Notification"
      ADD CONSTRAINT "Notification_senderId_fkey"
      FOREIGN KEY ("senderId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
