-- Phase 14: Certificates & Verified Achievement Management (Additive & Idempotent)

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'CertificateTargetType') THEN
    CREATE TYPE "CertificateTargetType" AS ENUM ('COURSE', 'PROGRAMME');
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'CertificateStatus') THEN
    CREATE TYPE "CertificateStatus" AS ENUM ('ISSUED', 'REVOKED');
  END IF;
END $$;

ALTER TABLE "Course"
  ADD COLUMN IF NOT EXISTS "certificateEnabled" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "certificateRequireCompletion" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "certificateRequirePassingQuizzes" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "certificateMinQuizScore" INTEGER,
  ADD COLUMN IF NOT EXISTS "certificateRequireCompetency" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS "Certificate" (
  "id" TEXT NOT NULL,
  "certificateNumber" TEXT NOT NULL,
  "verificationCode" TEXT NOT NULL,
  "targetType" "CertificateTargetType" NOT NULL DEFAULT 'COURSE',
  "status" "CertificateStatus" NOT NULL DEFAULT 'ISSUED',
  "studentId" TEXT NOT NULL,
  "courseId" TEXT,
  "programmeId" TEXT,
  "recipientName" TEXT NOT NULL,
  "courseTitle" TEXT NOT NULL,
  "programmeTitle" TEXT,
  "issuerName" TEXT NOT NULL DEFAULT 'Thakral Learning Institute',
  "instructorName" TEXT,
  "completionPercentage" DOUBLE PRECISION NOT NULL,
  "assessmentAverage" DOUBLE PRECISION,
  "competencySummary" TEXT,
  "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "issuedById" TEXT,
  "revokedAt" TIMESTAMP(3),
  "revokedById" TEXT,
  "revocationReason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "Certificate_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Certificate_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "Certificate_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "Certificate_programmeId_fkey" FOREIGN KEY ("programmeId") REFERENCES "Programme"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "Certificate_issuedById_fkey" FOREIGN KEY ("issuedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "Certificate_revokedById_fkey" FOREIGN KEY ("revokedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "Certificate_certificateNumber_key" ON "Certificate"("certificateNumber");
CREATE UNIQUE INDEX IF NOT EXISTS "Certificate_verificationCode_key" ON "Certificate"("verificationCode");
CREATE INDEX IF NOT EXISTS "Certificate_studentId_idx" ON "Certificate"("studentId");
CREATE INDEX IF NOT EXISTS "Certificate_courseId_idx" ON "Certificate"("courseId");
CREATE INDEX IF NOT EXISTS "Certificate_programmeId_idx" ON "Certificate"("programmeId");
CREATE INDEX IF NOT EXISTS "Certificate_status_idx" ON "Certificate"("status");
CREATE INDEX IF NOT EXISTS "Certificate_studentId_courseId_idx" ON "Certificate"("studentId", "courseId");
CREATE INDEX IF NOT EXISTS "Certificate_studentId_programmeId_idx" ON "Certificate"("studentId", "programmeId");

-- Prevent duplicate active certificates per student+course or student+programme while retaining revoked history
CREATE UNIQUE INDEX IF NOT EXISTS "Certificate_active_student_course_key"
  ON "Certificate" ("studentId", "courseId")
  WHERE "courseId" IS NOT NULL AND "status" = 'ISSUED' AND "targetType" = 'COURSE';

CREATE UNIQUE INDEX IF NOT EXISTS "Certificate_active_student_programme_key"
  ON "Certificate" ("studentId", "programmeId")
  WHERE "programmeId" IS NOT NULL AND "status" = 'ISSUED' AND "targetType" = 'PROGRAMME';
