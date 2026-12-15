# Phase 5 Report — Admin and Trainer Course Management with Approval Workflow

**Project:** TGL — AI-Powered Learning Management System (`d:\Final LMS`)  
**Phase:** Phase 5 — Admin and Trainer Course Management with Approval Workflow  
**Date:** 2026-12-15  

---

## 1. Executive Summary

Phase 5 completed and hardened the full course authoring, submission validation, administrative inspection, review decision, and publication governance workflow across the existing TGL LMS database, REST API, and React portals:

- **Strict Role Separation:** Trainers author draft courses, add modules/subtopics/lessons/resources/assessments, preview courses, and submit/resubmit for review—while Administrators exclusively review, approve, reject, request revisions, publish, unpublish, and archive courses. Trainers cannot create/edit programmes, self-approve, self-publish, directly tamper with status fields via `PATCH`, or edit another trainer's unassigned course.
- **Complete Course Lifecycle:** Enforces `DRAFT -> PENDING_APPROVAL (PENDING_REVIEW) -> APPROVED -> PUBLISHED`, alongside `REVISION_REQUIRED (CHANGES_REQUESTED)`, `REJECTED`, `UNPUBLISHED` (via `lastPublishedAt`), and `ARCHIVED`. Approval and Publication remain distinct operations (`publishImmediately` defaults to `false`).
- **Persistent Review Status History:** Introduced database-backed [CourseReviewHistory](file:///d:/Final%20LMS/backend/prisma/schema.prisma) and SQL migration [20261215120000_phase5_course_approval_history](file:///d:/Final%20LMS/backend/prisma/migrations/20261215120000_phase5_course_approval_history/migration.sql) recording every `SUBMITTED`, `RESUBMITTED`, `APPROVED`, `REVISION_REQUIRED`, `REJECTED`, `PUBLISHED`, `UNPUBLISHED`, and `ARCHIVED` transition with actor identity, role, timestamps, and comments.

---

## 2. Backend & Database Implementation

### Database Schema & Migration
- [schema.prisma](file:///d:/Final%20LMS/backend/prisma/schema.prisma): Added `Course.lastPublishedAt`, `User.courseReviewActions`, and `model CourseReviewHistory`.
- [migration.sql](file:///d:/Final%20LMS/backend/prisma/migrations/20261215120000_phase5_course_approval_history/migration.sql): Idempotently adds `"lastPublishedAt"` to `"Course"`, backfills already-published records, and creates `"CourseReviewHistory"` with foreign keys and indexes.

### API Endpoints, Validations & Security Guards
- [courseValidation.ts](file:///d:/Final%20LMS/backend/src/validations/courseValidation.ts):
  - `reviewCourseSchema`: Supports `APPROVED`, `REJECTED`, `CHANGES_REQUESTED`, and `REVISION_REQUIRED` alias, `feedback`/`comments`, and `publishImmediately` (default `false`).
  - `submitForApprovalSchema`: Accepts optional trainer submission comments.
  - `courseFilterSchema`: Supports `programmeId`, `instructorId`, `examCode`, `lifecycleStatus`, `approvalStatus`, `publicationStatus`, `submittedFrom`, `submittedTo`, and `search`.
  - `updateCourseSchema`: Preserves `approvalStatus`, `reviewedById`, `reviewedAt`, and `reviewFeedback` cleanly so the controller actively rejects tampering with HTTP `403`.
- [courseRoutes.ts](file:///d:/Final%20LMS/backend/src/routes/courseRoutes.ts):
  - Enforces `requireRole(Role.ADMIN)` on `POST /:id/unpublish` and `POST /:id/archive`.
  - Routes `POST /:id/publish` cleanly to `courseController.publishCourse`, which rejects non-Admins with `403 COURSE_APPROVAL_REQUIRED` and rejects unapproved/pending courses with `400 COURSE_MUST_BE_APPROVED_FIRST`.
  - Adds `GET /:id/review-history` (`INSTRUCTOR` owner / assigned programme trainer or `ADMIN`).
- [courseController.ts](file:///d:/Final%20LMS/backend/src/controllers/courseController.ts):
  - `createCourse`: Forces Instructor-created courses to `PublicationStatus.DRAFT` + `CourseApprovalStatus.NONE`.
  - `updateCourse`: Blocks cross-trainer modifications (`403`), blocks Instructor setting `PUBLISHED` (`403`), blocks direct tampering of approval/review fields (`403`), and records `UNPUBLISHED` history when Admin reverts a published course to `DRAFT`.
  - `submitForApproval`: Verifies ownership, blocks `ARCHIVED` and already `PENDING_REVIEW` courses (`400`), rejects `0` modules (`COURSE_EMPTY_MODULES`), `0` lessons (`COURSE_EMPTY_LESSONS`), or empty modules (`COURSE_MODULE_MISSING_LESSONS`), returns a `readiness` summary, writes `SUBMITTED` / `RESUBMITTED` in `CourseReviewHistory`, and notifies active Admins.
  - `reviewCourse`: Requires non-empty feedback on `REJECTED` and `CHANGES_REQUESTED`/`REVISION_REQUIRED` (`400 REVIEW_COMMENTS_REQUIRED`), maintains separation between `APPROVED` and `PUBLISHED` unless `publishImmediately: true`, logs persistent `CourseReviewHistory` + `AuditLog`, and notifies the author Instructor.
  - `getCourses` & `getCourseById`: Strictly prevent students/anonymous callers from retrieving unpublished, pending, rejected, or revision-required courses regardless of query parameters.

---

## 3. Frontend Trainer & Admin Interfaces

- [lms.ts](file:///d:/Final%20LMS/frontend/src/types/lms.ts): Added `CourseLifecycleStatus`, `CourseReviewHistoryEntry`, `CourseReadinessSummary`, and `permissions.canPublish`.
- [CourseEditorPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/instructor/CourseEditorPage.tsx):
  - Added **Certification Alignment** preset & metadata controls (`examCode`, `certificationTitle`, `certificationLevel`, `skillsCovered`) linked to active Programmes.
  - Removed Trainer self-publish UI controls (`Save & Publish` and `Publication Status: Published` selector hidden from non-Admins), keeping **Save as Draft**, **Curriculum Builder**, **Preview Course**, and **Submit / Resubmit for Approval**.
  - Renders Admin feedback alerts and persistent **Review & Approval Status History**.
- [CourseCurriculumPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/instructor/CourseCurriculumPage.tsx):
  - Added live **Submission Readiness Checklist** (`Programme Assigned`, `Learning Objectives`, `Modules (n/5–10 rec.)`, `Lessons`, `Assessments`), **Course Details**, **Preview Course**, and **Assignments** navigation shortcuts, plus **Submit / Resubmit for Approval** status banner.
- [InstructorCoursesPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/instructor/InstructorCoursesPage.tsx):
  - Added approval-status filtering, `Resubmit Review` / `Pending Admin Review` status indicators, and gated `Publish` / `Unpublish` / `Archive` controls strictly to Administrators.
- [CourseOversightPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/admin/CourseOversightPage.tsx):
  - Expanded directory query (`limit=100`), added full lifecycle filter bar (`All Lifecycle`, `Drafts`, `Pending Review`, `Approved (Ready)`, `Published`, `Needs Revision`, `Rejected`, `Unpublished`, `Archived`) and filter controls for **Programme**, **Certification (`examCode`)**, **Trainer**, **Status**, and **Submission Date Range**.
  - Upgraded **Inspect & Review** modal to fetch full modules, lessons, attached resources, quizzes, practical assignments, and `reviewHistory` before Admin submits **Approve** (with `publishImmediately` defaulting unchecked), **Request Revisions**, or **Reject with required reason**.
  - Direct `Publish` action button is rendered only when `publicationStatus === 'DRAFT' && approvalStatus === 'APPROVED'`.
- [CourseDetailPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/student/CourseDetailPage.tsx):
  - Added an **Administrator Course Review & Publication Governance** panel on `/admin/courses/:courseId` with live readiness/lifecycle status, inline review submission, Publish/Unpublish/Archive triggers, and `CourseReviewHistory` timeline.

---

## 4. Verification Evidence

### A. Phase 5 Approval Workflow & Security Acceptance Suite
- **Test File:** [phase5_course_approval_workflow.test.ts](file:///d:/Final%20LMS/backend/tests/phase5_course_approval_workflow.test.ts) (PGlite + full SQL migrations).
- **Verified Flows (`3 / 3` passed):**
  1. Role boundary enforcement: Trainer blocked from creating programmes (`403`), direct `PUBLISHED` creation forced safely to `DRAFT`/`NONE`, direct `PATCH` tampering on `approvalStatus` and `publicationStatus` rejected with `403`, and cross-trainer modification blocked (`403`).
  2. Pre-submission structure validation: Rejects `0` modules (`400 COURSE_EMPTY_MODULES`) and empty modules missing lessons (`400 COURSE_MODULE_MISSING_LESSONS`).
  3. Complete lifecycle persistence: 5-module draft -> Submit -> Trainer cannot self-publish (`403 COURSE_APPROVAL_REQUIRED`) or self-approve (`403`) -> Admin cannot bypass approval via `/publish` on `PENDING_REVIEW` (`400 COURSE_MUST_BE_APPROVED_FIRST`) -> Student cannot discover/open pending course (`404`) -> Admin rejection requires comments (`400 REVIEW_COMMENTS_REQUIRED`) and keeps course hidden -> Trainer revises & resubmits -> Admin requests `REVISION_REQUIRED` -> Trainer revises & resubmits -> Admin approves (`publishImmediately: false` -> `APPROVED` + `DRAFT`, still hidden from students) -> Admin filters & publishes -> Student discovers & views course -> Admin unpublishes (`UNPUBLISHED`) -> Admin archives (`ARCHIVED`), asserting complete 9-event chronological `CourseReviewHistory` persistence (`SUBMITTED` -> `REJECTED` -> `RESUBMITTED` -> `REVISION_REQUIRED` -> `RESUBMITTED` -> `APPROVED` -> `PUBLISHED` -> `UNPUBLISHED` -> `ARCHIVED`).

### B. Full Backend & Frontend Regression Results
- **Backend Build & Vitest (`cd backend; npm run build; npx vitest run --maxWorkers=4`):**
  - TypeScript build (`tsc`): **0 errors**.
  - Vitest regression suite: **39 / 39 test files passed**, **495 tests passed, 1 skipped** (in `tests/ai.test.ts`).
  - Pre-Phase-5 tests in [course.test.ts](file:///d:/Final%20LMS/backend/tests/course.test.ts), [e2e.test.ts](file:///d:/Final%20LMS/backend/tests/e2e.test.ts), [phase8_trainer_workspace.test.ts](file:///d:/Final%20LMS/backend/tests/phase8_trainer_workspace.test.ts), [phase5_organization_admin.test.ts](file:///d:/Final%20LMS/backend/tests/phase5_organization_admin.test.ts), and [phase17_full_system_qa.test.ts](file:///d:/Final%20LMS/backend/tests/phase17_full_system_qa.test.ts) were updated cleanly to use Administrator approval/publishing instead of legacy direct-trainer publish calls.
- **Frontend Build & Vitest (`cd frontend; npx tsc --noEmit; npm run build; npm test -- --run`):**
  - TypeScript check (`tsc`) & Vite production build: **0 errors**.
  - Vitest suite (including Phase 5 checks in [ProgrammesPages.test.tsx](file:///d:/Final%20LMS/frontend/src/pages/student/ProgrammesPages.test.tsx)): **9 / 9 test files passed**, **102 / 102 tests passed**.
