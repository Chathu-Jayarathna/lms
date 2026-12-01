# Database Architecture Review — TGL AI-Powered LMS

**Schema Inspected:** [`backend/prisma/schema.prisma`](file:///d:/Final%20LMS/backend/prisma/schema.prisma) (`402` lines, `15` models, `9` enums)  
**Latest Verified Snapshot Inventory:** [`manifest.json`](file:///D:/Final%20LMS/backend/backups/backup-2026-12-01T17-09-10-992Z/manifest.json) (`User: 15, Programme: 2, Course: 10, Module: 4, Lesson: 4, Enrollment: 9, LessonProgress: 4, Quiz: 4, Question: 5, QuizAttempt: 4, QuizAnswer: 2, AIConversation: 22, AIMessage: 50, Notification: 32, AuditLog: 130`)  
**Engine:** PostgreSQL (`DATABASE_URL`), running on embedded persistent PGlite (`backend/dev-db/`) in development and PostgreSQL 16 in Docker/production. *(Does not use Supabase or Postgres RLS policies; authorization is enforced at the Express controller/service layer via Prisma.)*

---

## 1. Current Schema Inventory (`schema.prisma`)

### 1.1 Existing Models (15)
| Model | Primary Purpose | Key Constraints & Indexes Observed | Audit Observations |
| :--- | :--- | :--- | :--- |
| `User` | Auth principals (`STUDENT`, `INSTRUCTOR`, `ADMIN`) & `accountStatus` | `@unique email`, `@@index([role])`, `@@index([accountStatus])` | Missing learner employability profile fields (`targetJobRole`, `bio`, `linkedinUrl`, `portfolioUrl`, `phone`) despite FR-01.5 in `docs/PROJECT_REQUIREMENTS.md`. |
| `Programme` | Training streams (`ESDP`, `CORPORATE`, `GOVERNMENT`, `PROFESSIONAL`, `TECHNICAL`, `BOOTCAMP`) | `@unique title`, `@@index([programmeType])`, `@@index([status])` | `courses` defaults `onDelete: Restrict` (good; prevents accidental syllabus wipe). |
| `Course` | Courses linked to `Programme` and `User` (`instructorId`) | `@@index([programmeId])`, `@@index([instructorId])`, `@@index([publicationStatus])` | Lacks `passingScore`, `estimatedHours`, `difficultyLevel`, `thumbnailUrl`, `deletedAt`, and employability competency mappings. |
| `Enrollment` | Student-Course relation (`ACTIVE`, `COMPLETED`, `DROPPED`) | `@@unique([userId, courseId])`, `@@index([userId])`, `@@index([courseId])`, `@@index([status])` | Correctly prevents duplicate enrollments. `completedAt` exists. |
| `Module` | Ordered units under `Course` | `@@unique([courseId, ordering])`, `@@index([courseId])` | Missing `publicationStatus` column on `Module` itself — `curriculumController.ts:191-196` cascades module publish/archive directly to `Lesson.publicationStatus` instead. |
| `Lesson` | Content items (`ARTICLE`, `VIDEO`, `DOCUMENT`, `AUDIO`, `INTERACTIVE`) | `@@unique([moduleId, ordering])`, `@@index([moduleId])`, `@@index([publicationStatus])` | `durationMinutes` is NOT in `schema.prisma` (present only as an optional interface field in `frontend/src/types/lms.ts:45` and modal state in `CourseCurriculumPage.tsx:57`, silently dropped by Zod/Prisma!). |
| `LessonProgress` | Per-user lesson completion tracking | `@@unique([userId, lessonId])`, `@@index([userId])`, `@@index([lessonId])` | Tracks `isCompleted` + `completedAt` cleanly. No `timeSpentSeconds` or `lastAccessedAt`. |
| `Quiz` | Assessments linked to `Course` | `@@index([courseId])`, `@@index([publicationStatus])` | Hardcodes 70% pass threshold in `quizController.ts:1060,1240` instead of a configurable `passingPercentage` column on `Quiz`. Missing `lessonId` or `moduleId` association. |
| `Question` | Quiz questions (`MULTIPLE_CHOICE`, `TRUE_FALSE`, `SHORT_ANSWER`) | `@@unique([quizId, ordering])`, `@@index([quizId])` | `answerConfig` is raw JSON `String` rather than PostgreSQL `Json` or normalized `QuestionOption` rows. |
| `QuizAttempt` | Timed attempts (`IN_PROGRESS`, `SUBMITTED`, `EVALUATED`, `TIMED_OUT`) | `@@unique([quizId, studentId, attemptNumber])`, `@@index([quizId, studentId])`, `@@index([status])` | `overallFeedback` passed by UI (`QuizResultsPage.tsx:52`) and accepted in `gradeAttemptManual` (`quizController.ts:1609`) is **not persisted** in `QuizAttempt` (no `feedback` / `gradedById` / `gradedAt` columns!). |
| `QuizAnswer` | Per-question student response & score | `@@unique([attemptId, questionId])`, `@@index([attemptId])` | `submittedAnswer` stored as JSON `String`. |
| `AIConversation` | Student AI chat threads optionally linked to `Course`/`Lesson` | `@@index([userId])`, `@@index([courseId])`, `@@index([lessonId])`, `@@index([updatedAt])` | Strong cascades & indexes (`onDelete: Cascade` for `user`, `SetNull` for `course`/`lesson`). |
| `AIMessage` | Individual AI chat messages (`USER`, `ASSISTANT`, `SYSTEM`) | `@@index([conversationId])`, `@@index([createdAt])` | Stores `sources` (JSON string), `modelUsed`, `tokenUsage`. Great traceability! |
| `Notification` | User notifications & course announcements | `@@index([recipientId, isRead])`, `@@index([type])`, `@@index([createdAt])` | Overloaded for Course Announcements without a `courseId` or `senderId` FK! Uses fragile `[Course Title]` prefix string parsing. |
| `AuditLog` | Administrative/auth audit trail | `@@index([actorId])`, `@@index([action])`, `@@index([entityType, entityId])`, `@@index([createdAt])` | `metadata` is plain `String`. Solid baseline indexing. |

---

## 2. Database Design Flaws & Integrity Risks

### High Priority
1. **Silently Dropped Frontend Fields (Schema Mismatch):**
   - `CourseCurriculumPage.tsx:57` sends/collects `durationMinutes`, `lms.ts:45` declares `durationMinutes?: number`, yet `Lesson` in `schema.prisma` has **no `durationMinutes` column**.
   - `QuizResultsPage.tsx:52` collects and sends `overallFeedback` to `PATCH /api/v1/attempts/:attemptId/grade` (`quizController.ts:1609`), yet `QuizAttempt` has **no `overallFeedback` column**, so instructor overall feedback is silently discarded!
   - `docs/PROJECT_REQUIREMENTS.md` (FR-01.5) requires profile `targetRole`, `bio`, `links`, none of which exist on `User`.
2. **String-Coupled Announcements (`Notification`):**  
   Storing course announcements solely inside per-recipient `Notification` rows prefixed with `[${course.title}]` causes:
   - Broken history if an instructor renames a course.
   - No single canonical announcement record (deletions/edits cannot propagate).
   - No target group other than individual copied notification rows.
3. **JSON-in-TEXT Anti-Patterns (`Question.answerConfig`, `QuizAnswer.submittedAnswer`, `AIMessage.sources`, `AuditLog.metadata`):**  
   Using `String` instead of Prisma `Json` (`jsonb` in PostgreSQL) blocks native JSONB indexing, structured querying (e.g., item difficulty analysis per choice), and strict DB validation.
4. **Sequential `ordering` Update Collisions (`@@unique([courseId, ordering])`, `@@unique([moduleId, ordering])`, `@@unique([quizId, ordering])`):**  
   Reorder endpoints (`curriculumController.ts`, `quizController.ts`) must swap positions carefully in transactions (often using temporary negative offsets or shifting); direct updates can trigger `P2002` unique constraint errors.

### Medium Priority
5. **No Persistent Auth/Operational Tables:**  
   - Refresh tokens / revoked token blacklist (`tokenService.ts`), file metadata registry (`FileAsset` vs `.meta.json` sidecar files on disk), and inbound webhook idempotency (`WebhookEvent`) currently live in Node.js process RAM or disk sidecars rather than transactional PostgreSQL tables.
6. **Hardcoded Passing Score (70%):**  
   `quizController.ts:1060, 1240` hardcodes `percentage >= 70`. Institutional programmes (`ESDP`, `CORPORATE`) frequently require 60%, 75%, or 80% per quiz/course.
7. **Missing Domain Models for Production Employability LMS:**  
   No schema support yet for:
   - `Assignment` / `AssignmentSubmission` / `Rubric` / `RubricCriterion`
   - `Competency` / `CourseCompetency` / `UserCompetency`
   - `Certificate` (`serialNumber`, `verificationHash`, `issuedAt`, `revokedAt`)
   - `CourseAnnouncement` (or `courseId` + `senderId` on `Notification`)
   - `LessonResource` / `UploadedFile` DB table for authoritative file ownership (`courseId`, `uploaderId`)
   - `RevokedToken` / `UserSession`

---

## 3. Recommended Additive Migration Plan (Zero Data Loss)

All improvements MUST use `prisma migrate dev` / `prisma migrate deploy` with backward-compatible nullable/defaulted columns so all existing rows (`15` users, `10` courses, `22` AI conversations, `130` audit logs, etc.) survive intact:

1. **Migration M1 (Schema Parity & Hardening):**
   - `FileAsset` table (migrating `.meta.json` sidecars into PostgreSQL for DB-enforced ownership & orphan cleanup).
   - `RevokedToken` table (`jti` / `tokenHash`, `expiresAt`) + `WebhookEvent` table (`eventId @unique`, `processedAt`).
   - Add `QuizAttempt.overallFeedback String?`, `QuizAttempt.gradedById String?`, `QuizAttempt.gradedAt DateTime?`.
   - Add `Lesson.durationMinutes Int?` and `Quiz.passingPercentage Int @default(70)`.
   - Add `Notification.courseId String?` + `CourseAnnouncement` model.
2. **Migration M2 (User Employability Profiles & Assignments):**
   - Extend `User`: `targetJobRole String?`, `bio String?`, `portfolioLinks Json?`.
   - Add `Assignment`, `AssignmentSubmission`, `Rubric` tables.
3. **Migration M3 (Competency Matrix & Verified Certificates):**
   - Add `Competency`, `CurriculumCompetency` (mapping courses/lessons/assessments to skills), and `Certificate` (`@unique verificationCode`).
