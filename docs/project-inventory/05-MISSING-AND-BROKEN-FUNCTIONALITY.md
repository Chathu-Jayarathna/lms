# Missing, Broken, Partial, Hardcoded & Unverified Functionality — TGL LMS

This document provides an objective engineering audit of every broken, incomplete, hardcoded/mocked, unverified, or missing feature discovered across the codebase (`frontend/src`, `backend/src`, `backend/package.json`, `backend/prisma/schema.prisma`). No code edits were performed during this audit.

---

## 1. Broken Functionality (`BROKEN`)

1. **Student Course Catalogue Search, Filters & Pagination Drops Query Params (`frontend/src/pages/student/CourseCataloguePage.tsx:96` vs `frontend/src/services/api.ts:47-53`)**
   - **Defect:** `CourseCataloguePage.tsx:96` invokes `api.get<any>('/api/v1/courses', params)` instead of `api.get<any>('/api/v1/courses', { params })`.
   - **Impact:** Because `api.ts:52` destructures `{ params, headers, ...restOptions }`, all query parameters (`search`, `programmeId`, `difficultyLevel`, `page`, `limit`) are dropped silently; searching, filtering by programme/difficulty, and pagination always fetch default page 1 unfiltered courses. (Additionally, `Clear Filters` at `L347-351` omits resetting `selectedDifficulty`.)

2. **Admin Reports Certificates Tab CSV Export Produces Empty File (`frontend/src/pages/admin/AdminReportsPage.tsx:227-266`)**
   - **Defect:** `exportCurrentTableToCSV` branches on `ENROLLMENTS`, `COMPLETIONS`, `ASSESSMENTS`, `COMPETENCIES`, and `ANALYTICS`, but has no `CERTIFICATES` branch.
   - **Impact:** Clicking `Export CSV` while viewing the Certificates tab downloads an empty `data:text/csv;charset=utf-8,` payload with zero headers or rows.

---

## 2. Partially Functional Capabilities (`PARTIALLY FUNCTIONAL`)

1. **Password Recovery & External Email Transport (`backend/src/controllers/authController.ts:305-347`, `backend/src/services/emailService.ts:89-94, 171-206`, `backend/package.json`)**
   - **What Works:** Token creation (15-min password-hash-fingerprinted JWT), token validation, password reset at `/reset-password`, and token revocation work cleanly; `devResetToken` is returned in `NODE_ENV=test`.
   - **What Is Missing:** `backend/package.json` contains **no mail transport SDK** (`nodemailer`, `resend`, etc.). `emailService.sendEmail` writes to an in-memory array (`EMAIL_PROVIDER=test`) or rejects real dispatch (`status = 'FAILED'`, warning log) when SMTP/Resend is configured. In `development` and `production`, reset emails do not leave the server.

2. **`ProgrammeTrainer` Co-Trainer Access Parity Gaps**
   - **What Works:** Assigned programme trainers (`ProgrammeTrainer` / `Cohort.leadTrainerId`) are recognized for course/module/lesson reads, AI context, file resources, and Teaching Hub workspace (`courseAccessService.ts`, `trainerAuth.ts`).
   - **What Fails:** Strict `course.instructorId === user.id` checks still reject assigned co-trainers on `dashboardController.getInstructorCourseProgress` (`:852`), `analyticsController.getCourseAnalytics` (`:239`), `analyticsService` trainer analytics (`:455,464`), `quizController` (`:276+`), `curriculumController` (`:120+`), `certificateController` (`:221+`), `studentLearningController` (`:57`), and `trainerWorkspaceController.listInstructorAssignments` (`:236`).

3. **Admin Institutional Reports Deep Links, Full CSV Export & Date Filters (`frontend/src/pages/admin/AdminReportsPage.tsx:58, 151-170, 227-266`)**
   - `/admin/reports/completions` and `/admin/reports/assessments` (`App.tsx:151-153`) render `AdminReportsPage`, which hardcodes `useState('ENROLLMENTS')` instead of syncing with the URL path.
   - `Export CSV` builds CSV from the current paginated table (`15` rows max) instead of calling backend `/api/v1/admin/reports/*/export`.
   - Date filters shown in the shared toolbar are ignored when querying `COMPETENCIES` and `CERTIFICATES`.

4. **Hybrid AI Study Brief 3-Second Fallback (`backend/src/services/recommendationService.ts:1078-1143`)**
   - Calls Ollama with a `1.5s` health check and `3s` generation timeout, falling back cleanly to `RULES_ENGINE` summary bullets; CPU `qwen2.5:7b` latency (`12s–83s` noted in `docs/final/KNOWN_LIMITATIONS.md`) regularly triggers the deterministic fallback.

5. **AI Guided Coaching Reachability & Ungrounded Chat Queries (`frontend/src/pages/student/AiAssistantPage.tsx:46`, `backend/src/controllers/aiController.ts:465`)**
   - `AIMode` includes `'RECOMMENDATIONS'`, which has no capability button in `AiAssistantPage`'s sidebar.
   - When a selected course has zero published lessons, `aiController.chat` marks `isGrounded = false` yet still forwards requests to the LLM rather than refusing ungrounded answers.

6. **Quiz Player Initial Remaining Attempts Display (`frontend/src/pages/student/QuizPlayerPage.tsx:41, 99, 362`)**
   - Pre-attempt instructions display `(Remaining: {remainingAttempts})` initialized to hardcoded `1` (`L41`) before `handleStartAttempt` fetches the actual attempt count. *(Also `QuizQuestionsPage.tsx:612` disables modal save if `correctAnswers.length === 0`, relying on `'Option A'` default even for `LONG_ANSWER`.)*

