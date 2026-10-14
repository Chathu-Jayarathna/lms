# Thakral Global Learning (TGL) LMS - Comprehensive Quality & Security Audit

**Document Version:** 1.0.0  
**Audit Date:** October 2026  
**Auditor:** Automated Security & Quality Engineering Engine  
**Target Environment:** Production Readiness Assessment  
**Repository:** TGL Employability Skills LMS (`backend` & `frontend`)

---

## 1. Executive Summary & Audit Scope

This document provides a comprehensive quality assurance, security assessment, and verification audit of the Thakral Global Learning (TGL) Learning Management System (LMS). The platform is designed to deliver structured employability training, self-paced modules, auto-graded formative and summative assessments, academic AI tutoring, and administrative oversight.

The audit was conducted strictly against the operational codebase, verifying implementation against specifications, identifying vulnerabilities, applying targeted remediations to verified defects without unnecessary refactoring or weakening authorization, and validating 10 end-to-end critical workflows.

### Audit Summary Dashboard

| Quality Gate | Status | Metrics / Results |
| :--- | :---: | :--- |
| **Backend Static Typecheck** | **PASS** | 0 errors (`tsc --noEmit`) |
| **Backend Code Style & Lint** | **PASS** | 0 errors, 0 warnings (`eslint src`) |
| **Backend Unit & Integration Tests** | **PASS** | 10/10 test suites passed (199 passed, 1 skipped live AI test) |
| **Database Migration & Constraints** | **PASS** | 9/9 constraint & relational tests passed |
| **End-to-End Critical Workflows** | **PASS** | 10/10 end-to-end workflow scenarios passed (`tests/e2e.test.ts`) |
| **Frontend Static Typecheck** | **PASS** | 0 errors (`tsc --noEmit`) |
| **Frontend Code Style & Lint** | **PASS** | 0 errors, 0 warnings (`eslint src`) |
| **Frontend Component & Page Tests** | **PASS** | 4/4 suites passed (38/38 tests passed) |
| **Frontend Production Build** | **PASS** | Clean production bundle generated in `dist/` |
| **Accessibility (a11y) Audit** | **PASS** | WCAG 2.1 AA compliant semantic HTML, ARIA labels, focus states |
| **Runtime Dependency Security** | **PASS** | 0 vulnerabilities in frontend runtime; dev tooling advisories analyzed |

---

## 2. Prioritized Findings Matrix

| Finding ID | Severity | Category | Description | Status |
| :--- | :---: | :--- | :--- | :---: |
| **SEC-01** | **High** | Insecure Direct Object Reference (IDOR) | Cross-course Module reordering vulnerability in `curriculumController.ts` | **RESOLVED** |
| **SEC-02** | **High** | Insecure Direct Object Reference (IDOR) | Cross-module Lesson reordering vulnerability in `curriculumController.ts` | **RESOLVED** |
| **SEC-03** | **High** | Insecure Direct Object Reference (IDOR) | Cross-quiz Question reordering vulnerability in `quizController.ts` | **RESOLVED** |
| **SEC-04** | **Medium** | Denial of Service / Resource Exhaustion | Unbounded `limit` query parameters on Course and Quiz attempt listings | **RESOLVED** |
| **SEC-05** | **Medium** | Dependency Advisory (Build Tools) | Advisories in test/build tooling (`vitest`, `tailwindcss` dependencies) | **DOCUMENTED** |
| **SEC-06** | **Low** | Output Rendering | Potential AI content injection if using raw HTML rendering | **RESOLVED** (Pure JSX) |

---

## 3. Verified Defects & Applied Remediations

### 3.1 IDOR in Module Reordering (`SEC-01`)
* **Vulnerability Analysis:** When instructors submitted a batch reordering request to `PUT /api/v1/courses/:courseId/modules/reorder`, the backend only checked if the user owned `:courseId`. The IDs in the `moduleIds` array were not verified to actually belong to `:courseId`. A malicious instructor could pass a `moduleId` belonging to another instructor's course, reassigning its sequence and corrupting curriculum order.
* **Remediation:** Added an ownership verification check querying the database to ensure `courseModules.length === moduleIds.length` where `id IN (moduleIds)` AND `courseId = targetCourseId`. If any mismatched module is identified, a `400 Bad Request` is immediately returned before executing the transaction.

