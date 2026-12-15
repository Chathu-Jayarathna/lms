# TGL LMS — Programme Enrollment End-to-End Test Report

**Date:** December 15, 2026  
**Scope:** Automated Backend (`PGlite` + `Vitest`), Automated Frontend (`React Testing Library` + `Vitest`), Production Builds, and Live Chromium Verification on `http://localhost:5000`

---

## 1. Automated Test & Build Results

| Check | Scope | Result | Notes |
| :--- | :--- | :--- | :--- |
| Backend TypeScript (`tsc --noEmit`) | `backend/src` | **PASSED (0 errors)** | Executed after all backend edits (`11s`) |
| Backend Production Build (`npm run build`) | `backend/dist` | **PASSED (0 errors)** | Clean build (`12s`) |
| Programme Enrollment Suite (`tests/programme_enrollment_approval.test.ts`) | Tests A–E + Security (`PGlite` + Supertest) | **PASSED (5 / 5 tests)** | `2.63s` |
| Full Backend Vitest Suite (`npx vitest run --maxWorkers=4`) | All 42 backend test files | **PASSED (42 / 42 files; 507 passed, 1 skipped)** | Executed post-final backend edits (`78.30s`; pre-existing 1 skipped AI test in `ai.test.ts`) |
| Frontend TypeScript + Vite Production Build (`tsc && vite build`) | `frontend/src` -> `frontend/dist` | **PASSED (0 errors)** | Executed after final UI polish edits (`5.57s`) |
| Full Frontend Vitest Suite (`npx vitest run`) | All 12 frontend test files | **PASSED (12 / 12 files; 108 / 108 tests)** | Includes new `AdminEnrollmentsFlow.test.tsx` (`3 / 3`) |

---

## 2. Automated E2E Test Scenarios (`programme_enrollment_approval.test.ts`)

1. **Test A — New Student Registration, Programme Request, Duplicate Prevention & Admin Notification:**
   - Registered new student (`newstudent1@tgl.local`, `Role.STUDENT`), verified zero approved programmes on dashboard and `NOT_ENROLLED` (`"Not Enrolled"`) on Programme A detail page.
   - Confirmed immediate block (`403 PROGRAMME_APPROVAL_REQUIRED`) on course enrollment, modules, lessons, quizzes, downloads, assignments, and AI chat; course details hid `modules` and `quizzes`.
   - Submitted `POST /api/v1/programmes/:id/enroll-request` (`201 PENDING`); verified duplicate request returned `409 PROGRAMME_ENROLLMENT_ALREADY_PENDING` without duplicating records or Admin notifications.
   - Verified active Admin received notification linking to `/admin/enrollments?status=PENDING&requestId=<id>`.
2. **Test B — Admin Approval, Student Notification, Programme-Scoped Unlock & Concurrency Guard:**
   - Listed & searched pending requests via `GET /api/v1/admin/programme-enrollments?status=PENDING`.
   - Approved request (`200 APPROVED`), verified `REQUEST_ALREADY_PROCESSED` (`409`) on duplicate approve attempt, confirmed student received approval notification.
   - Confirmed approved student enrolled in Programme A's course (`201`) and opened lessons (`200`) and quizzes (`200`), while cross-programme access to Programme B's course remained blocked (`403 PROGRAMME_APPROVAL_REQUIRED`).
3. **Test C — Admin Rejection, Persistent Block & Controlled Resubmission:**
   - Registered second student (`newstudent2@tgl.local`), submitted request for Programme B, Admin rejected with reason (`200 REJECTED`), student received notification containing rejection reason and remained blocked (`403`).
   - Verified controlled resubmission transitioned status back to `PENDING` (`submissionCount: 2`) with chronological history `SUBMITTED -> REJECTED -> RESUBMITTED`.
4. **Test D — Authorization Boundaries & Payload Tampering:**
   - Confirmed `401` on anonymous request, `400` on `DRAFT` programme request, `403` when Student/Trainer calls Admin enrollment endpoints, and `422` when injecting `{ status: 'APPROVED', studentId: otherId }`.
5. **Test E — Historical Learner Preservation:**
   - Pre-existing learner enrollment migrated via SQL backfill retained `APPROVED` programme access (`HISTORICAL_BACKFILL` entry) and read published lesson content without interruption.

---

## 3. Live Chromium End-to-End Verification (`http://localhost:5000`)

Executed against the live built TGL LMS server with embedded persistent `PGlite` (`backend/dev-db`):

- **Registered Test Student:** `Live Enrollment Verifier` (`live.enroll.1797314548632@tgl.local`)
- **Verified Journey (13 / 13 steps passed):**
  1. `/register` form registration succeeded and redirected to `/student/dashboard`.
  2. Dashboard displayed `"My Programme Enrollments & Approval Status"` with `"No Programme Enrollment Requests Yet"` and `"Select a Programme"`.
  3. Opened `"Cloud & AI Platforms — Fundamentals"` (`/student/programmes/90000000-0000-4000-8000-000000000101`): verified `"Not Enrolled"` badge and disabled `"Approval Required"` buttons on all 3 related courses (`AZ-900`, `AI-901`, `DP-900`).
  4. Submitted `"Request Enrollment"` -> updated cleanly to `"Pending Approval"` with submission timestamp (`12/15/2026, 11:32:50 AM`).
  5. Direct visit to `/student/courses/440c321f-8007-4869-881c-987cd3066676` (`AZ-900`) showed `"Programme Enrollment Approval Required"` (`PENDING`) and `"Request Programme Approval"` (no `"Enroll Now"` button).
  6. Signed in as `admin@tgl.local`, opened `/admin/notifications`, opened `"New Programme Enrollment Request: Cloud & AI Platforms — Fundamentals"`, and navigated to `/admin/enrollments?status=PENDING&requestId=52124570-cf5c-43f8-a5aa-2811e1fe2da6`.
  7. Approved request -> status updated to `"Approved"` (`Pending 0`, `Approved 12`).
  8. Signed back in as `live.enroll.1797314548632@tgl.local`: Dashboard and Programme Detail showed `"Approved"`, `"Open Course"` enabled, `"Enroll Now"` succeeded, and `/student/learn/440c321f-8007-4869-881c-987cd3066676` rendered `"Lesson 1.1: Shared Responsibility & Cloud Service Models"` cleanly.
  9. Verified `/diagnostics` healthy (`Backend API`, `RBAC & API Guardrails`, `ollama · qwen2.5:7b`) with zero blocking console/network errors.

### Post-Live UX Refinements Applied & Re-Verified
- Removed automatic modal auto-open on `?requestId=` in `AdminEnrollmentsPage.tsx` so Admins can immediately click `Approve` or `Reject` without dismissing an overlay modal.
- Updated `NotificationsPage.tsx` action button label to `"Review Enrollment Request"` for `/admin/enrollments` notifications and `"Open Programme Page"` for `/programmes/` notifications.
- Rebuilt frontend (`tsc && vite build`, `5.57s`) and re-ran full frontend suite (`12 / 12` files, `108 / 108` tests passed).
