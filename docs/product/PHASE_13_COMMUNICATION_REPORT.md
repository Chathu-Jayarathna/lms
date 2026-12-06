# Phase 13 Report: Notifications, Announcements & Learning Communities

**Date:** 2026-12-06  
**Scope:** Existing communication, notification, announcement, and course discussion modules extended in place without duplicate tables or parallel messaging engines.

---

## 1. Summary of Enhancements

### 1.1 Additive Database Schema & Migration
- **Schema file:** `backend/prisma/schema.prisma` (`model User`)
- **Migration:** `backend/prisma/migrations/20261205150000_phase13_communication_engine/migration.sql`
- Added 5 backward-compatible boolean preference columns onto `User` (all defaulting to `true` via `ADD COLUMN IF NOT EXISTS` so existing accounts retain default delivery):
  - `inAppCourseNotifications`
  - `inAppAssessmentNotifications`
  - `inAppDeadlineReminders`
  - `inAppAnnouncementNotifications`
  - `inAppDiscussionNotifications`

**Safe Rollback SQL (if ever needed):**
```sql
ALTER TABLE "User"
  DROP COLUMN IF EXISTS "inAppDiscussionNotifications",
  DROP COLUMN IF EXISTS "inAppAnnouncementNotifications",
  DROP COLUMN IF EXISTS "inAppDeadlineReminders",
  DROP COLUMN IF EXISTS "inAppAssessmentNotifications",
  DROP COLUMN IF EXISTS "inAppCourseNotifications";
```

---

### 1.2 Real Event Triggers, Deduplication & Deadline Reminders
- **Notification Service (`backend/src/services/notificationService.ts`):**
  - Extended `CreateNotificationParams` with optional `courseId`, `senderId`, and `preferenceCategory` (`COURSE`, `ASSESSMENT`, `DEADLINE`, `ANNOUNCEMENT`, `DISCUSSION`, `SYSTEM`), persisting `courseId` and `senderId` on `Notification` creation when provided.
  - Enforced user opt-out preferences before creating non-`SYSTEM` in-app alerts via `isInAppPreferenceEnabled(...)` (mock-safe with `typeof prisma.user?.findUnique === 'function'`).
  - Added 15-minute broadcast deduplication and per-recipient preference filtering in `broadcastCourseAnnouncement(...)`, plus `emailNotifications !== false` checks before optional external email dispatch. External email remains optional with zero paid dependencies.
  - Added `dispatchDueAssignmentRemindersForUser(studentId)` to generate 24-hour deduplicated `COURSE` notifications (`preferenceCategory: 'DEADLINE'`) for `PUBLISHED` assignments due within 48 hours across actively enrolled courses that the student has not yet submitted.
- **Event Call Sites Updated:**
  - `backend/src/controllers/enrollmentController.ts`: attaches `courseId`, `senderId`, and `preferenceCategory: 'COURSE'` on student and trainer enrollment notifications; respects `user.emailNotifications !== false` before enrollment confirmation emails; uses explicit least-privilege `select` when loading the target user.
  - `backend/src/controllers/quizController.ts`: attaches `courseId`, `senderId`, and `preferenceCategory: 'ASSESSMENT'` across quiz publishing, attempt submission, manual grade review, and results release; respects `user.emailNotifications !== false`.
  - `backend/src/controllers/trainerWorkspaceController.ts`: attaches `courseId`, `senderId`, and `preferenceCategory: 'ASSESSMENT'` across assignment publishing, student submission, and assignment grading notifications.

---

### 1.3 Notification Read/Unread Lifecycle & Preferences API
- **Controller (`backend/src/controllers/notificationController.ts`):**
  - `getNotifications`: automatically invokes `notificationService.dispatchDueAssignmentRemindersForUser(userId)` for authenticated `STUDENT` callers before listing and counting notifications.
  - `markAsUnread`: toggles `isRead = false` strictly scoped to `recipientId = userId` (`404` otherwise).
  - `getPreferences` & `updatePreferences`: strict Zod validation across all 7 user communication settings (`emailNotifications`, `studyReminders`, `inAppCourseNotifications`, `inAppAssessmentNotifications`, `inAppDeadlineReminders`, `inAppAnnouncementNotifications`, `inAppDiscussionNotifications`).
- **Routes (`backend/src/routes/notificationRoutes.ts` & `backend/src/routes/studentRoutes.ts`):**
  - Registered `/api/v1/notifications/preferences` (`GET` / `PATCH`) before `/:id`, plus `PATCH /api/v1/notifications/:id/unread`, and mirrored aliases on `/api/v1/student/notifications/*`.

---

