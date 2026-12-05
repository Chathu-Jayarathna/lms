# Phase 7 — Complete Student Learning Experience Report

## 1. Executive Summary
Phase 7 extends the existing TGL AI-Powered LMS student portal, curriculum delivery, progress engine, private storage controls, and personal profile workflows in-place without duplicating tables, routes, or frontend applications.

Every learning state—lesson views, resume pointers, bookmarks, resource downloads, lesson completions, course progress percentages, notifications, announcements, and personal learning settings—is persisted in PostgreSQL (`Prisma` + persistent `PGlite` in local development) and survives logouts and application restarts.

---

## 2. Database Schema & Additive Migration
- **Prisma Schema:** [`backend/prisma/schema.prisma`](../../backend/prisma/schema.prisma)
- **Migration SQL:** [`backend/prisma/migrations/20261205090000_phase7_student_learning_experience/migration.sql`](../../backend/prisma/migrations/20261205090000_phase7_student_learning_experience/migration.sql)

### Additive Changes Applied
1. **`LearningActivityEvent` enum:** `COURSE_ENROLLED`, `LESSON_VIEWED`, `LESSON_COMPLETED`, `RESOURCE_DOWNLOADED`, `BOOKMARK_ADDED`, `QUIZ_SUBMITTED`.
2. **`User` personal learning settings columns:**
   - `bio TEXT`
   - `timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata'`
   - `dailyGoalMinutes INTEGER NOT NULL DEFAULT 30`
   - `emailNotifications BOOLEAN NOT NULL DEFAULT true`
   - `studyReminders BOOLEAN NOT NULL DEFAULT true`
3. **`Enrollment` resume pointer columns:**
   - `lastAccessedAt TIMESTAMP(3)`
   - `lastLessonId TEXT` (`Enrollment_lastLessonId_idx`, foreign key `Enrollment_lastLessonId_fkey` referencing `"Lesson"("id")` `ON DELETE SET NULL ON UPDATE CASCADE`).
4. **`LessonProgress` study tracking columns:**
   - `lastViewedAt TIMESTAMP(3)`
   - `viewCount INTEGER NOT NULL DEFAULT 0`
   - `timeSpentSeconds INTEGER NOT NULL DEFAULT 0`
5. **`LessonBookmark` table:** Per-student lesson bookmarking (`userId`, `lessonId`, `courseId`, `note`, `createdAt`) with unique index `LessonBookmark_userId_lessonId_key` and cascade FKs.
6. **`LearningActivity` table:** Chronological database audit trail of student study events (`userId`, `courseId`, `lessonId`, `activityType`, `title`, `metadata`, `createdAt`).

### Safe Rollback SQL (If Reverting Phase 7 Only)
```sql
DROP TABLE IF EXISTS "LearningActivity";
DROP TABLE IF EXISTS "LessonBookmark";
ALTER TABLE "LessonProgress"
  DROP COLUMN IF EXISTS "timeSpentSeconds",
  DROP COLUMN IF EXISTS "viewCount",
  DROP COLUMN IF EXISTS "lastViewedAt";
ALTER TABLE "Enrollment" DROP CONSTRAINT IF EXISTS "Enrollment_lastLessonId_fkey";
DROP INDEX IF EXISTS "Enrollment_lastLessonId_idx";
ALTER TABLE "Enrollment"
  DROP COLUMN IF EXISTS "lastLessonId",
  DROP COLUMN IF EXISTS "lastAccessedAt";
ALTER TABLE "User"
  DROP COLUMN IF EXISTS "studyReminders",
  DROP COLUMN IF EXISTS "emailNotifications",
  DROP COLUMN IF EXISTS "dailyGoalMinutes",
  DROP COLUMN IF EXISTS "timezone",
  DROP COLUMN IF EXISTS "bio";
DROP TYPE IF EXISTS "LearningActivityEvent";
```

---

## 3. Private Learning Materials & Authorization Controls
- **MIME & Magic-Byte Validation:** [`backend/src/services/storageService.ts`](../../backend/src/services/storageService.ts) validates PDF, DOC/DOCX, PPT/PPTX, XLS/XLSX, TXT/MD/CSV, MP4/WEBM, MP3/WAV, PNG/JPG/GIF/WEBP/SVG (`image/gif` added with `GIF87a`/`GIF89a` header checks in Phase 7), and ZIP uploads. Forged magic-byte headers are rejected before storage.
- **No Public Storage URLs or Unauthorized Downloads:**
  - Private files are served exclusively via [`uploadRoutes.ts`](../../backend/src/routes/uploadRoutes.ts) (`/api/v1/uploads/files/:fileId/signed-url` and `/api/v1/uploads/files/:fileId/download`).
  - [`uploadController.ts`](../../backend/src/controllers/uploadController.ts) verifies active course enrollment (or author/admin role) before minting an expiring HMAC-signed download token and before streaming binary bytes.
  - Both anonymous requests (`401`/`403`) and unenrolled peer requests (`403 ENROLLMENT_REQUIRED`) are blocked even when another student is actively enrolled.
  - Generating a signed download URL logs a `RESOURCE_DOWNLOADED` entry to `LearningActivity`.
  - [`CourseLearningPage.tsx`](../../frontend/src/pages/student/CourseLearningPage.tsx) intercepts `/files/:fileId/download` URLs on both `DOCUMENT` lessons and `LessonResource` items and requests a fresh `POST /api/v1/uploads/files/:fileId/signed-url` token rather than exposing raw storage links.

