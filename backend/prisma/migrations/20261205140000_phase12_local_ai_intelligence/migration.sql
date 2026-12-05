-- Phase 12: Zero-Cost Local AI Learning Intelligence Provenance & Evaluation Audit Columns
-- Additive, idempotent migration preserving all existing AI conversations and messages.

ALTER TABLE "AIMessage"
    ADD COLUMN IF NOT EXISTS "provider" TEXT,
    ADD COLUMN IF NOT EXISTS "model" TEXT,
    ADD COLUMN IF NOT EXISTS "mode" TEXT,
    ADD COLUMN IF NOT EXISTS "latencyMs" INTEGER,
    ADD COLUMN IF NOT EXISTS "isGrounded" BOOLEAN;

CREATE INDEX IF NOT EXISTS "AIMessage_mode_idx" ON "AIMessage"("mode");
