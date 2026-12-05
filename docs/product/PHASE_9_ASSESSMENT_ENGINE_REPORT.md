# Phase 9 — Professional Assessment and Evaluation Engine Report

## 1. Executive Summary
Phase 9 upgrades the existing TGL AI-Powered LMS assessment, question bank, submission, scoring, and grading architecture without duplicating existing quiz or assignment modules.

The platform now supports objective and manual assessment workflows across Multiple-Choice, Multiple-Select, True/False, Short Answer, Long-Form Answer, File Submissions, Practical Assignments, Timed Quizzes, and Formal Examinations—backed by reusable question banks, availability windows, submission deadlines, per-attempt question randomization, autosave, tamper-proof server-side evaluation, submission history, rubric grading, and strict answer-key/grade-release isolation.

---

## 2. Database Schema & Additive Migration
- **Prisma Schema:** [`backend/prisma/schema.prisma`](../../backend/prisma/schema.prisma)
- **Migration SQL:** [`backend/prisma/migrations/20261205110000_phase9_assessment_engine/migration.sql`](../../backend/prisma/migrations/20261205110000_phase9_assessment_engine/migration.sql)

### Additive Changes Applied
1. **Enums:**
   - Extended `QuestionType` with `MULTIPLE_SELECT` and `LONG_ANSWER`.
   - Added `AssessmentType`: `TIMED_QUIZ`, `EXAMINATION`, `PRACTICE`.
2. **`Quiz` Assessment Controls:**
   - `assessmentType AssessmentType NOT NULL DEFAULT 'TIMED_QUIZ'`
   - `availableFrom TIMESTAMP(3)`, `availableUntil TIMESTAMP(3)`
   - `randomizeQuestions BOOLEAN NOT NULL DEFAULT false`, `questionDrawCount INTEGER`
   - `resultsReleased BOOLEAN NOT NULL DEFAULT true`, `allowResubmission BOOLEAN NOT NULL DEFAULT true`
3. **`Question` Reusable Question Bank Fields:**
   - `category TEXT`, `difficulty DifficultyLevel NOT NULL DEFAULT 'INTERMEDIATE'`, `isReusable BOOLEAN NOT NULL DEFAULT true`
   - Indexed `category` (`Question_category_idx`) and `difficulty` (`Question_difficulty_idx`).
4. **`QuizAttempt` Randomization Snapshot:**
   - `questionOrderJson TEXT` (persists randomized/subset question IDs per attempt so resuming and server-side evaluation remain deterministic).
5. **`Assignment` & `AssignmentSubmission` Resubmission & History:**
   - `Assignment.assignmentCategory TEXT NOT NULL DEFAULT 'PRACTICAL'`
   - `Assignment.allowResubmission BOOLEAN NOT NULL DEFAULT true`
   - `AssignmentSubmission.resubmissionCount INTEGER NOT NULL DEFAULT 0`
   - `AssignmentSubmission.submissionHistoryJson TEXT`

### Safe Rollback Note
Because PostgreSQL enums (`QuestionType` values `MULTIPLE_SELECT` and `LONG_ANSWER`) cannot be dropped cleanly with `ALTER TYPE ... DROP VALUE` without recreating the enum, revert columns/tables safely while retaining enum labels:
```sql
ALTER TABLE "AssignmentSubmission"
  DROP COLUMN IF EXISTS "submissionHistoryJson",
  DROP COLUMN IF EXISTS "resubmissionCount";
ALTER TABLE "Assignment"
  DROP COLUMN IF EXISTS "allowResubmission",
  DROP COLUMN IF EXISTS "assignmentCategory";
ALTER TABLE "QuizAttempt"
  DROP COLUMN IF EXISTS "questionOrderJson";
DROP INDEX IF EXISTS "Question_difficulty_idx";
DROP INDEX IF EXISTS "Question_category_idx";
ALTER TABLE "Question"
  DROP COLUMN IF EXISTS "isReusable",
  DROP COLUMN IF EXISTS "difficulty",
  DROP COLUMN IF EXISTS "category";
ALTER TABLE "Quiz"
  DROP COLUMN IF EXISTS "allowResubmission",
  DROP COLUMN IF EXISTS "resultsReleased",
  DROP COLUMN IF EXISTS "questionDrawCount",
  DROP COLUMN IF EXISTS "randomizeQuestions",
  DROP COLUMN IF EXISTS "availableUntil",
  DROP COLUMN IF EXISTS "availableFrom",
  DROP COLUMN IF EXISTS "assessmentType";
DROP TYPE IF EXISTS "AssessmentType";
```

---

## 3. Security, Timing & Anti-Tampering Guarantees
- **No Answer Key Exposure Before Permitted:**
  - `sanitizeQuestionsForStudent` in [`quizEvaluationService.ts`](../../backend/src/services/quizEvaluationService.ts) strips `correctAnswers` and `explanation` from `GET /api/v1/quizzes/:id`, `POST /api/v1/quizzes/:quizId/attempts`, and in-progress/unreleased `GET /api/v1/attempts/:attemptId` payloads.
- **No Client-Submitted Marks Trusted:**
  - `submitQuizAttempt` ([`quizController.ts`](../../backend/src/controllers/quizController.ts)) ignores any client-provided `score`, `percentage`, or `awardedMarks` fields and computes marks exclusively server-side against `Question.answerConfig` (and manual trainer grading via `PATCH /api/v1/attempts/:attemptId/grade`).
