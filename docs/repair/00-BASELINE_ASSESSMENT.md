# Phase 1 Baseline Assessment — TGL AI-Powered LMS

**Date:** 2026-12-11  
**Workspace:** `d:\Final LMS`  
**Mode:** Read-Only Baseline Capture prior to Master Repair Implementation  

---

## 1. Current Architecture, Stack & Hosting Configuration

- **Monorepo Structure:** npm workspaces (`backend`, `frontend`).
- **Frontend (`frontend/`):** React 19, TypeScript 5.x, Vite 6.4.4, React Router v7, Tailwind CSS, Lucide Icons, custom UI component & SVG chart library (`Charts.tsx`), served in production/local single-origin mode from Express `frontend/dist` (`SERVE_FRONTEND=true`) or via Vite dev proxy (`http://localhost:5173` -> `http://127.0.0.1:5000`).
- **Backend (`backend/`):** Express 4, TypeScript 5.7, Prisma ORM 6.4.1 (`@prisma/client`), Zod 3.24 validation, `bcryptjs`, `jsonwebtoken`, `multer` 2.5 (local disk `backend/uploads` via `LocalStorageService`), `helmet`, `cors`, `express-rate-limit`, `openai` SDK (optional).
- **Database (`backend/prisma/schema.prisma`):** PostgreSQL dialect (`43` models, `36` enums, `13` SQL migrations in `backend/prisma/migrations/`). In non-production when TCP port `5432` is idle, `backend/src/devDb.ts` automatically boots an embedded persistent **PGlite** server (`backend/dev-db`) and applies tracked migrations. Zero Supabase SDKs or PostgreSQL RLS policies exist; authorization lives in Express middlewares/controllers/services.
- **Local AI (`backend/src/services/aiService.ts`):** Configured via `backend/.env` for zero-cost local **Ollama** (`AI_PROVIDER=ollama`, `OLLAMA_BASE_URL=http://127.0.0.1:11434`, `OLLAMA_MODEL=qwen2.5:7b`). Live check on `127.0.0.1:11434/api/tags` confirmed both `qwen2.5:7b` (7.6B Q4_K_M) and `qwen2.5:3b` (3.1B Q4_K_M) are installed and responsive.
- **Database Backup & Recovery Procedures:** Existing documented scripts verified at [backup.sh](file:///d:/Final%20LMS/database/backup.sh), [restore.sh](file:///d:/Final%20LMS/database/restore.sh), [backup-lms.ps1](file:///d:/Final%20LMS/scripts/windows/backup-lms.ps1), and [restore-lms.ps1](file:///d:/Final%20LMS/scripts/windows/restore-lms.ps1). No schema-breaking/destructive migration is required unless safely additive.

---

## 2. Baseline Git & Runtime Measurements

- **Git State:** Working tree sits on top of commit `72bf8b8` with prior stabilization, Phase 5–19 enhancements, and Phase 1–4 course access/navigation repairs already applied in `backend/`, `frontend/`, `scripts/`, and `docs/`. All existing user accounts (`17` accounts) and course/learning records (`10` courses) in `backend/dev-db` remain intact.
- **Live Server Health (`http://127.0.0.1:5000/api/v1/health`):** `status: "healthy"`, `version: "1.0.0"`, `database.connected: true`, `latencyMs: 11`.
- **Static Checks & Build:**
  - `npm run typecheck` (`backend` & `frontend`): **Passed (0 errors)**
  - `npm run lint` (`backend` & `frontend`): **Passed (0 errors)**
  - `npm run build` (`backend` `tsc` + `frontend` `tsc && vite build`): **Passed**
- **Automated Test Suites:**
  - `npm run test:frontend`: **8/8 files passed, 91/91 tests passed** (`13.59s`, 0 skipped).
  - `npm run test:backend` *(unsandboxed)*: **35/35 files passed, 474 passed, 1 skipped (475)** (`50.50s`; 1 opt-in `OPENAI_API_KEY` test in `tests/ai.test.ts` skipped).

---

## 3. Baseline Defect, Gap & Dependency Matrix (From Inventory + Code Audit)

| ID | Component / Area | Current Baseline State | Root Cause & Dependency Impact |
|---|---|---|---|
| **R1** | Course Catalogue Filters, Pagination & Public Discovery | **BROKEN / MISSING** | `CourseCataloguePage.tsx:96` passes `params` directly instead of `{ params }` to `api.get()`, dropping `search`, `programmeId`, `difficultyLevel`, and `page`; `Clear Filters` omits `selectedDifficulty`; no public `/courses` & `/courses/:courseId` routes exist in `App.tsx`. |
| **R2** | Admin Institutional Reports CSV, Sub-Routes & Filters | **BROKEN / PARTIAL** | `AdminReportsPage.tsx:227-266` omits `CERTIFICATES` in `exportCurrentTableToCSV` (downloads empty CSV); `/admin/reports/(completions|assessments)` sub-routes ignore URL when initializing tab; `COMPETENCIES` & `CERTIFICATES` omit date filters. |
| **R3** | Password Recovery & Email Transport | **UI-ONLY / BLOCKED** | `ForgotPasswordPage.tsx:66-73` advises contacting an Admin, yet no admin password-reset endpoint/UI exists. Additionally `backend/package.json` lacks a mail transport SDK (`emailService.ts:193-205`), and no SMTP server credentials exist in `.env`. |
| **R4** | `ProgrammeTrainer` Co-Trainer Parity | **PARTIAL** | `courseAccessService` and `trainerAuth` recognize assigned programme trainers, but strict `course.instructorId === user.id` remains in `quizController.ts`, `curriculumController.ts`, `dashboardController.ts:852`, `analyticsController.ts:239`, `analyticsService.ts:455,464`, `certificateController.ts`, `studentLearningController.ts:57`, and `trainerWorkspaceController.ts:236`. |
| **R5** | Diagnostics Hardcoded Port & Static AI Cards | **MOCKED / HARDCODED** | `DiagnosticsPage.tsx:108-109,234-255` hardcodes port `5173` and static AI cards instead of reading dynamic origin and `GET /api/v1/ai/status`. |
| **R6** | AI Coach Mode Reachability & Grounding Honesty | **PARTIAL** | `AiAssistantPage.tsx:46` defines `RECOMMENDATIONS` mode without a sidebar button; `aiController.chat:465` logs `isGrounded: false` when a course lacks published lessons rather than disclosing missing lesson context cleanly. |
| **R7** | Quiz Player, Questions, Modal CSV, Sessions, Audit Dropdowns, Mobile Nav | **PARTIAL** | `QuizPlayerPage.tsx:41` hardcodes initial `remainingAttempts = 1`; `QuizQuestionsPage.tsx:612` relies on dummy `'Option A'` for `LONG_ANSWER`; `StudentReportModal.tsx:77` uses `'tgl_token'` instead of `'tgl_lms_auth_token'`; `CourseTeachingHubPage.tsx:735` hides `meetingLink`; `SystemHealthPage.tsx:375` hardcodes 4 actions/3 entities; `PublicLayout` mobile drawer omits `Verify Credential`. |
| **R8** | Course Categories Management & Course Version Snapshots | **MISSING / UNVERIFIED** | `GET/POST /api/v1/courses/:id/versions` endpoints exist (`CourseVersion` table) with no frontend consumer (`NOT VERIFIED`); course category management relies on static free-text entry without category listing or admin category management. |
| **R9** | Inbound Webhooks & Security Hardening | **PARTIAL** | `POST /api/v1/webhooks` verifies HMAC and writes `AuditLog`, without domain handler visibility or admin inspection UI; ClamAV binary is optional (`ENABLE_CLAMAV_SCAN=false`). |