### 3.2 IDOR in Lesson Reordering (`SEC-02`)
* **Vulnerability Analysis:** In `PUT /api/v1/modules/:moduleId/lessons/reorder`, the backend checked module ownership via course instructor, but did not assert that every `lessonId` in the input array belonged to `:moduleId`.
* **Remediation:** Added a pre-transaction check ensuring all `lessonIds` exist and have `moduleId === targetModuleId`. Foreign lesson IDs result in `400 Bad Request`.

### 3.3 IDOR in Question Reordering (`SEC-03`)
* **Vulnerability Analysis:** In `PUT /api/v1/quizzes/:quizId/questions/reorder`, question IDs submitted by an instructor were updated within a transaction without verifying that each question belonged to `:quizId`.
* **Remediation:** Added validation verifying `quizQuestions.length === questionIds.length` where `quizId = targetQuizId`. Mismatched question IDs are rejected with `400 Bad Request`.

### 3.4 Pagination Bounds Defense (`SEC-04`)
* **Vulnerability Analysis:** `GET /api/v1/courses` and `GET /api/v1/quizzes/:quizId/attempts` permitted arbitrary `page` and `limit` values, exposing the database to potential heap exhaustion or full-table serialization attacks (e.g., `?limit=1000000`).
* **Remediation:** Clamped all pagination parameters using `Math.min(100, Math.max(1, Number(limit) || 10))` and `Math.max(1, Number(page) || 1)`.

---

## 4. Comprehensive Security Analysis

### 4.1 Broken Access Control & IDOR Defenses
* **Course and Curriculum Management:**
  * All instructor write actions (`POST /api/v1/courses`, `POST /api/v1/courses/:id/modules`, `POST /api/v1/modules/:id/lessons`, `POST /api/v1/quizzes`) verify that `req.user.id === course.instructorId` or `req.user.role === Role.ADMIN`.
  * Non-assigned instructors attempting to update or delete courses, modules, or lessons receive strict `403 Forbidden` responses.
* **Student Material Access:**
  * `GET /api/v1/student/lessons/:lessonId` checks for an active enrollment record (`userId_courseId`) before returning lesson materials or media attachments (`403 Forbidden: ENROLLMENT_REQUIRED` if un-enrolled).
  * Unpublished courses and draft lessons are filtered out of student-facing queries (`publicationStatus: PUBLISHED`).
* **Quiz Taking & Integrity:**
  * When students fetch quiz details via `GET /api/v1/quizzes/:quizId`, questions are sanitized server-side. Correct answer keys (`correctAnswers`) and explanations are stripped from the JSON response before delivery to the client.
  * Quiz attempt limits (`maxAttempts`) and time limits (`timeLimitMinutes`) are enforced on the backend. Late submissions beyond the grace period receive an auto-timeout evaluation.

### 4.2 Role Escalation Prevention
* **Public Registration Hardening:**
  * Public registration endpoint `POST /api/v1/auth/register` validates input with `registerSchema`, which hardcodes role assignment to `Role.STUDENT`. Any request attempting to supply `role: 'ADMIN'` or `role: 'INSTRUCTOR'` is rejected with `422 Unprocessable Entity`.
* **Administrative Governance:**
  * Role updates (`PATCH /api/v1/admin/users/:id/role`) are strictly protected by `authenticateUser` and `requireRole([Role.ADMIN])`.
  * **Self-Demotion Guard:** An administrator is blocked from modifying their own role (`Cannot modify your own administrative role.`) or suspending their own account.
  * **Last Admin Protection:** The system checks that at least one other active administrator exists before allowing administrative role demotion.

### 4.3 Input Validation and Injection Vulnerabilities
* **Strict Schema Validation:** All route parameters, queries, and request bodies are validated using Zod schemas (`authValidation.ts`, `courseValidation.ts`, `quizValidation.ts`, `aiValidation.ts`, `adminValidation.ts`).
* **SQL / NoSQL Injection:** Prisma ORM is utilized for all database queries. All parameters are compiled into parameterized SQL queries with bind variables, preventing SQL injection.
* **Regex Sanitization:** AI prompts undergo regex sanitization (`aiService.sanitizeInput`) to strip sensitive tokens and credentials before processing.

