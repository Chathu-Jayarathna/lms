# Authentication and Security Report — TGL AI-Powered LMS

**Date:** 2026-12-11  
**Workspace:** `d:\Final LMS`

---

## 1. Security Architecture & Core Controls

- **Password Storage:** `bcryptjs` adaptive hashing (`10` salt rounds) enforced on registration, profile password updates, seeding, and administrative password resets (`passwordService.ts`). Password hashes are never returned in API responses.
- **Session & Token Handling:** JWTs are signed server-side and transmitted via `HttpOnly` cookie and `Authorization: Bearer` header (`tokenStorage.get()` key `tgl_lms_auth_token`). Logout and admin password resets support immediate token revocation tracked against PostgreSQL `RevokedToken`.
- **Security Headers & Rate Limiting:** Helmet headers, strict CORS allowlist (no wildcard fallback when credentials enabled), trust-proxy handling, and endpoint-tiered rate limiters (auth, AI, uploads) remain active without bypasses.

---

## 2. Password Recovery & Zero-Cost Email Transport Resolution

- **Verified Behaviour:** `emailService.ts` does not depend on paid transactional email providers. When `EMAIL_PROVIDER=test` (unit tests), dispatches are captured in memory (`sentTestEmails`). When configured for external SMTP without an active mail transport SDK in `backend/package.json`, `sendEmail` honestly returns `status: 'FAILED'` (verified in `tests/phase1_stabilization.test.ts:341-373`) rather than fabricating an `ACCEPTED` delivery.
- **Reset Flow Repairs:**
  - Corrected email copy in `emailService.ts` from `"1 hour"` to `"15 minutes"` to match actual token TTL.
  - Added `emailDeliveryEnabled` flag to `POST /api/v1/auth/forgot-password` responses and updated `ForgotPasswordPage.tsx` to advise self-hosted users honestly when external email delivery is unconfigured.
  - Added **Administrator Password Reset** (`POST /api/v1/admin/users/:id/reset-password` + `AdminResetPasswordModal` in `UserDirectoryPage` & `UserDetailPage`):
    - Enforces `Role.ADMIN` (returns `403 Forbidden` for `STUDENT` or `INSTRUCTOR` callers — verified in `course_access_repair.test.ts`).
    - Validates optional custom password against full strength rules (`adminResetPasswordSchema`) or generates a cryptographically random 16-character strong password via `crypto.randomInt`.
    - Writes an immutable `ADMIN_PASSWORD_RESET` entry to `AuditLog` without storing the plaintext password in the audit payload.

---

## 3. Role-Based Authorization & Negative Security Testing

All RBAC, isolation, and anti-enumeration boundaries were verified in both automated Vitest integration suites and live Chromium E2E testing:

| Security Control / Test Case | Enforcement Mechanism | Verification Result |
|---|---|---|
| Unauthenticated private course / admin route access | `authenticateUser` + `ProtectedRoute` redirect to `/login`; optional public route returns `404` for unpublished/private courses | **Passed** (`course_access_repair.test.ts`, Chromium Flow 1 & 2) |
| Student -> Admin portal (`/admin/dashboard`) | `ProtectedRoute` + `requireRole(Role.ADMIN)` (`403 Forbidden` on API, `/unauthorized` screen in SPA) | **Passed** (Chromium Flow 2 verified `403 Access Denied`) |
| Instructor -> Admin user directory (`/admin/users`) | `ProtectedRoute` + `requireRole(Role.ADMIN)` (`/unauthorized` in SPA, `403` on `/api/v1/admin/*`) | **Passed** (`course_access_repair.test.ts`, Chromium Flow 3) |
| Unassigned Instructor -> Another trainer's draft/private course curriculum, quizzes, analytics, progress | `canManageCourse(course, user)` returns `403` | **Passed** (`course_access_repair.test.ts`) |
| Assigned `ProgrammeTrainer` co-trainer access | `canManageCourse` grants authorized syllabus, quiz, progress, analytics, certificate, and bookmark oversight | **Passed** (`course_access_repair.test.ts`) |
| Training Session Meeting URL XSS Guard | `sanitizeMeetingUrl` in `CourseTeachingHubPage.tsx` rejects non-`http:`/`https:` schemes (e.g., `javascript:`) | **Passed** (`InstructorPages.test.tsx`) |
| Upload Validation & Malware Heuristics | Magic-byte MIME verification, size bounds, UUID storage naming, traversal blocking (`400 INVALID_ID`), and signed short-TTL downloads | **Passed** (`storage_integrations.test.ts`, `course_access_repair.test.ts`) |

---

## 4. Remaining Security Notes

- **External Email (SMTP):** Intentionally omitted paid mail SDKs and credentials to preserve the 100% zero-cost constraint (`BLOCKED BY EXTERNAL DEPENDENCY` if remote public self-service email resets are desired; local deployments use Admin temporary password issuance or configure SMTP credentials separately).
- **ClamAV Daemon:** Optional CLI malware scanner (`ENABLE_CLAMAV_SCAN=false` by default in `.env`). Built-in deterministic signature/header heuristics remain active on all uploads cleanly without requiring ClamAV installation.
