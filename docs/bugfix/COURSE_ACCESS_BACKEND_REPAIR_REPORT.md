# Permanent Backend, Database & Course Access Repair Report

**Date:** 2026-12-10  
**Scope:** Backend course identification, publication/visibility authorization, enrollment & programme/cohort trainer checks, learning resource downloads, AI course context, and health resilience (`backend/` only — frontend UI/route repairs deferred to the next phase as instructed).  
**Baseline Report:** [`docs/bugfix/COURSE_ACCESS_ROOT_CAUSE_REPORT.md`](file:///d:/Final%20LMS/docs/bugfix/COURSE_ACCESS_ROOT_CAUSE_REPORT.md)

---

## 1. Root Causes Addressed

1. **Enrolled/Completed Students Rejected on `ARCHIVED` Courses (`RC-1`):**
   - `courseController.getCourseById`, `curriculumController.getCourseModules`, `curriculumController.getLessonById`, and `aiController` previously enforced `publicationStatus !== PUBLISHED` **before** checking `Enrollment`, returning `404 "Course/Lesson with ID ... is not publicly available."` to learners who held legitimate `ACTIVE` or `COMPLETED` enrollments on `d88b5143-c34f-469b-8527-37914feb318d` and `4e546f8d-b603-40aa-93b5-a76d7f9cc321`.
2. **Incomplete Assigned-Trainer (`ProgrammeTrainer` / Cohort Lead) Recognition:**
   - Endpoints only checked `course.instructorId === user.id`, excluding instructors assigned to a course's `Programme` via `ProgrammeTrainer` or active `Cohort.leadTrainerId`.
3. **Catalogue Enrichment & Per-User Cache Key Leakage (`RC-3`, `RC-5`):**
   - `GET /api/v1/courses` omitted per-user `isEnrolled` and published `totalLessons`, and cached responses under `courses:${user?.role}` without `user.id`.
4. **Misleading Error Semantics & Malformed Identifier Handling:**
   - Replaced uniform `"not publicly available"` errors with accurate role-aware codes/statuses (`400 INVALID_ID`, `401 UNAUTHORIZED`, `403 COURSE_ARCHIVED` / `COURSE_PRIVATE` / `COURSE_NOT_PUBLISHED` / `ENROLLMENT_REQUIRED` / `LESSON_UNPUBLISHED`, `404 NOT_FOUND` / `COURSE_NOT_PUBLISHED` / `COURSE_ARCHIVED`).
5. **`DROPPED` Enrollments in Active Student Lists:**
   - Excluded `DROPPED` rows from `GET /api/v1/student/courses` (`getMyEnrolledCourses`) and active dashboard course cards (`mappedCourses`) while preserving `droppedCoursesCount` summary metrics.
6. **Health Probe Database Hang Resilience:**
   - Added a `2500ms` bounded `Promise.race` timeout in `checkDatabaseConnection()` ([`prisma.ts`](file:///d:/Final%20LMS/backend/src/lib/prisma.ts)) so `/health/ready` fails fast (`503`) rather than hanging under PostgreSQL/PGlite socket contention.

---

## 2. Files Added & Modified

- **New:** [`backend/src/services/courseAccessService.ts`](file:///d:/Final%20LMS/backend/src/services/courseAccessService.ts) — centralized `validateEntityIdParam`, `isAssignedProgrammeTrainer`, `getAssignedProgrammeIdsForTrainer`, and `evaluateCourseAccess`.
- **Updated:**
  - [`backend/src/utils/trainerAuth.ts`](file:///d:/Final%20LMS/backend/src/utils/trainerAuth.ts) (`assertCourseManager`, `assertActiveCourseAccess`)
  - [`backend/src/controllers/courseController.ts`](file:///d:/Final%20LMS/backend/src/controllers/courseController.ts) (`getCourses`, `getCourseById`, `getInstructorCourses`, `getCourseEnrollments`, `getCourseAnnouncements`)
  - [`backend/src/controllers/curriculumController.ts`](file:///d:/Final%20LMS/backend/src/controllers/curriculumController.ts) (`getCourseModules`, `getLessonById`)
  - [`backend/src/controllers/uploadController.ts`](file:///d:/Final%20LMS/backend/src/controllers/uploadController.ts) (`assertCourseInstructorOrAdmin`, `assertFileReadAccess`, `listCourseResources`)
  - [`backend/src/controllers/enrollmentController.ts`](file:///d:/Final%20LMS/backend/src/controllers/enrollmentController.ts) (`enrollInCourse`, `getMyEnrolledCourses`)
  - [`backend/src/controllers/dashboardController.ts`](file:///d:/Final%20LMS/backend/src/controllers/dashboardController.ts) (`getStudentDashboard`)
  - [`backend/src/controllers/quizController.ts`](file:///d:/Final%20LMS/backend/src/controllers/quizController.ts) (`listCourseQuizzes`)
  - [`backend/src/controllers/aiController.ts`](file:///d:/Final%20LMS/backend/src/controllers/aiController.ts) (`validateCourseContext`, `validateLessonContext`)
  - [`backend/src/lib/prisma.ts`](file:///d:/Final%20LMS/backend/src/lib/prisma.ts) (`checkDatabaseConnection`)
- **New Test Suite:** [`backend/tests/course_access_repair.test.ts`](file:///d:/Final%20LMS/backend/tests/course_access_repair.test.ts) (`5` E2E PGlite test cases).

---

## 3. Database Migrations & Data Corrections

- **Migrations:** **None required.** Schema inspection confirmed `Course.id` (`TEXT`), `ProgrammeTrainer`, `Cohort`, `CohortMember`, `Enrollment`, `Module`, `Lesson`, and required unique/composite indexes already exist in [`schema.prisma`](file:///d:/Final%20LMS/backend/prisma/schema.prisma).
- **Existing Data Preserved:** Zero existing course records, enrollments, modules, lessons, or uploads in `backend/dev-db` were modified, deleted, or forcibly published. Both reported IDs (`d88b5143-c34f-469b-8527-37914feb318d` and `4e546f8d-b603-40aa-93b5-a76d7f9cc321`) remain legitimately `ARCHIVED` and are now cleanly accessible to their enrolled/completed learners and authorized staff.

---

## 4. API & Permission Summary

| Endpoint | Role / Condition | Prior Behavior | Repaired Behavior |
| :--- | :--- | :--- | :--- |
| `GET /api/v1/courses/:id` | Malformed param (`..bad..`) | Passed to DB -> `404` | **`400 INVALID_ID`** |
| `GET /api/v1/courses/:id` | Enrolled `ACTIVE`/`COMPLETED` student on `ARCHIVED` course | `404 "...not publicly available."` | **`200 OK`** (`isReadOnlyArchive: true`, `hasContentAccess: true`) |
| `GET /api/v1/courses/:id` | Non-enrolled / `DROPPED` student on `ARCHIVED` course | `404 "...not publicly available."` | **`403 COURSE_ARCHIVED`** (`404` if unauthenticated) |
| `GET /api/v1/courses/:id` | Anonymous vs Outsider Student on `PRIVATE` / `COHORT_ONLY` | `404` / `403` | **`401 UNAUTHORIZED`** (anon) / **`403`** (authenticated outsider) |
| `GET /api/v1/courses/:id` & `/modules` | Assigned `ProgrammeTrainer` / Cohort Lead on `DRAFT`/`ARCHIVED` | `404 "...not publicly available."` | **`200 OK`** |
| `GET /api/v1/lessons/:id` & `GET /api/v1/uploads/files/:fileId/download` | Enrolled student on `PUBLISHED` lesson in `ARCHIVED` course | `404` on `/lessons/:id` | **`200 OK`** (while `DRAFT` lessons stay **`403 LESSON_UNPUBLISHED`**) |
| `GET /api/v1/courses` | Authenticated student | Omitted `isEnrolled`, `totalLessons`; shared role cache | Per-user `user.id` cache key + **`isEnrolled`** & **`totalLessons`** on items |
| `GET /api/v1/student/courses` | Authenticated student | Returned `DROPPED` rows | Excludes `DROPPED`; adds `course.isArchived` |

---

## 5. Verification Results (Observed)

### 5.1 Static Checks & Production Build
- `npm run typecheck --workspace=backend` (`tsc --noEmit`): **PASS (Exit 0)**
- `npm run lint --workspace=backend` (`eslint src`): **PASS (Exit 0)**
- `npm run build --workspace=backend` (`tsc`): **PASS (Exit 0)**

### 5.2 Full Backend Test Suite (`npm run test:backend`, Unsandboxed)
- **35/35 test files passed** (`70.88s`)
- **473 passed | 1 skipped (474)** (`1` skipped test in `tests/ai.test.ts` is the opt-in live `OPENAI_API_KEY` check).
- Includes all `5/5` PGlite E2E tests in [`course_access_repair.test.ts`](file:///d:/Final%20LMS/backend/tests/course_access_repair.test.ts).

### 5.3 Live Server HTTP Verification (`http://127.0.0.1:5000` + Persistent `backend/dev-db`)
- **`d88b5143-c34f-469b-8527-37914feb318d` (`ARCHIVED`):** Enrolled student `200 OK` (`modulesCount: 1`, `isReadOnlyArchive: true`), `/modules` `200 OK`; owner trainer `200 OK`; assigned programme trainer `200 OK`; admin `200 OK`; non-enrolled student `403 COURSE_ARCHIVED`; anonymous `404 COURSE_ARCHIVED`.
- **`4e546f8d-b603-40aa-93b5-a76d7f9cc321` (`ARCHIVED`):** Enrolled student `200 OK` + lesson `988d10aa-5bd3-4110-a6a4-cf6004a82642` `200 OK`; owner trainer `200 OK`; admin `200 OK`; non-enrolled student `403 COURSE_ARCHIVED`.
- **`77777777-7777-4777-8777-777777777771` (`PUBLISHED`, `PUBLIC`):** Anonymous & outsider student `200 OK` (`hasContentAccess: false`); enrolled student `200 OK` (`hasContentAccess: true`); `GET /api/v1/courses` returns `{ isEnrolled: true, totalLessons: 2 }`.
- **`bf95fe79-3dc5-48da-838f-d9a1865bfbe0` (`DRAFT`):** Anonymous & student `404 COURSE_NOT_PUBLISHED`; assigned programme trainer & admin owner `200 OK`.

---

## 6. Remaining Issues (Deferred to Frontend Repair Phase)

As scoped cleanly to backend/database in this task, these confirmed **frontend** defects from `COURSE_ACCESS_ROOT_CAUSE_REPORT.md` remain intentionally untouched for the frontend phase:
1. [`CourseDetailPage.tsx`](file:///d:/Final%20LMS/frontend/src/pages/student/CourseDetailPage.tsx#L43-L45) still needs to unwrap `res?.course || res?.data || res` and read `course.isEnrolled ?? course.enrollment?.isEnrolled`.
2. Unclickable course cards/titles on [`StudentDashboardPage.tsx`](file:///d:/Final%20LMS/frontend/src/pages/student/StudentDashboardPage.tsx#L733), [`CourseCataloguePage.tsx`](file:///d:/Final%20LMS/frontend/src/pages/student/CourseCataloguePage.tsx#L346), [`MyCoursesPage.tsx`](file:///d:/Final%20LMS/frontend/src/pages/student/MyCoursesPage.tsx#L244), [`InstructorCoursesPage.tsx`](file:///d:/Final%20LMS/frontend/src/pages/instructor/InstructorCoursesPage.tsx), and [`CourseOversightPage.tsx`](file:///d:/Final%20LMS/frontend/src/pages/admin/CourseOversightPage.tsx).
3. Bookmark route typo in [`StudentProgressPage.tsx`](file:///d:/Final%20LMS/frontend/src/pages/student/StudentProgressPage.tsx#L691) (`/student/learn/${bm.courseId}/${bm.lessonId}` missing `/lessons/`).
