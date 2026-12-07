# Course Access & Navigation Failures — Deep Root-Cause Investigation Report

**Date:** 2026-12-07  
**Project:** Existing TGL AI-Powered LMS (`d:\Final LMS`)  
**Mode:** Investigation Only (zero database mutations, zero source code workarounds applied)  
**Target Environment Investigated:** Live Express single-origin server (`http://127.0.0.1:5000`), persistent `backend/dev-db` (PGlite), live Chromium browser inspection, and backend/frontend source inspection.

---

## Executive Summary & Findings Classification

This investigation traced the complete request, database, authorization, routing, and UI interaction lifecycle across Student, Trainer, and Administrator workflows. Four distinct, interlocking defects cause the reported failures:

| ID | Summary of Failure | Classification | Root Location |
| :--- | :--- | :---: | :--- |
| **RC-1** | Enrolled/completed learners receive `HTTP 404 "Course with ID ... is not publicly available."` (and `"Lesson with ID ... is not publicly available."`) when opening completed/enrolled `ARCHIVED` courses from Student Dashboard or My Courses. | **Confirmed** | [`courseController.ts:340-359`](file:///d:/Final%20LMS/backend/src/controllers/courseController.ts#L340-L359), [`curriculumController.ts:486-510`](file:///d:/Final%20LMS/backend/src/controllers/curriculumController.ts#L486-L510), [`enrollmentController.ts:278-281`](file:///d:/Final%20LMS/backend/src/controllers/enrollmentController.ts#L278-L281), [`dashboardController.ts:19-42`](file:///d:/Final%20LMS/backend/src/controllers/dashboardController.ts#L19-L42) |
| **RC-2** | Course Details page (`/student/courses/:courseId`) renders blank `<h1>` title, `"Instructor: TGL Trainer"`, `0 Modules (0 Lessons)`, `"No syllabus modules..."`, and `"Enroll Now"` even on published courses with modules and active enrollments. | **Confirmed** | [`CourseDetailPage.tsx:43-45,111`](file:///d:/Final%20LMS/frontend/src/pages/student/CourseDetailPage.tsx#L43-L45), [`api.ts:119`](file:///d:/Final%20LMS/frontend/src/services/api.ts#L119) |
| **RC-3** | Clicking course cards / course titles on Student Dashboard, Course Catalogue, My Courses, Instructor Courses, and Admin Course Oversight **does nothing**; additionally, Course Catalogue cards display `"0 lessons"`, `"Open"`, and `"Enroll Now"` for already-enrolled courses. | **Confirmed** | [`StudentDashboardPage.tsx:733-742`](file:///d:/Final%20LMS/frontend/src/pages/student/StudentDashboardPage.tsx#L733-L742), [`CourseCataloguePage.tsx:342-405`](file:///d:/Final%20LMS/frontend/src/pages/student/CourseCataloguePage.tsx#L342-L405), [`courseController.ts:235-256`](file:///d:/Final%20LMS/backend/src/controllers/courseController.ts#L235-L256), [`MyCoursesPage.tsx:244-303`](file:///d:/Final%20LMS/frontend/src/pages/student/MyCoursesPage.tsx#L244-L303) |
| **RC-4** | Clicking `"Open"` on a saved bookmark in Student Progress navigates to `/student/learn/:courseId/:lessonId` (missing `/lessons/`), mismatching `App.tsx` route `/student/learn/:courseId/lessons/:lessonId`. | **Confirmed** | [`StudentProgressPage.tsx:691`](file:///d:/Final%20LMS/frontend/src/pages/student/StudentProgressPage.tsx#L691), [`App.tsx:101`](file:///d:/Final%20LMS/frontend/src/App.tsx#L101) |
| **RC-5** | Catalogue TTL cache key `courses:${user?.role}:${JSON.stringify(req.query)}` omits `user.id`, risking cross-student visibility cache leakage for cohort/enrollment-scoped courses. | **Confirmed** *(Code defect; inactive under single test student)* | [`courseController.ts:224`](file:///d:/Final%20LMS/backend/src/controllers/courseController.ts#L224) |
| **RC-6** | Clicking course review/preview from Admin Course Oversight directly into a read-only preview does not exist (`Curriculum` / `Progress` / `Edit` jump straight to `/instructor/courses/:id/...`). | **Confirmed** | [`CourseOversightPage.tsx:507-534`](file:///d:/Final%20LMS/frontend/src/pages/admin/CourseOversightPage.tsx#L507-L534) |
| **NR-1** | UUID vs. slug mismatch, ID truncation, overlapping DOM `pointer-events` overlays, or uncaught React runtime exceptions on card clicks. | **Not Reproduced** | Frontend & backend consistently use UUID `Course.id`; browser HUD observed `0` uncaught JS console errors. |

---

## 1. Every Affected Workflow

1. **Student reviewing completed/archived enrolled courses (`StudentDashboardPage` & `MyCoursesPage` -> `CourseLearningPage` / `CourseDetailPage`):** Listed as `100% Completed` with `"Continue Learning"`, `"Review Materials"`, and `"Syllabus"` buttons, yet fails with `HTTP 404 Course with ID ... is not publicly available.`
2. **Student inspecting course details / syllabus (`CourseCataloguePage` "Details" or `MyCoursesPage` "Syllabus" -> `/student/courses/:courseId`):** Even for published courses with modules, renders empty title, `"Instructor: TGL Trainer"`, `0 Modules`, `"No syllabus modules..."`, and `"Enroll Now"`.
3. **Student clicking course card body / course title (`StudentDashboardPage`, `CourseCataloguePage`, `MyCoursesPage`):** Card hover lift triggers (`hoverEffect`), but clicking card/title does nothing.
4. **Student viewing enrollment status & lesson counts in `CourseCataloguePage`:** Already-enrolled courses show `"Open"`, `"0 lessons"`, and `"Enroll Now"` instead of `"Enrolled"` / `"Continue Learning"`.
5. **Student opening saved lesson bookmark from `StudentProgressPage`:** Navigates to malformed route missing `/lessons/` segment.
6. **Non-owner Instructor opening non-published course details (`GET /api/v1/courses/:id`):** Fails with `"is not publicly available."` instead of an authorization/status message.

---

## 2. Exact Root Causes of Each Failure

### RC-1: Public/Published Gate Evaluated Before Enrollment Check + `ARCHIVED` Courses Returned in Student Lists
- **Database State:** In `backend/dev-db`, courses `d88b5143-c34f-469b-8527-37914feb318d`, `4e546f8d-b603-40aa-93b5-a76d7f9cc321`, `13bd3b82-11ae-4f76-933d-fdc3633cb6b6`, and `def17e43-5870-4946-97f8-2f494f66128e` have `publicationStatus = "ARCHIVED"`, `visibility = "PUBLIC"`, `approvalStatus = "NONE"`. Meanwhile, `student@tgl.local` holds `COMPLETED` `Enrollment` records for the first three.
- **Listing Behavior:** `enrollmentController.getMyEnrolledCourses` (`enrollmentController.ts:278-281`) and `dashboardController.getStudentDashboard` (`dashboardController.ts:19-42`) query `prisma.enrollment.findMany({ where: { userId } })` **without filtering out `ARCHIVED` courses** (and `getMyEnrolledCourses` even returns `DROPPED` rows). Thus, the Student UI prominently offers **"Review Materials"** and **"Continue Learning"** buttons for these `ARCHIVED` courses.
- **Detail/Lesson Gate Order (`courseController.ts:340-344`, `curriculumController.ts:486-493`):**
  ```ts
  const isOwner = user?.id === course.instructorId;
  const isAdmin = user?.role === Role.ADMIN;
  if (course.publicationStatus !== PublicationStatus.PUBLISHED && !isOwner && !isAdmin) {
    throw ApiError.notFound(`Course with ID ${id} is not publicly available.`);
  }
  // Enrollment lookup only happens AFTER line 344 (at lines 351-384)!
  ```
  Because enrollment lookup runs *after* `course.publicationStatus !== PublicationStatus.PUBLISHED`, any authenticated student who already enrolled in or completed a course that was later `ARCHIVED` is unconditionally rejected as though they were an anonymous public visitor (`404 Course with ID ... is not publicly available.`). `curriculumController.getLessonById` (`lines 486-493`) has the exact same order defect (`404 Lesson with ID ... is not publicly available.`).
- Note: By contrast, `GET /api/v1/courses/:courseId/progress` returned `HTTP 200 OK` for `d88b5143-...`, creating inconsistent portal behavior.

### RC-2: `CourseDetailPage.tsx` Fails to Unwrap `{ course }` from API Response
- `api.ts:119` (`request<T>`) returns `json.data` directly.
- `GET /api/v1/courses/:id` (`courseController.ts:447-459`) sends `{ success: true, data: { course: { id, title, modules, quizzes, enrollment: { isEnrolled, ... } } } }`.
- Therefore, `const res = await api.get('/api/v1/courses/${courseId}')` resolves to **`{ course: { ... } }`**, NOT `{ data: { ... } }`.
- `CourseDetailPage.tsx:44` executes:
  ```ts
  const courseData: Course = res?.data || res;
  setCourse(courseData);
  ```
  Unlike `CourseLearningPage.tsx:79` (`courseRes?.course || courseRes?.data || courseRes`), `CourseDetailPage.tsx` does **not** check `res?.course`! `course` state stores the `{ course: ... }` wrapper object, making `course.title`, `course.modules`, and `course.isEnrolled` (`line 111`) all `undefined`.
- Furthermore, even after unwrapping `course`, `courseController.getCourseById` nests `isEnrolled` under `course.enrollment.isEnrolled` (`lines 451-458`), whereas `CourseDetailPage.tsx:111` reads top-level `course.isEnrolled` (`undefined`).

### RC-3: Unclickable Course Cards / Titles & Missing Catalogue Enrollment/Lesson Fields
- **No Click Handlers on Cards/Titles:**
  - `StudentDashboardPage.tsx:733`: `<Card key={course.courseId} hoverEffect ...>` adds hover shadow elevation (`hover:shadow-md`), visually signaling interactivity, but `<Card>` and `<h3>{course.courseTitle}</h3>` have **no `onClick` or `<Link>`**.
  - `CourseCataloguePage.tsx:346-385`: `<Card>`, `<CardTitle>`, and `<CardDescription>` have no `onClick`; only footer buttons `"Details"` / `"Enroll Now"` / `"Continue Learning"` navigate.
  - `MyCoursesPage.tsx:244-273`: `<Card>` and `<CardTitle>` have no `onClick`; only footer buttons navigate.
  - `InstructorCoursesPage.tsx:281` & `CourseOversightPage.tsx:427,484`: course title `<h2>` and `<Card>` have no `onClick`.
- **Catalogue Misstates Enrollment & Lesson Count:**
  - `CourseCataloguePage.tsx:342` checks `course.isEnrolled` and `line 399` checks `course.totalLessons ?? course.modules?.length ?? 0`.
  - `courseController.getCourses` (`lines 235-256`) returns `_count: { modules, enrollments, quizzes }` **without** `isEnrolled`, `modules`, or `totalLessons`. Every card therefore shows `Open`, `0 lessons`, and `Enroll Now` (clicking `Enroll Now` on an enrolled course fails with `409`).

### RC-4: Malformed Bookmark Navigation Route in `StudentProgressPage.tsx`
- `StudentProgressPage.tsx:691`: `navigate(\`/student/learn/\${bm.courseId}/\${bm.lessonId}\`)` omits `/lessons/`.
- `App.tsx:100-101` registers `/student/learn/:courseId` and `/student/learn/:courseId/lessons/:lessonId`. Clicking Open on a bookmark in Progress falls through to `NotFoundPage`.

### RC-5 & RC-6: Catalogue Cache Key Collision & Admin Course Oversight Navigation Gap
- `courseController.ts:224`: `courses:${user?.role || 'ANON'}:${JSON.stringify(req.query)}` omits `user?.id` so student A's `COHORT_ONLY` / `ENROLLED_ONLY` course list is cached and served to student B for 20s.
- `CourseOversightPage.tsx:507-534`: Provides `Curriculum`, `Progress`, `Edit`, and `Review` modal triggers, but no read-only Course Details / Learning Materials preview link.

---

## 3. Relevant Source Files & Line References

- Backend routes & auth middleware: [`courseRoutes.ts:48-65`](file:///d:/Final%20LMS/backend/src/routes/courseRoutes.ts#L48-L65), [`auth.ts:82-134`](file:///d:/Final%20LMS/backend/src/middlewares/auth.ts#L82-L134)
- Backend controllers:
  - [`courseController.ts:137-262,335-460`](file:///d:/Final%20LMS/backend/src/controllers/courseController.ts#L222-L262) (`getCourses`, `getCourseById`)
  - [`curriculumController.ts:476-511`](file:///d:/Final%20LMS/backend/src/controllers/curriculumController.ts#L476-L511) (`getLessonById`)
  - [`enrollmentController.ts:274-400`](file:///d:/Final%20LMS/backend/src/controllers/enrollmentController.ts#L274-L400) (`getMyEnrolledCourses`)
  - [`dashboardController.ts:13-43,222-231`](file:///d:/Final%20LMS/backend/src/controllers/dashboardController.ts#L13-L43) (`getStudentDashboard`)
  - [`learningPathController.ts:87-89`](file:///d:/Final%20LMS/backend/src/controllers/learningPathController.ts#L87-L89)
- Frontend components & routes:
  - [`App.tsx:96-109,143`](file:///d:/Final%20LMS/frontend/src/App.tsx#L96-L109)
  - [`api.ts:101-120`](file:///d:/Final%20LMS/frontend/src/services/api.ts#L101-L120)
  - [`CourseDetailPage.tsx:42-60,111-114`](file:///d:/Final%20LMS/frontend/src/pages/student/CourseDetailPage.tsx#L42-L60)
  - [`CourseCataloguePage.tsx:341-435`](file:///d:/Final%20LMS/frontend/src/pages/student/CourseCataloguePage.tsx#L341-L435)
  - [`StudentDashboardPage.tsx:732-772`](file:///d:/Final%20LMS/frontend/src/pages/student/StudentDashboardPage.tsx#L732-L772)
  - [`MyCoursesPage.tsx:243-336`](file:///d:/Final%20LMS/frontend/src/pages/student/MyCoursesPage.tsx#L243-L336)
  - [`StudentProgressPage.tsx:691`](file:///d:/Final%20LMS/frontend/src/pages/student/StudentProgressPage.tsx#L691)
  - [`CourseOversightPage.tsx:484-535`](file:///d:/Final%20LMS/frontend/src/pages/admin/CourseOversightPage.tsx#L484-L535)
  - [`Card.tsx:8-26`](file:///d:/Final%20LMS/frontend/src/components/ui/Card.tsx#L8-L26)

---

## 4. Relevant API Endpoints

| Method & Route | Auth Middleware | Behavior Observed |
| :--- | :--- | :--- |
| `GET /api/v1/courses` | `optionalAuthenticateUser` | Returns `PUBLISHED` courses matching role/cohort/enrollment rules, but omits `isEnrolled` and `totalLessons`; caches without `user.id`. |
| `GET /api/v1/courses/:id` | `optionalAuthenticateUser` | Rejects `publicationStatus !== 'PUBLISHED'` (`404 ... is not publicly available`) BEFORE checking student enrollment; returns `{ course: ... }` wrapper. |
| `GET /api/v1/lessons/:id` | `authenticateUser` | Rejects `ARCHIVED`/`DRAFT` parent course (`404 Lesson with ID ... is not publicly available`) BEFORE checking student enrollment. |
| `GET /api/v1/student/courses` | `authenticateUser` + `STUDENT/ADMIN` | Returns ALL enrollments (including `ARCHIVED` courses and `DROPPED` enrollments). |
| `GET /api/v1/student/dashboard` | `authenticateUser` + `STUDENT/ADMIN` | Returns `enrolledCourses` including `ARCHIVED` courses (`Regression Test Course *`). |
| `GET /api/v1/courses/:courseId/progress` | `authenticateUser` | Returns `200 OK` even when course is `ARCHIVED` (`d88b5143-...`), creating inconsistent access vs `GET /courses/:id`. |

---

## 5. Relevant Database Tables & Relationships

Inspected [`schema.prisma`](file:///d:/Final%20LMS/backend/prisma/schema.prisma) and live API projections from `backend/dev-db`:
- **`Course`**: PK `id` (UUID), `instructorId` -> `User.id`, `programmeId` -> `Programme.id`, `publicationStatus` (`DRAFT` | `PUBLISHED` | `ARCHIVED`), `visibility` (`PUBLIC` | `ENROLLED_ONLY` | `COHORT_ONLY` | `PRIVATE`), `approvalStatus` (`NONE` | `PENDING_REVIEW` | `APPROVED` | `CHANGES_REQUESTED` | `REJECTED`), `enrollmentMode`, `isDemo`. (No `deletedAt` soft-delete column on `Course`; `ARCHIVED` serves as archive state.)
- **`Enrollment`**: `(userId, courseId)` unique, `status` (`ACTIVE` | `COMPLETED` | `DROPPED`), `lastLessonId`, `completedAt`.
- **`Module` -> `Lesson` -> `LessonResource`**: ordered hierarchy (`courseId` FK, `moduleId` FK, `lessonId` FK), each `Lesson` carrying `publicationStatus` and optional `StoredFile` reference (`storedFileId`).
- **`Cohort` / `CohortMember` / `CoursePrerequisite`**: controls `COHORT_ONLY` visibility and prerequisite completion gating.

---

## 6. Relevant Course Records & Actual Status (`backend/dev-db`)

Observed across all **10 courses** present in `backend/dev-db` (`2026-12-07`):

| Course UUID | Title | `publicationStatus` | `visibility` | `approvalStatus` | Modules / Lessons / Enrollments | `student@tgl.local` Enrollment |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| **`d88b5143-c34f-469b-8527-37914feb318d`** | Regression Test Course 1796147381150 | **`ARCHIVED`** | `PUBLIC` | `NONE` | 1 / 1 / 2 | **`COMPLETED`** (`3c2c9c70-...`) |
| **`4e546f8d-b603-40aa-93b5-a76d7f9cc321`** | Regression Test Course 1796143738243 | **`ARCHIVED`** | `PUBLIC` | `NONE` | 1 / 1 / 2 | **`COMPLETED`** (`de94149f-...`) |
| `13bd3b82-11ae-4f76-933d-fdc3633cb6b6` | Regression Test Course 1796143677902 | **`ARCHIVED`** | `PUBLIC` | `NONE` | 1 / 1 / 2 | **`COMPLETED`** (`94843337-...`) |
| `def17e43-5870-4946-97f8-2f494f66128e` | Regression Test Course 1796143607113 | **`ARCHIVED`** | `PUBLIC` | `NONE` | 1 / — / 1 | Not enrolled |
| `ba4363e2-b49d-4ee0-a520-fefbdc0a7a2f` | Test Course 3 | `PUBLISHED` | `PUBLIC` | `APPROVED` | 0 / 0 / 1 | `ACTIVE` |
| `bf95fe79-3dc5-48da-838f-d9a1865bfbe0` | Test Course 1 | `DRAFT` | `PUBLIC` | `NONE` | 0 / 0 / 0 | Not enrolled |
| `f71ef0aa-7bf7-4672-b84f-d0a3ea6211b1` | Test Course 1 | `PUBLISHED` | `PUBLIC` | `APPROVED` | 0 / 0 / 1 | `ACTIVE` |
| `b7943211-ea98-470f-abb5-eedfc8b7fd20` | Test Course 1 | `PUBLISHED` | `PUBLIC` | `APPROVED` | 0 / 0 / 0 | Not enrolled |
| `77777777-7777-4777-8777-777777777772` | Professional Team Dynamics & Conflict Resolution | `PUBLISHED` | `PUBLIC` | `APPROVED` | 0 / 0 / 1 | Not enrolled |
| `77777777-7777-4777-8777-777777777771` | Workplace Critical Thinking & Problem Solving | `PUBLISHED` | `PUBLIC` | `APPROVED` | 1 / 2 / 2 | `ACTIVE` |

Both specifically reported course IDs (`d88b5143-...` and `4e546f8d-...`) **exist**, have valid `Module` (1), `Lesson` (1), `Quiz` (1), `instructor` (`instructor@tgl.local`), and `programme` (`66666666-...6661`) relationships, and are enrolled/completed by `student@tgl.local`.

---

## 7. Authentication & Authorization Findings

- `optionalAuthenticateUser` (`auth.ts:82-134`) **does** properly verify Bearer tokens / `HttpOnly` cookies when present and attaches `req.user` (`id`, `role`, `accountStatus`). Live authenticated API probes confirmed `req.user` IS populated for `student@tgl.local`!
- **Why authorized learners are treated like public visitors (`RC-1`):** `courseController.getCourseById` (`line 342`) only exempts `isOwner` (`course.instructorId === user.id`) and `isAdmin` (`user.role === 'ADMIN'`) from the `publicationStatus !== PUBLISHED` gate, evaluating that check **before** checking `Enrollment`. Thus an authenticated, enrolled (`ACTIVE`/`COMPLETED`) learner—who is explicitly granted access via `Enrollment`—hits the public-visibility denial (`"is not publicly available."`) whenever a course transitions to `ARCHIVED`.
- Note: PostgreSQL/Prisma is used (not Supabase), so access control lives cleanly in Express controllers/middlewares rather than Supabase RLS policies.

---

## 8. Frontend Routing & Click-Handler Findings

- **Routes (`App.tsx:96-148`):** Route definitions themselves (`/student/courses/:courseId`, `/student/learn/:courseId`, `/student/learn/:courseId/lessons/:lessonId`, `/instructor/courses/:courseId/...`) are registered properly; `CourseDetailPage` and `CourseLearningPage` receive `courseId` UUID correctly.
- **Confirmed Frontend Bugs:**
  1. `CourseDetailPage.tsx:44,111` fails to unwrap `res.course` and reads `course.isEnrolled` instead of `course.enrollment?.isEnrolled`.
  2. `CourseCataloguePage.tsx:342,399` relies on `isEnrolled` and `totalLessons`, which `GET /api/v1/courses` does not return.
  3. Course cards (`StudentDashboardPage.tsx:733`, `CourseCataloguePage.tsx:346`, `MyCoursesPage.tsx:244`, `InstructorCoursesPage.tsx:240`, `CourseOversightPage.tsx:427`) attach zero `onClick` handlers to the card or title heading.
  4. `StudentProgressPage.tsx:691` omits `/lessons/` in bookmark URL.

---

## 9. Reproduction Steps & Matrix

Reproduced directly against `http://127.0.0.1:5000` (API + Chromium browser with `student@tgl.local` / `Password123!`):

1. **Affected Course `d88b5143-c34f-469b-8527-37914feb318d` (`ARCHIVED`, enrolled `COMPLETED`):**
   - Anonymous GET `/api/v1/courses/d88b5143-...` -> **`404`** `"Course with ID d88b5143-c34f-469b-8527-37914feb318d is not publicly available."`
   - Enrolled Student GET `/api/v1/courses/d88b5143-...` (via **Continue Learning** on Dashboard or **Review Materials** on My Courses) -> **`404`** `"Course with ID d88b5143-c34f-469b-8527-37914feb318d is not publicly available."`
   - Unrelated Trainer (`dev.trainer.marcus`) GET -> **`404`** `"Course with ID ... is not publicly available."`
   - Owner Trainer (`instructor@tgl.local`) & Admin (`admin@tgl.local`) GET -> **`200 OK`** (`1` module).
2. **Affected Course `4e546f8d-b603-40aa-93b5-a76d7f9cc321` (`ARCHIVED`, enrolled `COMPLETED`):**
   - Enrolled Student **Review Materials** click -> **`404`** `"Course with ID 4e546f8d-b603-40aa-93b5-a76d7f9cc321 is not publicly available."`
   - Enrolled Student GET `/api/v1/lessons/988d10aa-5bd3-4110-a6a4-cf6004a82642` -> **`404`** `"Lesson with ID 988d10aa-5bd3-4110-a6a4-cf6004a82642 is not publicly available."`
   - Owner Trainer & Admin -> **`200 OK`**.
3. **Working Published Course `77777777-7777-4777-8777-777777777771` (`PUBLISHED`, enrolled `ACTIVE`):**
   - API `GET /api/v1/courses/77777777-...` -> **`200 OK`** (anonymous/unenrolled get `hasContentAccess: false`; enrolled/trainer/admin get `hasContentAccess: true`).
   - UI `/student/courses/77777777-...` -> **Broken render** in Chromium (`<h1>` empty, `Instructor: TGL Trainer`, `0 Modules (0 Lessons)`, `"Enroll Now"` instead of `"Go to Learning Hub"`).
4. **Draft Course `bf95fe79-3dc5-48da-838f-d9a1865bfbe0` (`DRAFT`):**
   - Anonymous, Student, and non-owner Trainer -> **`404`** `"Course with ID ... is not publicly available."`
   - Admin/Owner -> **`200 OK`**.

---

## 10. Evidence Summary (API, DB, Browser)

- **Browser Subagent (`dd6bfee9-8dcf-4488-b63c-cb3251eb7b3a`, `2026-12-07` on `http://127.0.0.1:5000`):**
  - Captured live screenshot [`final_step_24.png`](file:///C:/Users/user/.gemini/antigravity/brain/2147b353-f7a8-4d40-9815-2a599adfb5e1/browser_evidence/dd6bfee9-8dcf-4488-b63c-cb3251eb7b3a/final_step_24.png).
  - Confirmed `0` uncaught JS console errors; confirmed card-body clicks produced zero navigation on `/student/dashboard` and `/student/courses`; confirmed live `404` alerts on `/student/learn/d88b5143-...` and `/student/learn/4e546f8d-...`; confirmed broken `CourseDetailPage` DOM on `/student/courses/77777777-7777-4777-8777-777777777771`.
- **Direct HTTP Role Matrix & DB Inspection:** Executed read-only HTTP matrix across anonymous, enrolled student, unenrolled student, owner trainer, non-owner trainer, and admin callers, confirming every status code and payload shape above.

---

## 11. Proposed Permanent Fixes (Awaiting User Approval)

1. **Fix `courseController.getCourseById` & `curriculumController.getLessonById` Access Precedence (`RC-1`):**
   - Look up `enrollment` *before* enforcing `publicationStatus !== PUBLISHED`.
   - Allow learners with an existing non-`DROPPED` enrollment (`ACTIVE` or `COMPLETED`) to access **`ARCHIVED`** courses and their published lessons for review (optionally returning `isReadOnlyArchive: true`), while still keeping `DRAFT` courses hidden from non-owner/non-admin users (`403 COURSE_NOT_PUBLISHED` / `404` for anonymous visitors).
   - Filter or clearly badge `ARCHIVED` courses in `getStudentDashboard` / `getMyEnrolledCourses` (and exclude `DROPPED` enrollments from `getMyEnrolledCourses`), and use role-appropriate messages for authenticated non-owners (`403` or `"This course is currently in draft/archived state"`).
2. **Fix `CourseDetailPage.tsx` Payload Unwrapping & Enrollment Mapping (`RC-2`):**
   - Unwrap `const rawCourse = res?.course || res?.data?.course || res?.data || res;` (matching `CourseLearningPage.tsx:79`).
   - Normalize `isEnrolled = Boolean(courseData.isEnrolled ?? courseData.enrollment?.isEnrolled ?? courseData.enrollment?.hasContentAccess)`.
3. **Make Course Cards & Titles Clickable + Enrich `GET /api/v1/courses` (`RC-3`, `RC-5`):**
   - Compute `totalLessons` (`sum` of published lesson counts) and per-user `isEnrolled` in `courseController.getCourses`, and include `user?.id` in `cacheKey`.
   - Make course card headers/titles clickable (`onClick` / `<Link>` with `cursor-pointer` and accessible keyboard focus) across `StudentDashboardPage`, `CourseCataloguePage`, `MyCoursesPage`, `InstructorCoursesPage`, and `CourseOversightPage` (linking to `/student/learn/:id`, `/student/courses/:id`, or `/instructor/courses/:id/curriculum`).
4. **Fix Bookmark Route in `StudentProgressPage.tsx:691` (`RC-4`):**
   - Change `/student/learn/${bm.courseId}/${bm.lessonId}` to `/student/learn/${bm.courseId}/lessons/${bm.lessonId}`.
5. **Cleanup Stale Regression Courses in `dev-db` (Optional Operational Hygiene):**
   - Only if approved by user, remove or keep properly isolated the four `Regression Test Course *` rows (`d88b5143-...`, `4e546f8d-...`, `13bd3b82-...`, `def17e43-...`) created during earlier test runs.

---

## 12. Risks & Backward-Compatibility Considerations

- **Enrolled Learner Access to `ARCHIVED` Courses:** Allowing `COMPLETED`/`ACTIVE` enrolled learners to view `ARCHIVED` courses preserves certificate/revision integrity (students who finished a cohort don't lose access to their study notes) without exposing `ARCHIVED` courses to public search or new enrollments (`POST /enroll` continues rejecting `ARCHIVED`). If an administrator intends an emergency takedown (e.g., legal/safety removal), either dropping/suspending enrollments or adding an explicit `isSuspended` / `TAKEN_DOWN` flag prevents unwanted review access.
- **API Payload Compatibility:** Unwrapping `res?.course || res?.data || res` in `CourseDetailPage.tsx` remains 100% compatible with existing Vitest mocks (`StudentPages.test.tsx`, `EndToEndUserJourneys.test.tsx`).
- **Cache Key Fix (`user?.id`):** Prevents cross-student leakage on `COHORT_ONLY` courses with negligible memory increase on `TtlCache` (`maxEntries: 300`).
