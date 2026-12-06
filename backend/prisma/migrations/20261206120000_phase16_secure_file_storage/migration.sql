-- Phase 16: Secure File Storage Metadata, Versioning, Retention & Attachment Fields (Additive & Idempotent)

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'FileCategory') THEN
    CREATE TYPE "FileCategory" AS ENUM (
      'COURSE_MATERIAL',
      'LESSON_ATTACHMENT',
      'ASSIGNMENT_ATTACHMENT',
      'STUDENT_SUBMISSION',
      'TRAINER_FEEDBACK',
      'PROFILE_IMAGE'
    );
  END IF;
END $$;

ALTER TABLE "User"
  ADD COLUMN IF NOT EXISTS "avatarFileId" TEXT,
  ADD COLUMN IF NOT EXISTS "avatarUrl" TEXT;

ALTER TABLE "LessonResource"
  ADD COLUMN IF NOT EXISTS "storedFileId" TEXT;

ALTER TABLE "Assignment"
  ADD COLUMN IF NOT EXISTS "attachmentFileId" TEXT,
  ADD COLUMN IF NOT EXISTS "attachmentUrl" TEXT,
  ADD COLUMN IF NOT EXISTS "attachmentName" TEXT;

ALTER TABLE "AssignmentSubmission"
  ADD COLUMN IF NOT EXISTS "feedbackAttachmentFileId" TEXT,
  ADD COLUMN IF NOT EXISTS "feedbackAttachmentUrl" TEXT;

CREATE TABLE IF NOT EXISTS "StoredFile" (
  "id" TEXT NOT NULL,
  "originalName" TEXT NOT NULL,
  "sanitizedName" TEXT NOT NULL,
  "mimeType" TEXT NOT NULL,
  "extension" TEXT NOT NULL,
  "sizeBytes" INTEGER NOT NULL,
  "sha256Checksum" TEXT NOT NULL,
  "category" "FileCategory" NOT NULL DEFAULT 'COURSE_MATERIAL',
  "uploaderId" TEXT NOT NULL,
  "courseId" TEXT,
  "lessonId" TEXT,
  "assignmentId" TEXT,
  "submissionId" TEXT,
  "recipientUserId" TEXT,
  "isSubmission" BOOLEAN NOT NULL DEFAULT false,
  "scanStatus" TEXT NOT NULL DEFAULT 'CLEAN',
  "scanEngine" TEXT NOT NULL DEFAULT 'BUILTIN_HEURISTIC',
  "scanDetails" TEXT,
  "versionGroupId" TEXT NOT NULL,
  "versionNumber" INTEGER NOT NULL DEFAULT 1,
  "isLatestVersion" BOOLEAN NOT NULL DEFAULT true,
  "retentionDays" INTEGER,
  "expiresAt" TIMESTAMP(3),
  "deletedAt" TIMESTAMP(3),
  "deletedById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "StoredFile_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "StoredFile_uploaderId_fkey" FOREIGN KEY ("uploaderId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "StoredFile_uploaderId_idx" ON "StoredFile"("uploaderId");
CREATE INDEX IF NOT EXISTS "StoredFile_courseId_idx" ON "StoredFile"("courseId");
CREATE INDEX IF NOT EXISTS "StoredFile_category_idx" ON "StoredFile"("category");
CREATE INDEX IF NOT EXISTS "StoredFile_versionGroupId_idx" ON "StoredFile"("versionGroupId");
CREATE INDEX IF NOT EXISTS "StoredFile_deletedAt_idx" ON "StoredFile"("deletedAt");
CREATE INDEX IF NOT EXISTS "StoredFile_expiresAt_idx" ON "StoredFile"("expiresAt");
