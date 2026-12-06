# Phase 14 Report: Certificates & Achievement Management

**Date:** 2026-12-06  
**Scope:** End-to-end trustworthy certificate eligibility, issuance, PDF download, public PII-safe verification, and revocation audit trail built directly inside the existing LMS database and portals.

---

## 1. Summary of Architecture & Features

### 1.1 Additive Database Schema & Migration
- **Schema file:** `backend/prisma/schema.prisma`
- **Migration:** `backend/prisma/migrations/20261206100000_phase14_certificates_achievements/migration.sql`
- Added enums `CertificateTargetType` (`COURSE`, `PROGRAMME`) and `CertificateStatus` (`ISSUED`, `REVOKED`).
- Added configurable course certificate rule columns on `Course` (preserving full backward compatibility):
  - `certificateEnabled` (default `true`)
  - `certificateRequireCompletion` (default `true`)
  - `certificateRequirePassingQuizzes` (default `true`)
  - `certificateMinQuizScore` (nullable `Int`)
  - `certificateRequireCompetency` (default `false`)
- Added `Certificate` model persisted in PostgreSQL with snapshot metadata (`recipientName`, `courseTitle`, `programmeTitle`, `issuerName`, `instructorName`, `completionPercentage`, `assessmentAverage`, `competencySummary`), unique `certificateNumber` (`TGL-YYYY-XXXXXXXX`) and `verificationCode` (`VRF-XXXXXXXXXX`), issuance timestamps, and revocation/audit fields (`revokedAt`, `revokedById`, `revocationReason`).
- Added PostgreSQL partial unique indexes (`Certificate_active_student_course_key` and `Certificate_active_student_programme_key`) preventing duplicate active `ISSUED` certificates per student+course or student+programme while retaining revoked records for certificate history and auditability.

**Safe Rollback SQL (if ever needed):**
```sql
DROP INDEX IF EXISTS "Certificate_active_student_programme_key";
DROP INDEX IF EXISTS "Certificate_active_student_course_key";
DROP TABLE IF EXISTS "Certificate";
ALTER TABLE "Course"
  DROP COLUMN IF EXISTS "certificateRequireCompetency",
  DROP COLUMN IF EXISTS "certificateMinQuizScore",
  DROP COLUMN IF EXISTS "certificateRequirePassingQuizzes",
  DROP COLUMN IF EXISTS "certificateRequireCompletion",
  DROP COLUMN IF EXISTS "certificateEnabled";
DROP TYPE IF EXISTS "CertificateStatus";
DROP TYPE IF EXISTS "CertificateTargetType";
```

---

### 1.2 Server-Side Eligibility Engine, PDF Generation & Governance
- **Service (`backend/src/services/certificateService.ts`):**
  - `evaluateCourseEligibility(studentId, courseId)`: verifies active/completed non-dropped enrollment, at least one published lesson, `100%` completion of all published lessons (`LessonProgress` stored in PostgreSQL — merely opening a course or viewing a lesson yields `0%` completion and `isEligible: false`), passing scores on all published `Quiz` assessments (respecting `quiz.passingPercentage` and optional `certificateMinQuizScore`), passing graded `Assignment` submissions when published assignments exist, and `DEMONSTRATED` status for mapped employability competencies when `certificateRequireCompetency` is enabled.
  - `evaluateProgrammeEligibility(studentId, programmeId)`: verifies all published courses inside the `Programme` independently pass full eligibility.
  - `issueCourseCertificate` & `issueProgrammeCertificate`: strictly re-validates eligibility on the server (`403 CERTIFICATE_NOT_ELIGIBLE` when unmet), rejects duplicates (`409 DUPLICATE_CERTIFICATE`), blocks student self-reclaim if a prior certificate for the same course/programme was revoked (`403 CERTIFICATE_REVOKED`), creates an `AuditLog` (`CERTIFICATE_ISSUED`), and sends an in-app notification via `notificationService`.
  - `generateCertificatePdfBuffer(certificate)`: zero-dependency pure `%PDF-1.4` landscape vector certificate generator embedding certificate number, verification code, recipient name, course/programme title, issuer, trainer, completion metrics, verified competencies, issue date, and a `REVOKED` status banner when applicable.
  - `revokeCertificate`: restricted to `ADMIN` or the course's assigned `INSTRUCTOR`, requires a mandatory revocation reason (min 5 chars), blocks duplicate revocation (`409 ALREADY_REVOKED`), writes `AuditLog` (`CERTIFICATE_REVOKED`), and notifies the student.
  - `verifyPublicByCode`: looks up by `certificateNumber` or `verificationCode` and returns ONLY sanitized credential verification fields (`valid`, `status`, `certificateNumber`, `verificationCode`, `targetType`, `recipientName`, `courseTitle`, `programmeTitle`, `issuerName`, `instructorName`, `competencies`, `issuedAt`, `revokedAt`, `revocationReason`) while withholding `studentId`, email addresses, quiz/grade percentages, and internal database IDs.

---

