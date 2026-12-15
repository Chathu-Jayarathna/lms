# Phase 6 Report — Admin Notifications for Trainer Course Submissions

**Project:** TGL — AI-Powered Learning Management System (`d:\Final LMS`)  
**Phase:** Phase 6 — Admin Notifications for Trainer Course Submissions  
**Date:** 2026-12-15  

---

## 1. Executive Summary

Phase 6 upgraded the existing LMS notification infrastructure, course submission lifecycle, Trainer decision alerts, and Administrator UI to deliver reliable, deduplicated, deeply-linked notifications whenever a Trainer submits a validated course for administrative review:

- **Validated Trigger & Deduplication:** Submission notifications trigger only after `submitForApproval` validation passes and an atomic conditional `Course` transition (`updateMany` guarding `approvalStatus != PENDING_REVIEW` and `publicationStatus != ARCHIVED`) commits `PENDING_REVIEW` (`PENDING_APPROVAL`). Draft creations, draft edits, invalid structures, unauthorized attempts, sequential retries, and concurrent submission bursts produce zero duplicate notifications.
- **Complete Notification Payload:** Each alert persists `recipientId`, `senderId`, `courseId`, `type: COURSE`, `isRead: false`, `actionUrl`, structured JSON `metadata` (parsed into `meta`), and readable text including **Course Title**, **Trainer Name**, **Programme**, **Certification Alignment**, **Submission Date**, **Course Status**, and **Admin Review Link**.
- **Admin Notification Interface & Trainer Decision Alerts:** Admins receive alerts in the header notification badge, sidebar `Notifications` badge, Admin Dashboard **Pending Course Approval Queue & Admin Notification Feed**, and **Admin Notification Centre**, with 1-click navigation to `/admin/courses/:courseId` and `/admin/courses?reviewCourseId=:courseId`. Trainers receive feedback-enriched notifications on `APPROVED`, `PUBLISHED`, `REJECTED`, and `REVISION_REQUIRED`.

---

## 2. Backend & Database Changes

