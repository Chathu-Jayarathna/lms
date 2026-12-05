-- Phase 9: Professional Assessment & Evaluation Engine
-- Additive migration preserving all existing quizzes, questions, attempts, and assignments.

-- 1. Extend QuestionType enum and create AssessmentType enum
ALTER TYPE "QuestionType" ADD VALUE IF NOT EXISTS 'MULTIPLE_SELECT';
ALTER TYPE "QuestionType" ADD VALUE IF NOT EXISTS 'LONG_ANSWER';

DO $$ BEGIN
    CREATE TYPE "AssessmentType" AS ENUM ('TIMED_QUIZ', 'EXAMINATION', 'PRACTICE');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- 2. Quiz controls (assessment types, availability windows, randomization, result release)
ALTER TABLE "Quiz"
    ADD COLUMN IF NOT EXISTS "assessmentType" "AssessmentType" NOT NULL DEFAULT 'TIMED_QUIZ',
    ADD COLUMN IF NOT EXISTS "availableFrom" TIMESTAMP(3),
    ADD COLUMN IF NOT EXISTS "availableUntil" TIMESTAMP(3),
    ADD COLUMN IF NOT EXISTS "randomizeQuestions" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS "questionDrawCount" INTEGER,
    ADD COLUMN IF NOT EXISTS "resultsReleased" BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN IF NOT EXISTS "allowResubmission" BOOLEAN NOT NULL DEFAULT true;

-- 3. Question Bank enrichment (category, difficulty, reusability)
ALTER TABLE "Question"
    ADD COLUMN IF NOT EXISTS "category" TEXT,
    ADD COLUMN IF NOT EXISTS "difficulty" "DifficultyLevel" NOT NULL DEFAULT 'INTERMEDIATE',
    ADD COLUMN IF NOT EXISTS "isReusable" BOOLEAN NOT NULL DEFAULT true;

CREATE INDEX IF NOT EXISTS "Question_category_idx" ON "Question"("category");
CREATE INDEX IF NOT EXISTS "Question_difficulty_idx" ON "Question"("difficulty");

-- 4. QuizAttempt per-attempt randomized question snapshot
ALTER TABLE "QuizAttempt"
    ADD COLUMN IF NOT EXISTS "questionOrderJson" TEXT;

-- 5. Assignment resubmission controls & submission history
ALTER TABLE "Assignment"
    ADD COLUMN IF NOT EXISTS "assignmentCategory" TEXT NOT NULL DEFAULT 'PRACTICAL',
    ADD COLUMN IF NOT EXISTS "allowResubmission" BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE "AssignmentSubmission"
    ADD COLUMN IF NOT EXISTS "resubmissionCount" INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS "submissionHistoryJson" TEXT;
