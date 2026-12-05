# Phase 6: Course and Curriculum Management Report

**Date:** 2026-12-05
**Repository:** `d:\Final LMS`
**Phase Scope:** Improve the existing course, curriculum, publishing, review/approval, versioning, learning-path, and delivery modules directly within the single existing course engine.

---

## 1. Existing Engine Preservation & Architecture Approach

No second course engine, duplicate database tables, or parallel frontend portals were built. All Phase 6 capabilities extend the canonical Prisma models (`Programme`, `Course`, `Module`, `Lesson`, `Quiz`, `Enrollment`), the existing Express API routers (`/api/v1/courses`, `/api/v1/modules`, `/api/v1/lessons`, plus additive `/api/v1/learning-paths`), and the existing React pages across Student, Instructor, and Administrator portals.

---

## 2. Database Schema & Additive Migration

**Schema File:** `backend/prisma/schema.prisma`
**Migration File:** `backend/prisma/migrations/20261205080000_phase6_course_curriculum_management/migration.sql`

### New Enums
- `DifficultyLevel`: `BEGINNER`, `INTERMEDIATE`, `ADVANCED`
- `CourseVisibility`: `PUBLIC`, `ENROLLED_ONLY`, `COHORT_ONLY`, `PRIVATE`
- `EnrollmentMode`: `SELF_ENROLL`, `ADMIN_ONLY`, `COHORT_RESTRICTED`, `CLOSED`
- `CourseApprovalStatus`: `NONE`, `PENDING_REVIEW`, `APPROVED`, `REJECTED`, `CHANGES_REQUESTED`
- `LessonActivityType`: `READING`, `VIDEO_LECTURE`, `EXERCISE`, `LAB`, `DISCUSSION`, `QUIZ_PREP`, `DOWNLOADABLE`
- `ModuleCompletionRequirement`: `ALL_LESSONS`, `LESSONS_AND_QUIZ`, `MINIMUM_PERCENT`
- `LessonCompletionRequirement`: `VIEW_OR_MARK`, `RESOURCE_DOWNLOAD`, `PASS_QUIZ`
- `ResourceType`: `FILE`, `LINK`, `VIDEO`, `DOCUMENT`

### Additive Columns & New Models
- **`Course` extensions**: `category`, `learningObjectives` (`String[]`), `prerequisites`, `difficultyLevel` (default `BEGINNER`), `estimatedDurationMinutes`, `visibility` (default `PUBLIC`), `enrollmentMode` (default `SELF_ENROLL`), `maxEnrollments`, `enrollmentDeadline`, `approvalStatus` (default `NONE`), `submittedForApprovalAt`, `reviewedAt`, `reviewedById`, `reviewFeedback`, `version` (default `1`), and `isDemo` (default `false` so demonstration records remain clearly distinguishable from genuine user-authored courses).
  - Pre-existing `PUBLISHED` courses with `approvalStatus = 'NONE'` are automatically backfilled to `'APPROVED'` without touching draft courses or existing user/enrollment data.
- **`Module` extensions**: `learningObjectives` (`String[]`), `estimatedDurationMinutes`, `completionRequirement` (default `ALL_LESSONS`), plus optional link from `Quiz.moduleId` (`ON DELETE SET NULL`).
- **`Lesson` extensions**: `description`, `learningObjectives` (`String[]`), `activityType` (default `READING`), `completionRequirement` (default `VIEW_OR_MARK`).
- **`CourseVersion`**: Snapshots published or checkpointed course metadata + module/lesson structure (`versionNumber`, `title`, `summaryNote`, `snapshotJson`, `createdById`).
- **`LessonResource`**: Supports attaching multiple supplementary files, documents, videos, or external reference links per lesson (`resourceType`, `title`, `url`, `mimeType`, `fileSizeBytes`, `ordering`).
- **`LearningPath` & `LearningPathCourse`**: Organizes sequenced `Course` steps under optional `Programme` umbrellas with difficulty, estimated hours, and `isDemo` flag.

