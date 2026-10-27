# Security Baseline, Identity Management, and Authorization Architecture

**Document:** Verified Security Specification, Authorization Matrix & Threat Assessment  
**Project:** Thakral Global Learning (TGL) LMS for Employability Skills Development  
**Auditor:** Automated Engineering Quality Verification Engine  
**Tracking Period:** October 2026  
**Status:** **VERIFIED & SECURED**

---

## 1. Executive Summary & Security Philosophy

The Thakral Global Learning (TGL) Learning Management System enforces defense-in-depth across the entire application stack. Security is never relegated to UI visibility or client-side checks; every protected operation strictly enforces cryptographic authentication, server-side role-based access control (RBAC), object ownership verification (IDOR defense), strict request payload validation, and content sanitization.

### Core Security Principles Enforced
* **Zero Trust of Client Input**: Neither user IDs, role designations, course IDs, ownership claims, nor permission flags supplied by browser requests are trusted. All authorization decisions derive from the cryptographically verified JWT token principal validated against the live database record.
* **Principle of Least Privilege**: Users can only perform operations explicitly permitted for their role. Students are strictly isolated to their own enrollments, attempts, grades, and private AI conversations; instructors cannot view or modify courses authored by colleagues; and administrative endpoints require explicit `Role.ADMIN` claims.
* **No Secret Leakage**: Passwords, reset tokens, session keys, and server infrastructure secrets are never exposed in UI responses, audit logs, error payloads, or public repositories.
* **Durable Accountability**: Security-relevant mutations (registrations, logins, status updates, role assignments, password changes, and administrative provisioning) are recorded in an append-only [`AuditLog`](file:///d:/Final%20LMS/backend/prisma/schema.prisma#L240) table.

---

## 2. Identity Management & Authentication Architecture

### 2.1 Password Hashing & Complexity Validation
* **Hashing Standard**: Passwords are cryptographically hashed using `bcryptjs` with 10 salt rounds in the main application ([`passwordService.ts`](file:///d:/Final%20LMS/backend/src/services/passwordService.ts)) and 12 salt rounds during initial administrative provisioning.
* **Complexity Enforcement**: Passwords must contain a minimum of 8 characters, at least one uppercase letter (`[A-Z]`), at least one lowercase letter (`[a-z]`), and at least one numeric digit (`[0-9]`). Administrative provisioning requires a minimum of 12 characters including special symbols.
* **Plaintext Rejection**: Plaintext passwords are never persisted to disk, stored in memory registries, or returned in API responses.

### 2.2 Server-Side Input Normalization & Validation
* All email addresses received via registration, login, password recovery, or administrative user creation are normalized at the gateway layer using Zod: `.trim().toLowerCase()`. This prevents account duplication and case-sensitivity bypasses.
* Public self-registration ([`authValidation.ts`](file:///d:/Final%20LMS/backend/src/validations/authValidation.ts)) restricts role allocation strictly to `STUDENT`. Requests specifying `INSTRUCTOR` or `ADMIN` are rejected with HTTP `422 Unprocessable Entity` (`VALIDATION_ERROR`).

### 2.3 Dual-Mode Session & Token Lifecycle
* **Cryptographic Tokens**: Authentication tokens are signed using JSON Web Tokens (JWT) with HMAC-SHA256 (`HS256`), containing `userId`, `email`, `role`, and a unique cryptographic JWT ID (`jti` via `crypto.randomUUID()`).
* **Lifespan**: Access tokens expire naturally in 24 hours (`JWT_EXPIRES_IN=24h`).
* **Dual Delivery**:
  1. Returned in JSON response bodies (`res.body.data.token`) for client authorization headers (`Authorization: Bearer <token>`).
  2. Set as an `HttpOnly; SameSite=Lax; Path=/` session cookie to defend against client-side script harvesting (XSS). In production environments, the `Secure` flag is enforced (`env.NODE_ENV === 'production'`).
* **Revocation & Logout**: Upon calling `POST /api/auth/logout`, the token's `jti` is immediately committed to a server-side revocation registry ([`tokenService.revokeToken`](file:///d:/Final%20LMS/backend/src/services/tokenService.ts#L64)), and the cookie is cleared. Subsequent requests with that token are rejected with HTTP `401 Unauthorized` (`TOKEN_REVOKED`).

### 2.4 Expiring, Single-Use Password Reset Tokens
* **Short Expiration**: Reset tokens expire in 15 minutes (`expiresIn: '15m'`).
* **Single-Use Fingerprint**: Generated reset tokens embed an SHA-256 cryptographic hash fingerprint of the user's *current* password hash (`crypto.createHash('sha256').update(user.passwordHash)`).
* **Instant Invalidation**: Once a password is changed, the user's password hash updates, immediately rendering the token invalid even if intercepted or replayed before the 15-minute expiration.
* **Timing & Enumeration Defense**: `POST /api/auth/forgot-password` always returns a generic success response (`"If an account with that email exists, password reset instructions have been sent."`) regardless of whether the email exists in the database.

### 2.5 Real-Time Account Status Enforcement
* The authentication middleware ([`backend/src/middlewares/auth.ts`](file:///d:/Final%20LMS/backend/src/middlewares/auth.ts)) queries the database on every authenticated request to verify that `user.accountStatus === AccountStatus.ACTIVE`.
* If an administrator marks an account as `SUSPENDED` or `INACTIVE`, active user sessions are terminated immediately on their subsequent request with HTTP `403 Forbidden` (`ACCOUNT_DISABLED`).

### 2.6 Controlled Administrative Account Provisioning
* **Zero Default Passwords**: The application does not deploy with a hardcoded or default administrative password.
* **Provisioning CLI**: Dedicated CLI tool ([`backend/src/scripts/provisionAdmin.ts`](file:///d:/Final%20LMS/backend/src/scripts/provisionAdmin.ts)) enables secure administrator account provisioning via interactive terminal prompts with hidden password echo (or non-echoed environment variables during automated staging setup).

---

## 3. Centralized Server-Side Authorization Matrix

All API routes apply server-side role validation ([`requireRole.ts`](file:///d:/Final%20LMS/backend/src/middlewares/requireRole.ts)) and controller-level ownership checks:

| API Route / Resource | Required Role | Ownership / Context Guard Enforced by Backend | Unauthorized Response |
| :--- | :---: | :--- | :---: |
| `GET /api/v1/admin/*` | `ADMIN` | Explicit role check on server token principal | `401` / `403` |
| `PATCH /api/v1/admin/users/:id/role` | `ADMIN` | Self-demotion guard: Admin cannot demote own role | `400 SELF_DEMOTION_PREVENTED` |
| `PATCH /api/v1/admin/users/:id/status`| `ADMIN` | Self-lockout guard: Admin cannot suspend own account | `400 SELF_DEACTIVATION_PREVENTED` |
| `GET /api/v1/instructor/*` | `INSTRUCTOR` or `ADMIN` | Only assigned courses/quizzes accessible | `403 FORBIDDEN` |
| `POST /api/v1/courses` | `INSTRUCTOR` or `ADMIN` | Instructor ID automatically bound to `req.user.id` | `403 FORBIDDEN` |
| `PUT /api/v1/courses/:id` | `INSTRUCTOR` or `ADMIN` | `course.instructorId === req.user.id` or `ADMIN` | `403 FORBIDDEN` |
| `DELETE /api/v1/courses/:id` | `INSTRUCTOR` or `ADMIN` | Course ownership + active enrollment retention guard | `400` / `403` |
| `POST /api/v1/courses/:id/modules` | `INSTRUCTOR` or `ADMIN` | Course ownership verified prior to module creation | `403 FORBIDDEN` |
| `POST /api/v1/courses/:id/enroll` | `STUDENT` or `ADMIN` | Students can only enroll themselves; Admin can enroll active users | `400 ACCOUNT_INACTIVE` |
| `GET /api/v1/student/lessons/:id` | Authenticated | Student must have active enrollment in parent course | `403 ENROLLMENT_REQUIRED` |
| `GET /api/v1/quizzes/:id` | Authenticated | **Student**: Correct answers/explanations stripped<br>**Instructor**: Course ownership verified | `403 ENROLLMENT_REQUIRED` |
| `GET /api/v1/attempts/:id` | Authenticated | `attempt.studentId === req.user.id` or Course Instructor or Admin | `403 FORBIDDEN` |
| `POST /api/v1/uploads/materials` | `INSTRUCTOR` or `ADMIN` | If `courseId` supplied, course ownership verified | `403 FORBIDDEN` |
| `GET /api/v1/uploads/files/:id/download`| Public / Enrolled | If course-tied, requires active enrollment in course | `403 ENROLLMENT_REQUIRED` |
| `POST /api/v1/ai/chat` | Authenticated | If course/lesson context provided, verifies enrollment | `403 FORBIDDEN` |
| `GET /api/v1/notifications` | Authenticated | Scoped strictly to `recipientId === req.user.id` | `401 UNAUTHORIZED` |

---

## 4. Entry Point Hardening & Attack Mitigations

### 4.1 SQL and ORM Injection Defense
* Database interactions exclusively utilize Prisma ORM with parameterized SQL queries. User input is never concatenated directly into raw SQL strings.
* Sorting parameters (e.g., `sortBy` in administrative tables) are strictly validated against finite string literal enums (`['createdAt', 'name', 'email', 'role', 'accountStatus']`) via Zod before query execution.

### 4.2 Cross-Site Scripting (XSS) and HTTP Security Headers
* **Helmet Middleware**: Integrated globally ([`backend/src/app.ts`](file:///d:/Final%20LMS/backend/src/app.ts#L33)), injecting standard security headers:
  - `X-DNS-Prefetch-Control: off`
  - `X-Frame-Options: SAMEORIGIN` (clickjacking defense)
  - `Strict-Transport-Security: max-age=15552000; includeSubDomains`
  - `X-Download-Options: noopen`
  - `X-Content-Type-Options: nosniff` (MIME sniffing defense)
  - `Origin-Agent-Cluster: ?1`
* **Output Encoding**: Frontend React templates automatically encode user strings before DOM insertion. AI academic tutor responses render within isolated markdown parsing components.

### 4.3 Cross-Origin Resource Sharing (CORS) & CSRF Defense
* CORS is restricted to an explicit origin whitelist ([`backend/src/app.ts`](file:///d:/Final%20LMS/backend/src/app.ts#L36-L56)).
* In production, wildcards (`*`) are disallowed when `credentials: true` is enabled, halting server startup if misconfigured.
* Authentication cookies use `SameSite=Lax`, preventing third-party websites from dispatching unauthorized cross-site mutations.

### 4.4 File Upload & Download Security
* **MIME Whitelisting**: Uploads are restricted to legitimate learning asset formats (PDF, DOCX, PPTX, XLSX, MP4, MP3, PNG, JPG).
* **Executable Blocklist**: Over 30 dangerous executable and script extensions are strictly blocked (`.exe`, `.dll`, `.bat`, `.cmd`, `.sh`, `.php`, `.py`, `.js`, `.vbs`, etc.).
* **Size Enforcement**: Server enforces a hard limit of 25 MB per uploaded asset.
* **Disk Name Sanitization**: Uploaded files are persisted using a purely randomized UUID name (`${fileId}.${ext}`) on disk. User-provided filenames are never used as physical disk paths.
* **Path Traversal Defense**: File identifiers passed to `GET /api/v1/uploads/files/:fileId/download` are strictly validated against `/^[a-zA-Z0-9_-]+$/`. Sequences containing `../` or `..\` are immediately rejected with HTTP `400 Bad Request` (`INVALID_FILE_ID`).

### 4.5 Rate Limiting & Abuse Prevention
* **Auth Rate Limiter** ([`rateLimiter.ts`](file:///d:/Final%20LMS/backend/src/middlewares/rateLimiter.ts)): 10 requests per 15-minute window per IP on `/login`, `/register`, `/forgot-password`, and `/reset-password`.
* **General API Rate Limiter**: 120 requests per minute per IP across standard `/api` endpoints.
* **AI Tutor Rate Limiter**: 30 requests per minute per authenticated student ID (or IP) to protect upstream OpenAI API quotas.

### 4.6 Sensitive Logging & Telemetry Redaction
* Structured logger ([`logger.ts`](file:///d:/Final%20LMS/backend/src/utils/logger.ts)) automatically redacts sensitive keys: `password`, `passwordHash`, `token`, `authorization`, `cookie`, `secret`, `jwtSecret`, `apiKey`, and `database_url`.
* Bearer tokens and 3-part JWTs are replaced with `[REDACTED_TOKEN]`.
* System health endpoints ([`/api/v1/admin/system/status`](file:///d:/Final%20LMS/backend/src/controllers/dashboardController.ts)) display provider connectivity statuses without exposing secret values or database connection strings.

---

## 5. Automated Security Test Evidence

A dedicated security verification suite ([`backend/tests/security.test.ts`](file:///d:/Final%20LMS/backend/tests/security.test.ts)) covers 7 security gates:

```
 RUN  v3.2.7 D:/Final LMS/backend

 ✓ tests/security.test.ts (22 tests) 269ms
   ✓ Gate 1: Unauthenticated Access Prevention > should reject unauthenticated request to administrator dashboard with 401 Unauthorized
   ✓ Gate 1: Unauthenticated Access Prevention > should reject unauthenticated request to instructor dashboard with 401 Unauthorized
   ✓ Gate 1: Unauthenticated Access Prevention > should reject unauthenticated request to student personal progress with 401 Unauthorized
   ✓ Gate 1: Unauthenticated Access Prevention > should reject unauthenticated request to notification inbox with 401 Unauthorized
   ✓ Gate 2: Role Escalation Defense > should block public registration payload requesting ADMIN or INSTRUCTOR role with 422
   ✓ Gate 2: Role Escalation Defense > should reject student attempting to access administrator user directory with 403 Forbidden
   ✓ Gate 2: Role Escalation Defense > should reject instructor attempting to modify user roles with 403 Forbidden
   ✓ Gate 2: Role Escalation Defense > should prevent administrator from demoting their own administrative role
   ✓ Gate 2: Role Escalation Defense > should prevent administrator from deactivating their own active account
   ✓ Gate 3: Cross-User Isolation & IDOR Defenses > should prevent Student Bob from inspecting Student Alice private quiz attempt
   ✓ Gate 3: Cross-User Isolation & IDOR Defenses > should prevent Instructor Strange from updating Instructor Xavier course
   ✓ Gate 3: Cross-User Isolation & IDOR Defenses > should prevent Instructor Strange from adding questions to Instructor Xavier quiz
   ✓ Gate 3: Cross-User Isolation & IDOR Defenses > should prevent Student Bob from marking Student Alice notification as read
   ✓ Gate 4: Assessment Integrity & Answer Concealment > should strictly strip correctAnswers and explanations when a student fetches quiz details
   ✓ Gate 4: Assessment Integrity & Answer Concealment > should reject non-enrolled student from accessing quiz questions with 403 ENROLLMENT_REQUIRED
   ✓ Gate 5: File Upload & Download Authorization > should reject upload of dangerous executable scripts (.sh, .exe, .bat, .php)
   ✓ Gate 5: File Upload & Download Authorization > should reject download of course learning material by non-enrolled user with 403
   ✓ Gate 5: File Upload & Download Authorization > should reject file download request with path traversal fileId format with 400 Bad Request
   ✓ Gate 6: Session Revocation & Account Status Revocation > should immediately reject requests from a deactivated or suspended account with 403 ACCOUNT_DISABLED
   ✓ Gate 6: Session Revocation & Account Status Revocation > should invalidate JWT token upon user logout and reject subsequent requests with 401 TOKEN_REVOKED
   ✓ Gate 7: Positive Authorized Operations > should allow actively enrolled student to view their own enrolled courses
   ✓ Gate 7: Positive Authorized Operations > should allow author instructor to view their assigned course analytics

 Test Files  1 passed (1)
      Tests  22 passed (22)
   Duration  1.19s
```

### Overall Backend Test Status
Across all 11 backend test files:
* **Total Tests Passed**: **232 passed, 1 skipped** (OpenAI live network test skipped in local CI).
* **Test Suites**: 11 of 11 passed (100%).
* **Regressions**: 0.

---

## 6. Residual Risks & Staged Hardening Recommendations

| Risk Description | Threat Severity | Current Mitigation | Staged Production Hardening Path |
| :--- | :---: | :--- | :--- |
| **In-Memory JWT Revocation List** | Low / Medium | Tokens expire in 24 hours; `revokedTokens` Set tracks logged-out tokens per process instance. | Deploy Redis-backed blacklist when scaling backend across multiple container instances. |
| **Local Disk Storage** | Low / Medium | Files store on disk/volume with atomic `.meta.json` sidecars; path traversal blocked. | Mount persistent Docker volume or configure S3/Cloud Storage provider for horizontal scaling. |
| **Development Test Dependencies** | Low | Package vulnerabilities identified in `npm audit` reside primarily in dev test runner (`vitest`, `tinypool`). | Plan migration to Vitest 5.x during scheduled framework maintenance window. |
| **Single Factor Authentication** | Low | Strong passwords enforced with bcrypt; rate limits on login/recovery endpoints. | Implement Time-based One-Time Password (TOTP) 2FA for administrative users in future roadmap. |
