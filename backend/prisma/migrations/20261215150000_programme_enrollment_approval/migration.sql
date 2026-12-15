-- CreateEnum
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'ProgrammeEnrollmentStatus') THEN
    CREATE TYPE "ProgrammeEnrollmentStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
  END IF;
END $$;

-- CreateTable
CREATE TABLE IF NOT EXISTS "ProgrammeEnrollment" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "programmeId" TEXT NOT NULL,
    "status" "ProgrammeEnrollmentStatus" NOT NULL DEFAULT 'PENDING',
    "requestNotes" TEXT,
    "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "rejectionReason" TEXT,
    "approvedAt" TIMESTAMP(3),
    "submissionCount" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProgrammeEnrollment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "ProgrammeEnrollmentHistory" (
    "id" TEXT NOT NULL,
    "programmeEnrollmentId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "fromStatus" TEXT,
    "toStatus" "ProgrammeEnrollmentStatus" NOT NULL,
    "actorId" TEXT,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProgrammeEnrollmentHistory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "ProgrammeEnrollment_studentId_programmeId_key" ON "ProgrammeEnrollment"("studentId", "programmeId");
CREATE INDEX IF NOT EXISTS "ProgrammeEnrollment_studentId_idx" ON "ProgrammeEnrollment"("studentId");
CREATE INDEX IF NOT EXISTS "ProgrammeEnrollment_programmeId_idx" ON "ProgrammeEnrollment"("programmeId");
CREATE INDEX IF NOT EXISTS "ProgrammeEnrollment_status_idx" ON "ProgrammeEnrollment"("status");
CREATE INDEX IF NOT EXISTS "ProgrammeEnrollment_requestedAt_idx" ON "ProgrammeEnrollment"("requestedAt");

CREATE INDEX IF NOT EXISTS "ProgrammeEnrollmentHistory_programmeEnrollmentId_createdAt_idx" ON "ProgrammeEnrollmentHistory"("programmeEnrollmentId", "createdAt");
CREATE INDEX IF NOT EXISTS "ProgrammeEnrollmentHistory_actorId_idx" ON "ProgrammeEnrollmentHistory"("actorId");

-- AddForeignKey
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ProgrammeEnrollment_studentId_fkey') THEN
    ALTER TABLE "ProgrammeEnrollment" ADD CONSTRAINT "ProgrammeEnrollment_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ProgrammeEnrollment_programmeId_fkey') THEN
    ALTER TABLE "ProgrammeEnrollment" ADD CONSTRAINT "ProgrammeEnrollment_programmeId_fkey" FOREIGN KEY ("programmeId") REFERENCES "Programme"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ProgrammeEnrollment_reviewedById_fkey') THEN
    ALTER TABLE "ProgrammeEnrollment" ADD CONSTRAINT "ProgrammeEnrollment_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ProgrammeEnrollmentHistory_programmeEnrollmentId_fkey') THEN
    ALTER TABLE "ProgrammeEnrollmentHistory" ADD CONSTRAINT "ProgrammeEnrollmentHistory_programmeEnrollmentId_fkey" FOREIGN KEY ("programmeEnrollmentId") REFERENCES "ProgrammeEnrollment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ProgrammeEnrollmentHistory_actorId_fkey') THEN
    ALTER TABLE "ProgrammeEnrollmentHistory" ADD CONSTRAINT "ProgrammeEnrollmentHistory_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

-- Backfill APPROVED ProgrammeEnrollment records for existing students with historical course enrollments or active cohort memberships
INSERT INTO "ProgrammeEnrollment" ("id", "studentId", "programmeId", "status", "requestedAt", "reviewedAt", "approvedAt", "createdAt", "updatedAt")
SELECT
  md5(src."studentId" || ':' || src."programmeId")::uuid::text,
  src."studentId",
  src."programmeId",
  'APPROVED'::"ProgrammeEnrollmentStatus",
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM (
  SELECT DISTINCT e."userId" AS "studentId", c."programmeId" AS "programmeId"
  FROM "Enrollment" e
  JOIN "Course" c ON c."id" = e."courseId"
  WHERE c."programmeId" IS NOT NULL AND e."status" <> 'DROPPED'
  UNION
  SELECT DISTINCT cm."userId" AS "studentId", ch."programmeId" AS "programmeId"
  FROM "CohortMember" cm
  JOIN "Cohort" ch ON ch."id" = cm."cohortId"
  WHERE ch."programmeId" IS NOT NULL AND cm."status" = 'ACTIVE'
) src
ON CONFLICT ("studentId", "programmeId") DO NOTHING;

INSERT INTO "ProgrammeEnrollmentHistory" ("id", "programmeEnrollmentId", "action", "fromStatus", "toStatus", "reason", "createdAt")
SELECT
  md5('hist:' || pe."id")::uuid::text,
  pe."id",
  'HISTORICAL_BACKFILL',
  NULL,
  'APPROVED'::"ProgrammeEnrollmentStatus",
  'Backfilled from pre-existing active learner enrollment or cohort membership.',
  CURRENT_TIMESTAMP
FROM "ProgrammeEnrollment" pe
WHERE NOT EXISTS (
  SELECT 1 FROM "ProgrammeEnrollmentHistory" h WHERE h."programmeEnrollmentId" = pe."id"
);
