-- Phase 6: Enrich Notification with deep review links and structured submission metadata
ALTER TABLE "Notification"
  ADD COLUMN IF NOT EXISTS "actionUrl" TEXT,
  ADD COLUMN IF NOT EXISTS "metadata" TEXT;
