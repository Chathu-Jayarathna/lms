-- Phase 5 Organization, Users, Cohorts & Training Administration
-- Strictly additive migration preserving existing tables, records, and seeded credentials.

-- 1. Create Phase 5 enums safely
DO $$ BEGIN
    CREATE TYPE "TrainerApprovalStatus" AS ENUM ('NONE', 'PENDING', 'APPROVED', 'REJECTED');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE "CohortType" AS ENUM ('COHORT', 'BATCH', 'TRAINING_GROUP');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE "CohortStatus" AS ENUM ('PLANNED', 'ACTIVE', 'COMPLETED', 'ARCHIVED');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE "CohortMemberStatus" AS ENUM ('ACTIVE', 'COMPLETED', 'WITHDRAWN');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE "TrainerAssignmentRole" AS ENUM ('LEAD_TRAINER', 'CO_TRAINER', 'MENTOR');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- 2. Create Organization table
CREATE TABLE IF NOT EXISTS "Organization" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "code" TEXT,
    "description" TEXT,
    "contactEmail" TEXT,
    "contactPhone" TEXT,
    "website" TEXT,
    "address" TEXT,
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    "isDefault" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Organization_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "Organization_slug_key" ON "Organization"("slug");
CREATE INDEX IF NOT EXISTS "Organization_isDefault_idx" ON "Organization"("isDefault");

-- 3. Create Department table
CREATE TABLE IF NOT EXISTS "Department" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT,
    "description" TEXT,
    "headTrainerId" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Department_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "Department_organizationId_name_key" ON "Department"("organizationId", "name");
CREATE INDEX IF NOT EXISTS "Department_organizationId_idx" ON "Department"("organizationId");
CREATE INDEX IF NOT EXISTS "Department_isActive_idx" ON "Department"("isActive");

-- 4. Create Cohort table (supports COHORT, BATCH, TRAINING_GROUP)
CREATE TABLE IF NOT EXISTS "Cohort" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT,
    "departmentId" TEXT,
    "programmeId" TEXT,
    "leadTrainerId" TEXT,
    "name" TEXT NOT NULL,
    "code" TEXT,
    "cohortType" "CohortType" NOT NULL DEFAULT 'COHORT',
    "status" "CohortStatus" NOT NULL DEFAULT 'ACTIVE',
    "description" TEXT,
    "startDate" TIMESTAMP(3),
    "endDate" TIMESTAMP(3),
    "maxCapacity" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Cohort_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "Cohort_organizationId_idx" ON "Cohort"("organizationId");
CREATE INDEX IF NOT EXISTS "Cohort_departmentId_idx" ON "Cohort"("departmentId");
CREATE INDEX IF NOT EXISTS "Cohort_programmeId_idx" ON "Cohort"("programmeId");
CREATE INDEX IF NOT EXISTS "Cohort_leadTrainerId_idx" ON "Cohort"("leadTrainerId");
CREATE INDEX IF NOT EXISTS "Cohort_cohortType_idx" ON "Cohort"("cohortType");
CREATE INDEX IF NOT EXISTS "Cohort_status_idx" ON "Cohort"("status");

