# New Microsoft Certification Course Catalogue Verification Report (Phase 3)

**Date:** 2026-12-15  
**Source Blueprints:** [MICROSOFT_POSTER_ANALYSIS.md](file:///d:/Final%20LMS/docs/microsoft-certifications/MICROSOFT_POSTER_ANALYSIS.md) & [MICROSOFT_CATALOGUE_IMPLEMENTATION_PLAN.md](file:///d:/Final%20LMS/docs/microsoft-certifications/MICROSOFT_CATALOGUE_IMPLEMENTATION_PLAN.md)  
**Deliverable Scope:** Replacement of student/public course catalogue with 53 database-driven, published, admin-approved Microsoft Certification-aligned courses across the 9 Phase 2 Programmes.

---

## 1. Schema, Seed & Backend Changes

- **Schema & Migration:** Extended `Course` in [schema.prisma](file:///d:/Final%20LMS/backend/prisma/schema.prisma) and [migration.sql](file:///d:/Final%20LMS/backend/prisma/migrations/20261215090000_phase3_microsoft_courses_catalogue/migration.sql) with `code` (`@unique` exam code preventing duplicates), `examCode`, `certificationTitle`, `certificationType`, `certificationLevel`, `isMicrosoftAligned`, `skillsCovered`, `archivedAt`, and `retiredReason`.
- **Microsoft Catalogue Seed ([microsoftCoursesSeed.ts](file:///d:/Final%20LMS/backend/prisma/microsoftCoursesSeed.ts) & [seed.ts](file:///d:/Final%20LMS/backend/prisma/seed.ts)):**
  - Seeded **53 published & admin-approved courses** (`AZ-900`, `AI-901`, `DP-900`, `AZ-104`..`GH-600`, `AB-900`..`AB-731`, `SC-900`..`GH-500`), each linked to its exact Phase 2 Microsoft Programme (`MS-CLOUD-AI-FUND` through `MS-SEC-SPEC`).
  - Each course includes independent certification-aligned preparation description (explicitly disclaiming Microsoft affiliation/endorsement unless authorized), `3` learning objectives, structured `skillsCovered`, difficulty level (`BEGINNER`, `INTERMEDIATE`, `ADVANCED`), estimated duration in minutes, and **6 ordered curriculum modules** with starter published overview lessons (`318` modules & `318` lessons total).
- **Discovery API Hardening ([courseController.ts](file:///d:/Final%20LMS/backend/src/controllers/courseController.ts), [courseValidation.ts](file:///d:/Final%20LMS/backend/src/validations/courseValidation.ts)):**
  - Enforces `publicationStatus = PUBLISHED` and excludes `PENDING_REVIEW`, `REJECTED`, and `CHANGES_REQUESTED` on all anonymous/student queries, plus strict `approvalStatus = APPROVED` when `approvedOnly=true` (sent by `CourseCataloguePage.tsx`).
  - Supports search across `title`, `description`, `category`, `examCode`, `code`, and `certificationTitle`; filtering by `programmeId`, `category`, `certificationLevel`, `certificationType`, `difficultyLevel`, `microsoftOnly`; sorting (`examCode`, `title`, `duration`, `newest`); and pagination.

---

## 2. Student-Facing Frontend Updates

- **Catalogue Page ([CourseCataloguePage.tsx](file:///d:/Final%20LMS/frontend/src/pages/student/CourseCataloguePage.tsx)):**
  - Displays live database courses showing associated Programme pill, `examCode` badge, certification alignment (`Aligns to: ...`), certification tier (`Fundamentals`, `Role-based`, `Specialty`, `Business`), difficulty badge, course title & description, learning objectives preview, skill outcome chips, module/lesson counts (`6 mods · 6 lessons`), estimated hours, search, poster filters, sorting, and pagination (`limit=9`).
  - Requests `approvedOnly: 'true'` and `sortBy: 'examCode'` by default so students see only published, approved courses.
- **Course Detail Page ([CourseDetailPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/student/CourseDetailPage.tsx)) & Types ([lms.ts](file:///d:/Final%20LMS/frontend/src/types/lms.ts)):**
  - Displays exam code pill, clickable link back to the associated Programme Detail page, Skill Outcomes card, Certification Alignment & Prerequisites card, objectives, duration, and expandable module syllabus.

---

## 3. Acceptance Test Results

| Verification Check | Target / Suite | Result |
|---|---|---|
| **Backend Production Build (`tsc`)** | `backend` | **Passed** (`0` errors) |
| **Frontend Production Build (`tsc && vite build`)** | `frontend` | **Passed** (`0` errors) |
| **Backend Phase 3 Acceptance Suite** | [phase3_catalogue_retirement.test.ts](file:///d:/Final%20LMS/backend/tests/phase3_catalogue_retirement.test.ts) | **Passed (`4/4` tests)**: strictly 53 approved Microsoft courses in student discovery, zero duplicates, draft/pending/rejected/archived courses hidden, search/filter/pagination/detail verified, historical enrollments + grades + submissions + certificates intact. |
| **Full Backend Regression Suite** | `backend` (`vitest run`) | **Passed (`37/37` files; `485` passed, `1` skipped out of `486` tests)** — zero regressions across course access repair (`8/8`) and all existing phase suites. |
| **Frontend UI & Full Regression Suite** | [ProgrammesPages.test.tsx](file:///d:/Final%20LMS/frontend/src/pages/student/ProgrammesPages.test.tsx) & `frontend` (`vitest run`) | **Passed (`9/9` files; `101/101` tests)** — verifies Microsoft Course Catalogue card metadata, `approvedOnly=true` query param, Skill Outcomes & Certification Alignment in Detail UI, and all existing student/instructor/admin journeys. |
| **Live `dev-db` Snapshot Audit & Verification** | Snapshot of persistent `backend/dev-db` | **Passed**: `totalCoursesInDb: 71`, `msCoursesInDb: 53`, `legacyRetiredInDb: 18`, `studentCatalogueCount: 53`, `legacyInStudentCatalogue: false`, `preservedRecords: { enrollments: 18, quizAttempts: 11, submissions: 5, certificates: 1 }`, `alexCanStillAccessLegacyCourseStatus: 200` (`isReadOnlyArchive: true`). |
