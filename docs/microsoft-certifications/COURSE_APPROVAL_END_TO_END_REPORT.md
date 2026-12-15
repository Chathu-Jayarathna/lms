# Course Approval, Notifications & Security End-to-End Report (Phase 8)

**Project:** TGL — AI-Powered Learning Management System (`d:\Final LMS`)  
**Scope:** End-to-End Integration of Programme Governance, Course Lifecycle, Approval Security, and Submission/Decision Notifications  
**Date:** 2026-12-15  

---

## 1. End-to-End Workflow Architecture

- **Lifecycle States Enforced in Backend (`courseController.ts`) & Frontend:**
  `DRAFT -> PENDING_APPROVAL (PENDING_REVIEW) -> APPROVED -> PUBLISHED`, with explicit support for `REVISION_REQUIRED (CHANGES_REQUESTED)`, `REJECTED`, `UNPUBLISHED` (`lastPublishedAt` tracking), and `ARCHIVED`.
- **Database Persistence (`schema.prisma`):**
  - [20261215120000_phase5_course_approval_history](file:///d:/Final%20LMS/backend/prisma/migrations/20261215120000_phase5_course_approval_history/migration.sql): `CourseReviewHistory` table + `Course.lastPublishedAt`.
  - [20261215140000_phase6_notification_review_links](file:///d:/Final%20LMS/backend/prisma/migrations/20261215140000_phase6_notification_review_links/migration.sql): `Notification.actionUrl` + `Notification.metadata`.

---

## 2. Verified Role Journeys & Security Matrix

All positive journeys and negative security controls passed against PGlite/PostgreSQL migrations and live UI sessions:

| Verification Check | Expected & Observed Outcome | Evidence Source |
|---|---|---|
| **Trainer creates draft & tries setting `PUBLISHED` directly** | Forced cleanly to `DRAFT` + `CourseApprovalStatus.NONE`; `0` notifications sent. | [phase5_course_approval_workflow.test.ts](file:///d:/Final%20LMS/backend/tests/phase5_course_approval_workflow.test.ts), [phase6_admin_course_notifications.test.ts](file:///d:/Final%20LMS/backend/tests/phase6_admin_course_notifications.test.ts) |
| **Trainer edits draft or attempts programme creation** | Editing draft triggers `0` notifications; creating/editing programmes rejected with `403`. | [phase5_course_approval_workflow.test.ts](file:///d:/Final%20LMS/backend/tests/phase5_course_approval_workflow.test.ts) |
| **Trainer submits invalid course (`0` modules or empty module)** | Rejected with `400 COURSE_EMPTY_MODULES` / `400 COURSE_MODULE_MISSING_LESSONS`; `0` notifications created. | [phase5_course_approval_workflow.test.ts](file:///d:/Final%20LMS/backend/tests/phase5_course_approval_workflow.test.ts), [phase6_admin_course_notifications.test.ts](file:///d:/Final%20LMS/backend/tests/phase6_admin_course_notifications.test.ts) |
| **Valid Trainer submission (`5+` or `1+` populated modules)** | Atomic `updateMany` sets `PENDING_REVIEW`; persists `CourseReviewHistory` (`SUBMITTED`); notifies **all active `ADMIN` users** (`courseId`, `senderId`, `actionUrl: /admin/courses/:id`, metadata with title, trainer, programme, cert, date, status); excludes suspended admins, students, other trainers. | [phase6_admin_course_notifications.test.ts](file:///d:/Final%20LMS/backend/tests/phase6_admin_course_notifications.test.ts) |
| **Repeated sequential or concurrent submissions** | Sequential retry returns `400 ALREADY_PENDING_REVIEW`; concurrent bursts allow strictly `1` transition and `1` notification per Admin. | [phase6_admin_course_notifications.test.ts](file:///d:/Final%20LMS/backend/tests/phase6_admin_course_notifications.test.ts) |
| **Trainer attempts direct `PATCH` tampering on status/review fields** | Rejected with `403`. | [phase5_course_approval_workflow.test.ts](file:///d:/Final%20LMS/backend/tests/phase5_course_approval_workflow.test.ts) |
| **Trainer attempts self-approval or self-publish** | Rejected with `403` / `403 COURSE_APPROVAL_REQUIRED`. | [phase5_course_approval_workflow.test.ts](file:///d:/Final%20LMS/backend/tests/phase5_course_approval_workflow.test.ts) |
| **Student attempts accessing pending, draft, rejected, or unpublished course** | Excluded from catalogue & blocked with `404` on direct access; Admin review history blocked. | [phase5_course_approval_workflow.test.ts](file:///d:/Final%20LMS/backend/tests/phase5_course_approval_workflow.test.ts) |
| **Admin inspects full course -> Rejects -> Requests Revision -> Approves -> Publishes -> Unpublishes -> Archives** | Reject/Revision enforce mandatory feedback (`400 REVIEW_COMMENTS_REQUIRED`); `APPROVED` stays hidden (`publishImmediately: false`) until explicit `/publish`; unpublish & archive preserve historical records; all 9 transitions persisted chronologically in `CourseReviewHistory` and Trainer notified with Admin feedback on every decision. | [phase5_course_approval_workflow.test.ts](file:///d:/Final%20LMS/backend/tests/phase5_course_approval_workflow.test.ts), [phase6_admin_course_notifications.test.ts](file:///d:/Final%20LMS/backend/tests/phase6_admin_course_notifications.test.ts) |
| **Admin Notification Centre, Dashboard & Deep Links** | Admin opens notifications on `/admin/notifications` & `/admin/dashboard`, auto-marks read, and navigates directly to `/admin/courses/:courseId` and `/admin/courses?reviewCourseId=:id`. | Live Chromium session & [AdminNotificationsFlow.test.tsx](file:///d:/Final%20LMS/frontend/src/pages/admin/AdminNotificationsFlow.test.tsx) |