### 1.3 API Endpoints & Authorization
- **Validation (`backend/src/validations/certificateValidation.ts` & `backend/src/validations/courseValidation.ts`)**
- **Controller (`backend/src/controllers/certificateController.ts`) & Routes (`backend/src/routes/certificateRoutes.ts`, mounted at `/api/v1/certificates` & `/api/certificates` in `backend/src/app.ts`):**
  - `GET /api/v1/certificates/verify/:code` — Public verification endpoint (zero PII).
  - `GET /api/v1/certificates/my` — Authenticated learner certificate history + live course/programme eligibility checklist.
  - `GET /api/v1/certificates/courses/:courseId/eligibility` — Live server eligibility inspection.
  - `POST /api/v1/certificates/courses/:courseId/claim` — Student course certificate claim (server-enforced).
  - `POST /api/v1/certificates/programmes/:programmeId/claim` — Student programme certificate claim (server-enforced).
  - `GET /api/v1/certificates` — Admin / course-scoped Instructor credential management ledger (`403` for students).
  - `POST /api/v1/certificates/issue` — Admin / course-scoped Instructor issuance for eligible learners.
  - `GET /api/v1/certificates/:id/download` — Authenticated PDF binary download (`STUDENT` owner, course `INSTRUCTOR`, or `ADMIN`; `403` otherwise).
  - `POST /api/v1/certificates/:id/revoke` — Admin / course-scoped Instructor revocation with mandatory reason.
  - `GET /api/v1/certificates/:id/audit` — Admin / course-scoped Instructor certificate audit trail.

---

### 1.4 Frontend User Experience
- **Types (`frontend/src/types/lms.ts`):** Added `CertificateItem`, `CertificateEligibilitySummary`, `PublicCertificateVerification`, `CertificateAuditRecord`, and course certificate policy fields.
- **Public Verification Registry (`frontend/src/pages/CertificateVerifyPage.tsx`, `frontend/src/App.tsx`, `frontend/src/components/layouts/PublicLayout.tsx`):** Added `/verify` and `/verify/:code` routes plus header link so employers or verifiers can validate credential codes without signing in.
- **Student Achievement Hub (`frontend/src/pages/student/StudentProgressPage.tsx`):** Added **Certificates & Verified Achievements** section showing earned/revoked certificates, authenticated PDF downloads, verification links, and live eligibility checklists with **Claim Certificate** actions unlocked only when all requirements pass.
- **Course Certificate Policy (`frontend/src/pages/instructor/CourseEditorPage.tsx`):** Added certificate eligibility policy toggles (enable certificate, require passing assessments, minimum score override, require demonstrated competencies).
- **Admin Credential Oversight (`frontend/src/pages/admin/AdminReportsPage.tsx`):** Added **Certificates & Credentials** report tab with status counts/filters, PDF download, Audit Trail modal, and Revoke Certificate modal.

---

## 2. Verification & Test Coverage

### 2.1 Automated Tests Added / Extended
- **Backend PGlite Suite (`backend/tests/phase14_certificates_achievements.test.ts`):**
  - Verifies migration idempotency (`20261206100000_phase14_certificates_achievements` executed twice cleanly).
  - Verifies opening/viewing a course lesson yields `isEligible: false` (`0%`) and `403 CERTIFICATE_NOT_ELIGIBLE`.
  - Verifies `100%` completion without passing quiz returns `403`, and passing quiz without required `DEMONSTRATED` competency returns `403`.
  - Verifies eligible learner claim (`201`), unique `TGL-YYYY-...` number & `VRF-...` verification code, duplicate claim rejection (`409 DUPLICATE_CERTIFICATE`), and multi-course `PROGRAMME` certificate claim (`201`).
  - Verifies authorized `%PDF-1.4` download (`200`), unauthorized peer/unrelated-trainer/unauthenticated rejections (`403`/`401`), PII-free public verification (`200`), authorized revocation (`200`), public verification reflecting `REVOKED`, revoked self-reclaim block (`403 CERTIFICATE_REVOKED`), and `AuditLog` persistence (`CERTIFICATE_ISSUED`, `CERTIFICATE_REVOKED`).
- **Frontend Suites:**
  - `frontend/src/App.test.tsx`: tests public `/verify/VRF-PUBLIC123` credential verification route.
  - `frontend/src/pages/student/StudentPages.test.tsx`: tests `StudentProgressPage` certificate history, `Download PDF`, and `Claim Certificate` actions.
  - `frontend/src/pages/admin/AdminPages.test.tsx`: tests `AdminReportsPage` `Certificates & Credentials` tab and `Revoke` action.

### 2.2 Observed Post-Edit Results
1. **`npm run test:backend`:** `30` test files passed (`30/30`); `455 passed | 1 skipped (456)` total tests (existing 1 skipped test in `tests/ai.test.ts`).
2. **`npm run test:frontend`:** `7` test files passed (`7/7`); `78 passed` (`78/78`).
3. **`npm run typecheck`, `npm run lint`, `npm run build`:** Exited with code `0` across both backend and frontend workspaces.
4. **Live Persistent `backend/dev-db` Smoke Check:**
   - Auto-applied `20261206100000_phase14_certificates_achievements` cleanly on startup.
   - `GET /api/v1/health` -> `200` (`connected: true`)
   - `POST /api/v1/auth/login` (`dev.student.alex@test.tgl.local`) -> `200`
   - `GET /api/v1/certificates/my` -> `200` (`CERTS: 0`, `ELIGIBILITIES: 1`)
   - `GET /api/v1/certificates` (unauthenticated) -> `401`
   - `GET /api/v1/certificates/verify/VRF-UNKNOWN999` (public unknown code) -> `404`
