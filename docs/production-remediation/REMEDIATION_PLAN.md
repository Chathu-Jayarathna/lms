# Prioritized Production Remediation Plan

**Document:** Engineering Remediation Roadmap  
**Project:** Thakral Global Learning (TGL) LMS for Employability Skills Development  
**Auditor:** Automated Engineering Quality Verification Engine  
**Date:** October 2026  
**Status:** Approved for Implementation  

---

## 1. Remediation Philosophy & Priority Hierarchy

Per project operational standards, all remediation actions follow a strict, non-negotiable priority hierarchy:

$$\text{Security \& Data Loss} \succ \text{Database Integrity} \succ \text{Auth \& RBAC} \succ \text{Core Learning} \succ \text{Instructor/Admin} \succ \text{AI \& Alerts} \succ \text{Analytics}$$

Every remediation must satisfy four requirements:
1. Preserve existing working features, database schema, established conventions, and UX styling without rewriting from scratch.
2. Fix root causes rather than suppressing symptoms or substituting mock responses.
3. Include an automated regression test executed against the test runner.
4. Record verified outcomes in `docs/production-remediation/PROGRESS.md`.

---

## 2. Remediation Priority Tiers & Action Items

### Tier 1: Security & Data Loss Prevention (Highest Priority)

#### Item REM-01: Persistent Local File Storage Metadata Sidecars
* **Target Files:** `backend/src/services/storageService.ts`, `backend/src/controllers/uploadController.ts`
* **Defect:** `LocalStorageService` holds file metadata exclusively in an in-memory `Map`. When the server reloads, restarts in Docker, or crashes, all metadata is lost. When learners or instructors attempt to download previously uploaded learning materials (`GET /api/v1/uploads/files/:fileId/download`), the service returns `404 Not Found` even though the physical file resides on disk.
* **Risk:** Data loss / complete unavailability of uploaded course syllabi, lecture slides, and reading PDFs.
* **Remediation:**
  - Persist metadata alongside the stored file as a JSON sidecar file: `${targetPath}.meta.json`.
  - In `getFile(fileId)`: Check in-memory cache first; if absent, inspect disk for `${fileId}.meta.json`, parse the JSON, rehydrate `createdAt: new Date(...)`, cache it, and return the buffer and metadata.
  - In `deleteFile(fileId)`: Delete both the physical file and the `.meta.json` sidecar.
  - Provide an automatic startup scan in `LocalStorageService` constructor to rehydrate existing files from `uploadDir`.
* **Verification Test:** Add regression test in `tests/course.test.ts` or dedicated storage test creating a fresh `LocalStorageService` instance after saving a file, verifying metadata and buffer retrieval succeeds across instance restarts.

---

### Tier 2: Database Integrity & Access Boundary Protections

#### Item REM-02: Suspended Account Direct Enrollment Guard
* **Target Files:** `backend/src/controllers/enrollmentController.ts`
* **Defect:** In `enrollInCourse`, when an administrator supplies a `userId` to enroll a student, the controller verifies that the user exists in the database, but does not verify whether `user.accountStatus === 'ACTIVE'`. If an account is suspended or deactivated, the enrollment is still created.
* **Risk:** Administrative bypass of disciplinary or security account suspensions.
* **Remediation:**
  - In `enrollInCourse`, verify `if (user.accountStatus !== 'ACTIVE') throw ApiError.badRequest('Cannot enroll a suspended or inactive account.')`.
* **Verification Test:** Add test in `tests/admin.test.ts` attempting to enroll a suspended learner and asserting `400 Bad Request` with `ACCOUNT_INACTIVE`.

#### Item REM-03: Controller Try-Catch Logging Cleanup
* **Target Files:** `backend/src/controllers/analyticsController.ts`, `backend/src/controllers/courseController.ts`, `backend/src/controllers/dashboardController.ts`, `backend/src/controllers/enrollmentController.ts`
* **Defect:** Deeply nested `lessonProgress.findMany` queries feature catch blocks labeled `// Mock fallback` that execute fallback `count` queries.
* **Risk:** Confusing documentation artifact from historical test mocking; potential silent failure if database connection drops.
* **Remediation:** Replace bare `catch { // Mock fallback }` with structured `logger.warn` diagnostics so any database anomalies are logged rather than silently masked.
* **Verification Test:** Run `npm run test:backend` and ensure all 10 suites pass.

---

### Tier 3: Frontend Resilience & Test Warnings

#### Item REM-04: React Testing Library Act Warning Resolution
* **Target Files:** `frontend/src/App.test.tsx`
* **Defect:** `App.test.tsx` emits a warning: "An update to AuthProvider inside a test was not wrapped in act(...)".
* **Risk:** Potential state synchronization race conditions during test execution.
* **Remediation:** Wrap asynchronous auth restoration in React `act()` or await resolution cleanly.
* **Verification Test:** Run `npm run test:frontend` and verify zero stderr warnings.

---

## 3. Implementation Schedule & Milestones

| Milestone | Target | Description | Deliverable / Verification Gate |
| :---: | :--- | :--- | :--- |
| **M1** | Tier 1 (REM-01) | Fix file upload metadata persistence across restarts. | Pass regression test in storage/course suite. Clean typecheck and build. |
| **M2** | Tier 2 (REM-02) | Enforce account status check in direct course enrollment. | Pass enrollment regression test. |
| **M3** | Tier 2 (REM-03) | Clean up catch block comments and add structured logging. | Pass full backend test suite (`vitest run`). |
| **M4** | Tier 3 (REM-04) | Wrap state updates in `App.test.tsx` to eliminate test warnings. | Clean frontend test run with zero warnings. |
| **M5** | Final Audit | Comprehensive verification against all quality gates. | Monorepo build, lint, and all 237+ automated tests passing. |
