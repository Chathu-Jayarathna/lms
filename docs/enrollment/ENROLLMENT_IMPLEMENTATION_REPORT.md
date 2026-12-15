# TGL LMS — Programme Enrollment & Admin Approval Implementation Report

**Date:** December 15, 2026  
**Project:** Existing TGL AI-Powered Learning Management System (`d:\Final LMS`)  
**Status:** Implemented & Integrated Across Database, Backend, and Frontend

---

## 1. Database Schema & Migration (`20261215150000_programme_enrollment_approval`)

### Files Modified / Created
- [schema.prisma](file:///d:/Final%20LMS/backend/prisma/schema.prisma)
- [migration.sql](file:///d:/Final%20LMS/backend/prisma/migrations/20261215150000_programme_enrollment_approval/migration.sql)
- [seed.ts](file:///d:/Final%20LMS/backend/prisma/seed.ts)

### Data Model Additions
1. **`ProgrammeEnrollmentStatus` enum:** `PENDING`, `APPROVED`, `REJECTED` (with `NOT_ENROLLED` computed dynamically by the API when no record exists for `(studentId, programmeId)`).
2. **`ProgrammeEnrollment` model:**
   - Unique constraint `(studentId, programmeId)` preventing duplicate pending or active records.
   - Fields: `id`, `studentId`, `programmeId`, `status`, `requestNotes`, `requestedAt`, `reviewedById`, `reviewedAt`, `rejectionReason`, `approvedAt`, `submissionCount`, `createdAt`, `updatedAt`.
3. **`ProgrammeEnrollmentHistory` model:**
   - Chronological audit history linked to `ProgrammeEnrollment` recording `action` (`SUBMITTED`, `RESUBMITTED`, `APPROVED`, `REJECTED`, `HISTORICAL_BACKFILL`), `fromStatus`, `toStatus`, `actorId`, `reason`, and `createdAt`.
4. **Historical Data Preservation Backfill:**
   - Idempotent SQL backfill creates `APPROVED` `ProgrammeEnrollment` rows and `HISTORICAL_BACKFILL` history entries for pre-existing learners with active/completed course enrollments or active cohort memberships, ensuring zero disruption to historical learners, grades, submissions, or certificates.

---

## 2. Backend APIs, Transactions & Notifications

### Files Modified / Created
- [programmeValidation.ts](file:///d:/Final%20LMS/backend/src/validations/programmeValidation.ts) — Strict Zod schemas (`programmeEnrollmentRequestSchema` using `.strict()` to block status/studentId payload tampering, `adminProgrammeEnrollmentFilterSchema`, `adminRejectProgrammeEnrollmentSchema`).
- [programmeEnrollmentController.ts](file:///d:/Final%20LMS/backend/src/controllers/programmeEnrollmentController.ts) — Dedicated controller implementing:
  - `GET /api/v1/student/programme-enrollments` (`getMyProgrammeEnrollments`)
  - `POST /api/v1/programmes/:id/enroll-request` & `POST /api/v1/student/programmes/:id/enroll-request` (`requestProgrammeEnrollment`)
  - `GET /api/v1/admin/programme-enrollments` (`adminListProgrammeEnrollments`)
  - `GET /api/v1/admin/programme-enrollments/:requestId` (`adminGetProgrammeEnrollmentById`)
  - `POST /api/v1/admin/programme-enrollments/:requestId/approve` (`adminApproveProgrammeEnrollment`)
  - `POST /api/v1/admin/programme-enrollments/:requestId/reject` (`adminRejectProgrammeEnrollment`)
- [programmeRoutes.ts](file:///d:/Final%20LMS/backend/src/routes/programmeRoutes.ts), [studentRoutes.ts](file:///d:/Final%20LMS/backend/src/routes/studentRoutes.ts), [adminRoutes.ts](file:///d:/Final%20LMS/backend/src/routes/adminRoutes.ts) — Role-guarded route registration.
- [programmeController.ts](file:///d:/Final%20LMS/backend/src/controllers/programmeController.ts) — Enriches `GET /api/v1/programmes` with `myEnrollmentStatus` / `myEnrollmentStatusLabel` and `GET /api/v1/programmes/:id` with `myEnrollment` and `isLockedByProgramme`.
- [dashboardController.ts](file:///d:/Final%20LMS/backend/src/controllers/dashboardController.ts) — Returns real DB `programmeEnrollments`, `approvedProgrammeIds`, and `programmeEnrollmentSummary` on `GET /api/v1/student/dashboard`.

### Notification Integration
- Uses existing `notificationService.createNotification` with `bypassPreferences: true` and unique `deduplicationKey` values:
  - **On Student Submission / Resubmission:** Sends notification to every active `ADMIN` user with student name, email, student ID, programme title, request timestamp, `PENDING` status, and direct link `/admin/enrollments?status=PENDING&requestId=<id>`, plus sends a submission confirmation to the student.
  - **On Admin Approval:** Sends student notification with programme title, approval timestamp, and direct link `/student/programmes/<programmeId>`.
  - **On Admin Rejection:** Sends student notification with programme title, decision timestamp, optional rejection reason, and guidance link.

---

## 3. Strict Programme-Gated Access Control

### Files Updated
- [courseAccessService.ts](file:///d:/Final%20LMS/backend/src/services/courseAccessService.ts) — Added `getStudentProgrammeApprovalState`, `assertStudentProgrammeApprovalForCourse`, and integrated programme approval verification inside `evaluateCourseAccess`.
- [enrollmentController.ts](file:///d:/Final%20LMS/backend/src/controllers/enrollmentController.ts) — Blocks course self-enrollment (`enrollInCourse`), `getCourseProgress`, and `markLessonComplete` with `403 PROGRAMME_APPROVAL_REQUIRED` if the student lacks `APPROVED` programme enrollment for `course.programmeId`.
- [courseController.ts](file:///d:/Final%20LMS/backend/src/controllers/courseController.ts) — Strips `modules`, `quizzes`, and `assignments` on `GET /api/v1/courses/:id` when `programmeApprovalRequired` is true and gates course announcements.
- [curriculumController.ts](file:///d:/Final%20LMS/backend/src/controllers/curriculumController.ts) — Blocks unapproved students on `GET /api/v1/courses/:courseId/modules` and `GET /api/v1/lessons/:id`.
- [quizController.ts](file:///d:/Final%20LMS/backend/src/controllers/quizController.ts) — Blocks unapproved students on `listCourseQuizzes`, `getQuizById`, and `startQuizAttempt`.
- [uploadController.ts](file:///d:/Final%20LMS/backend/src/controllers/uploadController.ts) — Blocks unapproved students on `uploadSubmission`, `listCourseResources`, and `downloadFile` / `signed-url`.
- [trainerAuth.ts](file:///d:/Final%20LMS/backend/src/utils/trainerAuth.ts) — Enforces `assertStudentProgrammeApprovalForCourse` inside `assertActiveCourseAccess` (securing rubrics, assignments, submissions, discussions, and sessions).
- [studentLearningController.ts](file:///d:/Final%20LMS/backend/src/controllers/studentLearningController.ts), [aiController.ts](file:///d:/Final%20LMS/backend/src/controllers/aiController.ts), and [recommendationService.ts](file:///d:/Final%20LMS/backend/src/services/recommendationService.ts) — Enforces programme approval for bookmarks, AI Tutor context, and recommendations.

---

## 4. Frontend Portal Updates

- [lms.ts](file:///d:/Final%20LMS/frontend/src/types/lms.ts) — Added `ProgrammeEnrollmentStatus`, `ProgrammeEnrollmentItem`, and `ProgrammeEnrollmentHistoryItem`.
- [RegisterPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/RegisterPage.tsx) — Guides first-time students on programme selection and Administrator approval workflow.
- [ProgrammesPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/student/ProgrammesPage.tsx) — Shows per-programme enrollment status badges (`Not Enrolled`, `Pending Approval`, `Approved`, `Rejected`).
- [ProgrammeDetailPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/student/ProgrammeDetailPage.tsx) — Interactive enrollment card driven by DB status (`Request Enrollment`, `Pending Approval` date & lock notice, `Approved` unlocked state, `Rejected` reason display + resubmission).
- [StudentDashboardPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/student/StudentDashboardPage.tsx) — Displays real DB Programme Enrollments list and directs unapproved students to `/student/programmes`.
- [CourseDetailPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/student/CourseDetailPage.tsx) & [CourseLearningPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/student/CourseLearningPage.tsx) — Displays programme approval lock notice and disables unauthorized course enrollment/lesson playback.
- [AdminEnrollmentsPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/admin/AdminEnrollmentsPage.tsx), [AdminLayout.tsx](file:///d:/Final%20LMS/frontend/src/components/layouts/AdminLayout.tsx), [AdminDashboardPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/admin/AdminDashboardPage.tsx), [App.tsx](file:///d:/Final%20LMS/frontend/src/App.tsx) — Complete Admin queue with KPIs, status filters, programme filter, student search, `Approve`, `Reject` modal (optional reason), and chronological `History` drawer at `/admin/enrollments`.
