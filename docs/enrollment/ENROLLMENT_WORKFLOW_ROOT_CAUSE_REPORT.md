# TGL LMS — Student Registration & Programme Enrollment Root Cause Report

**Date:** December 15, 2026  
**Scope:** Existing TGL AI-Powered LMS (`d:\Final LMS`) — Registration, Programme Discovery, Programme Enrollment Request/Approval, Notifications, and Content Access Control.

---

## 1. Executive Summary

An architectural and code-level audit of the existing TGL LMS revealed that while **Programme** records, **Course-level `Enrollment`** records, **In-App Notifications**, and **Course Visibility/Content Locks** exist, there is **no database model, API lifecycle, approval workflow, or access gate connecting Student Registration to Admin-Approved Programme Enrollment**.

As a result:
1. Newly registered students immediately receive `AccountStatus.ACTIVE` (`Role.STUDENT`) and can directly self-enroll into `PUBLIC` + `SELF_ENROLL` published courses without requesting or receiving Admin approval for any Programme.
2. The Programme Detail screen (`ProgrammeDetailPage.tsx`) displays static/read-only programme metadata with no enrollment status (`NOT_ENROLLED`, `PENDING`, `APPROVED`, `REJECTED`), no `Request Enrollment` action, and exposes clickable `Open Course` buttons to unapproved students.
3. The Student Dashboard (`StudentDashboardPage.tsx`) focuses on course enrollments and direct course catalogue navigation rather than guiding unapproved students through Programme selection, status tracking, and Admin review.
4. The Admin Portal (`AdminDashboardPage.tsx`, `AdminLayout.tsx`, `adminUserController.ts`) has no Programme Enrollment Management console, no pending request queue, no approve/reject actions with rejection reasons or audit history, and no enrollment request notification routing.
5. Backend content access enforcement (`courseAccessService.ts`, `enrollmentController.ts`, `curriculumController.ts`, `quizController.ts`, `uploadController.ts`, `trainerWorkspaceController.ts`, `aiController.ts`, `studentLearningController.ts`) checks course-level `Enrollment` (`ACTIVE` / `COMPLETED`) without verifying `APPROVED` status on the parent `Programme`.

---

## 2. Detailed Root Cause Findings

### RC-1: Missing Programme Enrollment & History Models in `backend/prisma/schema.prisma`
- **Observed state:** `schema.prisma` defines `Programme`, `Course`, `Enrollment` (course-level only, `ACTIVE | COMPLETED | DROPPED`), `CohortMember`, and `TrainerApprovalStatus` (`NONE | PENDING | APPROVED | REJECTED`), but **no `ProgrammeEnrollment` model**, **no `ProgrammeEnrollmentStatus` enum**, and **no decision audit history model**.
- **Impact:** Student requests to join a programme cannot be persisted, deduplicated, reviewed by Admins, rejected with reasons, or audited over time.

### RC-2: Immediate Course Self-Enrollment Bypassing Programme Approval
- **Observed state (`backend/src/controllers/enrollmentController.ts` lines 12–170):** `POST /api/v1/courses/:courseId/enroll` allows any `ACTIVE` student to self-enroll in any `PUBLISHED`, `PUBLIC`, `SELF_ENROLL` course (`course.programmeId` is never verified against an Admin-approved programme enrollment).
- **Observed state (`backend/src/controllers/authController.ts` lines 44–60):** `POST /api/auth/register` creates an `ACTIVE` `STUDENT` user and immediately issues an auth token/cookie; once logged in, that new student can bypass programme approval completely by posting to `/api/v1/courses/:courseId/enroll` or visiting `/student/courses/:courseId`.

### RC-3: Incomplete Content Authorization Gate (`courseAccessService.ts` & Downstream Controllers)
- **Observed state (`backend/src/services/courseAccessService.ts` lines 122–285):** `evaluateCourseAccess()` checks `isAdmin`, `isOwner`, `isAssignedTrainer`, `Enrollment`, and `CohortMember`, but never checks whether a `STUDENT` holds an `APPROVED` programme enrollment for `course.programmeId`.
- **Observed state (`courseController.ts`, `curriculumController.ts`, `quizController.ts`, `uploadController.ts`, `trainerWorkspaceController.ts`, `aiController.ts`, `studentLearningController.ts`):**
  - `GET /api/v1/courses/:id` exposes module/lesson/quiz/assignment syllabus structure even when a student is not approved into the parent programme.
  - `GET /api/v1/courses/:courseId/modules` returns module metadata instead of rejecting unapproved students.
  - Quiz, upload download, assignment, bookmark, and AI endpoints only check course-level `Enrollment` or `PUBLIC` visibility, with no programme approval verification.

