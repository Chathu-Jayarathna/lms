# Phase 3 — Authentication, Authorization & Security Report

**Project:** TGL AI-Powered Learning Management System (`d:\Final LMS`)  
**Phase:** Phase 3 — Authentication, Authorization, and Security Improvement  
**Status:** Verified (Build, Typecheck, Lint, Frontend Unit/UI Tests, Backend Security/Integration Tests, and Live HTTP + PGlite Security Probes)

---

## 1. Executive Summary & Architectural Preservation

Phase 3 audited and hardened every backend API router, controller, authentication/authorization middleware, file upload/download path, and security control inside the existing Express + Prisma + PostgreSQL (`PGlite` in local Windows mode) + React architecture.

In accordance with the Master Development Instruction:
- **Existing auth provider preserved:** Retained custom stateless JWT (`jsonwebtoken`) + `HttpOnly; SameSite=Lax` cookie (`access_token`) + `bcryptjs` password hashing + PostgreSQL `RevokedToken` table (`backend/src/services/tokenService.ts`, `backend/src/middlewares/auth.ts`).
- **No paid services or schema replacement:** Zero paid services or external auth providers introduced; PostgreSQL remains the authoritative identity, role, account status, and token-revocation store.
- **Zero destructive DB actions:** All live verification probes used seeded dev accounts read-only or created a disposable test user that was left `INACTIVE`.

---

## 2. Role-Based Workflow Security Summary

### 2.1 Student Workflows
- **Registration & Privilege-Escalation Defense:** Public registration (`POST /api/auth/register`) enforces `registerSchema` validation and rejects attempts to self-assign `ADMIN` or `INSTRUCTOR` (`422 VALIDATION_ERROR`). Passwords are hashed via `bcryptjs`.
- **Session Management & Account State:** `authenticateUser` checks JWT signature/issuer (`tgl-lms-auth`), expiration (`401 TOKEN_EXPIRED`), PostgreSQL-backed `RevokedToken` list (`401 TOKEN_REVOKED`), and database `user.accountStatus === 'ACTIVE'` (`403 ACCOUNT_DISABLED`).
- **Student-Only Portal Isolation:** `backend/src/routes/studentRoutes.ts` now applies `authenticateUser` and `requireRole(Role.STUDENT, Role.ADMIN)` across all `/api/v1/student/*` routes, preventing `INSTRUCTOR` tokens from querying student portal endpoints (`403 FORBIDDEN`).
- **Enrollment & Content Boundaries:** Course progress, lesson details, lesson completion, quiz attempts, notifications, and AI Tutor conversations filter and authorize strictly by `req.user.id` and active enrollment status (`EnrollmentStatus.ACTIVE` / non-`DROPPED`).