### Schema & Migration
- [schema.prisma](file:///d:/Final%20LMS/backend/prisma/schema.prisma): Added nullable `actionUrl String?` and `metadata String?` fields on `model Notification` while preserving existing `recipientId`, `senderId`, `courseId`, `type`, `isRead`, and `createdAt` columns and indexes.
- [migration.sql](file:///d:/Final%20LMS/backend/prisma/migrations/20261215140000_phase6_notification_review_links/migration.sql): Idempotently executes `ALTER TABLE "Notification" ADD COLUMN IF NOT EXISTS "actionUrl" TEXT, ADD COLUMN IF NOT EXISTS "metadata" TEXT;`.

### Services & Controllers
- [notificationService.ts](file:///d:/Final%20LMS/backend/src/services/notificationService.ts):
  - Extended `CreateNotificationParams` with `actionUrl`, `metadata`, `deduplicationKey`, and `bypassPreferences`.
  - Added `parseNotificationMetadata` and cycle-scoped deduplication filtering so retries are suppressed while subsequent genuine resubmissions after Admin review continue delivering alerts.
- [notificationController.ts](file:///d:/Final%20LMS/backend/src/controllers/notificationController.ts):
  - Enriched `getNotifications`, `markAsRead`, and `markAsUnread` responses with parsed `meta` and resolved `actionUrl` fallbacks while keeping user-scoped ownership filters (`where: { id, recipientId: userId }`).
- [courseController.ts](file:///d:/Final%20LMS/backend/src/controllers/courseController.ts):
  - `submitForApproval`: Replaced non-atomic update with conditional `updateMany` transition (`400 ALREADY_PENDING_REVIEW` on race/retry), notified all `ACTIVE` `Role.ADMIN` recipients (excluding suspended/inactive accounts, trainers, and students) with full 7-field text + structured `metadata` and `actionUrl: /admin/courses/:courseId`.
  - `reviewCourse`, `publishCourse`, and Admin direct `updateCourse` publish: Enriched Trainer notifications with `courseId`, `senderId`, `actionUrl: /instructor/courses/:courseId/edit`, structured `meta`, and Admin review feedback on `REJECTED`, `REVISION_REQUIRED` (`CHANGES_REQUESTED`), `APPROVED`, and `PUBLISHED`.
- [dashboardController.ts](file:///d:/Final%20LMS/backend/src/controllers/dashboardController.ts):
  - Extended `getAdminDashboard` with `pendingApprovalCourses`, `courses.pendingApprovalCoursesCount`, `unreadNotificationsCount`, and `recentNotifications`.

---

## 3. Frontend Admin & Trainer Notification Interfaces

- [lms.ts](file:///d:/Final%20LMS/frontend/src/types/lms.ts): Added `NotificationMeta`, `NotificationItem.actionUrl`, `NotificationItem.meta`, and `AdminDashboardOverview` pending queue & notification fields.
- [DashboardLayout.tsx](file:///d:/Final%20LMS/frontend/src/components/layouts/DashboardLayout.tsx): Syncs unread count across both the top-bar Bell badge and sidebar `Notifications` nav badge with periodic polling and `tgl:notifications-updated` event listener.
- [NotificationsPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/student/NotificationsPage.tsx):
  - Displays role-aware **Admin Notification Centre** header, `All` / `Unread` / `Courses` / `Assessments` / `Announcements` tabs, structured metadata chips (Trainer, Programme, Certification Alignment, Course Status), **Open Notification** detail modal (automatically marking unread items as read on open), **Review Submitted Course** / **Open Course Editor** links, Mark Read/Unread toggles, Mark All as Read, and Delete.
- [AdminDashboardPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/admin/AdminDashboardPage.tsx): Added **Pending Course Approval Queue** and **Admin Notification Feed** cards with unread status badges, **Mark Read**, **Review**, and **Open** navigation actions.
- [CourseOversightPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/admin/CourseOversightPage.tsx): Supports `?reviewCourseId=:id` and `?lifecycle=PENDING_APPROVAL` query deep-links.

---

## 4. Test Coverage & Verified Results

### A. Phase 6 Backend Notification E2E Suite
- **Test File:** [phase6_admin_course_notifications.test.ts](file:///d:/Final%20LMS/backend/tests/phase6_admin_course_notifications.test.ts) (PGlite + all SQL migrations).
- **Verified Cases (`4 / 4` passed):**
  1. Confirms `0` notifications on Trainer draft creation, draft edits, failed submission validation (`0` modules -> `400 COURSE_EMPTY_MODULES`), student attempt (`403`), and cross-trainer attempt (`403`).
  2. Verifies multi-Admin delivery (active `admin1` & `admin2` receive unread notifications with all 7 fields, `courseId`, `senderId`, `actionUrl: /admin/courses/:id`, while suspended Admin, Student, and other Trainer receive none); verifies `/api/v1/notifications?status=UNREAD`, `/api/v1/admin/dashboard`, security denial (`404`) when Student/Trainer attempt `PATCH /notifications/:id/read`, Admin opening `/api/v1/courses/:courseId`, marking notification read, and preservation in notification history.
  3. Verifies zero duplicate notifications across both sequential retries (`400 ALREADY_PENDING_REVIEW`) and concurrent parallel `POST /submit-for-approval` requests (`1 x 200`, `2 x 400`, exactly `1` notification per Admin).
  4. Verifies Trainer receives decision notifications containing Admin feedback and `actionUrl` on `REJECTED`, fresh resubmission alert to Admins, `REVISION_REQUIRED` with comments, `APPROVED`, and `PUBLISHED`.

### B. Full Backend & Frontend Verification
- **Backend Build & Vitest (`cd backend; npm run build; npx vitest run --maxWorkers=4`):**
  - TypeScript build (`tsc`): **0 errors**.
  - Vitest suite: **40 / 40 test files passed**, **499 tests passed, 1 skipped** (in `tests/ai.test.ts`).
- **Frontend Vitest & Production Build (`cd frontend; npx vitest run --maxWorkers=4; npm run build`):**
  - Vitest suite (including [AdminNotificationsFlow.test.tsx](file:///d:/Final%20LMS/frontend/src/pages/admin/AdminNotificationsFlow.test.tsx)): **10 / 10 test files passed**, **104 / 104 tests passed**.
  - Vite + TypeScript build (`tsc && vite build`): **0 errors** (`1682` modules transformed in `4.68s`).
