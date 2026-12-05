# Phase 5: Organization, Users, and Training Administration Report

**Date:** 2026-12-05
**Repository:** `d:\Final LMS`
**Phase Scope:** Extend existing user, programme, enrollment, and administration modules for real training institutes without duplicating existing tables, routes, or pages.

---

## 1. Multi-Organization Architecture Assessment

Prior to Phase 5, the TGL LMS database schema (`backend/prisma/schema.prisma`) had no `Organization`, `Department`, `Cohort`, or `ProgrammeTrainer` entities, and no `TrainerApprovalStatus` workflow on `User`. All programmes (`ESDP`, `CORPORATE`, `GOVERNMENT`, `PROFESSIONAL`) and users lived inside a single institutional deployment.

### Design Decision: Single-Institute + Additive Departments & Cohorts (No Multi-Tenant Rewrite)

We evaluated adding multi-tenant row-level isolation across every LMS table (`Course`, `Module`, `Lesson`, `Quiz`, `QuizAttempt`, `Enrollment`, `AIConversation`, `Notification`, `AuditLog`) versus extending the existing single-institute schema additively:

1. **Why a multi-tenant rewrite is unnecessary:** The LMS operates as a unified training institute serving employability, corporate partner, government, and professional programmes. Enforcing tenant foreign keys and tenant-scoped query predicates across all 16 existing tables would break existing single-institute queries, complicate course sharing/enrollment across tracks, and risk existing user records.
2. **Additive, backward-compatible model:** We introduced `Organization`, `Department`, `Cohort`, `CohortMember`, and `ProgrammeTrainer` with optional nullable foreign keys (`organizationId`, `departmentId` with `ON DELETE SET NULL`) on `User` and `Programme`, plus `TrainerApprovalStatus` on `User`. Existing courses, modules, quizzes, enrollments, AI conversations, notifications, and audit logs continue operating unchanged, while institutes gain full department, batch/cohort, training group, organization profile, trainer approval, and programme trainer assignment capabilities.

---

## 2. Database Schema & Additive Migration

**Schema File:** `backend/prisma/schema.prisma`
**Migration File:** `backend/prisma/migrations/20261205070000_phase5_organization_training_admin/migration.sql`

### New Enums
- `TrainerApprovalStatus`: `NONE`, `PENDING`, `APPROVED`, `REJECTED`
- `CohortType`: `COHORT`, `BATCH`, `TRAINING_GROUP`
- `CohortStatus`: `PLANNED`, `ACTIVE`, `COMPLETED`, `ARCHIVED`
- `CohortMemberStatus`: `ACTIVE`, `COMPLETED`, `WITHDRAWN`
- `TrainerAssignmentRole`: `LEAD_TRAINER`, `CO_TRAINER`, `MENTOR`

### Additive Models & Columns
- **`Organization`**: Institute profile (`name`, `slug` unique, `code`, `description`, `contactEmail`, `contactPhone`, `website`, `address`, `timezone`, `isDefault`). Migration seeds default record `'Thakral Global Learning Institute'` (`slug = 'tgl-institute'`) only if missing.
- **`Department`**: Departmental units under an organization (`organizationId`, `name`, `code`, `description`, `headTrainerId`, `isActive`, unique `[organizationId, name]`).
- **`Cohort`**: Unifies Cohorts, Batches, and Training Groups (`cohortType`, `status`, `programmeId`, `departmentId`, `leadTrainerId`, `startDate`, `endDate`, `maxCapacity`).
- **`CohortMember`**: Learner/user roster join table (`cohortId`, `userId`, `status`, `notes`, `joinedAt`, unique `[cohortId, userId]`).
- **`ProgrammeTrainer`**: Assigns approved trainers to training programmes (`programmeId`, `trainerId`, `assignmentRole`, `assignedById`, `assignedAt`, unique `[programmeId, trainerId]`).
- **`User` additive columns**: `trainerApprovalStatus` (default `'NONE'`), `trainerApprovedAt`, `trainerApprovedById`, `trainerApprovalNote`, `organizationId`, `departmentId`. Migration automatically backfills pre-existing `User` rows with `role = 'INSTRUCTOR'` and `trainerApprovalStatus = 'NONE'` to `'APPROVED'` so existing trainers continue working seamlessly.
- **`Programme` additive columns**: `organizationId`, `departmentId`.

