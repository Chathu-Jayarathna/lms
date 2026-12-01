# Phase 2 Database & Architecture Changelog

**Date:** 2026-12-01  
**Pre-Migration Verified Backup:** `D:\Final LMS\backend\backups\backup-2026-12-01T18-23-37-772Z` (Manifest SHA-256 `31762dba65ce4170316e9ea5728354da45e8c027be0ea1bf552685ac8a9d5a25`)  
**Migration Applied:** [`backend/prisma/migrations/20261201190000_phase2_architecture_integrity/migration.sql`](file:///d:/Final%20LMS/backend/prisma/migrations/20261201190000_phase2_architecture_integrity/migration.sql)  

---

## 1. Compatibility Pre-Checks & Data Preservation Guarantees

1. **Zero Destructive SQL:** No `DROP TABLE`, `DROP COLUMN`, `TRUNCATE`, or `ALTER COLUMN TYPE` statements appear in the migration.
2. **Existing Data Counts Verified Before & After Upgrade (`backend/dev-db/`):**
   `User: 16`, `Programme: 2`, `Course: 10`, `Module: 5`, `Lesson: 5`, `Enrollment: 11`, `LessonProgress: 5`, `Quiz: 5`, `Question: 6`, `QuizAttempt: 5`, `QuizAnswer: 3`, `AIConversation: 22`, `AIMessage: 50`, `Notification: 44`, `AuditLog: 149`, `Storage files: 439`. Zero rows dropped or reset.
3. **Foreign Key Pre-Safety:** Newly constrained columns (`Notification.courseId`, `Notification.senderId`, `QuizAttempt.gradedById`) were nullable columns populated with `NULL` on pre-existing rows, guaranteeing zero FK violation failures on upgrade.
4. **No Duplicate Tables:** Webhook replay persistence reuses existing [`AuditLog`](file:///d:/Final%20LMS/backend/prisma/schema.prisma#L406-L420) (`entityType = 'WebhookEvent'`, `entityId = eventId`) backed by new `(entityType, entityId)` and `(entityId)` indexes instead of creating a duplicate `WebhookEvent` table.

---

## 2. Schema Changes Added (`20261201190000_phase2_architecture_integrity`)

| Object Type | Target | Change | Purpose |
| :--- | :--- | :--- | :--- |
| **Column** | `User.lastLoginAt` | `TIMESTAMP(3)` (nullable) | Track latest user authentication timestamp cleanly without scanning `AuditLog` |
| **Column** | `Module.publicationStatus` | `"PublicationStatus" NOT NULL DEFAULT 'PUBLISHED'` | Give modules native publication state rather than relying strictly on cascading edits to lessons |
| **Column** | `Quiz.passingPercentage` | `INTEGER NOT NULL DEFAULT 70` | Replace hardcoded `70%` pass threshold across grading & result APIs |
| **Column** | `Notification.senderId` | `TEXT` (nullable FK -> `User(id) ON DELETE SET NULL`) | Track announcement / notification sender relationally |
| **Foreign Keys** | `QuizAttempt.gradedById`, `Notification.courseId`, `Notification.senderId` | Idempotent `DO $$ ... ADD CONSTRAINT` blocks (`SET NULL` / `CASCADE`) | Enforce relational integrity on grader & course-announcement links |
| **Table** | `RevokedToken` | `jti TEXT PK`, `userId TEXT?`, `expiresAt TIMESTAMP(3) NOT NULL`, `revokedAt TIMESTAMP(3) DEFAULT now()` | Persist JWT logout blacklists across server restarts (`SEC-04`) |
| **Indexes (14 total)** | `Enrollment`, `Module`, `LessonProgress`, `QuizAttempt`, `AIConversation`, `Notification`, `AuditLog`, `RevokedToken` | Composite query indexes (`(courseId, status)`, `(userId, status)`, `(userId, isCompleted)`, `(studentId, status)`, `(quizId, status)`, `(recipientId, isRead, createdAt)`, `(userId, updatedAt)`, `(entityType, entityId)`, etc.) | Optimize hot dashboard, roster, inbox, webhook, and AI history queries |

---

## 3. Backend Service & Validation Refactorings Completed in Phase 2

1. **Canonical Progress Service ([`progressService.ts`](file:///d:/Final%20LMS/backend/src/services/progressService.ts)):** Extracted shared per-course summary and active completion aggregation used identically by [`dashboardController.ts`](file:///d:/Final%20LMS/backend/src/controllers/dashboardController.ts) and [`analyticsController.ts`](file:///d:/Final%20LMS/backend/src/controllers/analyticsController.ts).
2. **Extracted Quiz Evaluation Service ([`quizEvaluationService.ts`](file:///d:/Final%20LMS/backend/src/services/quizEvaluationService.ts)):** Moved student question sanitization and pure objective evaluation out of monolithic [`quizController.ts`](file:///d:/Final%20LMS/backend/src/controllers/quizController.ts), adding per-quiz `passingPercentage` support in [`quizValidation.ts`](file:///d:/Final%20LMS/backend/src/validations/quizValidation.ts) and `quizController.ts`.
3. **Persistent Session & Replay Security ([`tokenService.ts`](file:///d:/Final%20LMS/backend/src/services/tokenService.ts), [`auth.ts`](file:///d:/Final%20LMS/backend/src/middlewares/auth.ts), [`webhookService.ts`](file:///d:/Final%20LMS/backend/src/services/webhookService.ts)):** Added async `RevokedToken` DB checks & pruning across auth middleware and logout; backed webhook deduplication against `AuditLog`.
4. **Module & Admin Consistency ([`curriculumController.ts`](file:///d:/Final%20LMS/backend/src/controllers/curriculumController.ts), [`adminRoutes.ts`](file:///d:/Final%20LMS/backend/src/routes/adminRoutes.ts), [`adminUserController.ts`](file:///d:/Final%20LMS/backend/src/controllers/adminUserController.ts)):** Persisted `Module.publicationStatus` inside transactions, enforced `validate({ query: adminUserFilterSchema })` on `GET /api/v1/admin/users` (canonical `422 VALIDATION_ERROR`), and returned `lastLoginAt` in user directory responses.

---

## 4. Verification Summary

- `npm run typecheck`, `npm run lint`, `npm run build`: **0 errors** across both `backend` and `frontend`.
- `npm run test:frontend`: **6/6 files passed, 62/62 tests passed** (mocked API/fetch).
- `npm run test:backend`: **19/19 files passed, 404 passed, 1 skipped (405 total)** including [`phase2_architecture.test.ts`](file:///d:/Final%20LMS/backend/tests/phase2_architecture.test.ts) (verifying real PGlite init -> phase1 -> phase2 migration chain, idempotency, FKs, `RevokedToken`, `AuditLog` webhook deduplication, `progressService`, `quizEvaluationService`, and `422` query validation).
- **Live Persistence Across Backend Restart (`http://127.0.0.1:5000`):** Verified `student@tgl.local` login populates `lastLoginAt`, `POST /api/v1/auth/logout` persists revocation, and after killing and restarting the LMS server daemon cleanly, replaying the logged-out JWT continues returning `401 TOKEN_REVOKED`.

---

## 5. Rollback Instructions (If Reversal Is Required)

### Option A — Full Snapshot Restore (Recommended if reverting data & code)
1. Stop the running LMS (`powershell -NoProfile -ExecutionPolicy Bypass -File "scripts\windows\stop-lms.ps1"`).
2. Restore the pre-Phase-2 verified snapshot `D:\Final LMS\backend\backups\backup-2026-12-01T18-23-37-772Z` (`scripts\windows\restore-lms.ps1` or copy `dev-db-raw` over `backend\dev-db`), revert `backend/prisma/schema.prisma` and code, and regenerate Prisma Client (`npx prisma generate --schema=backend/prisma/schema.prisma`).

### Option B — Non-Destructive Schema-Only SQL Rollback (PostgreSQL / PGlite)
Execute only after deploying code compiled without the Phase 2 fields:
```sql
ALTER TABLE "Notification" DROP CONSTRAINT IF EXISTS "Notification_senderId_fkey";
ALTER TABLE "Notification" DROP CONSTRAINT IF EXISTS "Notification_courseId_fkey";
ALTER TABLE "QuizAttempt" DROP CONSTRAINT IF EXISTS "QuizAttempt_gradedById_fkey";

DROP TABLE IF EXISTS "RevokedToken";

DROP INDEX IF EXISTS "Enrollment_courseId_status_idx";
DROP INDEX IF EXISTS "Enrollment_userId_status_idx";
DROP INDEX IF EXISTS "Module_publicationStatus_idx";
DROP INDEX IF EXISTS "LessonProgress_userId_isCompleted_idx";
DROP INDEX IF EXISTS "QuizAttempt_studentId_status_idx";
DROP INDEX IF EXISTS "QuizAttempt_quizId_status_idx";
DROP INDEX IF EXISTS "QuizAttempt_gradedById_idx";
DROP INDEX IF EXISTS "AIConversation_userId_updatedAt_idx";
DROP INDEX IF EXISTS "Notification_recipientId_isRead_createdAt_idx";
DROP INDEX IF EXISTS "Notification_senderId_idx";
DROP INDEX IF EXISTS "AuditLog_entityType_entityId_idx";
DROP INDEX IF EXISTS "AuditLog_entityId_idx";

ALTER TABLE "Notification" DROP COLUMN IF EXISTS "senderId";
ALTER TABLE "Quiz" DROP COLUMN IF EXISTS "passingPercentage";
ALTER TABLE "Module" DROP COLUMN IF EXISTS "publicationStatus";
ALTER TABLE "User" DROP COLUMN IF EXISTS "lastLoginAt";

DELETE FROM "_tgl_devdb_migrations" WHERE "name" = '20261201190000_phase2_architecture_integrity';
```
