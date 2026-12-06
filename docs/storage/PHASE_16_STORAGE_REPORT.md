# Phase 16 — Secure File and Learning Resource Management Report

## 1. Executive Summary

Phase 16 upgraded file storage, learning resource management, attachment workflows, security validation, file versioning, and retention/backup lifecycle across the existing LMS without introducing external or paid storage services. All uploads continue using the platform's existing `LocalStorageService` (`UPLOAD_DIR` / `backend/uploads`) paired with PostgreSQL `StoredFile` metadata records, disk `.meta.json` sidecars, and SHA-256 checksums backed up via `backupRestore.ts`.

---

## 2. Database Schema & Metadata Persistence

Added idempotent migration [20261206120000_phase16_secure_file_storage/migration.sql](file:///d:/Final%20LMS/backend/prisma/migrations/20261206120000_phase16_secure_file_storage/migration.sql) and Prisma schema updates in [schema.prisma](file:///d:/Final%20LMS/backend/prisma/schema.prisma):

- **`FileCategory` enum**: `COURSE_MATERIAL`, `LESSON_ATTACHMENT`, `ASSIGNMENT_ATTACHMENT`, `STUDENT_SUBMISSION`, `TRAINER_FEEDBACK`, `PROFILE_IMAGE`.
- **`StoredFile` table**: Stores `id` (UUID), `originalName`, `sanitizedName` (`<uuid><ext>`), `mimeType`, `extension`, `sizeBytes`, `sha256Checksum`, `category`, `uploaderId`, optional `courseId`, `lessonId`, `assignmentId`, `submissionId`, `recipientUserId`, `isSubmission`, `scanStatus`, `scanEngine`, `scanDetails`, `versionGroupId`, `versionNumber`, `isLatestVersion`, `retentionDays`, `expiresAt`, `deletedAt`, `deletedById`, `createdAt`, `updatedAt`.
- **Extended resource & attachment models**:
  - `User`: `avatarFileId`, `avatarUrl`
  - `LessonResource`: `storedFileId`
  - `Assignment`: `attachmentFileId`, `attachmentUrl`, `attachmentName`
  - `AssignmentSubmission`: `feedbackAttachmentFileId`, `feedbackAttachmentUrl`

---

## 3. Storage Provider, Persistence, Versioning & Backups

Implemented in [storageService.ts](file:///d:/Final%20LMS/backend/src/services/storageService.ts) and [env.ts](file:///d:/Final%20LMS/backend/src/config/env.ts):

- **Existing Local Storage Preserved**: No third-party cloud storage dependency added. Files persist on disk in `UPLOAD_DIR` (or `backend/uploads`) with `.meta.json` sidecars and synchronous PostgreSQL `StoredFile` rows, automatically rehydrating after server restarts (`loadRegistryFromDisk()` + DB lookup).
- **Safe Paths & Filenames**:
  - Original user filenames are sanitized (`path.basename` + control-character stripping) solely for display/`Content-Disposition` (`filename*=UTF-8''...`).
  - On-disk storage uses generated UUID names (`${fileId}${ext}`) and strict `resolveSafePath()` containment inside `uploadDir` (`PATH_TRAVERSAL_BLOCKED`).
- **File Versioning**:
  - Uploading to `POST /api/v1/uploads/files/:fileId/versions` or specifying `versionOfFileId` shares the same `versionGroupId`, increments `versionNumber`, and flips prior group entries to `isLatestVersion: false`.
  - Version history is exposed via `GET /api/v1/uploads/files/:fileId/versions`.
- **Deletion, Retention & Backups**:
  - `DELETE /api/v1/uploads/files/:fileId` performs soft deletion (`deletedAt`, `deletedById`), blocking immediate downloads (`404`); passing `?permanent=true` immediately removes binary, sidecar, and DB metadata.
  - `LessonResource` deletion in [curriculumController.ts](file:///d:/Final%20LMS/backend/src/controllers/curriculumController.ts) soft-deletes unreferenced linked `StoredFile` records cleanly.
  - `cleanupOrphanedFiles` removes stale `.tmp`/`.quarantine` temp files, orphaned sidecars without binaries, expired files (`expiresAt <= now`), and soft-deleted items past grace period (`cleanedCount` includes `purgedExpired`).
  - [backupRestore.ts](file:///d:/Final%20LMS/backend/src/scripts/backupRestore.ts) backs up the `StoredFile` database table alongside all `uploads/` binaries and `.meta.json` sidecars with SHA-256 verification.

---

## 4. Security Controls & Zero-Cost Malware Scanning

1. **File Type & Extension Allowlisting**:
   - Blocks dangerous executable, script, web, and macro extensions (`.exe`, `.dll`, `.bat`, `.cmd`, `.sh`, `.php`, `.js`, `.ps1`, `.html`, `.htm`, `.xhtml`, `.docm`, `.xlsm`, `.pptm`, etc.).
   - Enforces extension-to-MIME consistency (`EXTENSION_MIME_COMPATIBILITY`) and rejects 0-byte empty uploads.
   - `PROFILE_IMAGE` uploads restrict MIME & extension strictly to raster images (`image/png`, `image/jpeg`, `image/gif`, `image/webp`).
2. **Size Validation**:
   - General upload limit: `STORAGE_MAX_FILE_BYTES` (default `25 MB`).
   - Profile image limit: `STORAGE_AVATAR_MAX_BYTES` (default `5 MB`).
3. **Magic-Byte & Zero-Cost Threat Inspection**:
   - Verifies magic headers for PDF (`%PDF-`), PNG, JPEG, GIF (`GIF87a`/`GIF89a`), WEBP (`RIFF...WEBP`), ZIP/OpenXML (`PK`), and null-byte-free plain text/Markdown/CSV.
   - Full-buffer heuristic malware checks: blocks PE (`MZ`), ELF (`\x7fELF`), shebang (`#!`), Java class (`0xCAFEBABE`), EICAR antivirus test signatures (`EICAR-STANDARD-ANTIVIRUS-TEST-FILE`), embedded `<?php`/`<?=`, active PDF `/JavaScript` / `/JS` / `/Launch` tags, ZIP entries containing dangerous executable extensions, and SVG `<script>`/`on*=`/`javascript:`/`<foreignObject` payloads.
   - **Optional Free Local ClamAV Hook**: If `ENABLE_CLAMAV_SCAN=true` is configured in `.env`, files are scanned via `execFile(CLAMAV_PATH, ['--no-summary', tempPath])` in `.quarantine/` (with fallback to `BUILTIN_HEURISTIC` when `clamscan` binary is not installed).
4. **Access Control & Private Asset Isolation**:
   - No `uploads/` folder is exposed via `express.static`; every binary download routes through [uploadController.ts](file:///d:/Final%20LMS/backend/src/controllers/uploadController.ts) (`downloadFile` / `getSignedDownloadUrl`) enforcing `X-Content-Type-Options: nosniff` and `Cache-Control: private, no-store`.
   - **`COURSE_MATERIAL` / `LESSON_ATTACHMENT` / `ASSIGNMENT_ATTACHMENT`**: Restricted to `ADMIN`, course owner `INSTRUCTOR`, or actively enrolled students (`Lesson.publicationStatus === 'PUBLISHED'` enforced for lesson attachments).
   - **`STUDENT_SUBMISSION`**: Restricted strictly to submitting student, course owner `INSTRUCTOR`, and `ADMIN` (blocked `403` for fellow enrolled students).
   - **`TRAINER_FEEDBACK`**: Restricted strictly to targeted `recipientUserId` student, course owner `INSTRUCTOR`, and `ADMIN` (blocked `403` for other students in the same course).
   - **`PROFILE_IMAGE`**: Requires valid authentication or signed token (`401` when unauthenticated).
   - **Certificates**: [certificateController.ts](file:///d:/Final%20LMS/backend/src/controllers/certificateController.ts) streams generated PDFs only to certificate owner, course owner instructor, or `ADMIN` with `X-Content-Type-Options: nosniff` and `Cache-Control: private, no-store`.

---

## 5. API & Portal Integration Summary

- **New / Enhanced Backend Endpoints** ([uploadRoutes.ts](file:///d:/Final%20LMS/backend/src/routes/uploadRoutes.ts), [uploadController.ts](file:///d:/Final%20LMS/backend/src/controllers/uploadController.ts), [trainerWorkspaceController.ts](file:///d:/Final%20LMS/backend/src/controllers/trainerWorkspaceController.ts)):
  - `POST /api/v1/uploads/materials` (course/lesson/assignment attachments)
  - `POST /api/v1/uploads/submissions` (student assignment submissions)
  - `POST /api/v1/uploads/feedback` (trainer feedback attachments)
  - `POST /api/v1/uploads/profile-image` (authenticated avatar upload)
  - `POST /api/v1/uploads/files/:fileId/versions` & `GET /api/v1/uploads/files/:fileId/versions`
  - `GET /api/v1/uploads/files/:fileId/metadata` & `GET /api/v1/uploads/courses/:courseId/resources`
  - `DELETE /api/v1/uploads/files/:fileId` (soft delete or `?permanent=true`)
- **Frontend Portal Integration**:
  - [ProfilePage.tsx](file:///d:/Final%20LMS/frontend/src/pages/student/ProfilePage.tsx): Added avatar display, `Upload Photo` / `Change Photo`, and `Remove` controls.
  - [CourseCurriculumPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/instructor/CourseCurriculumPage.tsx): Fixed uploaded `downloadUrl` capture and added direct supplementary `FILE` upload attachment button.
  - [CourseTeachingHubPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/instructor/CourseTeachingHubPage.tsx): Added assignment brief file attachment upload and private trainer feedback file attachment upload.
  - [CourseLearningPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/student/CourseLearningPage.tsx): Added secure assignment brief download, student submission file upload, and trainer feedback attachment download.

---

## 6. Verification & Observed Results (Post-Final Edit)

| Verification Check | Command | Observed Result | Notes |
| --- | --- | --- | --- |
| **TypeScript Typecheck** | `npm run typecheck` | **Exit code 0** | `backend` + `frontend` (`tsc --noEmit`). |
| **ESLint** | `npm run lint` | **Exit code 0** | `backend` + `frontend` (`eslint src`). |
| **Production Build** | `npm run build` | **Exit code 0** | `backend` (`tsc`) + `frontend` (`vite build`, 1680 modules). |
| **Backend Unit & E2E Tests** | `npm run test:backend` | **32 test files passed (32); 462 passed \| 1 skipped (463)** | Includes `tests/phase16_secure_file_storage.test.ts` (`3/3`), `tests/storage_integrations.test.ts` (`25/25`), and `tests/phase3_security.test.ts` (`14/14`); 1 pre-existing skip in `tests/ai.test.ts`. |
| **Frontend Component & E2E Tests** | `npm run test:frontend` | **7 test files passed (7); 79 passed (79)** | Includes updated `StudentPages.test.tsx` (`12/12`) asserting profile photo upload controls. |
| **Live Persistent `dev-db` Smoke Test** | `node scratch/phase16_live_smoke.mjs` | **Exit code 0** | Auto-applied `20261206120000_phase16_secure_file_storage` to `backend/dev-db`, verified `GET /api/v1/health`, rejected `evil.html` (`400`), verified v1/v2 file versioning (`2` versions), verified private avatar auth guard (`401` anonymous, `200` with `nosniff` & `private, no-store`), and cleaned up temporary smoke assets. |
