-- Phase 3: Microsoft Certification Course Catalogue Alignment & Safe Legacy Retirement Metadata

ALTER TABLE "Course"
  ADD COLUMN IF NOT EXISTS "code" TEXT,
  ADD COLUMN IF NOT EXISTS "examCode" TEXT,
  ADD COLUMN IF NOT EXISTS "certificationTitle" TEXT,
  ADD COLUMN IF NOT EXISTS "certificationType" TEXT,
  ADD COLUMN IF NOT EXISTS "certificationLevel" TEXT,
  ADD COLUMN IF NOT EXISTS "isMicrosoftAligned" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "skillsCovered" TEXT[] DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS "archivedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "retiredReason" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "Course_code_key" ON "Course"("code");
CREATE INDEX IF NOT EXISTS "Course_examCode_idx" ON "Course"("examCode");
CREATE INDEX IF NOT EXISTS "Course_certificationLevel_idx" ON "Course"("certificationLevel");
CREATE INDEX IF NOT EXISTS "Course_isMicrosoftAligned_idx" ON "Course"("isMicrosoftAligned");