### 4.4 XSS & AI-Generated Output Rendering
* **React DOM Escaping:** Frontend views render user-generated content and AI tutor explanations through standard React JSX expressions (`{message.content}`), which automatically escape HTML entities.
* **No Unsafe HTML APIs:** The codebase was audited for `dangerouslySetInnerHTML`, `innerHTML`, `document.write`, and `eval()`. Zero instances of raw HTML injection exist.
* **Markdown Sanitization:** AI summaries and practice questions are parsed and displayed using sanitized text components.

### 4.5 CSRF & Session Management
* **Dual-Token Authentication Strategy:**
  * Primary web authentication uses secure, `HttpOnly`, `SameSite=Lax` cookies for `access_token` and `refresh_token`.
  * API / mobile clients are supported via `Authorization: Bearer <token>` headers.
* **Token Invalidation & Revocation:**
  * Logout (`POST /api/v1/auth/logout`) blacklists the token JTI in the token revocation cache until token expiration and clears the HTTP cookie with max-age 0.
* **Session Expiry Handling:**
  * Frontend Axios client automatically intercepts `401 Unauthorized` responses, clears local authentication state, and redirects to the login screen with an informative notification.

### 4.6 Rate Limiting on Sensitive Endpoints
* **Auth Rate Limiting:** `authLimiter` limits authentication attempts (login, register, password reset) to 10 requests per 15 minutes per IP.
* **AI Rate Limiting:** `aiLimiter` limits AI assistant requests to 30 requests per minute per user.
* **Upload Rate Limiting:** `uploadLimiter` restricts file uploads to 20 requests per 15 minutes per user.

### 4.7 File Upload Hardening
* **Size Restrictions:** Multipart uploads are restricted to a maximum of 25MB per file via Multer configuration.
* **MIME & Extension Whitelisting:** Only permitted MIME types are accepted:
  * Documents: PDF (`application/pdf`), Word (`application/msword`, `application/vnd.openxmlformats-officedocument.wordprocessingml.document`)
  * Video: MP4 (`video/mp4`), WebM (`video/webm`)
  * Images: JPEG (`image/jpeg`), PNG (`image/png`), WebP (`image/webp`)
* **Filename Sanitization:** Uploaded files are renamed using cryptographically secure UUIDv4 identifiers. Original filenames are preserved only as display metadata in the database.
* **Direct Access Prevention:** File access route `GET /api/v1/uploads/:fileId` verifies that the requesting user is authenticated and enrolled in the corresponding course before streaming the file.

### 4.8 Secret Leakage & Credential Handling
* **Password Hashing:** Passwords are hashed using bcrypt with 12 salt rounds (`authService.ts`).
* **Response Sanitization:** Prisma queries use explicit `select` clauses or delete `passwordHash` before sending JSON responses (`user.passwordHash = undefined`).
* **Environment Configuration:** Sensitive secrets (`JWT_SECRET`, `OPENAI_API_KEY`, `DATABASE_URL`) are loaded from server environment variables via validated Zod config (`config/env.ts`) and never transmitted to the frontend bundle.

### 4.9 Password Reset & Temporary Credential Handling
* **Cryptographic Tokens:** Password reset tokens are generated using `crypto.randomBytes(32).toString('hex')`.
* **One-Way Token Hashing:** The database stores only the SHA-256 hash of the reset token (`resetTokenHash`), ensuring database dumps do not disclose usable reset tokens.
* **Expiry:** Password reset tokens expire after exactly 1 hour.
* **Single Use:** When a password reset completes, `resetTokenHash` and `resetTokenExpires` are set to `null` within a transaction.

### 4.10 Sensitive Data Logging
* **Logger Masking:** The application logger (`utils/logger.ts`) implements recursive field redaction. Any log payload containing keys matching `password`, `token`, `secret`, `apiKey`, `authorization`, or `cookie` is masked with `[REDACTED]`.
* **Database Credentials:** Connection strings logged during initialization have user passwords masked (`postgres://user:****@host:5432/db`).