- **Held Examination & Manual Grading Isolation:**
  - Attempts with `LONG_ANSWER` questions or belonging to a quiz with `resultsReleased: false` finalize as `SUBMITTED` rather than exposing provisional scores. `getAttemptById`, `getMyQuizAttempts`, and `submitQuizAttempt` mask `score`, `percentage`, `results`, and answer keys until a trainer manually grades and releases results via `POST /api/v1/quizzes/:quizId/release-results`.
- **Availability Windows, Deadlines & Time Limits:**
  - `startQuizAttempt` blocks attempts before `availableFrom` (`403 ASSESSMENT_NOT_YET_OPEN`) or after `availableUntil` (`403 ASSESSMENT_CLOSED`).
  - `submitQuizAttempt` enforces `timeLimitMinutes` server-side (`TIMED_OUT` with `0` marks when expired) and handles duplicate submissions idempotently without re-grading or mutating finalized attempts.
  - `submitAssignment` ([`trainerWorkspaceController.ts`](../../backend/src/controllers/trainerWorkspaceController.ts)) enforces `dueDate` (`403 SUBMISSION_DEADLINE_PASSED`) and `allowResubmission` (`403 RESUBMISSION_NOT_ALLOWED`) while archiving prior drafts into `submissionHistoryJson`.

---

## 4. Question Bank, Assessment Controls & UI Updates
- **Backend Validation & APIs ([`quizValidation.ts`](../../backend/src/validations/quizValidation.ts), [`quizRoutes.ts`](../../backend/src/routes/quizRoutes.ts), [`instructorRoutes.ts`](../../backend/src/routes/instructorRoutes.ts)):**
  - `GET /api/v1/instructor/question-bank` filters reusable questions across a trainer's own courses by `courseId`, `category`, `difficulty`, `questionType`, and `search` (blocking cross-trainer access `403`).
  - `POST /api/v1/quizzes/:quizId/questions/import` clones authorized bank questions into target quizzes inside a transaction.
  - `POST /api/v1/quizzes/:quizId/release-results` releases held examination/quiz grades and notifies evaluated students.
- **Frontend UI Updates:**
  - [`QuizEditorPage.tsx`](../../frontend/src/pages/instructor/QuizEditorPage.tsx): Added Assessment Mode (`TIMED_QUIZ`, `EXAMINATION`, `PRACTICE`), `passingPercentage`, `availableFrom`, `availableUntil`, `randomizeQuestions`, `questionDrawCount`, and `resultsReleased` toggles.
  - [`QuizQuestionsPage.tsx`](../../frontend/src/pages/instructor/QuizQuestionsPage.tsx): Added `MULTIPLE_SELECT`, `SHORT_ANSWER`, `LONG_ANSWER` authoring, `category` & `difficulty` fields, and an `"Import from Bank"` modal.
  - [`QuizResultsPage.tsx`](../../frontend/src/pages/instructor/QuizResultsPage.tsx): Added `"Release Results"` control alongside existing manual attempt grading and feedback modals.
  - [`QuizPlayerPage.tsx`](../../frontend/src/pages/student/QuizPlayerPage.tsx): Added `MULTIPLE_SELECT` multi-checkbox handling, `SHORT_ANSWER` / `LONG_ANSWER` text editors, and debounced background draft autosave (`PUT /api/v1/attempts/:attemptId/answers`).
  - [`QuizResultPage.tsx`](../../frontend/src/pages/student/QuizResultPage.tsx): Added `"Awaiting Trainer Review / Release"` state when exam results are held.

---

## 5. Verification Results (Run After Final Edits)
| Check | Scope | Result |
| --- | --- | --- |
| Prisma Schema & Client | `prisma validate` + `prisma generate` | **Passed** (`Generated Prisma Client v6.19.3`) |
| Typecheck | `npm run typecheck` (`backend` + `frontend`) | **Passed** (`0` errors) |
| Lint | `npm run lint` (`backend` + `frontend`) | **Passed** (`0` errors) |
| Build | `npm run build` (`tsc` + `vite build`) | **Passed** (`dist` generated cleanly) |
| Frontend Tests | `npm run test:frontend` (`vitest run`) | **7 test files passed — 74 passed (74)** |
| Backend Unit + Real-DB E2E Tests | `npm run test:backend` (`vitest run`) | **25 test files passed — 435 passed \| 1 skipped (436)** (1 skipped is the existing optional live Ollama integration check in `tests/ai.test.ts`) |
| Phase 9 Real-DB E2E Suite | [`backend/tests/phase9_assessment_engine.test.ts`](../../backend/tests/phase9_assessment_engine.test.ts) on `PGlite` | **3 passed (3)**: Question Bank filtering & cross-trainer `403` isolation, multi-type question authoring & import, availability window enforcement (`403 ASSESSMENT_NOT_YET_OPEN` / `ASSESSMENT_CLOSED`), pre-release answer-key stripping, randomized question-order freezing on resume, autosave persistence, server-side scoring ignoring client-tampered marks, duplicate submit idempotency, unreleased grade masking until trainer grading & `release-results`, timeout (`TIMED_OUT`, `0` marks), assignment deadlines & resubmission history |
| Live Persistent `dev-db` Server Smoke Check | Built `backend/dist/server.js` + `backend/dev-db` | **Passed**: automatically applied `20261205110000_phase9_assessment_engine` preserving existing records; `/api/v1/health`, `/api/v1/instructor/question-bank`, and `/api/v1/student/quiz-attempts` returned HTTP `200` |