### RC-4: Programme Detail & Student Dashboard UX Gaps
- **Observed state (`frontend/src/pages/student/ProgrammeDetailPage.tsx`):** Calls `GET /api/v1/programmes/:id` (`programmeController.getProgrammeById`), which does not return student `myEnrollment` status. The page has no status banner (`Not Enrolled`, `Pending Approval`, `Approved`, `Rejected`), no `Request Enrollment` button, no pending submission timestamp/explanation, no rejection feedback card or resubmission control, and leaves related course links unrestricted.
- **Observed state (`frontend/src/pages/student/StudentDashboardPage.tsx` & `RegisterPage.tsx`):** `RegisterPage.tsx` routes to `/student/dashboard`, where `StudentDashboardPage.tsx` shows empty course KPIs (`0` enrolled courses) with a primary button pointing to `/student/courses` (`Browse Course Catalogue`) rather than displaying real DB programme enrollment statuses and directing unapproved students to `/student/programmes`.
- **Observed state (`frontend/src/pages/student/CourseDetailPage.tsx`):** Renders `Enroll Now` directly on published courses without checking or explaining required programme approval.

### RC-5: Missing Admin Programme Enrollment Management & Notifications
- **Observed state (`backend/src/routes/adminRoutes.ts`, `frontend/src/components/layouts/AdminLayout.tsx`, `frontend/src/pages/admin/AdminDashboardPage.tsx`):** There are no routes, controllers, or UI views for Admin listing, searching, filtering, approving, or rejecting student programme enrollment requests, nor any decision history view.
- **Observed state (`backend/src/services/notificationService.ts`):** Notification infrastructure (`Notification`, preferences, `deduplicationKey`, `actionUrl`) is healthy and ready, but has zero triggers for student programme enrollment requests or Admin approval/rejection decisions.

---

## 3. Preserving Existing Data & Regression Safety

Inspection of the live development database (`backend/dev-db`) shows existing seeded and historical learners (`17` users, `9` active Microsoft Certification Programmes, `19` historical course enrollments, `11` quiz attempts, `5` submissions, `1` certificate).

To enforce strict programme gating for new/unapproved students **without** breaking existing students' active courses, grades, submissions, or certificates:
1. The database migration (`20261215150000_programme_enrollment_approval`) must backfill `ProgrammeEnrollment` rows with status `APPROVED` for `(studentId, programmeId)` pairs that already have active/completed course `Enrollment` records or active `CohortMember` memberships prior to rollout, recording a `HISTORICAL_BACKFILL` entry in `ProgrammeEnrollmentHistory`.
2. Newly registered students (`POST /api/auth/register`) receive zero `ProgrammeEnrollment` rows and remain strictly blocked from course enrollment and all restricted learning content until an Administrator approves their request.

---

## 4. Target Architecture Summary

1. **Database (`Prisma` + PostgreSQL/PGlite migration):** Add `ProgrammeEnrollmentStatus`, `ProgrammeEnrollment`, and `ProgrammeEnrollmentHistory` with unique constraint `(studentId, programmeId)` and historical backfill.
2. **Backend Services & Controllers:**
   - Programme enrollment request submission (`POST /api/v1/programmes/:id/enroll-request`), student status listing (`GET /api/v1/student/programme-enrollments`), and `myEnrollment` enrichment in `GET /api/v1/programmes/:id` & `GET /api/v1/student/dashboard`.
   - Admin queue & governance (`GET /api/v1/admin/programme-enrollments`, `GET /api/v1/admin/programme-enrollments/:requestId`, `POST .../approve`, `POST .../reject`) with atomic status-guarded transactions, audit logs, and history records.
   - Real notifications via `notificationService` to all `ACTIVE` Admins upon valid submission (deduplicated) and to the requesting Student upon submission, approval, and rejection.
   - Strict `APPROVED` programme enforcement inside `courseAccessService.ts`, `enrollmentController.ts`, `courseController.ts`, `curriculumController.ts`, `quizController.ts`, `uploadController.ts`, `trainerWorkspaceController.ts`, `studentLearningController.ts`, `aiController.ts`, and `recommendationService.ts`.
3. **Frontend Portal Updates:**
   - `RegisterPage.tsx` -> direct first-time students smoothly into onboarding / Student Dashboard & Programmes workflow.
   - `ProgrammeDetailPage.tsx` -> real DB enrollment status card (`Not Enrolled`, `Pending Approval`, `Approved`, `Rejected`), `Request Enrollment` button, pending notice, rejection reason + resubmission, gated course buttons.
   - `StudentDashboardPage.tsx` -> real DB Programme Enrollments status panel & clear onboarding CTA to `/student/programmes` when unapproved.
   - `CourseDetailPage.tsx` & `CourseLearningPage.tsx` -> clear Programme Approval gate UI when not approved.
   - `AdminEnrollmentsPage.tsx` + `/admin/enrollments` route + `AdminLayout.tsx` + `AdminDashboardPage.tsx` -> pending/approved/rejected tabs, search, programme filter, decision history modal/drawer, approve/reject with optional reason, and clickable Admin notifications linking directly to `/admin/enrollments`.