### Rollback Instructions (Non-Destructive Reversal)
```sql
DROP TABLE IF EXISTS "LearningPathCourse";
DROP TABLE IF EXISTS "LearningPath";
DROP TABLE IF EXISTS "LessonResource";
DROP TABLE IF EXISTS "CourseVersion";

ALTER TABLE "Quiz" DROP CONSTRAINT IF EXISTS "Quiz_moduleId_fkey";
ALTER TABLE "Quiz" DROP COLUMN IF EXISTS "moduleId";

ALTER TABLE "Lesson"
  DROP COLUMN IF EXISTS "completionRequirement",
  DROP COLUMN IF EXISTS "activityType",
  DROP COLUMN IF EXISTS "learningObjectives",
  DROP COLUMN IF EXISTS "description";

ALTER TABLE "Module"
  DROP COLUMN IF EXISTS "completionRequirement",
  DROP COLUMN IF EXISTS "estimatedDurationMinutes",
  DROP COLUMN IF EXISTS "learningObjectives";

ALTER TABLE "Course"
  DROP COLUMN IF EXISTS "isDemo",
  DROP COLUMN IF EXISTS "version",
  DROP COLUMN IF EXISTS "reviewFeedback",
  DROP COLUMN IF EXISTS "reviewedById",
  DROP COLUMN IF EXISTS "reviewedAt",
  DROP COLUMN IF EXISTS "submittedForApprovalAt",
  DROP COLUMN IF EXISTS "approvalStatus",
  DROP COLUMN IF EXISTS "enrollmentDeadline",
  DROP COLUMN IF EXISTS "maxEnrollments",
  DROP COLUMN IF EXISTS "enrollmentMode",
  DROP COLUMN IF EXISTS "visibility",
  DROP COLUMN IF EXISTS "estimatedDurationMinutes",
  DROP COLUMN IF EXISTS "difficultyLevel",
  DROP COLUMN IF EXISTS "prerequisites",
  DROP COLUMN IF EXISTS "learningObjectives",
  DROP COLUMN IF EXISTS "category";

DROP TYPE IF EXISTS "ResourceType";
DROP TYPE IF EXISTS "LessonCompletionRequirement";
DROP TYPE IF EXISTS "ModuleCompletionRequirement";
DROP TYPE IF EXISTS "LessonActivityType";
DROP TYPE IF EXISTS "CourseApprovalStatus";
DROP TYPE IF EXISTS "EnrollmentMode";
DROP TYPE IF EXISTS "CourseVisibility";
DROP TYPE IF EXISTS "DifficultyLevel";
DELETE FROM "_tgl_devdb_migrations" WHERE "name" = '20261205080000_phase6_course_curriculum_management';
```

---

## 3. Course Lifecycle, Approval, Versioning & Curriculum APIs

### Course Management & Review (`backend/src/controllers/courseController.ts`, `backend/src/routes/courseRoutes.ts`, `backend/src/validations/courseValidation.ts`)
- **`GET /api/v1/courses` & `GET /api/v1/courses/:id`**: Filterable by `category`, `difficultyLevel`, `visibility`, `approvalStatus`, `programmeId`, and `search`. Enforces `PUBLIC`, `ENROLLED_ONLY`, `COHORT_ONLY`, and `PRIVATE` visibility rules while returning module quizzes, lesson activity types, objectives, and attached `LessonResource` items cleanly.
- **`POST /api/v1/courses` & `PATCH/PUT /api/v1/courses/:id`**: Persists categories, learning objectives, prerequisites, difficulty levels, estimated durations, visibility, enrollment rules, seat caps, and deadlines.
- **`POST /api/v1/courses/:id/submit-for-approval`**: Trainer/Admin submits a course with >=1 module and >=1 lesson for Admin review (`PENDING_REVIEW`), records an `AuditLog` entry, and notifies active administrators. Instructors cannot directly publish courses in `PENDING_REVIEW`, `CHANGES_REQUESTED`, or `REJECTED` state (`403 COURSE_APPROVAL_REQUIRED`).
- **`POST /api/v1/courses/:id/review`** (`Role.ADMIN`): Approves, requests changes, or rejects with written feedback, optionally publishing immediately (`publishImmediately: true`) and creating a version snapshot.
- **`GET/POST /api/v1/courses/:id/versions`**: Lists historical version snapshots and saves manual or publication-triggered snapshots incrementing `Course.version`.

### Structured Curriculum, Enrollment & Learning Paths
- **`backend/src/controllers/curriculumController.ts`, `backend/src/routes/lessonRoutes.ts`, `backend/src/validations/curriculumValidation.ts`**: Added module objectives/duration/completion requirements, lesson description/objectives/activity types/completion requirements, and `POST /api/v1/lessons/:id/resources` + `DELETE /api/v1/lessons/:id/resources/:resourceId` with SSRF/URL scheme checks via `externalResourceService`.
- **`backend/src/controllers/quizController.ts` & `backend/src/validations/quizValidation.ts`**: Optional `moduleId` association on quizzes validated against the parent course.
- **`backend/src/controllers/enrollmentController.ts`**: Enforces `PRIVATE`, `ADMIN_ONLY`, `CLOSED`, `COHORT_RESTRICTED`, `enrollmentDeadline`, and `maxEnrollments` on non-admin enrollments while preserving admin override capacity.
- **`backend/src/controllers/learningPathController.ts`, `backend/src/routes/learningPathRoutes.ts`, `backend/src/validations/learningPathValidation.ts`**: Full CRUD and course-step ordering under `/api/v1/learning-paths`.

---

## 4. Frontend Course & Curriculum Enhancements