### 2.2 Trainer (Instructor) Workflows
- **Course Ownership Isolation:** All course mutations, publishing, unpublishing, archiving, module/lesson CRUD, quiz/question authoring, enrollment rosters, course announcements, and analytics check `course.instructorId === user.id` (unless `Role.ADMIN`), returning `403` to other instructors.
- **Assigned Student & Grading Permissions:** Only the owning course's instructor or an `ADMIN` can inspect quiz results (`GET /api/v1/instructor/quizzes/:quizId/results`), view a student's attempt details (`GET /api/v1/attempts/:attemptId`), or submit manual grades (`PATCH /api/v1/attempts/:attemptId/grade`). Unassigned instructors and all students receive `403`.
- **Upload Ownership:** Uploading materials requires `Role.INSTRUCTOR` or `Role.ADMIN`; when `courseId` is supplied, `uploadMaterial` checks `course.instructorId === user.id` (`403` for another instructor's course).

### 2.3 Administrator Workflows
- **Strict Portal & Endpoint Isolation:** `backend/src/routes/adminRoutes.ts` applies `authenticateUser` + `requireRole(Role.ADMIN)` router-wide across `/api/v1/admin/*` (dashboard, user directory, user creation, status management, role assignment, reports, CSV exports, audit logs, and system status).
- **Self-Protection & Integrity:** Admins are blocked from self-demotion (`400 SELF_DEMOTION_PREVENTED`) and self-deactivation (`400 SELF_DEACTIVATION_PREVENTED`).
- **Immediate Suspension, Reactivation & Role Changes:** Because `authenticateUser` (`backend/src/middlewares/auth.ts`) reloads `role` and `accountStatus` from the database on every request (never trusting stale role claims in JWT payloads), suspending an account (`SUSPENDED` / `INACTIVE`) or demoting a user (`ADMIN -> STUDENT` or `INSTRUCTOR -> STUDENT`) takes effect on the very next HTTP request.
- **Audit Trails:** User creation, role changes, status updates, and verified inbound webhooks write structured entries to `AuditLog` (`prisma.auditLog`). System telemetry (`GET /api/v1/admin/system/status`) returns non-secret operational metrics only.

---

## 3. Hardening Defects Found & Fixed in Phase 3

| ID | Finding | Impact / Risk | Fix Implemented | File(s) |
|---|---|---|---|---|
| `SEC-P3-01` | **Unscoped file upload public exposure:** In `uploadController.downloadFile` (mounted with `optionalAuthenticateUser`) and `getSignedDownloadUrl`, authorization checks only ran `if (metadata.courseId)`. Any uploaded file lacking a `courseId` could be downloaded anonymously without authentication or signed by any user. | Unauthorized/anonymous download of standalone uploaded files | Extracted `resolveAccessUser` and added explicit `else` branch enforcing authentication (`401`) and restricting access strictly to `metadata.uploaderId === accessUser.id \|\| Role.ADMIN` (`403 FORBIDDEN_RESOURCE`). | [uploadController.ts](file:///d:/Final%20LMS/backend/src/controllers/uploadController.ts) |
| `SEC-P3-02` | **CORS rejection returned HTTP 500:** `app.ts` passed `callback(new Error(...))` instead of an `ApiError` when rejecting disallowed `Origin` headers, causing Express `errorHandler` to emit HTTP `500` instead of `403`. | Information-noisy 500 error & failure to emit clean `403` security denial | Updated CORS callback to return `ApiError.forbidden('Cross-origin request blocked by CORS policy.', 'CORS_ORIGIN_BLOCKED')`. | [app.ts](file:///d:/Final%20LMS/backend/src/app.ts) |
| `SEC-P3-03` | **Missing server-side CSRF Origin/Fetch-Metadata guard on cookie mutations:** Cookie-authenticated requests (`access_token`) relied solely on `SameSite=Lax` + CORS `Origin`, leaving headerless `Sec-Fetch-Site: cross-site` or cross-origin `Referer` mutations unchecked on the middleware layer. | Defense-in-depth gap for cookie-authenticated mutations | Added `createCsrfOriginProtection` middleware blocking mutating (`POST/PUT/PATCH/DELETE`) cookie-auth requests (without `Authorization: Bearer`) when `Sec-Fetch-Site: cross-site`, `Origin: null`, or untrusted `Origin`/`Referer` is sent (`403 CSRF_ORIGIN_MISMATCH`); excluded HMAC-signed `/webhooks`. | [csrfOriginProtection.ts](file:///d:/Final%20LMS/backend/src/middlewares/csrfOriginProtection.ts), [app.ts](file:///d:/Final%20LMS/backend/src/app.ts) |
| `SEC-P3-04` | **Draft course module enumeration & draft lesson completion:** `curriculumController.getCourseModules` returned module metadata for `DRAFT`/`ARCHIVED` courses to students/unauthenticated callers, `getLessonById` did not check parent course draft status, and `enrollmentController.markLessonComplete` did not reject unpublished (`DRAFT`/`ARCHIVED`) lessons. | Premature syllabus exposure & completion tampering on unpublished content | Restricted `getCourseModules` & `getLessonById` on `DRAFT`/`ARCHIVED` courses for non-privileged callers (`404`); blocked non-admin completion of `DRAFT`/`ARCHIVED` lessons (`403 LESSON_UNPUBLISHED`). | [curriculumController.ts](file:///d:/Final%20LMS/backend/src/controllers/curriculumController.ts), [enrollmentController.ts](file:///d:/Final%20LMS/backend/src/controllers/enrollmentController.ts) |
| `SEC-P3-05` | **Student portal route missing role guard:** `studentRoutes.ts` enforced `authenticateUser` only, allowing `INSTRUCTOR` accounts to invoke student portal routes. | Principle of least privilege gap | Applied `studentRouter.use(authenticateUser)` + `studentRouter.use(requireRole(Role.STUDENT, Role.ADMIN))`. | [studentRoutes.ts](file:///d:/Final%20LMS/backend/src/routes/studentRoutes.ts) |
| `SEC-P3-06` | **Hardcoded pass threshold in instructor quiz results:** `quizController.getQuizResultsForInstructor` used `>= 70` instead of `quiz.passingPercentage ?? 70`. | Misreported pass counts on quizzes with custom passing percentages | Updated calculation to use `quiz.passingPercentage ?? 70`. | [quizController.ts](file:///d:/Final%20LMS/backend/src/controllers/quizController.ts) |

---

## 4. Complete Backend API Endpoint Audit Matrix

All route groups mounted in `backend/src/app.ts` were inspected:

| Route Group / Path Prefix | Router File | Authentication & Role Gate | Ownership / Resource Isolation & Notes |
|---|---|---|---|
| `/api/auth`, `/api/v1/auth` | [authRoutes.ts](file:///d:/Final%20LMS/backend/src/routes/authRoutes.ts) | Public `register`, `login`, `forgot-password`, `reset-password` (rate-limited via `authRateLimiter`); `authenticateUser` on `me`, `logout`, `profile`, `password` (`passwordChangeRateLimiter`) | `registerSchema` rejects non-`STUDENT` role escalation (`422`). `logout` persists JTI revocation in `RevokedToken`. `devResetToken` gated strictly to `NODE_ENV === 'test'`. |
| `/api/v1/student` | [studentRoutes.ts](file:///d:/Final%20LMS/backend/src/routes/studentRoutes.ts) | `authenticateUser` + `requireRole(Role.STUDENT, Role.ADMIN)` | All queries strictly scoped to `req.user.id`; non-enrolled lesson/progress requests return `403 ENROLLMENT_REQUIRED` / `403 NOT_ENROLLED`. |
| `/api/v1/instructor` | [instructorRoutes.ts](file:///d:/Final%20LMS/backend/src/routes/instructorRoutes.ts) | `authenticateUser` + `requireRole(Role.INSTRUCTOR, Role.ADMIN)` | Courses list scoped to `instructorId = req.user.id` for instructors; course progress and quiz results verify course ownership (`403`). |
| `/api/v1/admin` | [adminRoutes.ts](file:///d:/Final%20LMS/backend/src/routes/adminRoutes.ts) | `authenticateUser` + `requireRole(Role.ADMIN)` | Global user CRUD, role/status management (with self-protection + `AuditLog`), CSV-injection-sanitized reports, audit logs, and non-secret system telemetry. |
| `/api/v1/programmes` | `programmeRoutes.ts` | Read: public/authenticated; Create/Update/Delete: `authenticateUser` + `requireRole(Role.ADMIN)` | `programmeController` prevents unauthorized programme creation/deletion. |
| `/api/v1/courses` | [courseRoutes.ts](file:///d:/Final%20LMS/backend/src/routes/courseRoutes.ts) | Catalogue/detail/modules: `optionalAuthenticateUser`; Create/Update/Delete/Publish/Enrollments/Analytics/Announcements: `authenticateUser` + `requireRole(Role.INSTRUCTOR, Role.ADMIN)` + course ownership; Enroll/Drop/Announcements-read: `authenticateUser` (enrolled student or owner/admin) | `DRAFT`/`ARCHIVED` courses hidden from non-privileged users on detail & modules (`404`); cross-instructor edits/deletes/analytics/rosters/announcements return `403`. |
| `/api/v1/modules`, `/api/v1/lessons` | `moduleRoutes.ts`, `lessonRoutes.ts` | Curriculum CRUD: `authenticateUser` + `requireRole(Role.INSTRUCTOR, Role.ADMIN)` + parent course ownership; Student detail/complete: `authenticateUser` + active enrollment + `PUBLISHED` guard | Unpublished lessons cannot be viewed or marked complete by students. |
| `/api/v1/quizzes` | `quizRoutes.ts` | Authoring/Publish/Delete/Analytics: `authenticateUser` + `requireRole(Role.INSTRUCTOR, Role.ADMIN)` + ownership; Read/Start Attempt: `authenticateUser` + active enrollment + `PUBLISHED` check | Student quiz detail strips `correctAnswers`, `explanation`, and raw `answerConfig` (`security.test.ts`). |
| `/api/v1/attempts` | [attemptRoutes.ts](file:///d:/Final%20LMS/backend/src/routes/attemptRoutes.ts) | `authenticateUser`; `grade`: `requireRole(Role.INSTRUCTOR, Role.ADMIN)` | `saveDraftAnswers`, `submitQuizAttempt`, `getAttemptById` enforce `attempt.studentId === user.id` (or course instructor/admin for read). `gradeAttemptManual` checks `course.instructorId === user.id` (`403` for unassigned instructor). |
| `/api/v1/uploads` | [uploadRoutes.ts](file:///d:/Final%20LMS/backend/src/routes/uploadRoutes.ts) | Upload: `uploadRateLimiter` + `authenticateUser` + `requireRole(Role.INSTRUCTOR, Role.ADMIN)`; Download: `optionalAuthenticateUser` or HMAC token; Signed URL: `authenticateUser`; Cleanup: `requireRole(Role.ADMIN)` | Course files check instructor ownership or active enrollment; standalone uploads without `courseId` restrict download & signed URL to `uploaderId === user.id \|\| ADMIN`. Executable extensions blocked; `Content-Disposition: attachment` and `X-Content-Type-Options: nosniff` forced on 200 & 206 responses. |
| `/api/v1/progress` | [progressRoutes.ts](file:///d:/Final%20LMS/backend/src/routes/progressRoutes.ts) | `authenticateUser` | Scoped strictly to `req.user.id`. |
| `/api/v1/notifications` | `notificationRoutes.ts` | `authenticateUser` | Queries/mutations filter by `recipientId: req.user.id` (cross-user `markAsRead` returns `404`). |
| `/api/v1/ai`, `/api/ai` | [aiRoutes.ts](file:///d:/Final%20LMS/backend/src/routes/aiRoutes.ts) | `status`: non-secret availability probe; all chat/QA/explain/summarize/quiz/conversation routes: `authenticateUser` (+ `aiRateLimiter` on generation) | Conversation detail, messaging, and deletion enforce `conversation.userId === req.user.id` (`403`). |
| `/api/v1/webhooks` | `webhookRoutes.ts` | Raw-body HMAC SHA-256 signature verification (`webhookService`) | Replay protection via persistent `AuditLog` event tracking. |
| `/health`, `/health/live`, `/health/ready`, `/api/v1/health` | [app.ts](file:///d:/Final%20LMS/backend/src/app.ts) | Public readiness/liveness telemetry | Exposes non-sensitive status and DB connectivity state only. |

---

## 5. Security Controls Verification Matrix

| Security Requirement | Implementation Status & Mechanism | Verification Source |
|---|---|---|
| **Server-side authorization** | Every protected route enforces `authenticateUser` + `requireRole` / ownership checks regardless of frontend routing (`App.tsx`). | `tests/security.test.ts`, `tests/phase3_security.test.ts`, live probe |
| **Least-privilege permissions** | Separated `/student/*` (`STUDENT`/`ADMIN`), `/instructor/*` (`INSTRUCTOR`/`ADMIN`), `/admin/*` (`ADMIN` only), plus per-course/per-user ownership checks. | `tests/phase3_security.test.ts`, live probe |
| **Secure password handling** | `bcryptjs` hashing + timing-safe comparison; password hashes omitted from `select` projections and request user context. | `tests/database.test.ts`, `tests/auth.test.ts` |
| **Input validation** | Zod schemas via `validate` middleware (`422 VALIDATION_ERROR`) across auth, courses, curriculum, quizzes, attempts, AI, and admin routes; path-traversal checks (`INVALID_FILE_ID`). | `tests/security.test.ts`, `tests/phase3_security.test.ts` |
| **Session expiration & revocation** | JWT `exp` verification (`401 TOKEN_EXPIRED`) + PostgreSQL `RevokedToken` persistence checked in `authenticateUser` across restarts (`401 TOKEN_REVOKED`). | `tests/phase3_security.test.ts`, live probe |
| **Rate limiting** | `generalRateLimiter` on `/api`, `authRateLimiter` on `/auth/*`, `passwordChangeRateLimiter`, `uploadRateLimiter`, `aiRateLimiter`. | `backend/src/middlewares/rateLimiter.ts` |
| **CSRF protection** | `HttpOnly; SameSite=Lax` cookie + `createCsrfOriginProtection` validating `Sec-Fetch-Site`, `Origin`, and `Referer` against allowed/host origins. | `tests/phase3_security.test.ts`, live probe |
| **Secure CORS configuration** | Dynamic whitelist (`CORS_ORIGIN`, localhost dev origins, same `host` / `x-forwarded-host` for Cloudflare Tunnel); disallowed `Origin` returns `403 CORS_ORIGIN_BLOCKED`. | `tests/phase3_security.test.ts`, `tests/deployment_readiness.test.ts`, live probe |
| **Safe error messages** | Centralized `errorHandler` maps `ApiError` safely without leaking stack traces or DB secrets in production responses. | `backend/src/middlewares/errorHandler.ts` |
| **Secret management** | Validated environment configuration (`backend/src/config/env.ts`); system telemetry strips secrets/keys. | `tests/admin.test.ts`, `tests/deployment_readiness.test.ts` |
| **Secure file access** | Extension/MIME/magic-byte/malware validation, sanitized filenames, `X-Content-Type-Options: nosniff`, `Content-Disposition: attachment`, HMAC signed expiring download tokens, course/uploader isolation. | `tests/storage_integrations.test.ts`, `tests/security.test.ts`, `tests/phase3_security.test.ts` |
| **IDOR & privilege escalation defense** | Verified across student attempts, AI conversations, notifications, course edits/announcements/rosters/analytics, grading, file downloads, registration role tampering, and admin routes. | `tests/security.test.ts`, `tests/phase3_security.test.ts`, live probe |
| **Audit trails** | Persistent `AuditLog` entries for admin user/role/status actions and inbound webhook events, queryable via `GET /api/v1/admin/audit-logs`. | `tests/admin.test.ts`, live probe |

---

## 6. Verification & Observed Test Results

All checks below were executed after the final Phase 3 code edits:

### 6.1 Build, Typecheck & Static Analysis
- `npm run typecheck`: **Passed** (`0` TypeScript errors across `backend` and `frontend`).
- `npm run lint`: **Passed** (`0` ESLint errors/warnings across `backend` and `frontend`).
- `npm run build`: **Passed** (`tsc` + `vite build`, production bundles built cleanly).

### 6.2 Automated Test Suites (Distinguishing Mocked vs Real DB Integration)
- **Frontend Suite (`npm run test:frontend` — Vitest + React Testing Library, API calls mocked):**
  - **6 test files passed (6), 62 tests passed (62)** (`App.test.tsx`, `AdminPages.test.tsx`, `InstructorPages.test.tsx`, `StudentPages.test.tsx`, `EndToEndUserJourneys.test.tsx`, `apiParsers.test.ts`).
- **Backend Suite (`npm run test:backend` — Vitest + Supertest + PGlite):**
  - **20 test files passed (20), 418 tests passed, 1 skipped (419 total)**.
  - *Mocked Prisma Security & API Suites:* `tests/security.test.ts` (**22 passed**), `tests/phase3_security.test.ts` (**14 passed** covering all 8 security scenarios + CSRF + unscoped file isolation + draft lesson/module guards), `tests/auth.test.ts` (**21 passed**), `tests/admin.test.ts` (**22 passed**), `tests/instructor.test.ts` (**17 passed**), `tests/course.test.ts` (**81 passed**), `tests/quiz.test.ts` (**38 passed**), `tests/ai.test.ts` (**39 passed, 1 skipped**).
  - *Real Database (PGlite) Migration, Constraints & Persistence Suites:* `tests/database.test.ts` (**17 passed**), `tests/phase1_stabilization.test.ts` (**11 passed**), `tests/phase2_architecture.test.ts` (**7 passed**).

### 6.3 Live Running Server HTTP + PGlite Security Probe (`http://127.0.0.1:5000`)
Executed directly against the live compiled Phase 3 daemon backed by persistent PostgreSQL (`PGlite` on port `5432`) and real `bcryptjs` + JWT verification:
1. **Unauthenticated access:** 6/6 endpoints (`/api/auth/me`, `/api/v1/student/dashboard`, `/api/v1/instructor/courses`, `/api/v1/admin/users`, `/api/v1/admin/reports/enrollments`, `/api/v1/ai/conversations`) returned `401`.
2. **Cross-student isolation:** Student Sam attempting to read Student Alex's seeded AI conversation returned `403`.
3. **Cross-trainer isolation & student portal least privilege:** Trainer Elena attempting `PUT` on Trainer Marcus's course returned `403`; Trainer Marcus calling `GET /api/v1/student/dashboard` returned `403`.
4. **Student privilege escalation:** Student Alex blocked (`403`) on `GET /api/v1/admin/users` and `POST /api/v1/courses`.
5. **Unauthorized grading:** Student Alex blocked (`403`) on `PATCH /api/v1/attempts/:id/grade`.
6. **Live role demotion:** Admin demoted a freshly created `INSTRUCTOR` probe user to `STUDENT`; the probe user's pre-demotion JWT was immediately rejected (`403`) on `GET /api/v1/instructor/courses`.
7. **Live account suspension:** Admin set the probe user's status to `SUSPENDED`; both its existing JWT (`GET /api/auth/me`) and new login attempts (`POST /api/auth/login`) were immediately rejected with `403 ACCOUNT_DISABLED`.
8. **Cookie CSRF & CORS enforcement + logout revocation:** Cookie mutations with untrusted `Origin` returned `403 CORS_ORIGIN_BLOCKED`; `Sec-Fetch-Site: cross-site` returned `403 CSRF_ORIGIN_MISMATCH`; `POST /api/auth/logout` revoked the active token so the next `/api/auth/me` returned `401 TOKEN_REVOKED`; `GET /api/v1/admin/audit-logs` verified persisted audit records.

---

## 7. Honest Remaining Limitations & Operational Notes

1. **In-Memory Rate Limiter Store:** `express-rate-limit` instances in `backend/src/middlewares/rateLimiter.ts` use per-process memory stores, which protect the single-node Windows host deployment effectively but would require a shared Redis store before scaling horizontally across multiple backend processes.
2. **Pre-existing Skipped Test:** `backend/tests/ai.test.ts` contains `1` pre-existing skipped test (`418 passed | 1 skipped` total backend tests).
3. **Demo Password Fallback Scope:** The `DevDemoPassword123!` fallback shortcut in `authController.ts` remains enabled only under `NODE_ENV === 'test'` or when explicitly opted in via `ALLOW_DEMO_LOGIN_SHORTCUT=true` outside test mode.
4. **Cookie CSRF Headerless Requests:** `csrfOriginProtection` blocks cross-origin/cross-site browser requests carrying `Origin`, `Referer`, or `Sec-Fetch-Site: cross-site` without breaking non-browser clients (curl/test runners) that omit `Origin`/`Referer`; browser cross-site cookie posts remain doubly protected by `SameSite=Lax` and CORS.
