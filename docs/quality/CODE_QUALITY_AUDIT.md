# Code Quality & Technical Debt Audit — TGL AI-Powered LMS

**Scope:** Inspection of `backend/src/` and `frontend/src/` maintainability, duplication, type safety, validation consistency, UI/UX patterns, and accessibility.  
**Static Baseline Verified:** `tsc --noEmit` (`0` errors) and `eslint src` (`0` errors) across both workspaces.

---

## 1. Key Code Quality & Architecture Debt Findings

### [CQ-01] Duplicated & Diverging Student Progress Logic
- **Evidence:** [`backend/src/controllers/dashboardController.ts`](file:///d:/Final%20LMS/backend/src/controllers/dashboardController.ts#L12-L240) vs. [`backend/src/controllers/analyticsController.ts`](file:///d:/Final%20LMS/backend/src/controllers/analyticsController.ts#L8-L210)
- **Issue:** Two separate controllers implement per-student completion and quiz average math slightly differently (`dashboardController` averages per-course percentages and includes `TIMED_OUT` in `quizzesAttemptedCount`; `analyticsController` divides `totalLessonsCompleted`—which doesn't exclude `DROPPED` enrollments—by `totalLessonsAvailable`, and filters strictly to `EVALUATED`).
- **Fix:** Extract a single shared `progressService.ts` used by `/student/dashboard`, `/student/progress`, `/instructor/courses/:id/progress`, and `/admin/reports`.

### [CQ-02] Oversized Monolithic Controllers & Pages (>500–1700 Lines)
- **Evidence:**
  - `backend/src/controllers/quizController.ts`: **1,775 lines** handling quiz CRUD, question authoring, ordering, timed attempt start/resume, draft saves, objective auto-grading, manual grading, and instructor analytics.
  - `backend/src/controllers/dashboardController.ts`: **1,082 lines** aggregating Student, Instructor, and Admin dashboards in one file.
  - `backend/src/controllers/courseController.ts`: **882 lines**.
  - `frontend/src/pages/instructor/CourseCurriculumPage.tsx`: **925 lines** and `QuizQuestionsPage.tsx`: **916 lines**.
- **Fix:** Split large controllers into cohesive domain services (`quizAuthoringService`, `quizGradingService`, `curriculumService`) and decompose large React modals/forms into focused subcomponents.

### [CQ-03] Defensive Multi-Shape Response Parsing Workarounds in Frontend
- **Evidence:** [`frontend/src/pages/student/CourseCataloguePage.tsx`](file:///d:/Final%20LMS/frontend/src/pages/student/CourseCataloguePage.tsx#L70-L95), [`StudentDashboardPage.tsx`](file:///d:/Final%20LMS/frontend/src/pages/student/StudentDashboardPage.tsx#L78-L98), [`MyCoursesPage.tsx`](file:///d:/Final%20LMS/frontend/src/pages/student/MyCoursesPage.tsx#L69-L95), and repeated `as any` casts across page components.
- **Issue:** Backend responses historically wrapped payloads inconsistently (`res.data`, `res.courses`, `res.items`, `res.course`, `res.enrollment` vs flat keys), forcing nearly every frontend component to write triple fallback chains (`res?.items || res?.data?.items || res?.users || []`) and `as any` casts.
- **Fix:** Standardize API DTOs with shared TypeScript response interfaces and gradually remove legacy envelope fallbacks once verified.

### [CQ-04] Silently Dropped Form Fields (`durationMinutes`, `overallFeedback`)
- **Evidence:**
  - [`CourseCurriculumPage.tsx:57`](file:///d:/Final%20LMS/frontend/src/pages/instructor/CourseCurriculumPage.tsx#L57) & [`types/lms.ts:45`](file:///d:/Final%20LMS/frontend/src/types/lms.ts#L45) collect/define `Lesson.durationMinutes`, but `schema.prisma` `Lesson` lacks the column.
  - [`QuizResultsPage.tsx:52`](file:///d:/Final%20LMS/frontend/src/pages/instructor/QuizResultsPage.tsx#L52) & [`quizController.ts:1607-1703`](file:///d:/Final%20LMS/backend/src/controllers/quizController.ts#L1607-L1703) accept `overallFeedback`, which is never saved on `QuizAttempt`.

### [CQ-05] Inconsistent `validate()` Route Middleware Application
- **Evidence:** [`adminRoutes.ts`](file:///d:/Final%20LMS/backend/src/routes/adminRoutes.ts#L38) calls `adminUserFilterSchema.parse(req.query)` manually inside `adminUserController.ts:25` instead of `validate({ query: ... })`, while `courseRoutes.ts`, `quizRoutes.ts`, and `uploadRoutes.ts` lack `validate({ params })` UUID checks on several `:id` / `:courseId` routes.

---

## 2. UI, UX & Accessibility Audit

| Area | Positive Practices Observed | Deficiencies Found |
| :--- | :--- | :--- |
| **Form Controls (`Input.tsx`)** | Uses `useId()`, associates `<label htmlFor>`, sets `aria-invalid`, links `aria-describedby` to helper/error `<p>` tags. | Select dropdowns & `<textarea>` controls inside page components (`CourseEditorPage`, `QuizQuestionsPage`, `CourseStudentsPage`) often use raw HTML controls without matching `Input`-level `aria-describedby` wiring. |
| **Modals (`Modal.tsx`)** | Sets `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, `aria-describedby`, `Escape` key handler, backdrop click, body scroll lock. | **No keyboard focus trap (`Tab` can escape behind backdrop) and no focus return to trigger element on close.** |
| **Learning Player (`CourseLearningPage.tsx`)** | Clean split layout, responsive syllabus toggle (`lg:hidden`), mobile-friendly spacing, explicit completion badges. | `VIDEO` renders static box + external `<a>` tag instead of embedded player; `LINK` renders plain text; `DOCUMENT` provides download only (no inline preview). |
| **Navigation & Notifications (`DashboardLayout.tsx`)** | Consistent sidebar/topbar across Student, Instructor, Admin portals; unread badge indicator. | Unread count (`DashboardLayout.tsx:42-58`) only fetches on initial mount; marking notifications read on `NotificationsPage` does not synchronize the sidebar/topbar badge until full page reload. |
| **Test Suite React Warnings** | `vitest` frontend passes 60/60 tests cleanly. | Frontend Vitest output logs React `not wrapped in act(...)` `stderr` warnings in `App.test.tsx` and `EndToEndUserJourneys.test.tsx` during async `AuthProvider` state initialization. |
| **Docker & Nginx Config Drift** | Multi-stage builds cleanly separate Vite SPA (`nginx:alpine`) and Node 20 backend (`node:20-alpine`). | `frontend/nginx.conf:44` hardcodes `proxy_read_timeout 60s` (breaks local Qwen 7B responses >60s); `docker-compose.yml:46-47` still references `OPENAI_API_KEY` & lacks Ollama/uploads volume config. |