### Rollback Instructions (Non-Destructive Reversal)
If Phase 5 structures must be removed manually in PostgreSQL, run the following ordered DDL (note that data stored solely in the new Phase 5 columns/tables will be dropped):

```sql
ALTER TABLE "Programme" DROP CONSTRAINT IF EXISTS "Programme_departmentId_fkey";
ALTER TABLE "Programme" DROP CONSTRAINT IF EXISTS "Programme_organizationId_fkey";
ALTER TABLE "User" DROP CONSTRAINT IF EXISTS "User_departmentId_fkey";
ALTER TABLE "User" DROP CONSTRAINT IF EXISTS "User_organizationId_fkey";

ALTER TABLE "Programme" DROP COLUMN IF EXISTS "departmentId", DROP COLUMN IF EXISTS "organizationId";
ALTER TABLE "User"
  DROP COLUMN IF EXISTS "departmentId",
  DROP COLUMN IF EXISTS "organizationId",
  DROP COLUMN IF EXISTS "trainerApprovalNote",
  DROP COLUMN IF EXISTS "trainerApprovedById",
  DROP COLUMN IF EXISTS "trainerApprovedAt",
  DROP COLUMN IF EXISTS "trainerApprovalStatus";

DROP TABLE IF EXISTS "ProgrammeTrainer";
DROP TABLE IF EXISTS "CohortMember";
DROP TABLE IF EXISTS "Cohort";
DROP TABLE IF EXISTS "Department";
DROP TABLE IF EXISTS "Organization";

DROP TYPE IF EXISTS "TrainerAssignmentRole";
DROP TYPE IF EXISTS "CohortMemberStatus";
DROP TYPE IF EXISTS "CohortStatus";
DROP TYPE IF EXISTS "CohortType";
DROP TYPE IF EXISTS "TrainerApprovalStatus";
DELETE FROM "_tgl_devdb_migrations" WHERE "name" = '20261205070000_phase5_organization_training_admin';
```

---

## 3. Backend Implementation Summary

### Security & Authorization Hardening
- **`backend/src/middlewares/auth.ts` & `backend/src/types/auth.ts`**: Selects `trainerApprovalStatus`, `organizationId`, and `departmentId` directly from PostgreSQL on every authenticated request (`authenticateUser` / `optionalAuthenticateUser`), ensuring role, suspension, and trainer approval transitions apply immediately even to existing JWT sessions.
- **`backend/src/middlewares/requireRole.ts`**: Enforces `TRAINER_APPROVAL_REQUIRED` (`403 Forbidden`) when `role === 'INSTRUCTOR'` and `trainerApprovalStatus` is `'PENDING'` or `'REJECTED'`, blocking instructor dashboards, course authoring, quiz creation, and grading until an Administrator approves the trainer.