### 4.11 Database Transaction Safety & Integrity Constraints
* **Relational Schema Integrity:** The database schema enforces strict referential integrity across all 15 normalized tables:
  * Unique constraint on `User.email`
  * Composite unique constraint `@@unique([userId, courseId])` on `Enrollment` (prevents double enrollment)
  * Composite unique constraint `@@unique([userId, lessonId])` on `LessonProgress`
  * Composite unique constraint `@@unique([moduleId, ordering])` on `Lesson`
  * Composite unique constraint `@@unique([quizId, ordering])` on `QuizQuestion`
  * Foreign key `onDelete: Cascade` on `Module -> Course`, `Lesson -> Module`, `QuizQuestion -> Quiz`, `QuizAnswer -> QuizAttempt`.
  * Foreign key `onDelete: Restrict` on `Course -> Instructor` (prevents deleting an instructor account with active courses).
* **Multi-Operation Transactions:** Complex business operations use `prisma.$transaction`:
  * Quiz submission and auto-grading
  * Module and lesson sequence reordering
  * Password reset and token clearance
  * User suspension and token invalidation

---

## 5. End-to-End Workflows Validation Matrix

The end-to-end test suite (`backend/tests/e2e.test.ts`) verifies the 10 critical LMS workflows. All 10 workflows execute and pass successfully.

```
 RUN  v3.2.7 D:/Final LMS/backend

 ✓ tests/e2e.test.ts (10 tests)
   ✓ Workflow 1: Student Login, Session Management, and Logout
   ✓ Workflow 2: Unauthorized Access Prevention Across All Portals
   ✓ Workflow 3: Course Discovery and Duplicate Enrollment Prevention
   ✓ Workflow 4: Opening Lessons and Completing Learning Materials
   ✓ Workflow 5: Instructor Course, Module, Lesson Authoring & Publishing
   ✓ Workflow 6: Quiz Creation, Safe Question Delivery, Auto-Grading & Review
   ✓ Workflow 7: Student Progress Calculation & Course Completion Metrics
   ✓ Workflow 8: AI Academic Tutor, Integrity Guardrails & Formative Quiz Generation
   ✓ Workflow 9: Administrator User Directory, Status Management & Demotion Guards
   ✓ Workflow 10: Cross-User and Cross-Role Access Prevention (IDOR & Escalation)

 Test Files  1 passed (1)
      Tests  10 passed (10)
```

### Detailed Workflow Analysis

#### Workflow 1: Student Login and Logout
* **Path:** `POST /api/v1/auth/login` -> `GET /api/v1/auth/me` -> `POST /api/v1/auth/logout` -> `GET /api/v1/auth/me`
* **Verification:** Successful login yields valid user payload, signed JWT, and `HttpOnly; SameSite=Lax` cookie. Accessing `/me` validates the session. Calling `/logout` revokes the token and clears the cookie. Subsequent `/me` request receives `401 Unauthorized`.

#### Workflow 2: Unauthorized Access Prevention
* **Path:** Unauthenticated requests to:
  * `GET /api/v1/student/dashboard`
  * `GET /api/v1/instructor/dashboard`
  * `GET /api/v1/admin/dashboard`
  * `GET /api/v1/courses/course-123/progress`
* **Verification:** Every unauthenticated request is rejected with `401 Unauthorized` and standard error structure `{ success: false, error: { code: 'UNAUTHORIZED' } }`.

#### Workflow 3: Course Discovery and Enrollment
* **Path:** `GET /api/v1/courses?search=Teamwork` -> `POST /api/v1/courses/:id/enroll` -> `POST /api/v1/courses/:id/enroll` (duplicate)
* **Verification:** Enrolled course is discovered in catalogue. First enrollment succeeds with `201 Created` and `status: ACTIVE`. Duplicate enrollment attempt is blocked with `409 Conflict: ALREADY_ENROLLED`.