-- 5. Create CohortMember join table
CREATE TABLE IF NOT EXISTS "CohortMember" (
    "id" TEXT NOT NULL,
    "cohortId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "status" "CohortMemberStatus" NOT NULL DEFAULT 'ACTIVE',
    "notes" TEXT,
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CohortMember_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "CohortMember_cohortId_userId_key" ON "CohortMember"("cohortId", "userId");
CREATE INDEX IF NOT EXISTS "CohortMember_cohortId_idx" ON "CohortMember"("cohortId");
CREATE INDEX IF NOT EXISTS "CohortMember_userId_idx" ON "CohortMember"("userId");
CREATE INDEX IF NOT EXISTS "CohortMember_status_idx" ON "CohortMember"("status");

-- 6. Create ProgrammeTrainer join table
CREATE TABLE IF NOT EXISTS "ProgrammeTrainer" (
    "id" TEXT NOT NULL,
    "programmeId" TEXT NOT NULL,
    "trainerId" TEXT NOT NULL,
    "assignmentRole" "TrainerAssignmentRole" NOT NULL DEFAULT 'LEAD_TRAINER',
    "assignedById" TEXT,
    "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ProgrammeTrainer_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "ProgrammeTrainer_programmeId_trainerId_key" ON "ProgrammeTrainer"("programmeId", "trainerId");
CREATE INDEX IF NOT EXISTS "ProgrammeTrainer_programmeId_idx" ON "ProgrammeTrainer"("programmeId");
CREATE INDEX IF NOT EXISTS "ProgrammeTrainer_trainerId_idx" ON "ProgrammeTrainer"("trainerId");

-- 7. Additive columns on User
ALTER TABLE "User"
    ADD COLUMN IF NOT EXISTS "trainerApprovalStatus" "TrainerApprovalStatus" NOT NULL DEFAULT 'NONE',
    ADD COLUMN IF NOT EXISTS "trainerApprovedAt" TIMESTAMP(3),
    ADD COLUMN IF NOT EXISTS "trainerApprovedById" TEXT,
    ADD COLUMN IF NOT EXISTS "trainerApprovalNote" TEXT,
    ADD COLUMN IF NOT EXISTS "organizationId" TEXT,
    ADD COLUMN IF NOT EXISTS "departmentId" TEXT;

CREATE INDEX IF NOT EXISTS "User_trainerApprovalStatus_idx" ON "User"("trainerApprovalStatus");
CREATE INDEX IF NOT EXISTS "User_organizationId_idx" ON "User"("organizationId");
CREATE INDEX IF NOT EXISTS "User_departmentId_idx" ON "User"("departmentId");

-- 8. Additive columns on Programme
ALTER TABLE "Programme"
    ADD COLUMN IF NOT EXISTS "organizationId" TEXT,
    ADD COLUMN IF NOT EXISTS "departmentId" TEXT;

CREATE INDEX IF NOT EXISTS "Programme_organizationId_idx" ON "Programme"("organizationId");
CREATE INDEX IF NOT EXISTS "Programme_departmentId_idx" ON "Programme"("departmentId");

-- 9. Backfill existing INSTRUCTOR users to APPROVED so existing trainers remain functional
UPDATE "User"
SET "trainerApprovalStatus" = 'APPROVED',
    "trainerApprovedAt" = COALESCE("trainerApprovedAt", CURRENT_TIMESTAMP)
WHERE "role" = 'INSTRUCTOR' AND "trainerApprovalStatus" = 'NONE';

-- 10. Ensure a default Organization record exists without altering existing User or Programme rows destructively
INSERT INTO "Organization" ("id", "name", "slug", "code", "description", "timezone", "isDefault")
SELECT
    '00000000-0000-4000-8000-000000000001',
    'Thakral Global Learning Institute',
    'tgl-institute',
    'TGL',
    'Primary employability and workforce development training institute.',
    'Asia/Kolkata',
    true
WHERE NOT EXISTS (SELECT 1 FROM "Organization" WHERE "slug" = 'tgl-institute');

-- 11. Foreign keys with explicit ON DELETE actions (idempotent guards)
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Department_organizationId_fkey') THEN
        ALTER TABLE "Department"
        ADD CONSTRAINT "Department_organizationId_fkey"
        FOREIGN KEY ("organizationId") REFERENCES "Organization"("id")
        ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'User_organizationId_fkey') THEN
        ALTER TABLE "User"
        ADD CONSTRAINT "User_organizationId_fkey"
        FOREIGN KEY ("organizationId") REFERENCES "Organization"("id")
        ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'User_departmentId_fkey') THEN
        ALTER TABLE "User"
        ADD CONSTRAINT "User_departmentId_fkey"
        FOREIGN KEY ("departmentId") REFERENCES "Department"("id")
        ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Programme_organizationId_fkey') THEN
        ALTER TABLE "Programme"
        ADD CONSTRAINT "Programme_organizationId_fkey"
        FOREIGN KEY ("organizationId") REFERENCES "Organization"("id")
        ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Programme_departmentId_fkey') THEN
        ALTER TABLE "Programme"
        ADD CONSTRAINT "Programme_departmentId_fkey"
        FOREIGN KEY ("departmentId") REFERENCES "Department"("id")
        ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Cohort_organizationId_fkey') THEN
        ALTER TABLE "Cohort"
        ADD CONSTRAINT "Cohort_organizationId_fkey"
        FOREIGN KEY ("organizationId") REFERENCES "Organization"("id")
        ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Cohort_departmentId_fkey') THEN
        ALTER TABLE "Cohort"
        ADD CONSTRAINT "Cohort_departmentId_fkey"
        FOREIGN KEY ("departmentId") REFERENCES "Department"("id")
        ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Cohort_programmeId_fkey') THEN
        ALTER TABLE "Cohort"
        ADD CONSTRAINT "Cohort_programmeId_fkey"
        FOREIGN KEY ("programmeId") REFERENCES "Programme"("id")
        ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Cohort_leadTrainerId_fkey') THEN
        ALTER TABLE "Cohort"
        ADD CONSTRAINT "Cohort_leadTrainerId_fkey"
        FOREIGN KEY ("leadTrainerId") REFERENCES "User"("id")
        ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CohortMember_cohortId_fkey') THEN
        ALTER TABLE "CohortMember"
        ADD CONSTRAINT "CohortMember_cohortId_fkey"
        FOREIGN KEY ("cohortId") REFERENCES "Cohort"("id")
        ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CohortMember_userId_fkey') THEN
        ALTER TABLE "CohortMember"
        ADD CONSTRAINT "CohortMember_userId_fkey"
        FOREIGN KEY ("userId") REFERENCES "User"("id")
        ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ProgrammeTrainer_programmeId_fkey') THEN
        ALTER TABLE "ProgrammeTrainer"
        ADD CONSTRAINT "ProgrammeTrainer_programmeId_fkey"
        FOREIGN KEY ("programmeId") REFERENCES "Programme"("id")
        ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ProgrammeTrainer_trainerId_fkey') THEN
        ALTER TABLE "ProgrammeTrainer"
        ADD CONSTRAINT "ProgrammeTrainer_trainerId_fkey"
        FOREIGN KEY ("trainerId") REFERENCES "User"("id")
        ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;
