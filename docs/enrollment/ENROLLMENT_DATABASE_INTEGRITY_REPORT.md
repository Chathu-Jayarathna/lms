# TGL LMS — Programme Enrollment Database Integrity & Persistence Report

**Date:** December 15, 2026  
**Database Engine:** PostgreSQL-compatible embedded `PGlite` (`backend/dev-db`) + Prisma ORM v6.19.3

---

## 1. Schema & Migration Verification

- **Migration:** [20261215150000_programme_enrollment_approval/migration.sql](file:///d:/Final%20LMS/backend/prisma/migrations/20261215150000_programme_enrollment_approval/migration.sql)
- **Pre-Migration Backup:** Created snapshot of `backend/dev-db` at `backend/backups/dev-db-pre-enrollment-20261215-103754` before applying schema changes.
- **Objects Added:**
  - Enum `"ProgrammeEnrollmentStatus"` (`'PENDING'`, `'APPROVED'`, `'REJECTED'`)
  - Table `"ProgrammeEnrollment"` with primary key `id`, unique constraint `"ProgrammeEnrollment_studentId_programmeId_key"` on `("studentId", "programmeId")`, indexes on `studentId`, `programmeId`, `status`, `requestedAt`, and foreign keys to `"User"` (`studentId` `CASCADE`, `reviewedById` `SET NULL`) and `"Programme"` (`programmeId` `CASCADE`).
  - Table `"ProgrammeEnrollmentHistory"` with composite index `("programmeEnrollmentId", "createdAt")`, index on `actorId`, and foreign keys to `"ProgrammeEnrollment"` (`CASCADE`) and `"User"` (`SET NULL`).
- **Idempotency:** Verified by executing `20261215150000_programme_enrollment_approval/migration.sql` twice consecutively in `programme_enrollment_approval.test.ts` with zero errors and no duplicate backfill rows.

---

## 2. Historical Record Preservation & Seed Integrity

- **Migration Backfill Result (`backend/dev-db`):**
  - Applied cleanly at server boot (`[TGL LMS] Migration applied: 20261215150000_programme_enrollment_approval`).
  - Observed `11` pre-existing student-to-programme pairs automatically backfilled to `ProgrammeEnrollmentStatus = 'APPROVED'` with `HISTORICAL_BACKFILL` audit history entries alongside `9` active programmes and `16` published Microsoft courses.
  - Pre-existing course enrollments (`Enrollment`), quiz attempts, submissions, and certificates were completely preserved.
- **Idempotent Seeding (`backend/prisma/seed.ts`):**
  - Updated to upsert `APPROVED` `ProgrammeEnrollment` rows for seeded historical students (`dev.student.alex@test.tgl.local` and `student@tgl.local`) on `esdpProgramme.id` without resetting new/pending student requests.

---

## 3. Atomic Transactions & Data Consistency Guarantees

1. **Duplicate Pending Prevention:** Guaranteed at both application transaction level and PostgreSQL unique constraint `("studentId", "programmeId")`.
2. **Race-Safe Admin Review:** `adminApproveProgrammeEnrollment` and `adminRejectProgrammeEnrollment` perform guarded `updateMany` checks requiring `status = 'PENDING'` inside `prisma.$transaction`, returning `409 REQUEST_ALREADY_PROCESSED` if another review already committed.
3. **Chronological Audit Trail:** Every submission, resubmission, approval, rejection, and backfill creates an immutable row in `ProgrammeEnrollmentHistory` plus an `AuditLog` event (`PROGRAMME_ENROLLMENT_REQUESTED`, `PROGRAMME_ENROLLMENT_RESUBMITTED`, `PROGRAMME_ENROLLMENT_APPROVED`, `PROGRAMME_ENROLLMENT_REJECTED`).
4. **Live Persistence Verification:** End-to-end live run on `backend/dev-db` persisted newly registered student `live.enroll.1797314548632@tgl.local`, enrollment request `52124570-cf5c-43f8-a5aa-2811e1fe2da6`, Admin approval (`Approved 12`), notification read-state updates, and subsequent course enrollment (`AZ-900`). Note: an earlier isolated snapshot restart script (`verify_restart_persistence.mjs`) executed boot 1 through approval before a host interruption, and full transactional persistence was subsequently verified both across ephemeral PGlite server cycles and live `backend/dev-db`.