### 1.4 Course Discussions, Moderation & Role Security
- **Controller (`backend/src/controllers/trainerWorkspaceController.ts`) & Routes (`backend/src/routes/courseRoutes.ts`):**
  - `listDiscussions`: supports optional `?lessonId=` filtering while preserving active enrollment / course manager authorization via `assertActiveCourseAccess`.
  - `createDiscussionPost`:
    - Validates non-empty trimmed content.
    - Verifies `lessonId` (when provided) belongs to `courseId` (`400` on cross-course lesson IDs).
    - Blocks duplicate identical posts from the same author in the same course/parent thread within 60 seconds (`429 DUPLICATE_DISCUSSION_POST`).
    - Dispatches `DISCUSSION` in-app notifications to the parent thread author (on replies) and course trainer.
  - `deleteDiscussionPost` & `DELETE /api/v1/courses/:courseId/discussions/:discussionId`:
    - Updated route access to `authenticateUser` + controller-enforced authorization: course trainers/admins can moderate/delete any post in their course; learners can delete their own un-locked posts/replies while non-authors (`403`) and locked threads (`403`) are blocked.

---

### 1.5 Frontend User Experience Improvements
- **Types (`frontend/src/types/lms.ts`):** Added `courseId` on `NotificationItem` and `NotificationPreferences` interface.
- **Notifications Center (`frontend/src/pages/student/NotificationsPage.tsx`):**
  - Added **Mark Unread** (`PATCH /api/v1/notifications/:id/unread`) and **Delete** (`DELETE /api/v1/notifications/:id`) controls alongside existing **Mark Read** / **Mark All as Read**.
  - Added **Preferences** modal backed by `GET /api/v1/notifications/preferences` and `PATCH /api/v1/notifications/preferences` across all 7 channels/categories, available to all authenticated roles using the shared notifications center.
- **Course Discussion Workspace (`frontend/src/pages/student/CourseLearningPage.tsx`):**
  - Added inline thread **Reply** composer (hidden when `isLocked`, displaying trainer-lock notice).
  - Added own-post and trainer **Delete** actions, lesson badge display, **Pinned** / **Resolved** / **Locked** badges, and **Filter by Current Lesson** toggle.

---

## 2. Verification & Test Coverage

### 2.1 New & Extended Automated Tests
- **Backend E2E PGlite Suite:** `backend/tests/phase13_communication_engine.test.ts`
  - Verifies double-execution idempotency of `20261205150000_phase13_communication_engine/migration.sql`.
  - Verifies genuine enrollment notifications for learner and trainer.
  - Verifies automatic, deduplicated 48-hour upcoming assignment deadline reminders and assignment submission/grading notifications.
  - Verifies preference strict validation (`400`), announcement opt-out suppression vs. opted-in delivery, broadcast deduplication, read/unread toggle, cross-user `404` isolation, and notification deletion.
  - Verifies course discussion & announcement access controls (`403` for unenrolled learners), cross-course `lessonId` rejection (`400`), 60-second duplicate post protection (`429`), reply notifications, thread locking (`403` replies & author deletes), own-post deletion (`200` when unlocked, `403` for others), and `?lessonId=` filtering.
- **Frontend UI Suite:** `frontend/src/pages/student/StudentPages.test.tsx`
  - Verifies `NotificationsPage` renders notification items and opens the **Notification Preferences** modal with preference toggles and save action.
  - Verifies `CourseLearningPage` renders discussion threads, lesson filter button, and locked-thread trainer moderation indicator.
- **PGlite Forward-Migration Alignment:** Added `laterDirs` sequential migration loop to `phase10_competency_engine.test.ts`, `phase11_personalization_engine.test.ts`, `phase12_local_ai_intelligence.test.ts`, and `phase13_communication_engine.test.ts` (matching `phase5`–`phase9`) so generated Prisma Client scalar fields match test PGlite schemas.

### 2.2 Observed Post-Edit Check Results
1. **`npm run test:backend`:** `29` test files passed (`29/29`); `451 passed | 1 skipped (452)` total tests (existing 1 skipped test in `tests/ai.test.ts`).
2. **`npm run test:frontend`:** `7` test files passed (`7/7`); `76 passed` (`76/76`).
3. **`npm run typecheck`, `npm run lint`, `npm run build`:** All exited with code `0` cleanly across backend and frontend workspaces.
4. **Live Persistent `backend/dev-db` Smoke Verification:**
   - Server auto-applied `20261205150000_phase13_communication_engine` on `backend/dev-db` cleanly at startup.
   - `GET /api/v1/health` -> `200` (`connected: true`)
   - `POST /api/v1/auth/login` (`dev.student.alex@test.tgl.local`) -> `200`
   - `GET /api/v1/notifications` -> `200` (`COUNT: 1`, `UNREAD: 1`)
   - `GET /api/v1/notifications/preferences` -> `200`
   - `PATCH /api/v1/notifications/preferences` (`inAppAnnouncementNotifications: false` & restore `true`) -> `200`