7. **Upload Malware Scanning (`backend/src/services/storageService.ts:444-571`)**
   - Built-in heuristic checks (`EICAR`, `MZ`, `ELF`, PDF `/JS`, SVG XSS, ZIP inner extensions) run on every upload, whereas external ClamAV CLI scanning (`ENABLE_CLAMAV_SCAN=false` default) is inactive unless manually enabled and installed — and silently falls back to heuristics on missing binary/error.

8. **Inbound Webhooks Only (`backend/src/services/webhookService.ts:152-198`, `webhookRoutes.ts`)**
   - Verifies HMAC-SHA256 signatures, 5-minute replay windows, and duplicates, logging inbound payloads to `AuditLog`, without mutating enrollments, emails, or other LMS tables, and without outbound webhooks or an Admin Webhook UI.

9. **Student Report Modal CSV Export Header Key (`frontend/src/pages/instructor/StudentReportModal.tsx:77-80`)**
   - `handleExportCsv` reads `localStorage.getItem('tgl_token')` instead of `tokenStorage.get()` (`'tgl_lms_auth_token'`), omitting the Bearer header and relying strictly on the HttpOnly cookie.

10. **Training Session Meeting Links Hidden in List (`frontend/src/pages/instructor/CourseTeachingHubPage.tsx:735-752, 1121-1126`)**
    - Instructors can enter `meetingLink` in the creation modal and save it to PostgreSQL, but the session list card does not render `meetingLink`.

---

## 3. UI-Only & Mocked / Hardcoded Items (`UI ONLY` / `MOCKED / HARDCODED`)

1. **`UI ONLY` — Administrator Password Assistance Prompt (`frontend/src/pages/ForgotPasswordPage.tsx:66-73`)**
   - Advises locked-out users without email access to contact an Administrator, but no Admin password-reset API endpoint or UI modal exists in `adminRoutes.ts`, `UserDirectoryPage`, or `UserDetailPage`.

2. **`MOCKED / HARDCODED` — `DiagnosticsPage` Runtime & AI Readiness Cards (`frontend/src/pages/DiagnosticsPage.tsx:108-109, 234-255`)**
   - Hardcodes frontend port `5173` even when hosted on Express port `5000`, and displays 4 static AI readiness cards rather than querying `GET /api/v1/ai/status`. *(Note: Backend/DB health card on the same page is live.)*

3. **Minor UI Limitation — `SystemHealthPage` Audit Log Filter Options (`frontend/src/pages/admin/SystemHealthPage.tsx:375-398`)**
   - Hardcodes only 4 `action` choices and 3 `entityType` choices in `<Select>` dropdowns, hiding newer `Certificate`, `WebhookEvent`, `QuizAttempt`, `Department`, `Cohort`, `PASSWORD_RESET_*`, and `LearningPath` audit events from dropdown filtering. *(Also `PublicLayout` mobile drawer at `L148-228` omits the desktop `Verify Credential` link, and `DashboardLayout` `NotificationBell` polls/syncs via events without real-time push.)*

---

## 4. Unverified Features (`NOT VERIFIED`)

1. **Course Version Snapshots (`GET/POST /api/v1/courses/:id/versions`)** — Backend routes/controller handlers exist (`courseRoutes.ts:134-147`, `courseController.ts`), writing to `CourseVersion`, but no frontend screen invokes or displays version history/snapshots.
2. **Remote Cloudflare Tunnel Deployment (`scripts/windows/start-tunnel.ps1`)** — Backend CORS/trust-proxy rules (`X-Forwarded-Host`, wildcard-free config) exist in `backend/src/app.ts`, but live external Cloudflare Tunnel routing could not be verified locally inside this workspace.

---

## 5. Missing / Unimplemented Features (`NOT IMPLEMENTED`)

Verified absent from `backend/prisma/schema.prisma`, `backend/src/routes/*`, `backend/package.json`, and `frontend/src/App.tsx`:

1. **Public Unauthenticated Course Catalogue & Public Course Details Pages** (backend supports anonymous `GET /courses*`, but `App.tsx` lacks `/courses` and `/courses/:courseId` public routes).
2. **Real External Email Delivery (`SMTP` / `Resend` SDK)** (`nodemailer`/`resend` absent from dependencies; fallback is in-memory test array + Winston log).
3. **Administrator Password Reset Endpoint & UI** for existing user accounts.
4. **SCORM / xAPI / TinCan / AICC** package upload, runtime tracking, or LRS endpoints.
5. **LTI (1.1 / 1.3)** external tool launches or grade passback.
6. **OAuth 2.0 / SAML / OIDC / Social SSO** providers.
7. **Two-Factor / Multi-Factor Authentication (2FA / TOTP / SMS)** and backup recovery codes.
8. **Payment Gateway / Billing / Invoices / Subscriptions** (Stripe, PayPal, checkout flows).
9. **External Calendar Sync (`.ics` / iCal / Google / Outlook Integration)** or visual Student/Trainer calendar view.
10. **Real-Time Direct Messaging / Chat / WebSockets** (`socket.io` / `ws` / 1:1 inbox).
11. **Outbound Webhook Subscriptions & Admin Webhook Management UI**.
12. **Normalized Course Category Entity & Admin Category Manager** (`Course.category` is plain text).
13. **Support Ticketing / Helpdesk Portal**.
