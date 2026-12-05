-- Phase 10: Employability Competency & Skills Development Engine
-- Additive migration preserving all existing data and seeding the 10-competency employability framework.

-- 1. Enums
DO $$ BEGIN
    CREATE TYPE "CompetencyStatus" AS ENUM ('NOT_YET_DEMONSTRATED', 'DEVELOPING', 'DEMONSTRATED');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE "CompetencySourceType" AS ENUM (
        'QUIZ_ATTEMPT',
        'ASSIGNMENT_SUBMISSION',
        'RUBRIC_CRITERION',
        'TRAINER_EVALUATION',
        'STUDENT_EVIDENCE',
        'LEARNING_ACTIVITY'
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- 2. Competency Catalog Table
CREATE TABLE IF NOT EXISTS "Competency" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "learningOutcomes" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "observableBehaviors" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "assessmentCriteria" TEXT NOT NULL,
    "performanceLevelsJson" TEXT,
    "evidenceRequirements" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Competency_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "Competency_code_key" ON "Competency"("code");
CREATE INDEX IF NOT EXISTS "Competency_isActive_idx" ON "Competency"("isActive");

-- 3. CompetencyMapping Join Model
CREATE TABLE IF NOT EXISTS "CompetencyMapping" (
    "id" TEXT NOT NULL,
    "competencyId" TEXT NOT NULL,
    "programmeId" TEXT,
    "courseId" TEXT,
    "moduleId" TEXT,
    "lessonId" TEXT,
    "assignmentId" TEXT,
    "quizId" TEXT,
    "rubricId" TEXT,
    "rubricCriterionId" TEXT,
    "targetWeight" INTEGER NOT NULL DEFAULT 1,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CompetencyMapping_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "CompetencyMapping_competencyId_idx" ON "CompetencyMapping"("competencyId");
CREATE INDEX IF NOT EXISTS "CompetencyMapping_programmeId_idx" ON "CompetencyMapping"("programmeId");
CREATE INDEX IF NOT EXISTS "CompetencyMapping_courseId_idx" ON "CompetencyMapping"("courseId");
CREATE INDEX IF NOT EXISTS "CompetencyMapping_moduleId_idx" ON "CompetencyMapping"("moduleId");
CREATE INDEX IF NOT EXISTS "CompetencyMapping_lessonId_idx" ON "CompetencyMapping"("lessonId");
CREATE INDEX IF NOT EXISTS "CompetencyMapping_assignmentId_idx" ON "CompetencyMapping"("assignmentId");
CREATE INDEX IF NOT EXISTS "CompetencyMapping_quizId_idx" ON "CompetencyMapping"("quizId");
CREATE INDEX IF NOT EXISTS "CompetencyMapping_rubricId_idx" ON "CompetencyMapping"("rubricId");
CREATE INDEX IF NOT EXISTS "CompetencyMapping_rubricCriterionId_idx" ON "CompetencyMapping"("rubricCriterionId");

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CompetencyMapping_competencyId_fkey') THEN
        ALTER TABLE "CompetencyMapping" ADD CONSTRAINT "CompetencyMapping_competencyId_fkey" FOREIGN KEY ("competencyId") REFERENCES "Competency"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CompetencyMapping_programmeId_fkey') THEN
        ALTER TABLE "CompetencyMapping" ADD CONSTRAINT "CompetencyMapping_programmeId_fkey" FOREIGN KEY ("programmeId") REFERENCES "Programme"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CompetencyMapping_courseId_fkey') THEN
        ALTER TABLE "CompetencyMapping" ADD CONSTRAINT "CompetencyMapping_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CompetencyMapping_moduleId_fkey') THEN
        ALTER TABLE "CompetencyMapping" ADD CONSTRAINT "CompetencyMapping_moduleId_fkey" FOREIGN KEY ("moduleId") REFERENCES "Module"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CompetencyMapping_lessonId_fkey') THEN
        ALTER TABLE "CompetencyMapping" ADD CONSTRAINT "CompetencyMapping_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "Lesson"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CompetencyMapping_assignmentId_fkey') THEN
        ALTER TABLE "CompetencyMapping" ADD CONSTRAINT "CompetencyMapping_assignmentId_fkey" FOREIGN KEY ("assignmentId") REFERENCES "Assignment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CompetencyMapping_quizId_fkey') THEN
        ALTER TABLE "CompetencyMapping" ADD CONSTRAINT "CompetencyMapping_quizId_fkey" FOREIGN KEY ("quizId") REFERENCES "Quiz"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CompetencyMapping_rubricId_fkey') THEN
        ALTER TABLE "CompetencyMapping" ADD CONSTRAINT "CompetencyMapping_rubricId_fkey" FOREIGN KEY ("rubricId") REFERENCES "Rubric"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CompetencyMapping_rubricCriterionId_fkey') THEN
        ALTER TABLE "CompetencyMapping" ADD CONSTRAINT "CompetencyMapping_rubricCriterionId_fkey" FOREIGN KEY ("rubricCriterionId") REFERENCES "RubricCriterion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

-- 4. CompetencyEvidence Table
CREATE TABLE IF NOT EXISTS "CompetencyEvidence" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "competencyId" TEXT NOT NULL,
    "courseId" TEXT,
    "evaluatorId" TEXT,
    "sourceType" "CompetencySourceType" NOT NULL,
    "sourceId" TEXT,
    "title" TEXT NOT NULL,
    "scorePercentage" DOUBLE PRECISION,
    "rubricLevel" TEXT,
    "achievedStatus" "CompetencyStatus" NOT NULL DEFAULT 'DEVELOPING',
    "feedback" TEXT,
    "artifactUrl" TEXT,
    "evaluatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CompetencyEvidence_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "CompetencyEvidence_studentId_competencyId_idx" ON "CompetencyEvidence"("studentId", "competencyId");
CREATE INDEX IF NOT EXISTS "CompetencyEvidence_courseId_idx" ON "CompetencyEvidence"("courseId");
CREATE INDEX IF NOT EXISTS "CompetencyEvidence_sourceType_idx" ON "CompetencyEvidence"("sourceType");
CREATE INDEX IF NOT EXISTS "CompetencyEvidence_achievedStatus_idx" ON "CompetencyEvidence"("achievedStatus");

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CompetencyEvidence_studentId_fkey') THEN
        ALTER TABLE "CompetencyEvidence" ADD CONSTRAINT "CompetencyEvidence_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CompetencyEvidence_competencyId_fkey') THEN
        ALTER TABLE "CompetencyEvidence" ADD CONSTRAINT "CompetencyEvidence_competencyId_fkey" FOREIGN KEY ("competencyId") REFERENCES "Competency"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CompetencyEvidence_courseId_fkey') THEN
        ALTER TABLE "CompetencyEvidence" ADD CONSTRAINT "CompetencyEvidence_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CompetencyEvidence_evaluatorId_fkey') THEN
        ALTER TABLE "CompetencyEvidence" ADD CONSTRAINT "CompetencyEvidence_evaluatorId_fkey" FOREIGN KEY ("evaluatorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;

-- 5. StudentCompetencyProfile Table
CREATE TABLE IF NOT EXISTS "StudentCompetencyProfile" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "competencyId" TEXT NOT NULL,
    "status" "CompetencyStatus" NOT NULL DEFAULT 'NOT_YET_DEMONSTRATED',
    "proficiencyScore" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "evidenceCount" INTEGER NOT NULL DEFAULT 0,
    "lastEvaluatedAt" TIMESTAMP(3),
    "latestFeedback" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StudentCompetencyProfile_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "StudentCompetencyProfile_studentId_competencyId_key" ON "StudentCompetencyProfile"("studentId", "competencyId");
CREATE INDEX IF NOT EXISTS "StudentCompetencyProfile_studentId_idx" ON "StudentCompetencyProfile"("studentId");
CREATE INDEX IF NOT EXISTS "StudentCompetencyProfile_competencyId_idx" ON "StudentCompetencyProfile"("competencyId");
CREATE INDEX IF NOT EXISTS "StudentCompetencyProfile_status_idx" ON "StudentCompetencyProfile"("status");

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'StudentCompetencyProfile_studentId_fkey') THEN
        ALTER TABLE "StudentCompetencyProfile" ADD CONSTRAINT "StudentCompetencyProfile_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'StudentCompetencyProfile_competencyId_fkey') THEN
        ALTER TABLE "StudentCompetencyProfile" ADD CONSTRAINT "StudentCompetencyProfile_competencyId_fkey" FOREIGN KEY ("competencyId") REFERENCES "Competency"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

-- 6. Idempotent Seed of the 10 Employability Competencies
INSERT INTO "Competency" (
    "id", "code", "name", "description", "learningOutcomes", "observableBehaviors",
    "assessmentCriteria", "performanceLevelsJson", "evidenceRequirements", "isActive"
) VALUES
(
    'c0000001-0000-4000-8000-000000000001', 'COMP-COMM', 'Communication',
    'Conveys ideas clearly, actively listens, and tailors written and verbal messages for workplace audiences.',
    ARRAY['Draft clear professional emails and reports', 'Deliver structured verbal updates', 'Practice active listening with stakeholders'],
    ARRAY['Uses concise subject lines and structured arguments', 'Clarifies requirements before acting', 'Adapts tone for peers, trainers, and clients'],
    'Demonstrated via >=75% score on mapped written/verbal assessments or rubric criteria for clarity, tone, and audience fit.',
    '{"NOT_YET_DEMONSTRATED":"No verified assessment or trainer evaluation yet (<1 evidence)","DEVELOPING":"Partial demonstration (1-74% average or trainer Developing rating)","DEMONSTRATED":"Consistent proficiency (>=75% weighted assessment/rubric/trainer evaluation)"}',
    'At least one graded communication assignment, presentation rubric, or quiz evaluation.', true
),
(
    'c0000001-0000-4000-8000-000000000002', 'COMP-TEAM', 'Teamwork',
    'Collaborates constructively across diverse groups, shares responsibility, and resolves interpersonal friction.',
    ARRAY['Contribute reliably to shared group deliverables', 'Give and receive peer feedback respectfully'],
    ARRAY['Fulfills shared commitments on time', 'Acknowledges others contributions and invites quieter teammates'],
    'Demonstrated via >=75% score on collaborative project rubrics, peer/discussion evaluations, or trainer teamwork observation.',
    '{"NOT_YET_DEMONSTRATED":"No collaborative evidence evaluated","DEVELOPING":"Participates with partial coordination (<75%)","DEMONSTRATED":"Reliable collaborative contribution (>=75% rubric/trainer rating)"}',
    'Graded group/collaboration assignment, discussion engagement review, or trainer evaluation.', true
),
(
    'c0000001-0000-4000-8000-000000000003', 'COMP-LEAD', 'Leadership',
    'Takes initiative, coordinates people and tasks ethically, and motivates peers toward shared milestones.',
    ARRAY['Delegate and coordinate tasks transparently', 'Model accountability under pressure'],
    ARRAY['Steps forward to unblock team bottlenecks', 'Supports team members while holding quality standards'],
    'Demonstrated via >=75% evaluation on leadership scenario assessments, mentoring rubrics, or trainer leadership observation.',
    '{"NOT_YET_DEMONSTRATED":"No leadership evidence assessed","DEVELOPING":"Emerging initiative with trainer guidance (<75%)","DEMONSTRATED":"Proactive coordination and accountability (>=75%)"}',
    'Trainer evaluation, scenario quiz, or leadership project rubric submission.', true
),
(
    'c0000001-0000-4000-8000-000000000004', 'COMP-PROB', 'Problem-Solving',
    'Diagnoses root causes systematically and designs practical, testable solutions for real workplace challenges.',
    ARRAY['Break complex operational issues into root causes', 'Evaluate alternative fixes with trade-offs'],
    ARRAY['Documents reproducible steps and constraints', 'Selects pragmatic solutions backed by data'],
    'Demonstrated via >=75% score on practical troubleshooting tasks, case-study assignments, or rubric problem-solving criteria.',
    '{"NOT_YET_DEMONSTRATED":"No problem-solving assessment submitted","DEVELOPING":"Identifies symptoms but needs support on root cause (<75%)","DEMONSTRATED":"Independently diagnoses root cause and verifies fix (>=75%)"}',
    'Practical assignment submission, diagnostic rubric criterion, or scenario quiz.', true
),
(
    'c0000001-0000-4000-8000-000000000005', 'COMP-CRIT', 'Critical Thinking',
    'Evaluates evidence objectively, spots flawed assumptions, and forms reasoned, defensible conclusions.',
    ARRAY['Distinguish verified evidence from unsupported claims', 'Construct logical arguments supported by facts'],
    ARRAY['Questions assumptions respectfully using data', 'Synthesizes multiple sources before deciding'],
    'Demonstrated via >=75% score on analytical essay questions, critical analysis assignments, or reasoning rubrics.',
    '{"NOT_YET_DEMONSTRATED":"No analytical evidence recorded","DEVELOPING":"Summarizes facts with limited synthesis (<75%)","DEMONSTRATED":"Rigorous evidence-backed evaluation (>=75%)"}',
    'Long-form written assessment, analytical assignment, or trainer evaluation.', true
),
(
    'c0000001-0000-4000-8000-000000000006', 'COMP-DIGI', 'Digital Literacy',
    'Uses modern productivity, cloud collaboration, and AI-assisted digital tools safely and effectively.',
    ARRAY['Produce structured digital deliverables cleanly', 'Follow digital security and data hygiene practices'],
    ARRAY['Formats and submits digital files properly', 'Protects credentials and verifies AI-assisted outputs'],
    'Demonstrated via >=75% performance in digital deliverable uploads, tool lab tasks, and security quizzes.',
    '{"NOT_YET_DEMONSTRATED":"No digital tool deliverables evaluated","DEVELOPING":"Completes basic workflows with formatting/safety gaps (<75%)","DEMONSTRATED":"Confident, secure digital execution (>=75%)"}',
    'Uploaded digital artifact assignment or digital workflows assessment.', true
),
(
    'c0000001-0000-4000-8000-000000000007', 'COMP-ADAPT', 'Adaptability',
    'Responds constructively to changing priorities, technical setbacks, and iterative trainer feedback.',
    ARRAY['Incorporate constructive feedback into resubmissions', 'Adjust plans smoothly when requirements shift'],
    ARRAY['Iterates work positively after review', 'Maintains composure during unfamiliar tasks'],
    'Demonstrated via >=75% score after incorporating feedback or passing scenario/trainer adaptability review.',
    '{"NOT_YET_DEMONSTRATED":"No feedback iteration or adaptability evidence","DEVELOPING":"Accepts feedback with partial revision (<75%)","DEMONSTRATED":"Demonstrably improves deliverables using feedback (>=75%)"}',
    'Resubmitted assignment showing improvement or trainer adaptability evaluation.', true
),
(
    'c0000001-0000-4000-8000-000000000008', 'COMP-PROF', 'Professionalism',
    'Upholds workplace ethics, reliability, confidentiality, and respectful conduct across all interactions.',
    ARRAY['Follow ethical workplace and data privacy standards', 'Engage respectfully in forums and live sessions'],
    ARRAY['Cites work honestly and respects academic integrity', 'Maintains courteous conduct in discussions'],
    'Demonstrated via >=75% score on ethics assessments, attendance reliability, and trainer conduct evaluation.',
    '{"NOT_YET_DEMONSTRATED":"No ethics/professionalism evidence assessed","DEVELOPING":"Meets baseline expectations inconsistently (<75%)","DEMONSTRATED":"Consistently upholds workplace ethics and conduct (>=75%)"}',
    'Ethics assessment attempt, practical rubric criterion, or trainer evaluation.', true
),
(
    'c0000001-0000-4000-8000-000000000009', 'COMP-TIME', 'Time Management',
    'Prioritizes deliverables, respects deadlines, and paces study commitments sustainably.',
    ARRAY['Deliver assessments within published windows and deadlines', 'Meet scheduled session commitments consistently'],
    ARRAY['Submits work ahead of deadlines without late penalties', 'Balances multiple coursework milestones reliably'],
    'Demonstrated via on-time assessment/assignment delivery combined with >=75% rubric/trainer time-management score.',
    '{"NOT_YET_DEMONSTRATED":"No deadline-bound deliverables evaluated","DEVELOPING":"Occasional late/rushed submissions (<75%)","DEMONSTRATED":"Consistent on-time quality delivery (>=75%)"}',
    'On-time timed quiz/assignment submission plus trainer or rubric evaluation.', true
),
(
    'c0000001-0000-4000-8000-000000000010', 'COMP-CAREER', 'Career Readiness',
    'Articulates skills cleanly through portfolios, STAR interview narratives, and job-market preparation.',
    ARRAY['Articulate achievements with measurable impact (STAR)', 'Prepare job-ready CVs, cover letters, and portfolios'],
    ARRAY['Links coursework artifacts to employer-relevant outcomes', 'Responds concisely in mock interview scenarios'],
    'Demonstrated via >=75% score on career-readiness deliverables (CV/STAR portfolio) or mock interview evaluation.',
    '{"NOT_YET_DEMONSTRATED":"No career-readiness portfolio/interview assessed","DEVELOPING":"Drafts career materials needing clearer impact (<75%)","DEMONSTRATED":"Job-ready portfolio and interview articulation (>=75%)"}',
    'Graded career portfolio/interview assignment or trainer readiness sign-off.', true
)
ON CONFLICT ("code") DO NOTHING;
