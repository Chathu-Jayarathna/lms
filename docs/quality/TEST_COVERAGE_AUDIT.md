# Test Coverage & Verification Audit — TGL AI-Powered LMS

**Latest Executed Static & Vitest Checks (This Audit Session):**
- `npm run typecheck` (`tsc --noEmit` across `backend` & `frontend`): **Passed (0 errors)**
- `npm run lint` (`eslint src` across `backend` & `frontend`): **Passed (0 errors)**
- `npm run test:frontend` (`vitest run`): **6/6 files passed, 60/60 tests passed** (`8.70s`) — all mocked client API/fetch, with React `not wrapped in act(...)` `stderr` warnings in `App.test.tsx` and `EndToEndUserJourneys.test.tsx`.
- `npm run test:backend` (`vitest run`, executed with local loopback port binding permitted): **17/17 files passed, 386 passed, 1 skipped (387 total)** (`25.20s`).
  - *Note:* Running `npm run test:backend` inside a network/port-restricted sandbox fails (`323` failed) with `Error: connect EACCES 127.0.0.1:<port>` because Supertest binds ephemeral localhost ports.

---

## 1. Mocked Tests vs. Real Database / Live System Tests

A critical honesty finding of this audit is the heavy reliance of the Vitest suites on **mocked Prisma** (`vi.mock('../src/lib/prisma.js')`) and **mocked `fetch` / `aiService`**.

| Suite Layer | Execution Count | Mocked vs. Real | What It Actually Proves | Blind Spots Caused by Mocking |
| :--- | :--- | :--- | :--- | :--- |
| **Backend DB Schema Suite (`database.test.ts`)** | **17 / 17 passed** (`20.9s`) | **Real** isolated in-memory PGlite PostgreSQL + real Prisma SQL | Verifies all 15 Prisma tables, unique constraints, cascade/restrict FKs, transaction rollbacks, `bcryptjs`, production seed block | Does not test persistent Windows `backend/dev-db/` or external PostgreSQL 16 Docker container |
| **Backend API / Workflow Suites (16 remaining files)** | **369 passed, 1 skipped** | **Mocked** Prisma (`vi.mock('../src/lib/prisma.js')`); `ai.test.ts` & `e2e.test.ts` mock AI / `storageService` where applicable | Verifies Express routing, Zod validation schemas, controller control flow, HTTP status mapping, HMAC/CSV/SSRF helper logic | Does **not** prove SQL queries work, misses missing Prisma columns (`Lesson.durationMinutes`, `QuizAttempt.overallFeedback`), misses cross-controller divergence unless queried against real DB |
| **Skipped Backend Test (`ai.test.ts`)** | **1 skipped** (`Live OpenAI API Integration Smoke Test`) | Intentional skip when `OPENAI_API_KEY` absent | Confirms zero mandatory OpenAI dependency | — |
| **Frontend Vitest Suites (`frontend/`)** | **6 files, 60 / 60 passed** | **Mocked** API/Auth responses (`vi.mock`), `jsdom` DOM | Verifies component rendering, route guards, client-side validation messages | Does not catch API envelope mismatches or real CSS layout / keyboard trap issues; emits React `act(...)` warnings |
| **Live Integration & Windows Ops Scripts (Prior Phase 1 & Deployment Verification Runs)** | `full_lms_regression.mjs` (**35/35 passed**), `verify_windows_deployment.ps1` (**passed**), Chromium E2E subagents | **Real** Express HTTP server (`127.0.0.1:5000`), **Real** persistent PGlite (`backend/dev-db`), **Real** local Ollama (`qwen2.5:7b` / `3b`), real browser rendering | Proves real Student AI chat persistence across reload/logout/restart, course grounding, `3B`/`7B` switching, login redirects, dashboards, course management, reports, backup/restore | Covers core smoke & regression paths rather than every UI mutation |

---

## 2. Backend Vitest File Breakdown (Current Run)

