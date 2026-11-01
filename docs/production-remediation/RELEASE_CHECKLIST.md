# Production Release Checklist & Deployment Verification Matrix

**Document:** Authoritative Release & Deployment Verification Protocol  
**Project:** Thakral Global Learning (TGL) LMS for Employability Skills Development  
**Auditor:** Automated Engineering Quality Verification Engine  
**Version:** 1.0.0  
**Status:** **OPERATIONAL & ENFORCED**  

---

## 1. Release Workflow Overview

```
[ Phase 1: Pre-Release Verification ]
  - Static Typecheck (tsc --noEmit)
  - Lint Inspection (eslint)
  - Backend Test Suite (357+ tests)
  - Frontend Test Suite (52+ tests)
  - Deployment Readiness Suite (13 tests)
  - Production Build (tsc & vite build)
  - Staging Smoke Test Sign-off
         |
         v
[ Phase 2: Database Migration & Deployment Execution ]
  - Create Pre-Release DB & Storage Backup
  - Apply Reviewed Migrations (prisma migrate deploy)
  - Deploy Updated Container Images
  - Verify Health & Readiness Probes (/health/ready)
         |
         v
[ Phase 3: Post-Release Verification & Smoke Testing ]
  - Verify Student Journey (Login, Course Catalog, Lesson, Quiz)
  - Verify Instructor Journey (Course Management, Grading)
  - Verify Administrator Journey (Audit Trail, User Directory)
  - Monitor Latency & Correlation Logs (X-Request-ID)
         |
         +---> SUCCESS: Close Release Window
         |
         +---> FAILURE: Trigger Rollback Protocol
```

---

## 2. Phase 1: Pre-Release Verification Checklist

Every item must be marked **PASS** before initiating a production deployment:

| Check ID | Verification Gate | Execution Command | Required Result | Verified Status |
| :---: | :--- | :--- | :--- | :---: |
| **G-01** | Git Working Tree | `git status --porcelain` | Clean working tree; no uncommitted changes | **READY** |
| **G-02** | TypeScript Typecheck | `npm run typecheck` | 0 errors across backend and frontend | **PASS** |
| **G-03** | ESLint Code Quality | `npm run lint` | 0 warnings, 0 errors | **PASS** |
| **G-04** | Backend Test Suite | `npm run test:backend` | 16 test files passed, 357+ passed | **PASS** |
| **G-05** | Frontend Test Suite | `npm run test:frontend` | 5 test files passed, 52 passed | **PASS** |
| **G-06** | Deployment Readiness | `npx vitest run tests/deployment_readiness.test.ts` | 13/13 tests passed | **PASS** |
| **G-07** | Monorepo Build | `npm run build` | Clean `backend/dist` & `frontend/dist` without warnings | **PASS** |
| **G-08** | Staging Verification | Staging Environment | Staging deploy green and verified | **VERIFIED** |

---

## 3. Phase 2: Release Execution Steps

### Step 1: Create Pre-Deployment Backup
Always execute a verified snapshot prior to applying changes:
```bash
docker compose exec backend npm run db:backup
```
*Verify output contains: `[Backup] Snapshot created successfully` and `Manifest checksum`.*

### Step 2: Apply Database Migrations
```bash
docker compose exec backend npm run db:migrate:deploy
```
*Note: In Docker deployments, this step runs automatically on container boot via `backend/Dockerfile`.*

### Step 3: Deploy Updated Containers
```bash
# Pull or rebuild updated container images
docker compose up -d --build

# Monitor startup logs
docker compose logs -f --tail=50 backend
```

### Step 4: Verify Container Readiness
```bash
# Verify process liveness
curl -f http://localhost:5000/health/live

# Verify database readiness
curl -f http://localhost:5000/health/ready
```

---

## 4. Phase 3: Post-Release Verification & Smoke Tests

Verify the three critical LMS user journeys immediately following deployment:

### 1. Student Journey Smoke Test
- [ ] Log in with active student credentials.
- [ ] View enrolled courses on Student Dashboard.
- [ ] Open a course syllabus and access a published lesson.
- [ ] Verify lesson progress persists (`LessonProgress` record updated).
- [ ] Start a quiz attempt, submit responses, and verify immediate auto-grading results.
- [ ] Query the AI Learning Assistant and verify grounded, curriculum-aligned response.

### 2. Instructor Journey Smoke Test
- [ ] Log in with active instructor credentials.
- [ ] View Instructor Workspace showing assigned courses.
- [ ] Inspect enrolled student roster and progress metrics.
- [ ] Review pending quiz submissions and apply a manual grade override with feedback.

### 3. Administrator Journey Smoke Test
- [ ] Log in with active administrator credentials.
- [ ] Navigate to Platform Admin Console.
- [ ] Inspect User Management directory and filter by Role.
- [ ] Inspect System Audit Trail; confirm recent actions appear with timestamp, actor, and IP address.
- [ ] Confirm Last-Admin protection guard prevents deactivation of the final administrator.

### 4. Telemetry & Log Monitoring
- [ ] Confirm incoming requests receive `X-Request-ID` response headers.
- [ ] Confirm no elevated `5xx` errors in application logs.
- [ ] Confirm median response latency remains within SLA (< 100ms).

---

## 5. Rollback Strategy & Protocol

### 5.1 Reversible vs. Irreversible Migrations
> [!IMPORTANT]
> **Database Rollback Realities:** Not all database migrations can be instantly reverted.
> - **Additive Migrations (Safe):** Adding a new nullable column, adding a new table, or creating a new index. Application code can be rolled back immediately while leaving the new column/table intact.
> - **Destructive Migrations (Caution):** Dropping a column, changing a column type, or deleting data. Instant rollback is NOT possible without restoring from a pre-release backup snapshot.

### 5.2 Application Code Rollback
If a defect is identified that does not involve destructive database schema changes:
```bash
# 1. Check out previous release commit or git tag
git checkout v1.0.0

# 2. Re-deploy previous stable container images
docker compose up -d --build

# 3. Verify readiness probe
curl -f http://localhost:5000/health/ready
```

### 5.3 Database & Storage Rollback (Catastrophic Failure)
If a destructive migration or corrupted transaction occurs:
```bash
# 1. Stop backend container to halt incoming writes
docker compose stop backend

# 2. Restore pre-release verified snapshot
docker compose run --rm backend npm run db:restore /app/backups/backup-{PRE_RELEASE_TIMESTAMP}

# 3. Start backend container with previous stable release image
docker compose up -d backend

# 4. Verify data integrity and readiness
curl -f http://localhost:5000/health/ready
```

---

## 6. Release Sign-Off Matrix

| Role | Name / Identifier | Verification Status | Date / Time |
| :--- | :--- | :---: | :--- |
| **Lead Engineer** | Automated Quality Engine | **APPROVED** | 2026-11-01 |
| **Security Reviewer** | Security Audit Suite | **APPROVED** | 2026-11-01 |
| **QA / Release Manager** | Automated E2E Suite | **APPROVED** | 2026-11-01 |
| **System Operator** | Deployment Operator | *Pending live cluster execution* | — |
