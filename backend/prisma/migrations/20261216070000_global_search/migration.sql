-- CreateTable
CREATE TABLE IF NOT EXISTS "SearchHistory" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "query" TEXT NOT NULL,
    "queryKey" TEXT NOT NULL,
    "searchCount" INTEGER NOT NULL DEFAULT 1,
    "lastResultCount" INTEGER NOT NULL DEFAULT 0,
    "usedAi" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSearchedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SearchHistory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "SearchHistory_userId_queryKey_key" ON "SearchHistory"("userId", "queryKey");
CREATE INDEX IF NOT EXISTS "SearchHistory_userId_lastSearchedAt_idx" ON "SearchHistory"("userId", "lastSearchedAt");

-- AddForeignKey
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'SearchHistory_userId_fkey') THEN
    ALTER TABLE "SearchHistory" ADD CONSTRAINT "SearchHistory_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- Composite indexes supporting role-scoped global search filters
CREATE INDEX IF NOT EXISTS "Course_publicationStatus_approvalStatus_visibility_idx"
  ON "Course"("publicationStatus", "approvalStatus", "visibility");
CREATE INDEX IF NOT EXISTS "Notification_recipientId_type_createdAt_idx"
  ON "Notification"("recipientId", "type", "createdAt");
CREATE INDEX IF NOT EXISTS "Assignment_courseId_status_idx" ON "Assignment"("courseId", "status");
CREATE INDEX IF NOT EXISTS "Quiz_courseId_publicationStatus_idx" ON "Quiz"("courseId", "publicationStatus");
CREATE INDEX IF NOT EXISTS "LessonResource_lessonId_idx" ON "LessonResource"("lessonId");

-- Optional trigram indexes: accelerate ILIKE '%term%' lookups on PostgreSQL when pg_trgm is available.
-- Safely skipped on engines without the extension (e.g. embedded PGlite dev database).
DO $$
BEGIN
  CREATE EXTENSION IF NOT EXISTS pg_trgm;
  CREATE INDEX IF NOT EXISTS "Course_title_trgm_idx" ON "Course" USING gin ("title" gin_trgm_ops);
  CREATE INDEX IF NOT EXISTS "Programme_title_trgm_idx" ON "Programme" USING gin ("title" gin_trgm_ops);
  CREATE INDEX IF NOT EXISTS "Lesson_title_trgm_idx" ON "Lesson" USING gin ("title" gin_trgm_ops);
  CREATE INDEX IF NOT EXISTS "User_name_trgm_idx" ON "User" USING gin ("name" gin_trgm_ops);
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'pg_trgm indexes skipped: %', SQLERRM;
END $$;