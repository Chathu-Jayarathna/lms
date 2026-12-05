-- Phase 13: Notifications, Announcements & Learning Communities
-- Additive migration adding granular notification preference controls on User.

ALTER TABLE "User"
    ADD COLUMN IF NOT EXISTS "inAppCourseNotifications" BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN IF NOT EXISTS "inAppAssessmentNotifications" BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN IF NOT EXISTS "inAppDeadlineReminders" BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN IF NOT EXISTS "inAppAnnouncementNotifications" BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN IF NOT EXISTS "inAppDiscussionNotifications" BOOLEAN NOT NULL DEFAULT true;
