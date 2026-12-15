-- Phase 2 Microsoft Certification Programmes: Rich Programme Metadata, Poster Certifications, Progression & Audit Fields

ALTER TABLE "Programme"
  ADD COLUMN IF NOT EXISTS "code" TEXT,
  ADD COLUMN IF NOT EXISTS "shortDescription" TEXT,
  ADD COLUMN IF NOT EXISTS "certificationCategory" TEXT,
  ADD COLUMN IF NOT EXISTS "certificationLevel" TEXT,
  ADD COLUMN IF NOT EXISTS "targetRole" TEXT,
  ADD COLUMN IF NOT EXISTS "learningObjectives" TEXT[] DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS "skillsCovered" TEXT[] DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS "prerequisitesSummary" TEXT,
  ADD COLUMN IF NOT EXISTS "estimatedDurationHours" INTEGER,
  ADD COLUMN IF NOT EXISTS "iconName" TEXT,
  ADD COLUMN IF NOT EXISTS "imageUrl" TEXT,
  ADD COLUMN IF NOT EXISTS "displayOrder" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "publishedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "archivedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "createdById" TEXT,
  ADD COLUMN IF NOT EXISTS "updatedById" TEXT;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'Programme_createdById_fkey'
  ) THEN
    ALTER TABLE "Programme"
      ADD CONSTRAINT "Programme_createdById_fkey"
      FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'Programme_updatedById_fkey'
  ) THEN
    ALTER TABLE "Programme"
      ADD CONSTRAINT "Programme_updatedById_fkey"
      FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS "Programme_code_key" ON "Programme"("code");
CREATE INDEX IF NOT EXISTS "Programme_certificationCategory_idx" ON "Programme"("certificationCategory");
CREATE INDEX IF NOT EXISTS "Programme_certificationLevel_idx" ON "Programme"("certificationLevel");
CREATE INDEX IF NOT EXISTS "Programme_displayOrder_idx" ON "Programme"("displayOrder");

CREATE TABLE IF NOT EXISTS "ProgrammeCertification" (
  "id" TEXT NOT NULL,
  "programmeId" TEXT NOT NULL,
  "examCode" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "certificationType" TEXT NOT NULL DEFAULT 'Microsoft technical',
  "level" TEXT NOT NULL,
  "isExpert" BOOLEAN NOT NULL DEFAULT false,
  "hasPrerequisites" BOOLEAN NOT NULL DEFAULT false,
  "isNew" BOOLEAN NOT NULL DEFAULT false,
  "displayOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "ProgrammeCertification_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ProgrammeCertification_programmeId_fkey" FOREIGN KEY ("programmeId") REFERENCES "Programme"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "ProgrammeCertification_programmeId_examCode_key" ON "ProgrammeCertification"("programmeId", "examCode");
CREATE INDEX IF NOT EXISTS "ProgrammeCertification_examCode_idx" ON "ProgrammeCertification"("examCode");
CREATE INDEX IF NOT EXISTS "ProgrammeCertification_certificationType_idx" ON "ProgrammeCertification"("certificationType");
CREATE INDEX IF NOT EXISTS "ProgrammeCertification_level_idx" ON "ProgrammeCertification"("level");

CREATE TABLE IF NOT EXISTS "ProgrammePrerequisite" (
  "id" TEXT NOT NULL,
  "programmeId" TEXT NOT NULL,
  "prerequisiteProgrammeId" TEXT NOT NULL,
  "relationType" TEXT NOT NULL DEFAULT 'RECOMMENDED',
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "ProgrammePrerequisite_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ProgrammePrerequisite_programmeId_fkey" FOREIGN KEY ("programmeId") REFERENCES "Programme"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ProgrammePrerequisite_prerequisiteProgrammeId_fkey" FOREIGN KEY ("prerequisiteProgrammeId") REFERENCES "Programme"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "ProgrammePrerequisite_programmeId_prerequisiteProgrammeId_key" ON "ProgrammePrerequisite"("programmeId", "prerequisiteProgrammeId");
CREATE INDEX IF NOT EXISTS "ProgrammePrerequisite_programmeId_idx" ON "ProgrammePrerequisite"("programmeId");
CREATE INDEX IF NOT EXISTS "ProgrammePrerequisite_prerequisiteProgrammeId_idx" ON "ProgrammePrerequisite"("prerequisiteProgrammeId");
