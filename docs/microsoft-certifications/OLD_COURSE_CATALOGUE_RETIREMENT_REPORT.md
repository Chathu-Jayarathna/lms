# Old Course Catalogue Retirement Report (Phase 3)

**Date:** 2026-12-15  
**Scope:** Full audit of pre-existing courses in `backend/dev-db`, safe retirement from student/public discovery, and preservation of all learner history, trainer attribution, files, and certificates.

---

## 1. Pre-Retirement Database Audit (`backend/dev-db`)

Inspection of the live development PostgreSQL (embedded PGlite) database prior to Phase 3 retirement identified **18 legacy course rows** plus dependent learning records:

| Category | Course Count | Status Before Retirement | Dependent Historical Records Preserved |
|---|---:|---|---|
| **Seeded Legacy Employability Demo Courses** | 2 | `PUBLISHED` (`APPROVED`) | `Workplace Critical Thinking & Problem Solving` (`77777777-...-7771`: `3` enrollments, `1` module, `1` quiz) and `Professional Team Dynamics & Conflict Resolution` (`77777777-...-7772`: `1` enrollment) |
| **QA Test Courses (`Test Course 1` / `Test Course 3`)** | 4 | `3` `PUBLISHED`, `1` `DRAFT` | `2` enrollments (`f71ef0aa...`, `ba4363e2...`) |
| **Regression Test Courses (`Regression Test Course ...`)** | 4 | `ARCHIVED` (`NONE`) | `def17e43...`, `13bd3b82...`, `4e546f8d...`, `d88b5143...` (`1–2` enrollments, `1` module, `1` quiz each) |
| **Duplicate Legacy Courses (`Professional Accountability & Workplace Ethics`)** | 8 | `5` `PUBLISHED`, `3` `DRAFT` (`1` `PENDING_REVIEW`, `2` `NONE`) | Each `PUBLISHED` row holds `1` enrollment, `1` module, `1` quiz, `1` assignment, `1` version |
| **Total Legacy Course Rows Audited** | **18** | `10` Published, `4` Draft, `4` Archived | **`18` Enrollments, `18` LessonProgress, `11` QuizAttempts, `5` AssignmentSubmissions, `1` Certificate, `8` StoredFiles, `1` LessonResource** |

---

## 2. Retirement Strategy & Safety Controls

- **Zero Hard Deletion:** Zero rows were deleted from `Course`, `Module`, `Lesson`, `Enrollment`, `LessonProgress`, `QuizAttempt`, `AssignmentSubmission`, `Certificate`, `StoredFile`, `LessonResource`, or `AuditLog`.
- **Safe Database Retirement Trigger:** Added `archivedAt` (`TIMESTAMP(3)`) and `retiredReason` (`TEXT`) columns on `Course` via [migration.sql](file:///d:/Final%20LMS/backend/prisma/migrations/20261215090000_phase3_microsoft_courses_catalogue/migration.sql) and implemented idempotent retirement inside [microsoftCoursesSeed.ts](file:///d:/Final%20LMS/backend/prisma/microsoftCoursesSeed.ts).
- **Retained Identifiers & Attribution:** All `18` legacy courses retain their original UUIDs, titles, descriptions, `instructorId` ownership, `programmeId` associations (pointing to the `2` safely archived Phase 2 legacy programmes), and child relations.
- **Retirement Transition:** On Phase 3 initialization (`existingMsCourseCount === 0`), all legacy non-Microsoft courses (`isMicrosoftAligned = false`) with `publicationStatus != ARCHIVED` were transitioned to:
  - `publicationStatus = ARCHIVED`
  - `archivedAt = NOW()`
  - `retiredReason = "Retired during Phase 3 migration to Microsoft Certification-aligned course catalogue; all enrollments, grades, submissions, and certificates preserved."`

---

## 3. Historical Access & Integrity Verification

Verified on both an isolated PGlite acceptance suite ([phase3_catalogue_retirement.test.ts](file:///d:/Final%20LMS/backend/tests/phase3_catalogue_retirement.test.ts)) and a snapshot of `backend/dev-db`:

1. **Discovery Isolation:** All `18` retired/archived legacy courses (`legacyRetiredInDb = 18`) are **completely excluded** from anonymous and student `GET /api/v1/courses` discovery (`legacyInStudentCatalogue: false`).
2. **Historical Learner Access Preserved:** Previously enrolled learners (`dev.student.alex@test.tgl.local` on `77777777-7777-4777-8777-777777777771`) retain enrolled course visibility via `GET /api/v1/student/courses` and read-only course review access via `GET /api/v1/courses/:id` (`200 OK`, `isReadOnlyArchive: true`), along with quiz grades (`GET /api/v1/student/quiz-attempts`), graded assignment submissions (`GET /api/v1/student/assignments`), and certificate verification (`GET /api/v1/certificates/verify/:code`).
3. **Platform Totals Preserved Intact (`dev-db` Verification):** `enrollments = 18`, `quizAttempts = 11`, `submissions = 5`, `certificates = 1` — zero data loss.
4. **Admin & Trainer Visibility:** Administrators continue to view retired courses under `publicationStatus = ARCHIVED` oversight (`adminArchivedCount = 18`), and trainers retain ownership visibility.
