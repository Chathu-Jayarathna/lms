# TGL LMS — Full Zero-Cost Regression & Acceptance Test Report

**Document ID:** `FINAL_ZERO_COST_TEST_REPORT.md`  
**System:** Thakral Global Learning (TGL) AI-Powered Learning Management System  
**Test Date:** December 1, 2026  
**AI Runtime Tested:** Local Ollama (`http://127.0.0.1:11434`, `AI_PROVIDER=ollama`) with `qwen2.5:7b` (default) and `qwen2.5:3b` (tested switch)  
**OpenAI Configuration:** `OPENAI_API_KEY` absent / removed; zero OpenAI API calls executed  
**Database Engine Tested:** Embedded PostgreSQL (PGlite on `localhost:5432`) via Prisma ORM  
**Overall Verdict:** **NOT PRODUCTION-READY — CRITICAL FRONTEND-BACKEND INTEGRATION DEFECTS & UX GAPS REMAIN**

---

## 1. Executive Summary & Readiness Decision

Following the migration of the Academic AI Tutor to local zero-cost Ollama inference (`qwen2.5:7b` / `qwen2.5:3b`), a complete regression and acceptance audit was executed across **Student**, **Instructor**, **Administrator**, **AI Tutor**, and **Technical/Infrastructure** layers using open-source tools (`tsc`, `eslint`, `vitest`, `supertest`, `@testing-library/react`, `@electric-sql/pglite`, Node.js live HTTP integration scripts, and live Chromium browser E2E journeys).

### Readiness Verdict: **HOLD (Not Ready for Production)**
While the **backend REST API, PostgreSQL database persistence, role-based access control, file upload/download security, and local Ollama AI Tutor engine passed 97.1% (34/35) of live API/DB integration checks and 100% of static/unit suites**, **real browser-based end-to-end testing uncovered critical UI data-binding failures** that prevent instructors and administrators from viewing or managing courses, assessments, and student gradebooks in the web UI, and prevent students from selecting enrolled courses in the AI Tutor UI dropdown:

1. **CRITICAL — API List Envelope Mismatch Across 5 Frontend Views**: Backend list endpoints return `{ success: true, data: { items: [...] } }`, whereas [`InstructorCoursesPage.tsx`](file:///d:/Final%20LMS/frontend/src/pages/instructor/InstructorCoursesPage.tsx), [`InstructorGradebookPage.tsx`](file:///d:/Final%20LMS/frontend/src/pages/instructor/InstructorGradebookPage.tsx), [`InstructorAssessmentsPage.tsx`](file:///d:/Final%20LMS/frontend/src/pages/instructor/InstructorAssessmentsPage.tsx), [`CourseOversightPage.tsx`](file:///d:/Final%20LMS/frontend/src/pages/admin/CourseOversightPage.tsx), and [`AdminReportsPage.tsx`](file:///d:/Final%20LMS/frontend/src/pages/admin/AdminReportsPage.tsx) (`Filter by Course`) read `res?.courses || res?.data?.courses || res?.data || []` and ignore `items`. As a result, all 5 UI screens display empty states (`"No Courses Found"` / `"No Quizzes Available"`) despite HTTP `200 OK` responses containing real database rows. *(Note: Mocked unit tests passed because test fixtures mocked `{ courses: [...] }` instead of the real backend `{ items: [...] }` shape).*
2. **CRITICAL — Student AI Tutor Course Grounding Dropdown Empty**: In [`AiAssistantPage.tsx`](file:///d:/Final%20LMS/frontend/src/pages/student/AiAssistantPage.tsx#L129-L137), `fetchEnrolledCourses()` calls `GET /api/v1/student/courses` and reads `res?.courses || res?.data || []`, ignoring `res?.enrollments`. Consequently, the **"Course Grounding"** dropdown in the browser only renders `"General Academic Knowledge"` unless entered via a lesson shortcut.
3. **HIGH — Cross-Role Post-Logout Login Redirect Bug**: In [`LoginPage.tsx`](file:///d:/Final%20LMS/frontend/src/pages/LoginPage.tsx#L64-L86), signing out from an Instructor route stores that route in router `state.from`; subsequently signing in as `ADMIN` redirects the Administrator onto the stale `/instructor/...` route inside the Instructor layout rather than `/admin/dashboard`.
4. **MEDIUM — Completed Students Blocked From Course Announcements**: In [`courseController.ts`](file:///d:/Final%20LMS/backend/src/controllers/courseController.ts#L829-L831), `GET /api/v1/courses/:id/announcements` requires `enrollment.status === EnrollmentStatus.ACTIVE`, returning `403 Forbidden` to learners who have completed 100% of lessons (`COMPLETED`).
5. **MEDIUM — Admin System Telemetry Misreporting & Missing Mutable Settings UI**: In [`SystemHealthPage.tsx`](file:///d:/Final%20LMS/frontend/src/pages/admin/SystemHealthPage.tsx#L233-L236), the AI card reads `healthData.aiService.isApiKeyConfigured` (which [`adminUserController.ts`](file:///d:/Final%20LMS/backend/src/controllers/adminUserController.ts#L508-L513) does not emit), causing it to display `"API Key Policy: Mock / Unset"` even when local Ollama is `OPERATIONAL`. Furthermore, `/admin/system` provides read-only telemetry/audit logs only — there are no editable system settings UI controls (and `/admin/courses` has no manual enrollment UI controls).
6. **MEDIUM — UI Contrast & Calculation Discrepancies**:
   - [`InstructorDashboardPage.tsx`](file:///d:/Final%20LMS/frontend/src/pages/instructor/InstructorDashboardPage.tsx#L100-L117): `"Manage Courses"` and `"Student Gradebook"` header buttons render as blank white rectangles (white text over white outline button background).
   - [`AdminReportsPage.tsx`](file:///d:/Final%20LMS/frontend/src/pages/admin/AdminReportsPage.tsx#L357-L360) vs [`reportController.ts`](file:///d:/Final%20LMS/backend/src/controllers/reportController.ts#L331-L335): `Course Completions` tab renders `Global Completion Rate: N/A%` because `summary` omits `globalCompletionRate` and `totalEnrollments`, whereas `/admin/dashboard` displays `22%`.
   - Student `/student/dashboard` vs `/student/progress` displayed `63% / 3 Quizzes Taken` vs `75% / 2 Quizzes Evaluated` due to different aggregation formulas across `dashboardController.ts` and `analyticsController.ts`.
   - [`CourseStudentsPage.tsx`](file:///d:/Final%20LMS/frontend/src/pages/instructor/CourseStudentsPage.tsx): Triggers a React console error (`Each child in a list should have a unique "key" prop`).

---

## 2. Classification of Test Execution Types

To avoid misleading pass metrics, every check performed during this audit is classified strictly into one of four execution categories (plus explicit listing of tests not performed in Section 7):

| Category | Tooling | Environment / Grounding |
| :--- | :--- | :--- |
| **Static Checks** | TypeScript (`tsc --noEmit`), ESLint (`eslint src`) | Monorepo backend + frontend source |
| **Mocked Tests** | Vitest + Supertest (14 backend files via `vi.mock`), Vitest + React Testing Library + JSDOM (5 frontend files with mocked `fetch`) | Isolated unit/component execution with mocked Prisma, AI provider, or HTTP responses |
| **Real Integration Tests (API/DB/AI)** | Vitest + `@electric-sql/pglite` (`database.test.ts`), Node.js live HTTP suite (`full_lms_regression.mjs`, `ai_edge_cases_test.mjs`) | Live Express server (`127.0.0.1:5000` & temp ports `5057–5059`), persistent PGlite PostgreSQL (`localhost:5432`), local disk `/uploads`, live Ollama (`127.0.0.1:11434`) |
| **Real Browser E2E Tests** | Live Chromium webview browser subagent | Live Vite frontend (`http://localhost:5173`) → live Express API → live PGlite DB → live Ollama `qwen2.5:7b` |

---

## 3. Master Results Matrix by Role & Domain

### 3.1. Student Role

| Capability | Mocked Test Status | Real API/DB Integration Status | Real Browser E2E Status | Notes & Observed Evidence |
| :--- | :--- | :--- | :--- | :--- |
| **Login & Logout** | **PASSED** (`auth.test.ts`, `e2e.test.ts`, `EndToEndUserJourneys.test.tsx`) | **PASSED** (`POST /auth/login` 200; invalid pw 401; `POST /auth/logout` 200) | **PASSED** | Invalid login showed `"Invalid email or password."` (HTTP 401); valid login redirected to `/student/dashboard`; logout cleared session and guarded protected routes. |
| **Dashboard** | **PASSED** (`StudentPages.test.tsx`) | **PASSED** (`GET /student/dashboard` 200) | **PASSED** | Rendered Jordan Lee metrics (`Enrolled Courses: 4`, `Overall Completion: 63%`, `Quizzes Taken: 3`, `Avg Quiz Score: 90%`) and 4 course cards. |
| **Course Enrollment** | **PASSED** (`course.test.ts`, `e2e.test.ts`) | **PASSED** (`POST /courses/:id/enroll` 201; duplicate check 409) | **PARTIAL** | `/student/courses` & `/student/my-courses` rendered real courses (`5 Courses Available` / `4 Enrolled Courses`). Interactive Enroll button click in browser was not executed (verified at live API/DB level). |
| **Learning Materials** | **PASSED** (`course.test.ts`, `storage_integrations.test.ts`) | **PASSED** (`GET /student/lessons/:id` 200; PDF upload/download 200; signed URL 200; unenrolled download 403) | **PASSED** | `/student/learn/77777777-7777-4777-8777-777777777771` rendered syllabus, Lesson 1.1 content, AI Tutor tab, and Course Quiz tab cleanly. |
| **Course Progress** | **PASSED** (`progress.test.ts`, `analytics.test.ts`) | **PASSED** (`POST /courses/:id/lessons/:lessonId/complete` → `100%`; `GET /student/progress` 200) | **PASSED (with metric discrepancy)** | `/student/progress` rendered course breakdown cleanly, but displayed `75%` Overall Completion vs `63%` on Dashboard. |
| **Assessments, Quiz Submissions, Grades & Feedback** | **PASSED** (`quiz.test.ts`, `e2e.test.ts`) | **PASSED** (start attempt, draft save `PUT`, submit `POST` → auto-graded `100%`, manual grade update `90%` visible on `GET /attempts/:id`) | **NOT PERFORMED IN BROWSER** | Verified end-to-end against live API & PostgreSQL DB; live browser quiz-taking flow on `/student/quizzes/:quizId` was not clicked through. |
| **AI Tutor** | **PASSED** (`ai.test.ts`) | **PASSED** (live `qwen2.5:7b` grounded reply `20,368ms`, sources attached) | **PASSED WITH UI BUG** | Chat prompt returned live confirmation bias definition + workplace example + follow-up pills. **FAILED UI CHECK:** Course Grounding dropdown lacked enrolled courses (`AiAssistantPage.tsx:132`) and showed no visible Ollama/Qwen operational badge. |
| **Conversation History** | **PASSED** (`ai.test.ts`) | **PASSED** (`GET /ai/conversations/:id` 2 msgs; `DELETE` cascade → 404) | **PASSED** | Full browser page reload retained conversation in Session History sidebar and restored messages on click. |
| **Notifications** | **PASSED** (`notifications.test.ts`) | **PASSED** (`GET /notifications` 200; `PATCH /:id/read` 200) | **PASSED** | `/student/notifications` loaded 8 notifications (5 unread) with `All` / `Unread` filter tabs cleanly. |
| **Profile Management** | **PASSED** (`auth.test.ts`) | **PASSED** (`GET /auth/me` 200; `PATCH /auth/profile` updated & restored in DB) | **PASSED (View)** | `/student/profile` rendered user profile, password change form, and session info cleanly (profile edit save not clicked in browser). |

---

### 3.2. Instructor Role

| Capability | Mocked Test Status | Real API/DB Integration Status | Real Browser E2E Status | Notes & Observed Evidence |
| :--- | :--- | :--- | :--- | :--- |
| **Login & Logout** | **PASSED** (`auth.test.ts`, `e2e.test.ts`) | **PASSED** (`POST /auth/login` 200; `POST /auth/logout` 200) | **PASSED** | Logged in via Instructor tab (`instructor@tgl.local`) → `/instructor/dashboard`; logout → `/login`. |
| **Dashboard** | **PASSED** (`InstructorPages.test.tsx`) | **PASSED** (`GET /instructor/dashboard` 200 with `overview` metrics) | **PASSED WITH UI BUG** | Rendered real metrics (4 courses, 4 active learners, 90% avg) & alerts (`/instructor/notifications`). **UI BUG:** `"Manage Courses"` & `"Student Gradebook"` header buttons render as blank white rectangles (`InstructorDashboardPage.tsx:100-117`). |
| **Course Creation & Management** | **PASSED** (`course.test.ts`, `InstructorPages.test.tsx`) | **PASSED** (`POST /courses` 201, `PATCH` 200, empty publish guard `400`, publish after content `200`) | **FAILED** | `/instructor/courses/new` form & programmes dropdown rendered cleanly. **CRITICAL FAILURE:** `/instructor/courses` displays `"No Courses Found"` because `InstructorCoursesPage.tsx:61-63` ignores `data.items` from `GET /api/v1/instructor/courses`. |
| **Learning Material Management** | **PASSED** (`course.test.ts`, `storage_integrations.test.ts`) | **PASSED** (`POST /modules` 201, `POST /uploads/materials` PDF 201, `POST /lessons` 201) | **PASSED** | Accessed `/instructor/courses/:id/curriculum` directly; module, uploaded PDF lesson (`contentRef`), `Add Module`, and `Add Lesson` controls loaded cleanly. |
| **Assessment Creation** | **PASSED** (`quiz.test.ts`, `InstructorPages.test.tsx`) | **PASSED** (`POST /courses/:id/quizzes` 201, `POST /quizzes/:id/questions` 201) | **FAILED** | Course-level `/instructor/courses/:id/quizzes` listed existing quizzes cleanly, **BUT CRITICAL FAILURE:** portfolio route `/instructor/assessments` displayed `"No Quizzes Available"` due to the same `data.items` list parsing bug. |
| **Grading** | **PASSED** (`quiz.test.ts`) | **PASSED** (`PATCH /attempts/:id/grade` updated score `9/10`, saved feedback & `GRADE_ASSESSMENT_ATTEMPT` audit log) | **PARTIAL** | `/instructor/quizzes/:id/results` loaded submission table (`9 / 10`, `90%`, `Passed`, `Inspect` button) cleanly; clicking `Inspect` and saving manual grade inside modal was not executed in browser. |
| **Student Progress Monitoring** | **PASSED** (`instructor.test.ts`, `dashboardController`) | **PASSED** (`GET /instructor/courses/:id/progress` 200, `GET /courses/:id/enrollments` 200) | **FAILED** | Per-course `/instructor/courses/:id/students` loaded roster (`2` students) cleanly (with React missing `key` console error), **BUT CRITICAL FAILURE:** main `/instructor/progress` gradebook page rendered `"No Assigned Courses"` due to `data.items` envelope mismatch (`InstructorGradebookPage.tsx`). |
| **Announcements** | **PASSED** (`notifications.test.ts`) | **PARTIAL FAIL** (`POST /courses/:id/announcements` 201; `GET` 200 for `ACTIVE` learner; **FAILED `403`** for `COMPLETED` learner) | **PASSED (Modal Render)** | `Broadcast Announcement` modal opened cleanly on `CourseStudentsPage`; real broadcast send not clicked in browser, and backend blocks `COMPLETED` enrollments from reading announcements (`courseController.ts:829`). |

---

### 3.3. Administrator Role

| Capability | Mocked Test Status | Real API/DB Integration Status | Real Browser E2E Status | Notes & Observed Evidence |
| :--- | :--- | :--- | :--- | :--- |
| **Login & Logout** | **PASSED** (`auth.test.ts`, `admin.test.ts`) | **PASSED** (`POST /auth/login` 200; `POST /auth/logout` 200) | **FAILED (Login Redirect Bug)** | After signing out from `/instructor/.../students`, logging in on `/login` as Admin (`admin@tgl.local`) erroneously redirected back to `/instructor/.../students` instead of `/admin/dashboard` (`LoginPage.tsx:64-85`). Direct `/admin/dashboard` & Admin logout worked cleanly. |
| **User Management** | **PASSED** (`admin.test.ts`, `AdminPages.test.tsx`) | **PASSED** (`GET /admin/users` 200, `POST /admin/users` 201, `PATCH /status` suspend/activate 200) | **PASSED** | `/admin/users` displayed all 15 users, filters, `Create User Account` modal, and row actions cleanly. |
| **Role Management** | **PASSED** (`admin.test.ts`) | **PASSED** (`PATCH /users/:id/role` STUDENT↔INSTRUCTOR 200; self-demotion guard `400`) | **PASSED (Controls Visible)** | Role action controls and role filters verified on `/admin/users`; audit trail recorded all `USER_ROLE_UPDATED` mutations. |
| **Course Management** | **PASSED** (`course.test.ts`, `AdminPages.test.tsx`) | **PASSED** (`POST /archive` 200; delete-with-enrollments guard `400`; empty course delete `200`) | **FAILED** | `/admin/programmes` loaded 2 real programmes cleanly, **BUT CRITICAL FAILURE:** `/admin/courses` rendered `"No Courses Found"` despite 9 courses in DB due to `data.items` unwrap bug (`CourseOversightPage.tsx`). |
| **Enrollment Management** | **PASSED** (`course.test.ts`) | **PASSED** (`POST /courses/:id/enroll` with `{ userId }` as Admin succeeded `201`) | **NOT IMPLEMENTED IN ADMIN UI** | Admin-initiated enrollment works at the REST API level, but **no UI controls exist** on `/admin/courses` or `/admin/users` to manually enroll/unenroll students from the browser. |
| **Reports** | **PASSED** (`admin.test.ts`, `AdminPages.test.tsx`) | **PASSED** (`/reports/enrollments`, `/completions`, `/assessments`, `/export` all `200 OK`) | **PASSED WITH BUGS** | All 3 tabs loaded real data and `Export CSV` downloaded `admin_assessments_report.csv` (576 bytes). **BUGS:** `Filter by Course` dropdown is empty (`data.items` mismatch in `AdminReportsPage.tsx:66`) and `Course Completions` shows `Global Completion Rate: N/A%`. |
| **System Settings / Health** | **PASSED** (`admin.test.ts`) | **PASSED** (`GET /admin/system/status` 200 reports `provider: "ollama"`, `model: "qwen2.5:7b"`; `GET /admin/audit-logs` 200) | **PASSED WITH MISLABELING & NO MUTABLE SETTINGS UI** | `/admin/system` loaded Server, DB (`Healthy`, `3 ms`), Security, Memory (`193.1 MB RSS`), and Audit Trail (`126 events`). **BUG:** AI card displays `API Key Policy: Mock / Unset` (`SystemHealthPage.tsx:235`). There are no editable system settings controls in UI (read-only telemetry + audit logs only). |

---

### 3.4. AI Tutor Specific Acceptance Tests (Zero-Cost Ollama Validation)

| Test Requirement | Type | Result | Evidence |
| :--- | :--- | :--- | :--- |
| **Verify genuine Qwen responses (`qwen2.5:7b`)** | Real Integration + Browser E2E | **PASSED** | Live API chat (`20,368ms`) and live Browser E2E on `/student/ai` returned genuine Qwen2.5-7B definitions, workplace examples, and interactive follow-up questions with zero placeholders. |
| **Verify course-aware assistance** | Real API/DB + Mocked | **PASSED (API) / BUG (Browser UI)** | Backend API attached verified course `Lesson 1.1` & `Lesson 1.2` sources when `courseId` was supplied. **Browser Bug:** `/student/ai` dropdown lacked enrolled courses (`AiAssistantPage.tsx:132`). |
| **Verify conversation persistence** | Real API/DB + Browser E2E | **PASSED** | Reloading `/student/ai` in Chromium retained session in sidebar and restored full conversation turns from PostgreSQL (`AIConversation`, `AIMessage`). |
| **Verify authorization** | Real API/DB + Mocked | **PASSED** | Unauthenticated `GET /ai/conversations` → `401`; unenrolled `courseId` on `POST /ai/chat` → `403`; cross-student `GET` on Alex's conversation → `403`. |
| **Verify model-unavailable errors** | Real Integration (`ai_edge_cases_test.mjs`) | **PASSED** | Spawning backend with `OLLAMA_MODEL=qwen2.5:nonexistent` returned `status: "unconfigured"` (`ollama pull qwen2.5:nonexistent`) and `HTTP 503 AI_MODEL_NOT_FOUND` on chat; unreachable Ollama URL (`127.0.0.1:19999`) returned `HTTP 503 AI_PROVIDER_UNREACHABLE`. |
| **Verify switching between 7B and 3B** | Real Integration (`ai_edge_cases_test.mjs`) | **PASSED** | Spawning unmodified backend with `OLLAMA_MODEL=qwen2.5:3b` (zero source code edits, `OPENAI_API_KEY` omitted) returned `model: "qwen2.5:3b"` on `/ai/status` and live 3B completion in `19,727ms`. |
| **Verify no OpenAI API calls are made** | Static Audit + Real Integration | **PASSED** | Active `.env` and `backend/.env` contain no `OPENAI_API_KEY`; `aiService.callProvider()` routes strictly to `callOllama()` when `AI_PROVIDER=ollama`; errors throw `503` without fallback to OpenAI. |

---

## 4. Technical & Regression Test Execution Summary

### 4.1. Static Analysis (Real Monorepo)
* `npm run typecheck` (`tsc --noEmit` across `backend` & `frontend`): **PASSED** (0 errors)
* `npm run lint` (`eslint src` across `backend` & `frontend`): **PASSED** (0 errors)

### 4.2. Automated Backend Vitest Suites (`npm run test:backend`)
* **Summary:** **17/17 test files passed — 386 passed, 1 skipped (387 total)** in `29.60s`.
* **Mocked Suites (14 files using `vi.mock` for Prisma/AI):**
  * `admin.test.ts` (22 passed), `ai.test.ts` (38 passed, 1 conditional `Live OpenAI API Integration Smoke Test` skipped intentionally due to missing `OPENAI_API_KEY`), `analytics.test.ts` (19 passed), `auth.test.ts` (21 passed), `backup_restore.test.ts` (4 passed), `course.test.ts` (81 passed), `e2e.test.ts` (19 passed), `instructor.test.ts` (17 passed), `load_test.test.ts` (1 passed — 100 concurrent mocked requests, `0%` error rate, `p95=227ms`), `notifications.test.ts` (29 passed), `progress.test.ts` (15 passed), `quiz.test.ts` (38 passed), `security.test.ts` (22 passed), `storage_integrations.test.ts` (25 passed).
* **Real Database / App Suites (3 files without `vi.mock`):**
  * `database.test.ts` (**17/17 passed** against fresh isolated in-memory `@electric-sql/pglite` PostgreSQL schemas verifying all 15 tables, unique constraints, FKs, cascade deletes, transaction rollbacks, and production seed guard).
  * `health.test.ts` (5/5 passed) & `deployment_readiness.test.ts` (13/13 passed) — executed against real Express app (`supertest`).

### 4.3. Automated Frontend Vitest Suites (`npm run test:frontend`)
* **Summary (Mocked UI/Router Tests):** **5/5 test files passed — 56/56 tests passed** in `10.14s`:
  * `App.test.tsx` (12), `AdminPages.test.tsx` (8), `InstructorPages.test.tsx` (11), `StudentPages.test.tsx` (11), `EndToEndUserJourneys.test.tsx` (14).
* **Critical Note on Mocked Frontend Tests:** These 56 tests passed despite real browser failures because their `fetch` mocks returned `{ courses: [...] }` rather than the live backend's `{ success: true, data: { items: [...] } }` response structure.

### 4.4. Live Full-LMS Integration Regression Run (`full_lms_regression.mjs`)
* **Target:** `http://127.0.0.1:5000/api/v1` + live PGlite PostgreSQL + live disk storage + live Ollama `qwen2.5:7b`
* **Result:** **34/35 Passed, 1 Failed (97.1%)**
  * All auth, RBAC (`401`/`403`), course/module/lesson CRUD, PDF binary upload & signed URL download (`200` + `403` unenrolled), progress completion, quiz submission/auto-grading, manual grading (`9/10` + feedback), notifications, profile update, AI Qwen2.5-7B chat/persistence/IDOR checks, admin user/role/status/enrollment/archive/delete/report/audit checks **PASSED**.
  * **1 Failed Check:** `[FAIL] [Instructor] Course Announcement Edge Case: Completed Student Blocked (Known Gap)` — HTTP `403` returned when a student who completed all course lessons queried `GET /api/v1/courses/:id/announcements`.

### 4.5. AI Model Switching & Error Handling Run (`ai_edge_cases_test.mjs`)
* **Target:** Isolated backend spawns on ports `5057`, `5058`, `5059` with `OPENAI_API_KEY` deleted
* **Result:** **3/3 Passed (100%)** (`qwen2.5:3b` switch, `qwen2.5:nonexistent` `503 AI_MODEL_NOT_FOUND`, unreachable Ollama `503 AI_PROVIDER_UNREACHABLE`).

### 4.6. Live Browser-Based End-to-End Suites (Chromium Webview @ `http://localhost:5173/`)
* **Student Portal + AI Tutor Journey:** Tested Landing, Login (invalid + valid), Dashboard, Course Catalogue, My Courses, Learning Materials, Progress, Notifications, Profile, AI Tutor (live Qwen generation + browser reload history check), and Logout.
  * Passed navigation/rendering on all 8 student views + live AI generation & persistence; uncovered **Course Grounding dropdown empty bug** & **63% vs 75% metric discrepancy**.
* **Instructor + Admin Portal Journey:** Tested Instructor Login, Dashboard, Notifications, Courses, Course New, Curriculum, Quizzes, Quiz Results, Course Students (+ Broadcast Announcement modal), Assessments, Progress/Gradebook, Logout; Admin Login, Dashboard, Users, Programmes, Courses, Reports (+ CSV export), System Health & Audit Trail, Logout + unauthenticated redirect.
  * Uncovered **5 `data.items` empty-list failures**, **post-logout cross-role login redirect bug**, **Instructor Dashboard white-on-white outline buttons**, **Reports `N/A%` completion rate**, **System Health `Mock / Unset` AI policy label**, and **CourseStudentsPage React `key` console error**.

---

## 5. Consolidated Defect Register (Blocking & Non-Blocking)

| ID | Severity | Area | File / Symbol | Observed Failure |
| :--- | :--- | :--- | :--- | :--- |
| **BUG-01** | **CRITICAL** | Instructor & Admin UI Lists | [`InstructorCoursesPage.tsx`](file:///d:/Final%20LMS/frontend/src/pages/instructor/InstructorCoursesPage.tsx#L61-L63), [`InstructorGradebookPage.tsx`](file:///d:/Final%20LMS/frontend/src/pages/instructor/InstructorGradebookPage.tsx), [`InstructorAssessmentsPage.tsx`](file:///d:/Final%20LMS/frontend/src/pages/instructor/InstructorAssessmentsPage.tsx), [`CourseOversightPage.tsx`](file:///d:/Final%20LMS/frontend/src/pages/admin/CourseOversightPage.tsx), [`AdminReportsPage.tsx`](file:///d:/Final%20LMS/frontend/src/pages/admin/AdminReportsPage.tsx#L66) | Frontend expects `res?.courses \|\| res?.data`, ignoring `res?.items`. `/instructor/courses`, `/instructor/progress`, `/instructor/assessments`, `/admin/courses`, and the `/admin/reports` course dropdown show empty lists despite HTTP 200 `{ data: { items: [...] } }`. |
| **BUG-02** | **CRITICAL** | AI Tutor UI Grounding | [`AiAssistantPage.tsx`](file:///d:/Final%20LMS/frontend/src/pages/student/AiAssistantPage.tsx#L131-L133) | `fetchEnrolledCourses` reads `res?.courses \|\| res?.data` instead of mapping `res?.enrollments`, leaving `"Course Grounding"` `<select>` empty except for `"General Academic Knowledge"`. |
| **BUG-03** | **HIGH** | Auth / Cross-Role Redirect | [`LoginPage.tsx`](file:///d:/Final%20LMS/frontend/src/pages/LoginPage.tsx#L64-L86) | Signing in as Admin after logging out of an Instructor page redirects back to the previous `/instructor/...` route instead of `/admin/dashboard`. |
| **BUG-04** | **MEDIUM** | Course Announcements | [`courseController.ts`](file:///d:/Final%20LMS/backend/src/controllers/courseController.ts#L829) | `getCourseAnnouncements` rejects `COMPLETED` students with `403 Forbidden` because it checks `status !== ACTIVE` instead of `status !== DROPPED`. |
| **BUG-05** | **MEDIUM** | Admin System Health UI | [`SystemHealthPage.tsx`](file:///d:/Final%20LMS/frontend/src/pages/admin/SystemHealthPage.tsx#L235), [`adminUserController.ts`](file:///d:/Final%20LMS/backend/src/controllers/adminUserController.ts#L508-L513) | UI displays `"API Key Policy: Mock / Unset"` because `isApiKeyConfigured` is undefined in backend telemetry and doesn't reflect zero-cost Ollama mode. |
| **BUG-06** | **MEDIUM** | Admin Reports UI | [`AdminReportsPage.tsx`](file:///d:/Final%20LMS/frontend/src/pages/admin/AdminReportsPage.tsx#L357-L360), [`reportController.ts`](file:///d:/Final%20LMS/backend/src/controllers/reportController.ts#L331-L335) | `Course Completions` tab displays `Global Completion Rate: N/A%` because backend `summary` omits `globalCompletionRate` and `totalEnrollments`. |
| **BUG-07** | **MEDIUM** | Instructor Dashboard UI | [`InstructorDashboardPage.tsx`](file:///d:/Final%20LMS/frontend/src/pages/instructor/InstructorDashboardPage.tsx#L100-L117) | `"Manage Courses"` and `"Student Gradebook"` header outline buttons render with unreadable white text on white background. |
| **BUG-08** | **LOW** | Student Metrics Consistency | [`dashboardController.ts`](file:///d:/Final%20LMS/backend/src/controllers/dashboardController.ts) vs [`analyticsController.ts`](file:///d:/Final%20LMS/backend/src/controllers/analyticsController.ts) | Student Dashboard shows `63%` overall completion / `3 Quizzes Taken`, while `/student/progress` shows `75%` / `2 Quizzes Evaluated`. |
| **BUG-09** | **LOW** | React List Key Warning | [`CourseStudentsPage.tsx`](file:///d:/Final%20LMS/frontend/src/pages/instructor/CourseStudentsPage.tsx) | Browser console logs `"Each child in a list should have a unique 'key' prop"` when rendering student roster. |
| **GAP-10** | **DESIGN GAP** | Admin Enrollment & Settings UI | [`CourseOversightPage.tsx`](file:///d:/Final%20LMS/frontend/src/pages/admin/CourseOversightPage.tsx), [`SystemHealthPage.tsx`](file:///d:/Final%20LMS/frontend/src/pages/admin/SystemHealthPage.tsx) | No Admin UI controls exist to manually enroll/unenroll students (API-only) or interactively edit system/AI configuration settings (read-only telemetry + `.env` only). |

---

## 6. Tests Not Performed (Explicit Scope Boundaries)

To maintain complete transparency, the following tests were **not executed** in this cycle:
1. **Browser-UI Form Mutations for Quizzes, Courses & Manual Grading**: Quiz submission (`/student/quizzes/:quizId`), manual grading inside the `Inspect` modal (`/instructor/quizzes/:id/results`), course creation submit (`/instructor/courses/new`), profile update submit, and user role/status button clicks were verified via **live API/DB integration scripts**, not clicked through inside the browser UI forms.
2. **Real Concurrent Multi-User Load Against Live Ollama**: `load_test.test.ts` tested 100 concurrent mocked requests; concurrent stress testing against live local CPU Ollama (`MAX_CONCURRENT_LOCAL_INFERENCES = 2` returning `429 AI_LOCAL_BUSY`) under multiple simultaneous browser sessions was not run.
3. **External SMTP / Production Email Inbox Delivery**: `EMAIL_PROVIDER=test` logs emails locally; live SMTP/Resend transmission to an external mailbox was not tested (kept zero-cost).
4. **External Standalone PostgreSQL & Docker Compose Deployment**: All live DB tests ran against the local embedded PGlite PostgreSQL server (`localhost:5432`); `docker compose up` with standalone Postgres/Nginx containers was not executed.
5. **Mobile Viewport / Accessibility (WCAG) Audit**: Browser checks ran at desktop viewport without mobile responsive breakpoint assertions or automated axe-core audits.

---

## 7. Conclusion & Next Steps

The **zero-cost Ollama (`qwen2.5:7b` / `qwen2.5:3b`) backend migration itself is solid, secure, and 100% free of OpenAI dependencies**, and core backend APIs + PostgreSQL persistence work reliably. However, **the TGL LMS is NOT production-ready** until **BUG-01 through BUG-07** (especially the `data.items` and `enrollments` response-unwrapping bugs breaking 6 critical Student/Instructor/Admin frontend views and the cross-role login redirect bug) are remediated and re-verified in a live browser.