- **`frontend/src/types/lms.ts`**: Updated TypeScript contracts for courses, modules, lessons, resources, course versions, and learning paths.
- **Instructor Portal**:
  - `CourseEditorPage.tsx`: Category, Difficulty Level, Estimated Duration, structured Learning Objectives, Prerequisites, Course Visibility, Enrollment Settings, Max Capacity, Save Draft, **Submit for Approval**, and Admin feedback banner.
  - `CourseCurriculumPage.tsx`: Module objectives/duration/completion rules, Lesson description/objectives/activity type/completion rules, header **Submit for Approval** trigger, and **Supplementary Learning Resources** attachment manager on lesson edit.
  - `InstructorCoursesPage.tsx`: Displays Category, Difficulty, Version (`vN`), Approval Status badges, inline Admin feedback notice, and `Submit Review` action.
- **Administrator Portal**:
  - `CourseOversightPage.tsx`: Added `Course Directory & Review Queue` + `Structured Learning Paths` tabs, `Pending Review` quick filter, **Review Course Modal** (decision, feedback, immediate publish checkbox), **Create Structured Learning Path Modal**, and existing Publish / Unpublish / Archive / Delete controls.
- **Student Portal**:
  - `CourseCataloguePage.tsx`: Difficulty filter, Category/Difficulty badges, and Structured Learning Paths spotlight cards.
  - `CourseDetailPage.tsx` & `CourseLearningPage.tsx`: Displays Category, Difficulty, Duration, Learning Objectives, Prerequisites, Lesson descriptions/objectives, and downloadable/clickable Supplementary Learning Materials.
- **Demonstration Content Separation (`backend/prisma/seed.ts`)**: Enriched seeded curriculum and added `Demonstration Pathway: Workplace Communication & Analytical Reasoning` and worksheet resource tagged with `isDemo: true`, leaving user records untouched.

---

## 5. Verification & Test Results

All checks below ran after the final code edit.

| Check / Suite | Scope & Environment | Exact Result |
|---|---|---|
| `npm run typecheck` | Backend & Frontend (`tsc --noEmit`) | Passed (0 errors) |
| `npm run lint` | Backend & Frontend (`eslint src`) | Passed (0 errors) |
| `npm run build` | Backend `tsc` + Frontend `tsc && vite build` | Passed |
| `npm run test:frontend` | Vitest + React Testing Library (`7` files including updated `AdminPages.test.tsx` and `InstructorPages.test.tsx`) | **72 passed (72)** |
| `npm run test:backend` | Full backend Vitest suite (`22` files including `phase6_course_curriculum.test.ts` and `phase5_organization_admin.test.ts`) | **427 passed \| 1 skipped (428)** *(1 pre-existing OpenAI conditional skip in `tests/ai.test.ts`)* |
| Live `backend/dist/server.js` + `backend/dev-db` verification | Started built production server against persistent `backend/dev-db`, verified `/health/ready`, logged in as `admin@tgl.local`, queried `/api/v1/courses`, `/api/v1/learning-paths`, `/admin/courses`, and `/instructor/courses` | Ready (`HTTP 200`); **10** existing courses preserved with Phase 6 defaults (`BEGINNER`, `PUBLIC`, `SELF_ENROLL`); SPA `/admin/courses` & `/instructor/courses` returned `HTTP 200` *(interactive UI flows tested via Vitest/RTL and HTTP API smoke rather than live Chromium driving)* |

### Real-Database End-to-End Scenarios Verified (`backend/tests/phase6_course_curriculum.test.ts`)
1. Applied `init -> phase1 -> phase2 -> phase5`, inserted pre-existing users, programme, and `PUBLISHED` course, ran `20261205080000_phase6_course_curriculum_management` twice (idempotency check) — confirmed zero data loss and backfill of existing published course to `APPROVED`.
2. **Trainer -> Admin Workflow:** Created draft course with category/objectives/prerequisites/difficulty/visibility/enrollment settings -> added module with objectives/completion rule -> added lesson with activityType/description -> rejected unsafe `javascript:` resource (`400`) and attached valid supplementary document (`201`) -> linked quiz to `moduleId` -> submitted for approval (`PENDING_REVIEW`) -> confirmed trainer blocked from direct publish (`403 COURSE_APPROVAL_REQUIRED`) -> Admin requested changes with feedback (`CHANGES_REQUESTED`) -> Admin approved and published immediately (`APPROVED` + `PUBLISHED` + v1 snapshot) -> saved manual v2 snapshot (`GET/POST /versions`).
3. **Delivery, Enrollment Guards & Learning Paths:** Enrolled student in `SELF_ENROLL` course and fetched rich lesson + supplementary resources -> updated a course to `ADMIN_ONLY` and verified self-enrollment rejection (`403 ENROLLMENT_ADMIN_ONLY`) -> created structured Learning Path via `POST /api/v1/learning-paths` and retrieved sequenced courses via `GET /api/v1/learning-paths`.