### Extended Controllers, Validations & Routes
All new administration endpoints extend the existing `/api/v1/admin` and `/api/v1/programmes` routers rather than introducing duplicate routes:
- **`backend/src/controllers/adminUserController.ts` & `backend/src/validations/adminUserValidation.ts`**:
  - Extended `GET /api/v1/admin/users`: Added `trainerApprovalStatus`, `departmentId`, `organizationId`, and `cohortId` filtering plus `pendingTrainersCount` summary and `department`/`cohortMemberships` metadata.
  - Extended `GET /api/v1/admin/users/:id`: Returns `organization`, `department`, `trainerApprovalStatus`, `cohortMemberships`, `programmeAssignments`, and merged `activityHistory` (both actor and target `AuditLog` events).
  - Extended `POST /api/v1/admin/users`: Supports optional `departmentId`, `organizationId`, and `trainerApprovalStatus`.
  - Extended `PATCH /api/v1/admin/users/:id/role`: Sets `trainerApprovalStatus = 'APPROVED'` when an Admin promotes a user to `INSTRUCTOR`.
  - New `PATCH /api/v1/admin/users/:id/trainer-approval`: Transitions trainer approval (`PENDING`, `APPROVED`, `REJECTED`) with audit logging and in-app notification.
  - New `PATCH /api/v1/admin/users/:id/department`: Reassigns user department and syncs organization linkage with audit logging.
  - New `POST /api/v1/admin/users/bulk`: Audited bulk operations (`ACTIVATE`, `SUSPEND`, `DEACTIVATE`, `APPROVE_TRAINERS`, `ASSIGN_DEPARTMENT`, `ASSIGN_COHORT`), preserving self-deactivation and last-active-admin safety guards.
  - New `PATCH /api/v1/admin/enrollments/:enrollmentId/status`: Admin control over student enrollment status (`ACTIVE`, `COMPLETED`, `DROPPED`) with audit logging and learner notification.
- **`backend/src/controllers/adminOrganizationController.ts` & `backend/src/validations/organizationValidation.ts`**:
  - `GET/PATCH /api/v1/admin/organization`: Institute profile & structure overview.
  - `GET/POST/PATCH/DELETE /api/v1/admin/departments`: Department CRUD.
  - `GET/POST/PATCH/DELETE /api/v1/admin/cohorts`, `POST /api/v1/admin/cohorts/:id/members`, `DELETE /api/v1/admin/cohorts/:id/members/:userId`: Cohorts/Batches/Training Groups management and capacity-checked member roster assignments.
  - `GET/POST/DELETE /api/v1/admin/programmes/:programmeId/trainers`: Programme trainer assignments (`LEAD_TRAINER`, `CO_TRAINER`, `MENTOR`), rejecting `PENDING` or `REJECTED` trainers with `400 TRAINER_NOT_APPROVED`.
- **`backend/src/controllers/programmeController.ts` & `backend/src/validations/programmeValidation.ts`**: Supports `departmentId`/`organizationId` linkage and includes `department` and `trainerAssignments` metadata cleanly.
- **`backend/prisma/seed.ts`**: Extended non-production idempotent seed (`Section 10`) to upsert default organization, 2 departments (`Employability & Workplace Skills`, `Enterprise Technology & Cloud`), sample cohort `ESDP Batch 2026-A`, sample cohort memberships, and `ProgrammeTrainer` assignments.

---

## 4. Frontend Administration UI Extensions

- **`frontend/src/types/lms.ts`**: Added Phase 5 TypeScript interfaces (`OrganizationProfile`, `DepartmentItem`, `CohortItem`, `CohortMemberItem`, `ProgrammeTrainerItem`, `TrainerApprovalStatus`) and extended existing admin types.
- **`frontend/src/pages/admin/OrganizationAdminPage.tsx`** (`/admin/organization` registered in `frontend/src/App.tsx` and linked from `frontend/src/components/layouts/AdminLayout.tsx`):
  - Single unified tabbed portal (`Cohorts, Batches & Groups`, `Departments`, `Organization Profile`) with cohort roster modal for multi-user assignment/removal.
- **`frontend/src/pages/admin/UserDirectoryPage.tsx`**:
  - Added `Pending Trainers` quick toggle filter, `Department` and `Cohort` filter dropdowns, row multi-select checkboxes + Bulk Actions Bar (`Activate`, `Suspend`, `Deactivate`, `Approve as Trainers`, `Assign Department`, `Assign to Cohort`), inline `Approval` review modal, and optional Department / Trainer Approval selectors inside the `Create User Account` modal.