| File | Tests Passed / Skipped | Nature |
| :--- | :--- | :--- |
| `tests/database.test.ts` | 17 passed | Real PGlite DB + Prisma |
| `tests/course.test.ts` | 81 passed | Mocked Prisma (`Supertest`) |
| `tests/ai.test.ts` | 39 passed, 1 skipped | Mocked Prisma + AI unit/controller tests |
| `tests/quiz.test.ts` | 38 passed | Mocked Prisma (`Supertest`) |
| `tests/notifications.test.ts` | 29 passed | Mocked Prisma (`Supertest`) |
| `tests/storage_integrations.test.ts` | 25 passed | Mocked Prisma (`Supertest`) |
| `tests/security.test.ts` | 22 passed | Mocked Prisma (`Supertest`) |
| `tests/admin.test.ts` | 22 passed | Mocked Prisma (`Supertest`) |
| `tests/auth.test.ts` | 21 passed | Mocked Prisma (`Supertest`) |
| `tests/analytics.test.ts` | 19 passed | Mocked Prisma (`Supertest`) |
| `tests/e2e.test.ts` | 19 passed | Mocked Prisma + Mocked AI |
| `tests/instructor.test.ts` | 17 passed | Mocked Prisma (`Supertest`) |
| `tests/progress.test.ts` | 15 passed | Mocked Prisma (`Supertest`) |
| `tests/deployment_readiness.test.ts` | 13 passed | Mocked (`health/ready` triggers expected `prisma:error` stderr log because no external DB runs on mock port) |
| `tests/health.test.ts` | 5 passed | Mocked DB connection (`prisma:error` stderr expected in isolated test) |
| `tests/backup_restore.test.ts` | 4 passed | Backup manifest/script unit checks |
| `tests/load_test.test.ts` | 1 passed | 100 concurrent mocked Supertest requests (`227.27 req/s`, 0% error rate) |

---

## 3. Untested or Inadequately Verified Workflows (Honest Gaps)

The following workflows **have NOT yet been verified end-to-end in a real browser against the live database**:
1. **Student Timed Quiz Taking & Auto-Submission Form UI (`QuizPlayerPage.tsx` -> `QuizResultPage.tsx`):** Verified via mocked `Supertest` backend tests (`quiz.test.ts`) and component renders, not live Chromium click-through from start-attempt -> draft-save -> countdown expiry -> submission.
2. **Instructor Quiz Creation, Question Authoring, Reordering & Manual Grading Modal (`QuizEditorPage`, `QuizQuestionsPage`, `QuizResultsPage`):** Verified only up to API/mocked unit level.
3. **File Upload UI & Signed Download Streaming (`CourseCurriculumPage` file upload -> `CourseLearningPage` download):** Backend HTTP Range & token checks are tested in `storage_integrations.test.ts` (mocked Prisma), not real browser multipart upload + download.
4. **Profile Update & Password Change UI (`ProfilePage.tsx`) + Student Course Withdrawal UI:** Course drop is untested in browser because no Drop UI button exists yet; forgot/reset password has no UI routes.
5. **External PostgreSQL 16 + Docker Compose + Cloudflare Quick/Named Tunnel Edge Routing:** Neither full Docker Compose (`postgres:16-alpine` + backend + nginx + Ollama host bridge) nor live public internet Cloudflare Tunnel traffic has been executed end-to-end in this environment.
6. **Real SMTP Email Delivery:** `emailService.ts` live SMTP branch is a non-sending stub (`SEC-06`), so real mail delivery has never been tested.
7. **Accessibility & Keyboard Navigation Testing:** Automated keyboard-trap / axe-core checks do not exist (`Modal.tsx` lacks focus trap).

---

## 4. Recommended Testing Strategy Improvements (Zero-Cost Open Source)

1. **Dedicated Real-PGlite Integration Test Suite (Vitest):** Convert critical API tests (`auth`, `uploads`, `quiz`, `progress`, `admin`) to optionally execute against shared in-memory PGlite instead of `vi.mock('../src/lib/prisma')` so schema mismatches and IDOR bugs fail CI immediately.
2. **Add Real Cross-Role Security Assertions:** Explicitly test Instructor B attempting to download Instructor A's uploaded course file (`SEC-02`) and Student with `DROPPED` enrollment reading `GET /courses/:id` (`SEC-07`).
3. **Browser E2E Expansion (Playwright Open Source):** Add repeatable headless Chromium specs covering Quiz start/submit, Manual Grading, File upload/download, AI Tutor persistence across restart, and Accessibility (`@axe-core/playwright`).
4. **Silence React `act(...)` Warnings:** Wrap async auth initialization assertions in `waitFor` cleanly in `App.test.tsx` and `EndToEndUserJourneys.test.tsx`.
