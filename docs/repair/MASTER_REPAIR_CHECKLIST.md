# Master Repair Checklist — TGL AI-Powered LMS

Track every identified broken, partial, hardcoded, UI-only, unverified, and missing in-scope item across Phases 1–8. Items marked `[x]` have passed implementation and verification.

---

## Phase 1 — Baseline & Diagnosis
- [x] Read project inventory reports (`01`–`06`), inspect live server/Ollama/Git/DB/backup state, run baseline checks (`docs/repair/00-BASELINE_ASSESSMENT.md`).

## Phase 2 — Core Infrastructure, Auth & Co-Trainer Authorization Parity
- [x] **R4a (`backend`):** Unify `ProgrammeTrainer` & active `Cohort.leadTrainerId` access parity across `dashboardController`, `analyticsController`, `analyticsService`, `quizController`, `curriculumController`, `certificateController`, `certificateService`, `studentLearningController`, and `trainerWorkspaceController.listInstructorAssignments` using centralized `canManageCourse` / `instructorCourseScopeWhere` / `assertCourseManager`.
- [x] **R3a (`backend`):** Implement secure Administrator password-reset endpoint `POST /api/v1/admin/users/:id/reset-password` (`adminRoutes.ts`, `adminUserController.ts`, `adminUserValidation.ts`) with password strength enforcement, `RevokedToken` session invalidation, `AuditLog` tracking, and self/role protection.
- [x] **R3b (`backend` + deps):** Inspected zero-cost `emailService.ts`; preserved verified `FAILED` SMTP guard when external mail transport is unconfigured (`phase1_stabilization.test.ts`), fixed password-reset copy (`15 minutes`), and updated `forgotPassword` response with honest `emailDeliveryEnabled` flag.

## Phase 3 — Core LMS, Public Discovery, Categories, Versions & Admin
- [x] **R1 (`frontend`):** Fix `CourseCataloguePage.tsx` `api.get('/api/v1/courses', { params })`, reset `selectedDifficulty` & `selectedCategory` on `Clear Filters`, support unauthenticated public catalogue & detail browsing at `/courses` and `/courses/:courseId` under `PublicLayout` (with `Browse Course Catalogue` hero button and safe Sign In CTA redirects).
- [x] **R8a (`backend` + `frontend`):** Add course category aggregation & bulk cleanup (`GET /api/v1/courses/categories`, `PATCH /api/v1/admin/courses/categories`) and searchable/selectable categories in `CourseEditorPage`, `CourseOversightPage`, and `CourseCataloguePage`.
- [x] **R8b (`frontend`):** Connect `GET /api/v1/courses/:id/versions` and `POST /api/v1/courses/:id/versions` (`CourseVersion`) via reusable `CourseVersionsModal` in `CourseOversightPage` and `CourseEditorPage` so staff can snapshot and inspect course version history.
- [x] **R3c (`frontend`):** Wire Admin User Password Reset modal (`AdminResetPasswordModal`) in `UserDirectoryPage` and `UserDetailPage` backed by `POST /api/v1/admin/users/:id/reset-password`, and surface honest unconfigured-email guidance on `ForgotPasswordPage`.

## Phase 4 — Quizzes, Teaching Hub & Trainer Reporting Repairs
- [x] **R7a (`frontend`):** Fix `QuizPlayerPage.tsx` initial `remainingAttempts` using live `/api/v1/quizzes/:quizId` count and block/explain when attempts are exhausted.
- [x] **R7b (`frontend`):** Fix `QuizQuestionsPage.tsx` `LONG_ANSWER` save validation so subjective essay questions save cleanly without needing dummy `correctAnswers`.
- [x] **R7c (`frontend`):** Fix `StudentReportModal.tsx` CSV export token lookup (`tokenStorage.get()` instead of stale `'tgl_token'`).
- [x] **R7d (`frontend`):** Display safe clickable `meetingLink` (`http:`/`https:` validated) on scheduled sessions in `CourseTeachingHubPage.tsx`.

## Phase 5 — AI Tutor, Admin Reports & System Health
- [x] **R5 (`frontend`):** Replace hardcoded port `5173` and static AI cards in `DiagnosticsPage.tsx` with dynamic host/port display and live `GET /api/v1/ai/status` probe.
- [x] **R6 (`frontend` + `backend`):** Expose `RECOMMENDATIONS` capability button in `AiAssistantPage.tsx`; improve `aiController.chat` transparency when a course has 0 published lessons (`isGrounded: false` + clear disclaimer).
- [x] **R2 (`backend` + `frontend`):** Fix `AdminReportsPage.tsx` `CERTIFICATES` CSV export, sync deep-link routes (`/admin/reports/enrollments`, `/completions`, `/assessments`) with active tab, export full filtered CSVs via backend `/export` where supported, and support `startDate`/`endDate` filtering on `COMPETENCIES` and `CERTIFICATES`.
- [x] **R7e (`frontend`):** Expand `SystemHealthPage.tsx` Audit Log action and entity `<Select>` dropdowns to cover all real `AuditLog` types.

## Phase 6 — Frontend Routing & Responsive Polish
- [x] **R7f (`frontend`):** Add `Browse Courses` (`/courses`) to desktop & mobile `PublicLayout` drawer and `Verify Credential` (`/verify`) to mobile drawer cleanly.

## Phase 7 & Phase 8 — Automated Tests, Live Chromium E2E, Rebuild & Final Acceptance
- [x] Add automated backend + frontend Vitest tests for every repaired item (`ProgrammeTrainer` parity, admin password reset, `AdminReports` date/CSV/deep-links, `CourseCatalogue` query params + public routes, `QuizPlayerPage` attempts, `QuizQuestionsPage` `LONG_ANSWER`, `DiagnosticsPage` live AI status, `AiAssistantPage` `RECOMMENDATIONS`, `CourseVersion` snapshots, categories).
- [x] Rebuild (`npm run build`), restart local single-origin server (`http://127.0.0.1:5000`), and execute live Chromium E2E + security/negative tests across Student, Trainer, Co-Trainer, Admin, and Anonymous roles.
- [x] Write all Phase 8 deliverables (`docs/repair/01` through `07`).
