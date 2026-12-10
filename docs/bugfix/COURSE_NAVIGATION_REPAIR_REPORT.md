# Course Click Interactions, Routing & Learning Navigation Repair Report

**Date:** 2026-12-10  
**Scope:** Existing TGL LMS Frontend (`frontend/src`) & Monorepo Build (`http://127.0.0.1:5000`)  
**Status:** Repaired and Verified (Static Checks, Vitest Unit/Component Suite, and Live Chromium E2E)

---

## 1. Executive Summary

Following the backend and database repair (`docs/bugfix/COURSE_ACCESS_BACKEND_REPAIR_REPORT.md`), the LMS frontend had payload-unwrapping mismatches, non-interactive course card elements, missing role-scoped preview routes, a broken lesson bookmark route, and sparse API error diagnostics. These gaps caused clicks on course cards/titles to do nothing and caused valid enrolled/archived or staff course views to fail to render syllabus details.

All course click interactions, routes, API payload normalization, and learning navigation flows have been repaired inside the existing React + React Router v7 frontend without replacing the architecture, design system, or existing pages.

---

## 2. Components Repaired

| Component / Module | File | Repairs Applied |
| :--- | :--- | :--- |
| API Parsers & A11y Helpers | [apiParsers.ts](file:///d:/Final%20LMS/frontend/src/utils/apiParsers.ts) | Added `normalizeCourseDetailPayload` (unwraps `{ course, enrollment }`, `{ data: { course } }`, `{ data }`, merges sibling `enrollment` state, computes `totalLessons`, and normalizes `isEnrolled`, `hasContentAccess`, `isReadOnlyArchive`), `formatApiErrorDiagnostic` (extracts `statusCode` + error `code`), and `makeKeyboardClickableProps` (`role="link"`, `tabIndex={0}`, `aria-label`, click + `Enter`/`Space` activation). |
| LMS TypeScript Models | [lms.ts](file:///d:/Final%20LMS/frontend/src/types/lms.ts) | Added optional `isArchived`, `isReadOnlyArchive`, `enrollment.isReadOnlyArchive`, `enrollment.progressPercentage`, `enrollment.completedLessonsCount`, and `enrollment.totalLessonsCount` fields to `Course`. |
| Course Details & Preview Page | [CourseDetailPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/student/CourseDetailPage.tsx) | Integrated `normalizeCourseDetailPayload`, role-aware back navigation (`Admin -> /admin/courses`, `Instructor -> /instructor/courses`, `Student -> /student/courses`), staff `Manage Curriculum` and `Edit Course` shortcuts, `Archived Course (Read-Only Review)` alert, enrollment progress bar (`completed/total (percentage%)`), inline lesson resource badge counts, clickable lesson View actions, and error UI displaying diagnostic info (`HTTP <status> · <code>`) plus `Retry` button. |
| Student Course Catalogue | [CourseCataloguePage.tsx](file:///d:/Final%20LMS/frontend/src/pages/student/CourseCataloguePage.tsx) | Unwrapped `isEnrolled` cleanly via `course.isEnrolled ?? course.enrollment?.isEnrolled`, fixed lesson count display using `course.totalLessons` with nested lesson fallback, made Personalized Learning Path step items clickable (`navigate('/student/courses/:courseId')`), made catalogue card header+body clickable via mouse & keyboard (`makeKeyboardClickableProps`), and added `Retry` + diagnostic message on error. |
| My Enrolled Courses | [MyCoursesPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/student/MyCoursesPage.tsx) | Preserved `isArchived` / `ARCHIVED` badge indicator on enrolled cards, made each card header+body keyboard/mouse clickable (`navigate('/student/learn/:courseId')`), and added `Retry` + diagnostic error banner. |
| Student Dashboard | [StudentDashboardPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/student/StudentDashboardPage.tsx) | Preserved `isArchived` badge on enrolled course widgets, made card header/title clickable via `makeKeyboardClickableProps` (`navigate('/student/learn/:courseId')`), added `Syllabus` button linking to `/student/courses/:courseId`, and labeled archived/completed actions `Review Materials`. |
| Student Progress & Bookmarks | [StudentProgressPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/student/StudentProgressPage.tsx) | Repaired Saved Bookmarks `Open` route from `/student/learn/${bm.courseId}/${bm.lessonId}` to `/student/learn/${bm.courseId}/lessons/${bm.lessonId}`. |
| Course Learning Player | [CourseLearningPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/student/CourseLearningPage.tsx) | Adopted `normalizeCourseDetailPayload` and `formatApiErrorDiagnostic`, added top-bar `Overview` button back to `/student/courses/:courseId`, and added `Course Overview` + `Retry` buttons on load errors. |
| Trainer Dashboard | [InstructorDashboardPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/instructor/InstructorDashboardPage.tsx) | Made assigned course card headers clickable via mouse & keyboard (`navigate('/instructor/courses/:courseId/curriculum')`). |
| Trainer Courses List | [InstructorCoursesPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/instructor/InstructorCoursesPage.tsx) | Made course title + description block clickable (`navigate('/instructor/courses/:courseId/curriculum')`) and added a dedicated `Preview` button (`navigate('/instructor/courses/:courseId/preview')`). |
| Admin Course Oversight | [CourseOversightPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/admin/CourseOversightPage.tsx) | Made course title + description block clickable (`navigate('/admin/courses/:courseId')`) and added a `Details` button (`navigate('/admin/courses/:courseId')`). |

---

## 3. Routes Repaired

Registered in [App.tsx](file:///d:/Final%20LMS/frontend/src/App.tsx) using existing React Router `ProtectedRoute` guards:

- `/student/courses/:courseId` — Student course details & enrollment view (`CourseDetailPage`).
- `/student/courses/:courseId/preview` — Student preview alias reusing `CourseDetailPage`.
- `/student/learn/:courseId` & `/student/learn/:courseId/lessons/:lessonId` — Student learning workspace (`CourseLearningPage`), including repaired bookmark navigation target in `StudentProgressPage.tsx`.
- `/instructor/courses/:courseId/preview` — Trainer course overview & materials preview (`CourseDetailPage` with trainer role guard & back link to `/instructor/courses`).
- `/admin/courses/:courseId` — Administrator course inspection view (`CourseDetailPage` with admin role guard & back link to `/admin/courses`).

Direct URL navigation and full page reloads were verified for all three role portals without losing route state or hitting unmatched `404` routes.

---

## 4. Click Handlers & Accessibility Patterns Repaired

- **Sibling Action Isolation:** Interactive card headers/titles use `makeKeyboardClickableProps(onActivate, label)` while card footer `<Button>` controls (`Continue Learning`, `Details`, `Syllabus`, `Enroll Now`, `Preview`, `Edit`, `Curriculum`, `Roster`, `Review`, etc.) remain sibling elements rather than nested `<button>` inside `<button>`.
- **Keyboard Activation:** All repaired clickable card regions expose `role="link"`, `tabIndex={0}`, `aria-label`, visible focus rings (`focus:ring-2 focus:ring-sky-500`), and `Enter` / `Space` activation alongside mouse click.

---

## 5. API Integrations Updated

- **`GET /api/v1/courses/:courseId` (`CourseDetailPage.tsx`, `CourseLearningPage.tsx`, `apiParsers.ts`):**
  - Unwraps `{ success: true, data: { course, enrollment } }` as well as flattened or direct course envelopes.
  - Combines top-level `course.isEnrolled` and sibling `enrollment.isEnrolled` using logical OR (`||`) so a `false` default on one field never masks `true` enrollment access on the other.
  - Preserves `enrollment.progressPercentage`, `enrollment.completedLessonsCount`, `enrollment.totalLessonsCount`, `enrollment.hasContentAccess`, and `isReadOnlyArchive`.
- **Error Formatting (`formatApiErrorDiagnostic`):**
  - Preserves user-facing error explanation and exposes `HTTP <status> · <code?>` diagnostics plus interactive `Retry` actions on `CourseDetailPage`, `CourseLearningPage`, `CourseCataloguePage`, and `MyCoursesPage`.

---

## 6. Automated & Live Browser Verification Results

### 6.1 Typecheck, Lint, Build, and Vitest Suite
Executed after the final code edit:
- `npm run typecheck` (`backend` & `frontend` `tsc --noEmit`): **Passed (0 errors)**
- `npm run lint` (`backend` & `frontend` `eslint src`): **Passed (0 errors)**
- `npm run test:frontend` (`vitest run`): **8/8 test files passed, 89/89 tests passed (0 failed, 0 skipped)**
  - Includes new unit tests in [apiParsers.test.ts](file:///d:/Final%20LMS/frontend/src/utils/apiParsers.test.ts) (7 tests covering `extractApiList`, `normalizeCourseDetailPayload`, `formatApiErrorDiagnostic`, `makeKeyboardClickableProps`)
  - Includes new integration regression tests in [StudentPages.test.tsx](file:///d:/Final%20LMS/frontend/src/pages/student/StudentPages.test.tsx) verifying:
    - Archived `{ course, enrollment }` unwrapping on `/student/courses/d88b5143-c34f-469b-8527-37914feb318d` (`Archived Course (Read-Only Review)`, `Review Materials`, `1/2 (50%)`)
    - HTTP 403 error display (`HTTP 403 · COURSE_ACCESS_DENIED`) with `Retry` button on `CourseDetailPage`
    - Keyboard `Enter` activation on `CourseCataloguePage` card header navigating to `CourseDetailPage`
    - Saved bookmark `Open` action on `StudentProgressPage` navigating to `/student/learn/course-101/lessons/les-2`
- `npm run build` (`backend` `tsc` + `frontend` `tsc && vite build`): **Passed**

### 6.2 Live Browser End-to-End Verification (`http://127.0.0.1:5000`)
Verified live against the rebuilt compiled application served at `http://127.0.0.1:5000` (with zero unexpected console/page errors; only expected pre-login `GET /api/v1/auth/me -> 401` and intentional nonexistent course `404` during error testing):

- **Student (`student@tgl.local`):**
  - `/student/dashboard`: Clicked course card title (`Workplace Critical Thinking & Problem Solving`) -> opened `/student/learn/77777777-7777-4777-8777-777777777771`; browser Back returned to dashboard.
  - `/student/courses`: Clicked visible card body (`Test Course 3` -> `/student/courses/ba4363e2-b603-4ee0-a520-fefbdc0a7a2f`); returned with Back; focused `Workplace Critical Thinking & Problem Solving` card `role="link"` and pressed `Enter` -> navigated via keyboard to `/student/courses/77777777-7777-4777-8777-777777777771`.
  - Direct URL + Reload on `http://127.0.0.1:5000/student/courses/d88b5143-c34f-469b-8527-37914feb318d`: Returned HTTP 200 both initially and after browser refresh, rendered `Regression Test Course 1796147381150`, `Archived Course (Read-Only Review)`, module `Regression Module 1`, lesson `1.1 Regression Uploaded PDF Lesson`, without displaying `"not publicly available"`.
  - Learning Hub + Overview round-trip: Clicked `Review Materials` -> `/student/learn/d88b5143-c34f-469b-8527-37914feb318d` -> clicked `Overview` -> returned to `/student/courses/d88b5143-c34f-469b-8527-37914feb318d`.
  - Direct URL on `http://127.0.0.1:5000/student/courses/4e546f8d-b603-40aa-93b5-a76d7f9cc321`: Returned HTTP 200, rendered `Regression Test Course 1796143738243` (`ARCHIVED`, `Completed`, `Progress 1/1 (100%)`, `Review Materials`, `Regression Module 1`), without displaying `"not publicly available"`.
  - `/student/my-courses`: Clicked enrolled card title -> navigated cleanly to `/student/learn/d88b5143-c34f-469b-8527-37914feb318d`.
  - Error UX check (`/student/courses/00000000-0000-0000-0000-000000000099`): Displayed `Unable to Open Course`, `Course with ID 00000000-0000-0000-0000-000000000099 not found.`, `Diagnostic: HTTP 404 · NOT_FOUND`, `Retry`, and `Back to Course Catalogue`.
- **Trainer (`instructor@tgl.local`):**
  - `/instructor/dashboard`: Clicked course card title -> navigated to `/instructor/courses/d88b5143-c34f-469b-8527-37914feb318d/curriculum`.
  - `/instructor/courses`: Clicked `Preview` -> navigated to `/instructor/courses/d88b5143-c34f-469b-8527-37914feb318d/preview` with `Back to Assigned Courses`, `Manage Curriculum`, `Edit Course`, and syllabus; clicked `Back to Assigned Courses` -> returned to `/instructor/courses`; clicked course title -> opened curriculum builder.
- **Administrator (`admin@tgl.local`):**
  - `/admin/courses`: Clicked course title (`Workplace Critical Thinking & Problem Solving`) -> opened `/admin/courses/77777777-7777-4777-8777-777777777771` with `Back to Course Oversight`, `Manage Curriculum`, `Edit Course`, and lessons.
  - Direct admin URLs `/admin/courses/d88b5143-c34f-469b-8527-37914feb318d` and `/admin/courses/4e546f8d-b603-40aa-93b5-a76d7f9cc321`: Both returned HTTP 200 and displayed complete course, syllabus, quiz, and archive review metadata.

---

## 7. Remaining Limitations

1. **Catalogue Total Lesson Accuracy for Non-Curriculum-Included List Items:** On `/student/courses`, catalogue cards display `course.totalLessons` returned by the list API (`GET /api/v1/courses`), falling back to `course.modules` lesson sums only when nested modules are present; courses seeded without lessons (`0 lessons`) accurately render `0 lessons`.
2. **Legacy Direct Path Typo Outside App Bookmarks:** No external URL redirect alias was added for malformed legacy URLs of the form `/student/learn/:courseId/:lessonId` (missing `/lessons/`), because `StudentProgressPage.tsx` (the sole caller producing that URL) was repaired directly to emit `/student/learn/:courseId/lessons/:lessonId`.
3. **Auth Redirect Return Target (`location.state`):** Signing in immediately after an unauthenticated redirect or guarded page visit routes back to the prior protected URL if preserved by auth state rather than forcing `/student/dashboard`.
