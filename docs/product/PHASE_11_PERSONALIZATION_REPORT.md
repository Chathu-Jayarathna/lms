# Phase 11 Implementation Report: Personalized Learning Path & Recommendation Engine

## 1. Executive Summary
Phase 11 upgrades TGL LMS with a transparent, strictly rules-first **Personalized Learning Path & Recommendation Engine** grounded solely in authorized, real PostgreSQL learner records. No external paid recommendation API is introduced; optional AI coaching summaries reuse the local `aiService` (Ollama) with strict data grounding and automatic deterministic fallback.

Every recommendation explicitly communicates **why** it is surfaced, respects **course visibility, enrollment settings, capacity limits, enrollment deadlines, cohort memberships, and prerequisites**, and lets learners **dismiss or restore** individual recommendations and set measurable **Learning Goals** backed by live database progress.

---

## 2. Database Schema & Additive Migration

- **Schema:** [`backend/prisma/schema.prisma`](file:///d:/Final%20LMS/backend/prisma/schema.prisma)
- **Migration:** [`backend/prisma/migrations/20261205130000_phase11_personalization_engine/migration.sql`](file:///d:/Final%20LMS/backend/prisma/migrations/20261205130000_phase11_personalization_engine/migration.sql)

### New Enums & Models
1. `LearningGoalType`: `COURSE_COMPLETION`, `COMPETENCY_TARGET`, `ASSESSMENT_SCORE`, `LESSONS_COMPLETED`, `CUSTOM`
2. `LearningGoalStatus`: `ACTIVE`, `COMPLETED`, `ARCHIVED`
3. `CoursePrerequisite`: structured course-to-course prerequisite links (`courseId`, `prerequisiteCourseId`, `isMandatory`, `@@unique([courseId, prerequisiteCourseId])`)
4. `LearningGoal`: learner goal definitions (`studentId`, `title`, `description`, `goalType`, `targetCourseId`, `targetCompetencyId`, `targetValue`, `targetDate`, `status`, `completedAt`)
5. `RecommendationDismissal`: persistent dismissed recommendation keys per learner (`studentId`, `recommendationKey`, `recommendationType`, `reasonNote`, `dismissedAt`, `@@unique([studentId, recommendationKey])`)

### Additive Rollback Plan (If Needed)
```sql
DROP TABLE IF EXISTS "RecommendationDismissal";
DROP TABLE IF EXISTS "LearningGoal";
DROP TABLE IF EXISTS "CoursePrerequisite";
DROP TYPE IF EXISTS "LearningGoalStatus";
DROP TYPE IF EXISTS "LearningGoalType";
```

---

## 3. Rules-Based Engine & Input Signals

Implemented in [`backend/src/services/recommendationService.ts`](file:///d:/Final%20LMS/backend/src/services/recommendationService.ts):

### Verified Input Sources Consumed
- Active & completed `Enrollment` records (`status`, `lastAccessedAt`)
- Completed lessons (`LessonProgress`) and `LearningActivity` history
- Evaluated `QuizAttempt` scores, passing thresholds, remaining attempts, and `QuizAnswer.feedback`
- Graded `AssignmentSubmission` scores, `RETURNED` statuses, and trainer `feedback`
- Course, module, and lesson `learningObjectives`
- Employability `StudentCompetencyProfile`, `CompetencyEvidence`, and `CompetencyMapping`
- Saved `LessonBookmark` records & study notes
- Structured `CoursePrerequisite`, legacy `Course.prerequisites` text references, `LearningPathCourse.stepOrder`, `CourseVisibility`, `EnrollmentMode`, `maxEnrollments`, `enrollmentDeadline`, and `CohortMember` memberships

### Strict Accessibility & Prerequisite Guards
- `evaluateCourseEligibility` excludes any course that is `DRAFT`/`ARCHIVED`, `PRIVATE` (unless already enrolled), `ADMIN_ONLY`, `CLOSED`, past `enrollmentDeadline`, at `maxEnrollments` capacity, `COHORT_RESTRICTED` without matching active `CohortMember`, behind an unfinished required `LearningPathCourse` step, or missing mandatory `CoursePrerequisite` completions.
- [`backend/src/controllers/enrollmentController.ts`](file:///d:/Final%20LMS/backend/src/controllers/enrollmentController.ts) enforces `CoursePrerequisite` (`403 PREREQUISITE_NOT_MET`) on non-admin self-enrollments as well so recommendation eligibility matches real enrollment boundaries.

### Recommendation Modules & API Endpoints
- [`backend/src/validations/recommendationValidation.ts`](file:///d:/Final%20LMS/backend/src/validations/recommendationValidation.ts)
- [`backend/src/controllers/recommendationController.ts`](file:///d:/Final%20LMS/backend/src/controllers/recommendationController.ts)
- **Student Endpoints** on [`backend/src/routes/studentRoutes.ts`](file:///d:/Final%20LMS/backend/src/routes/studentRoutes.ts):
  - `GET /api/v1/student/recommendations?includeDismissed=true|false`: returns `recommendedNextLessons`, `recommendedCourses`, `personalizedLearningPaths`, `knowledgeGaps`, `skillPriorities`, `revisionRecommendations`, `learningGoals`, and `dismissals` — each with an explicit `why` explanation.
  - `POST /api/v1/student/recommendations/ai-brief`: produces a grounded study coaching brief using local `aiService` (only when `isHealthy` within timeout bounds) or deterministic rules fallback (`RULES_ENGINE` / `AI_ASSISTED`).
  - `POST /api/v1/student/recommendations/dismiss` & `DELETE /api/v1/student/recommendations/dismiss/:recommendationKey`: dismiss/restore recommendations.
  - `GET /api/v1/student/goals`, `POST /api/v1/student/goals`, `PATCH /api/v1/student/goals/:goalId`, `DELETE /api/v1/student/goals/:goalId`: manages goals and computes live `currentValue`, `progressPercentage`, and `isAchieved` directly from verified DB records.
- **Course Prerequisite Endpoints** on [`backend/src/routes/courseRoutes.ts`](file:///d:/Final%20LMS/backend/src/routes/courseRoutes.ts):
  - `GET /api/v1/courses/:courseId/prerequisites`
  - `POST /api/v1/courses/:courseId/prerequisites` & `DELETE /api/v1/courses/:courseId/prerequisites/:prerequisiteCourseId` (owner Trainer or Admin only; rejects self/circular links).

---

## 4. In-Place Frontend Integration

- **Shared Types:** [`frontend/src/types/lms.ts`](file:///d:/Final%20LMS/frontend/src/types/lms.ts)
- **Student Dashboard:** [`frontend/src/pages/student/StudentDashboardPage.tsx`](file:///d:/Final%20LMS/frontend/src/pages/student/StudentDashboardPage.tsx) adds **Personalized Next Steps & Recommendations**, Recommended Next Lessons (with *why* explanations), Knowledge Gaps & Revision Priorities, Eligible Recommended Courses, Dismiss/Restore controls (`Show Dismissed`), and **Generate Study Brief**.
- **Course Catalogue & Personalized Learning Paths:** [`frontend/src/pages/student/CourseCataloguePage.tsx`](file:///d:/Final%20LMS/frontend/src/pages/student/CourseCataloguePage.tsx) upgrades the Learning Paths spotlight for signed-in learners to display live completion counts and step readiness states (`COMPLETED`, `IN_PROGRESS`, `READY_TO_START`, `LOCKED_PREREQUISITE`, `UNAVAILABLE`) with unmet prerequisite explanations.
- **Student Progress & Learning Goals:** [`frontend/src/pages/student/StudentProgressPage.tsx`](file:///d:/Final%20LMS/frontend/src/pages/student/StudentProgressPage.tsx) adds **Personal Learning Goals & Progress** and the **Set Personal Learning Goal** modal tracking live progress against real database metrics.
- **Trainer Prerequisite Authoring:** [`frontend/src/pages/instructor/CourseEditorPage.tsx`](file:///d:/Final%20LMS/frontend/src/pages/instructor/CourseEditorPage.tsx) adds **Enforced Course Prerequisites** configuration for course owners and admins.

---

## 5. Verification & Observed Results

| Check | Outcome | Observed Scope & Notes |
| :--- | :--- | :--- |
| Prisma Validate & Client Generate | Passed (`exit 0`) | `backend/prisma/schema.prisma` valid; Prisma Client v6.19.3 generated |
| `npm run typecheck` | Passed (`exit 0`) | Clean `tsc --noEmit` across `backend` and `frontend` workspaces |
| `npm run lint` | Passed (`exit 0`) | Clean `eslint src` across `backend` and `frontend` workspaces |
| `npm run build` | Passed (`exit 0`) | Backend `tsc` + Frontend `tsc && vite build` (`1679 modules`) |
| `npm run test:frontend` | Passed (`7/7` files, `76/76` tests) | Includes Student Personalized Dashboard recommendations & Learning Goals tests in [`StudentPages.test.tsx`](file:///d:/Final%20LMS/frontend/src/pages/student/StudentPages.test.tsx) |
| `npm run test:backend` | Passed (`27/27` files, `444 passed \| 1 skipped`) | Real PGlite E2E suite ([`phase11_personalization_engine.test.ts`](file:///d:/Final%20LMS/backend/tests/phase11_personalization_engine.test.ts)) passed all 4 E2E tests (prerequisite blocking + unlock, private/admin/cohort/expired exclusion, honest gap/revision triggers, live goal progress tracking, dismissal/restoration, and grounded brief fallback); 1 pre-existing skip remains in `tests/ai.test.ts` |
| Live Server Smoke (`backend/dist/server.js` on `dev-db`) | Passed (`exit 0`) | Confirmed `20261205130000_phase11_personalization_engine` auto-applied against persistent `backend/dev-db`; `/api/v1/student/recommendations` (`4` eligible courses, `1` path) and `/api/v1/student/goals` returned HTTP `200`, and server stopped cleanly |