---

## 4. Database-Backed Student Workflows Implemented
1. **Course Discovery, Enrollment & Announcements:**
   - Published courses are browsable (`GET /api/v1/courses`), hide locked lesson `contentRef` until enrolled (`isLocked: true`), and log `COURSE_ENROLLED` upon `POST /api/v1/courses/:courseId/enroll`.
   - Enrolled students access course announcements in [`CourseLearningPage.tsx`](../../frontend/src/pages/student/CourseLearningPage.tsx) via `GET /api/v1/courses/:courseId/announcements`.
2. **Lesson Access, Resume Pointer & Real Progress:**
   - Opening a lesson (`GET /api/v1/lessons/:lessonId` in [`curriculumController.ts`](../../backend/src/controllers/curriculumController.ts)) records `LessonProgress.lastViewedAt`/`viewCount`, updates `Enrollment.lastAccessedAt`/`lastLessonId`, returns `isBookmarked`/`bookmarkNote`, and inserts `LESSON_VIEWED`.
   - Marking a lesson complete (`POST /api/v1/lessons/:lessonId/complete` in [`enrollmentController.ts`](../../backend/src/controllers/enrollmentController.ts)) computes real DB completion counts over published lessons, updates `Enrollment.status = COMPLETED` at 100%, and logs `LESSON_COMPLETED`.
3. **Bookmarks & Study History APIs & UI:**
   - [`studentLearningController.ts`](../../backend/src/controllers/studentLearningController.ts) + [`studentRoutes.ts`](../../backend/src/routes/studentRoutes.ts): `GET /api/v1/student/bookmarks`, `POST /api/v1/student/bookmarks`, `DELETE /api/v1/student/bookmarks/:lessonId`, and `GET /api/v1/student/activity`.
   - [`dashboardController.ts`](../../backend/src/controllers/dashboardController.ts) surfaces `lastStudied`, `bookmarks`, `studyHistory`, and `unreadNotificationsCount` on `GET /api/v1/student/dashboard`.
   - [`StudentDashboardPage.tsx`](../../frontend/src/pages/student/StudentDashboardPage.tsx) provides a `"Resume: <lessonTitle>"` CTA, unread notification shortcut, `Saved Lesson Bookmarks` card, and `Recent Study History` card.
   - [`StudentProgressPage.tsx`](../../frontend/src/pages/student/StudentProgressPage.tsx) adds `Saved Lesson Bookmarks` (with direct resume button) and `Recent Study Activity` panels alongside course completion metrics.
4. **Personal Learning Settings & Session Persistence:**
   - [`authValidation.ts`](../../backend/src/validations/authValidation.ts), [`authController.ts`](../../backend/src/controllers/authController.ts), [`auth.ts`](../../backend/src/middlewares/auth.ts), and [`ProfilePage.tsx`](../../frontend/src/pages/student/ProfilePage.tsx) persist `bio`, `timezone`, `dailyGoalMinutes`, `emailNotifications`, and `studyReminders` via `PATCH /api/v1/auth/profile` and return them from `GET /api/v1/auth/me`.

---

## 5. Verification Results (Run After Final Edits)
| Check | Scope | Result |
| --- | --- | --- |
| Typecheck | `npm run typecheck` (`backend` + `frontend`) | **Passed** (`0` errors) |
| Lint | `npm run lint` (`backend` + `frontend`) | **Passed** (`0` errors) |
| Build | `npm run build` (`tsc` + `vite build`) | **Passed** (`dist` generated cleanly) |
| Frontend Tests | `npm run test:frontend` (`vitest run`) | **7 test files passed — 72 passed (72)** |
| Backend Unit + Real-DB E2E Tests | `npm run test:backend` (`vitest run`) | **23 test files passed — 430 passed \| 1 skipped (431)** |
| Phase 7 Real-DB E2E Suite | [`backend/tests/phase7_student_learning.test.ts`](../../backend/tests/phase7_student_learning.test.ts) on `PGlite` | **3 passed (3)**: idempotent migration + data preservation, GIF magic-byte rejection, full student discover -> enroll -> signed PDF download + unauthorized block -> bookmark -> complete 50% -> logout/token revocation -> login resume & settings persistence -> 100% `COMPLETED` |
| Live Server + Persistent `dev-db` Smoke Check | Built `backend/dist/server.js` + `backend/dev-db` | **Passed**: `/api/v1/health` OK, SPA routes (`/`, `/student/dashboard`, `/student/courses`, `/student/progress`, `/student/profile`) HTTP `200`, seeded student login & `/auth/me`, `/student/dashboard` (existing 50% progress preserved), `/student/bookmarks`, `/student/activity` HTTP `200` |

> **Note on skipped backend test:** `430 passed | 1 skipped (431)` — the single skipped test is the pre-existing optional live Ollama integration probe in `backend/tests/ai.test.ts` when executed under standard test mode.
