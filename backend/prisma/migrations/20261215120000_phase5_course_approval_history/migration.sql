-- Phase 5: Course Approval Workflow, Unpublish Lifecycle & Persistent Review History

ALTER TABLE "Course"
  ADD COLUMN IF NOT EXISTS "lastPublishedAt" TIMESTAMP(3);

-- Backfill lastPublishedAt cleanly for already-published courses so UNPUBLISHED vs DRAFT distinction stays accurate
UPDATE "Course"
SET "lastPublishedAt" = COALESCE("updatedAt", "createdAt", NOW())
WHERE "publicationStatus" = 'PUBLISHED' AND "lastPublishedAt" IS NULL;

CREATE TABLE IF NOT EXISTS "CourseReviewHistory" (
  "id" TEXT NOT NULL,
  "courseId" TEXT NOT NULL,
  "actorId" TEXT,
  "actorName" TEXT,
  "actorRole" "Role",
  "action" TEXT NOT NULL,
  "fromApprovalStatus" "CourseApprovalStatus" NOT NULL,
  "toApprovalStatus" "CourseApprovalStatus" NOT NULL,
  "fromPublicationStatus" "PublicationStatus" NOT NULL,
  "toPublicationStatus" "PublicationStatus" NOT NULL,
  "comments" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "CourseReviewHistory_pkey" PRIMARY KEY ("id")
);

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CourseReviewHistory_courseId_fkey') THEN
    ALTER TABLE "CourseReviewHistory"
      ADD CONSTRAINT "CourseReviewHistory_courseId_fkey"
      FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CourseReviewHistory_actorId_fkey') THEN
    ALTER TABLE "CourseReviewHistory"
      ADD CONSTRAINT "CourseReviewHistory_actorId_fkey"
      FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "CourseReviewHistory_courseId_createdAt_idx" ON "CourseReviewHistory"("courseId", "createdAt");
CREATE INDEX IF NOT EXISTS "CourseReviewHistory_actorId_idx" ON "CourseReviewHistory"("actorId");
CREATE INDEX IF NOT EXISTS "CourseReviewHistory_action_idx" ON "CourseReviewHistory"("action");