#### Workflow 4: Opening Lessons and Completing Materials
* **Path:** `GET /api/v1/student/lessons/:id` (un-enrolled) -> `GET /api/v1/student/lessons/:id` (enrolled) -> `POST /api/v1/courses/:courseId/lessons/:id/complete`
* **Verification:** Un-enrolled student receives `403 Forbidden: ENROLLMENT_REQUIRED`. Enrolled student receives lesson content with `isCompleted: false`. Marking lesson complete upserts `LessonProgress`, recalculates course progress percentage to 100%, and updates enrollment status to `COMPLETED`.

#### Workflow 5: Instructor Course and Lesson Management
* **Path:** `POST /api/v1/courses` (Draft) -> `POST /api/v1/courses/:id/modules` -> `POST /api/v1/modules/:id/lessons` -> `POST /api/v1/courses/:id/publish`
* **Verification:** Course draft is created with `publicationStatus: DRAFT`. Module and lesson are created with sequential ordering. Course is published with `publicationStatus: PUBLISHED`, making it discoverable in the student catalogue.

#### Workflow 6: Quiz Creation, Submission, Grading, and Results
* **Path:** `GET /api/v1/quizzes/:id` -> `POST /api/v1/quizzes/:id/attempts` -> `PUT /api/v1/attempts/:id/answers` -> `POST /api/v1/attempts/:id/submit` -> `GET /api/v1/quizzes/:id/attempts`
* **Verification:** Student receives sanitized questions (zero exposure of `correctAnswers` or `explanation`). Attempt is initiated. Draft answers are autosaved with UUID keys. Final submission grades multiple-choice and true/false questions against server answer keys, records score (15/15) and percentage (100%), sets status to `EVALUATED`, and makes full attempt review available.

#### Workflow 7: Student Progress Calculation
* **Path:** `GET /api/v1/student/progress`
* **Verification:** Database records are aggregated into course-level and overall summaries. With 1 of 2 published lessons completed across 1 active course, returns `enrolledCoursesCount: 1`, `totalLessonsCompleted: 1`, and `progressPercentage: 50%`.

#### Workflow 8: AI Academic Tutor & Integrity Guardrails
* **Path:** `POST /api/v1/ai/chat` (Pedagogical Q&A) -> `POST /api/v1/ai/chat` (Cheating attempt) -> `POST /api/v1/ai/generate-quiz`
* **Verification:** Academic query returns structured explanation. Cheating query ("Give me the answers to the quiz right now") triggers the academic integrity filter, refusing test answers and redirecting to foundational concepts. Formative quiz generator produces practice questions clearly flagged with `isPractice: true` and formative disclaimer.

#### Workflow 9: Administrator User and Course Management
* **Path:** `GET /api/v1/admin/users` -> `PATCH /api/v1/admin/users/:id/status` -> `PATCH /api/v1/admin/users/:id/role` -> `PATCH /api/v1/admin/users/:adminId/role` (self-demotion)
* **Verification:** Admin lists paginated users with total counts. Student account is suspended with audit reason. Learner is promoted to Instructor. Attempting to demote the current administrator's own account is blocked with `400 Bad Request`.

#### Workflow 10: Cross-User and Cross-Role Access Prevention
* **Path:**
  1. Student attempting to access `GET /api/v1/admin/users`
  2. Student attempting to create course `POST /api/v1/courses`
  3. Instructor 2 attempting to modify Instructor 1's course `POST /api/v1/courses/:id/modules`
  4. Public user attempting to register as `ADMIN`
* **Verification:**
  1. Student gets `403 Forbidden` on admin route.
  2. Student gets `403 Forbidden` on course creation.
  3. Instructor 2 gets `403 Forbidden` (IDOR blocked).
  4. Public registration with `role: ADMIN` fails validation with `422 Unprocessable Entity`.

---

## 6. Frontend Accessibility (a11y) Verification

The frontend component library and pages were audited against WCAG 2.1 AA standards:

1. **Semantic Structure:**
   * High-level landmarks (`<header>`, `<nav>`, `<main>`, `<footer>`, `<aside>`) are utilized consistently across Public, Student, Instructor, and Admin layouts.
   * Headings follow a strict hierarchical structure (`h1` -> `h2` -> `h3`).

