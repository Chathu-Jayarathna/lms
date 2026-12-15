# TGL LMS — Programme Enrollment Access Control & Security Test Report

**Date:** December 15, 2026  
**Test Suite:** [programme_enrollment_approval.test.ts](file:///d:/Final%20LMS/backend/tests/programme_enrollment_approval.test.ts) (`PGlite` + Full Migrations + `Express` + `Supertest`)

---

## 1. Access Control & Security Matrix Verified

| Attack / Bypass Vector | Expected Behaviour | Observed Result | HTTP Code / Error Code |
| :--- | :--- | :--- | :--- |
| Unauthenticated `POST /api/v1/programmes/:id/enroll-request` | Reject anonymous enrollment requests | Passed — blocked by `authenticateUser` | `401 Unauthorized` |
| Unapproved `STUDENT` calls `POST /api/v1/courses/:courseId/enroll` (`NOT_ENROLLED`) | Block course self-enrollment before programme approval | Passed — blocked by `assertStudentProgrammeApprovalForCourse` | `403 PROGRAMME_APPROVAL_REQUIRED` |
| Unapproved `STUDENT` calls `GET /api/v1/courses/:courseId` | Hide `modules`, `quizzes`, `assignments`; flag `programmeApprovalRequired` | Passed — empty arrays + lock flag returned | `200 OK` (redacted) |
| Unapproved `STUDENT` visits direct `GET /api/v1/courses/:courseId/modules` | Block curriculum syllabus access | Passed — access denied | `403 PROGRAMME_APPROVAL_REQUIRED` |
| Unapproved `STUDENT` visits direct `GET /api/v1/lessons/:lessonId` | Block lesson body & resource URLs | Passed — access denied | `403 PROGRAMME_APPROVAL_REQUIRED` |
| Unapproved `STUDENT` calls `POST /api/v1/quizzes/:quizId/attempts` | Block quiz attempt start | Passed — access denied | `403 PROGRAMME_APPROVAL_REQUIRED` |
| Unapproved `STUDENT` calls `GET /api/v1/uploads/files/:fileId/download` | Block material download | Passed — access denied | `403 PROGRAMME_APPROVAL_REQUIRED` |
| Unapproved `STUDENT` calls `GET /api/v1/courses/:courseId/assignments` | Block assignment details | Passed — access denied | `403 PROGRAMME_APPROVAL_REQUIRED` |
| Unapproved `STUDENT` calls `POST /api/v1/ai/chat` with `courseId` | Block AI Tutor course/lesson context | Passed — access denied | `403 PROGRAMME_APPROVAL_REQUIRED` |
| `PENDING` student attempts lesson or course enrollment | Remain locked until Admin approves | Passed — remains blocked | `403 PROGRAMME_APPROVAL_REQUIRED` |
| `REJECTED` student attempts course enrollment or lesson access | Remain locked after Admin rejection | Passed — remains blocked | `403 PROGRAMME_APPROVAL_REQUIRED` |
| Duplicate `POST /enroll-request` while `PENDING` | Reject without creating duplicate row or notification | Passed — unique constraint + guard | `409 PROGRAMME_ENROLLMENT_ALREADY_PENDING` |
| Student requests enrollment in `DRAFT` programme | Reject requests for unavailable programmes | Passed — only `ACTIVE` allowed | `400 PROGRAMME_NOT_AVAILABLE` |
| `STUDENT` or `INSTRUCTOR` calls `GET /api/v1/admin/programme-enrollments` or `/approve` | Strictly restricted to `Role.ADMIN` | Passed — rejected by `requireRole` | `403 Forbidden` |
| Payload tampering `{ status: 'APPROVED', studentId: otherId }` on `/enroll-request` | Reject tampered payload; derive student strictly from JWT | Passed — rejected by strict Zod schema | `422 Unprocessable Entity` |
| Cross-programme access after approval for Programme A | Student approved for Programme A cannot access Programme B courses | Passed — scoped strictly by `programmeId` | `403 PROGRAMME_APPROVAL_REQUIRED` |
| Duplicate Admin `POST .../approve` on already-approved request | Prevent double approval atomically via `status = PENDING` guard | Passed — atomic guard blocks repeat | `409 REQUEST_ALREADY_PROCESSED` |

---

## 2. Automated Verification Summary

- **Security & Workflow Suite (`tests/programme_enrollment_approval.test.ts`):** `5 / 5` tests passed (`2.63s`).
- **Full Backend Regression (`npx vitest run --maxWorkers=4`):** `42 / 42` test files passed (`507 passed | 1 skipped (508)`).
- **Frontend UI & Access Guard Suite (`npx vitest run`):** `12 / 12` test files passed (`108 / 108` tests).