- **`frontend/src/pages/admin/UserDetailPage.tsx`**:
  - Displays Organization, interactive Department selector, Trainer Approval status + modal, Student enrollment status selector (`ACTIVE`/`COMPLETED`/`DROPPED`), Cohort/Batch memberships, Assigned Training Programmes, and Security Audit & Activity History timeline.
- **`frontend/src/pages/admin/ProgrammeManagementPage.tsx`**:
  - Added Department selector on Create/Edit Programme and a `Trainers` action button + modal on each programme card to assign/remove approved trainers.

---

## 5. Verification & Test Results

All checks below ran after the final code edit.

| Check / Suite | Scope & Environment | Exact Result |
|---|---|---|
| `npm run typecheck` | Backend & Frontend (`tsc --noEmit`) | Passed (0 errors) |
| `npm run lint` | Backend & Frontend (`eslint src`) | Passed (0 errors) |
| `npm run build` | Backend `tsc` + Frontend `tsc && vite build` | Passed |
| `npm run test:frontend` | Vitest + React Testing Library (`7` files including `AdminPages.test.tsx`) | **70 passed (70)** |
| `npm run test:backend` | Full backend Vitest suite (`21` files including `phase5_organization_admin.test.ts`) | **424 passed \| 1 skipped (425)** *(1 pre-existing OpenAI skip in `tests/ai.test.ts` since AI uses Ollama)* |
| Live `backend/dist/server.js` + `backend/dev-db` verification | Started production bundle against persistent `backend/dev-db`, verified `/health/ready`, logged in as `admin@tgl.local`, queried `/api/v1/admin/organization`, `/api/v1/admin/users`, and `/admin/organization` | Ready (`HTTP 200`); `Thakral Global Learning Institute` (`tgl-institute`) auto-provisioned; **17** existing users preserved; **3** existing instructors backfilled to `APPROVED`; SPA `/admin/organization` returned HTTP 200 *(interactive browser clicking on new UI was tested via Vitest/RTL rather than live Playwright/Chromium)* |

### Phase 5 End-to-End Workflows Verified Against Real PGlite PostgreSQL (`backend/tests/phase5_organization_admin.test.ts`)
1. **Additive migration preservation & backfill:** Applied `init -> phase1 -> phase2`, inserted legacy `ADMIN`, `INSTRUCTOR`, and `Programme` records, then executed `20261205070000_phase5_organization_training_admin` twice (idempotency check) — confirmed zero data loss and automatic backfill of existing `INSTRUCTOR` to `TrainerApprovalStatus.APPROVED`.
2. **Admin creates a user:** Created Student and `PENDING` Instructor accounts linked to a newly created Department, verified search & department filters.
3. **Admin approves a trainer:** Confirmed `PENDING` trainer received `403 TRAINER_APPROVAL_REQUIRED` on `/api/v1/instructor/dashboard` and `POST /api/v1/courses`, then immediately succeeded (`201 Created`) after Admin called `PATCH /api/v1/admin/users/:id/trainer-approval` (`APPROVED`).
4. **Admin assigns a trainer to a programme:** Assigned approved trainer (`LEAD_TRAINER`) via `POST /api/v1/admin/programmes/:programmeId/trainers` (`201`) and verified `400 INVALID_TRAINER_ROLE` rejection for non-trainer accounts.
5. **Admin assigns students to a cohort:** Created batch `ESDP Batch Alpha-2026`, assigned members via both `POST /api/v1/admin/cohorts/:id/members` and `POST /api/v1/admin/users/bulk` (`ASSIGN_COHORT`), and verified `/api/v1/admin/users?cohortId=...`.
6. **Account suspension/reactivation & permission updates:** Verified active student JWT immediately returned `403 ACCOUNT_DISABLED` when suspended and `200 OK` when reactivated; verified student role promotion to `INSTRUCTOR` unlocked instructor endpoints immediately; verified Admin enrollment status override (`COMPLETED`) and `AuditLog` persistence.