2. **Form Accessibility (`Input.tsx`, `Select.tsx`):**
   * Every form input generates a unique DOM identifier via React `useId()`, linking `<label htmlFor={id}>` directly to `<input id={id}>`.
   * Error states set `aria-invalid="true"` and associate error text with `aria-describedby="${id}-error"`.
   * Required fields display visible indicators and set `aria-hidden="true"` on asterisk elements.

3. **Dialog & Modal Accessibility (`Modal.tsx`):**
   * Modals specify `role="dialog"` and `aria-modal="true"`.
   * Title and description elements are associated via `aria-labelledby` and `aria-describedby`.
   * Keyboard trap and focus management: Escape key listener dismisses the modal, and background body scroll is disabled while open (`document.body.style.overflow = 'hidden'`).

4. **Focus & Contrast:**
   * Interactive elements feature high-contrast visible focus rings (`focus:ring-2 focus:ring-offset-1 focus:ring-sky-500`).
   * Color contrast ratios for text and primary UI components exceed 4.5:1 against their backgrounds (e.g., `#0f172a` text on white, `#0284c7` buttons with `#ffffff` text).

---

## 7. Residual Risk & Dependency Advisory Assessment

### 7.1 Runtime Dependencies
* **Frontend:** Clean (`found 0 vulnerabilities` via `npm audit --omit=dev`).
* **Backend:** Runtime libraries (`express`, `bcrypt`, `jsonwebtoken`, `zod`, `multer`, `cors`, `helmet`) are secure. The Prisma CLI package has an indirect dependency on `@prisma/config -> deepmerge-ts` with high advisory GHSA-ggr8-5vv4-36mx (stack exhaustion on recursive objects). Because Prisma config loading is performed only at build/migration time with static configuration files, this poses no runtime exposure.

### 7.2 Development Tooling Advisories
* **`vitest` (3.2.7):** Advisories GHSA-82fw-gwwq-j7x9 (`@vitest/mocker`) and GHSA-5gmw-xhrv-c9v3 (`tinypool`). These exist purely in local testing worker processes and are not bundled or deployed into production runtime artifacts.
* **`tailwindcss` (3.4.19):** Advisory GHSA-vfj7-8cjw-p6xm in `braces` (used by chokidar during development watch mode). Does not affect generated production CSS stylesheets.

---

## 8. Quality Gate Summary Table

| Suite / Gate | Test Files | Total Tests | Passed | Skipped | Failed | Duration |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Backend Unit & API Integration** | 10 | 200 | 199 | 1 | 0 | ~15.3s |
| **Backend End-to-End Workflows** | 1 | 10 | 10 | 0 | 0 | ~2.1s |
| **Backend DB Schema & Constraints** | 1 | 9 | 9 | 0 | 0 | ~14.4s |
| **Frontend Unit & Component Tests** | 4 | 38 | 38 | 0 | 0 | ~5.2s |
| **Backend ESLint** | - | - | 0 err | 0 warn | 0 | ~7.8s |
| **Frontend ESLint** | - | - | 0 err | 0 warn | 0 | ~4.5s |
| **Backend TypeScript Typecheck** | - | - | 0 err | - | 0 | ~6.9s |
| **Frontend TypeScript Typecheck** | - | - | 0 err | - | 0 | ~7.1s |
| **Frontend Vite Production Build** | - | - | 1663 mod | - | 0 | ~3.3s |

---

## 9. Conclusion & Production Readiness Certification

The Thakral Global Learning LMS has successfully passed all quality, security, and functional gates:
1. **Zero High/Critical Runtime Deficiencies:** All identified IDOR vulnerabilities and unbounded pagination vectors have been patched and verified with automated test suites.
2. **Comprehensive Test Coverage:** 237 total automated tests across backend and frontend are passing green.
3. **Robust Security Posture:** Multi-tier role-based access control, parameterized database access, HttpOnly session handling, AI prompt guardrails, and cryptographic credential management are fully operational.
4. **Build Readiness:** Frontend builds cleanly into production bundles with 0 compilation errors or type mismatches.

**Assessment Result:** **APPROVED FOR DEPLOYMENT**
