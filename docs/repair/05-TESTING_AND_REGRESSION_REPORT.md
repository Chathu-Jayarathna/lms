# Testing and Regression Report — TGL AI-Powered LMS

**Date:** 2026-12-11  
**Environment:** Windows, Node.js, PostgreSQL/PGlite (`backend/dev-db`), Local Ollama (`http://127.0.0.1:11434`, `qwen2.5:7b`)

---

## 1. Static Verification & Production Build

Executed across the full npm workspace monorepo after final code repairs:
- `npm run typecheck` (`backend` `tsc --noEmit` + `frontend` `tsc --noEmit`): **Passed (0 errors)**.
- `npm run lint` (`backend` `eslint src` + `frontend` `eslint src`): **Passed (0 errors)**.
- `npm run build` (`backend` `tsc` + `frontend` `tsc && vite build`): **Passed (1,680 modules transformed, 4.92s)**.

---

## 2. Automated Unit & Integration Suites (Vitest)

*(Note: Full final re-verification results from the final Phase 8 test pass are recorded below and in [06-FINAL_ACCEPTANCE_REPORT.md](file:///d:/Final%20LMS/docs/repair/06-FINAL_ACCEPTANCE_REPORT.md).)*

### Backend (`npm run test:backend`, unsandboxed on Windows due to Supertest loopback socket binding)
- **Total Files:** `35 passed (35)`
- **Total Tests:** `476 passed | 1 skipped (477)`
  - *Skipped test reason:* 1 opt-in live `OPENAI_API_KEY` test in `tests/ai.test.ts` skipped because no paid OpenAI key is configured (zero-cost local Ollama mode active).
- **New / Extended Regression Coverage (`tests/course_access_repair.test.ts`):**
  - Assigned `ProgrammeTrainer` granted `200` access across instructor dashboard, course progress, course analytics, trainer analytics, module creation, and quiz authoring while unassigned trainers remain blocked (`403`).
  - Admin `POST /api/v1/admin/users/:id/reset-password` creates a verified working temporary password capable of `/api/v1/auth/login` (`200`) while blocking `INSTRUCTOR`/`STUDENT` callers (`403`).
  - Archived course review (`d88b5143-c34f-469b-8527-37914feb318d` & `4e546f8d-b603-40aa-93b5-a76d7f9cc321`), visibility (`PUBLIC`, `PRIVATE`, `COHORT_ONLY`, `DRAFT`), and signed resource download tests all passed.

### Frontend (`npm run test:frontend`, Vitest + Testing Library)
- **Total Files:** `8 passed (8)`
- **Total Tests:** `97 passed (97)` (`0 failed, 0 skipped`)
- **New / Extended Regression Coverage:**
  - `App.test.tsx`: Anonymous public `/courses` & `/courses/:courseId` browsing + `PublicLayout` mobile drawer links (`Browse Courses`, `Verify Credential`) + `DiagnosticsPage` live `/api/v1/ai/status` (`Operational (ollama · qwen2.5:7b)`).
  - `StudentPages.test.tsx`: `CourseCataloguePage` URL query param forwarding (`search`, `difficultyLevel`), `AiAssistantPage` `Learning Recommendations` mode, `QuizPlayerPage` `remainingAttempts: 0` exhaustion guard.
  - `InstructorPages.test.tsx`: `CourseTeachingHubPage` safe `meetingLink` anchor rendering, `CourseEditorPage` `Versions` modal, `QuizQuestionsPage` `LONG_ANSWER` save button enabled without answer keys.
  - `AdminPages.test.tsx`: `UserDirectoryPage` `AdminResetPasswordModal` temporary password flow, `/admin/reports/completions` deep-link tab sync, `CourseOversightPage` Manage Categories modal.

---

## 3. Live Chromium End-to-End & Security QA (`http://127.0.0.1:5000`)

Executed by Chromium browser automation against the compiled production bundle served by `scripts/windows/start-lms.ps1 -LocalOnly -Foreground` with real persistent database records and live local Ollama (`qwen2.5:7b`).

| Flow | Journey Tested | Outcome | Console Errors | Notes |
|---|---|---|---|---|
| **Flow 1: Public & Mobile Drawer** | `/` (`Browse Course Catalogue`) -> `/courses` -> `/courses/77777777-7777-4777-8777-777777777771` -> `/diagnostics` -> Mobile drawer (`375x812`) -> `/forgot-password` | **PASSED** | `0` | Port showed `5000`; AI showed `Operational (ollama · qwen2.5:7b)`; mobile `bodyBox` width `360 <= 375` (no horizontal overflow); `/forgot-password` showed honest unconfigured SMTP notice. |
| **Flow 2: Student Portal, Archived Course & Ollama AI** | Login (`student@tgl.local`) -> `/student/courses` filters -> `/student/courses/d88b5143-c34f-469b-8527-37914feb318d` -> lesson `/student/learn/.../c6e3ffa8-...` -> `/student/ai` (`Learning Recommendations` live prompt) -> negative `/admin/dashboard` -> Sign Out | **PASSED** | `0` | Archived course & lesson loaded without `"not publicly available"`. Live Ollama `qwen2.5:7b` responded accurately (~57–70s local CPU latency). `/admin/dashboard` blocked cleanly (`/unauthorized` 403). |
| **Flow 3: Trainer Portal & Quiz LONG_ANSWER** | Login (`instructor@tgl.local`) -> `/instructor/courses` -> Course Editor `Versions` modal -> Quiz `Add Question` (`LONG_ANSWER` manual grading) -> negative `/admin/users` -> Sign Out | **PASSED** | `0` | `LONG_ANSWER` Add button transitioned `disabledBefore: true` -> `disabledAfter: false`. `/admin/users` blocked cleanly (`/unauthorized`). |
| **Flow 4: Admin Portal, Categories, Reports & PW Reset** | Login (`admin@tgl.local`) -> `/admin/courses` (`Categories` & `Version History` modals) -> `/admin/reports/completions` + `Certificates` + `Platform Analytics` tabs -> `/admin/system` (`AuditLog` filters) -> `/admin/users` password reset (`dev.student.sam@test.tgl.local` restored to `DevDemoPassword123!`) | **PASSED** | `0` | Only expected pre-login `401` on `GET /api/v1/auth/me`. All mutations persisted cleanly without corrupting seeded accounts. |

---

## 4. Measured Performance & Known Constraints

- **Local Ollama Inference Latency:** `POST /api/v1/ai/coach` completed live in ~57–70 seconds using `qwen2.5:7b` on local 16 GB Windows hardware. Longer prompts remain protected by generous backend timeouts (`>=90s` request budget on AI chat/coach endpoints) while 3s dashboard Study Brief generation intentionally falls back to deterministic `RULES_ENGINE` when Ollama is still cold/warming.
- **Act Warnings in Frontend JSDOM Tests:** React Testing Library emits non-fatal `AuthProvider` `act(...)` warnings inside asynchronous Vitest startup renders (`App.test.tsx`, `ResponsiveAndA11yQA.test.tsx`); all assertions pass deterministically.
