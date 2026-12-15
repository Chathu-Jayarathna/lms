# Microsoft Certification Programmes Implementation Report (Phase 2)

**Date:** 2026-12-15  
**Source Blueprint:** [MICROSOFT_POSTER_ANALYSIS.md](file:///d:/Final%20LMS/docs/microsoft-certifications/MICROSOFT_POSTER_ANALYSIS.md) (`Certification-Poster-en-us.pdf`, `LAST UPDATED DECEMBER 2026`)  
**Scope:** Structured Microsoft Certification Programmes Listing, Programme Detail View, Admin Programme Management, Backend RBAC/Persistence, and Acceptance Verification

---

## 1. Poster-Aligned Programme Structure Implemented

Rather than inventing generic course categories, Phase 2 maps the exact `3` Solution Areas × `4` Credential Levels from the December 2026 Microsoft Certifications Poster into **9 structured learning pathway programmes** containing all **53 poster certifications** (`0` unrelated programmes active in public/student views):

| Order | Code | Programme Title | Poster Category | Poster Level | Certifications | Est. Hours |
|---:|---|---|---|---|---:|---:|
| 1 | `MS-CLOUD-AI-FUND` | Cloud & AI Platforms — Fundamentals | Cloud & AI Platforms | Fundamentals | 3 (`AZ-900`, `AI-901`, `DP-900`) | 45 |
| 2 | `MS-CLOUD-AI-ROLE` | Cloud & AI Platforms — Role-based | Cloud & AI Platforms | Role-based | 16 (`AZ-104`..`AZ-802`, `AI-103`..`AI-500`, `DP-300`..`PL-300`) | 320 |
| 3 | `MS-CLOUD-AI-SPEC` | Cloud & AI Platforms — Specialty | Cloud & AI Platforms | Specialty | 7 (`AZ-120`, `AZ-140`, `GH-100`, `GH-900`, `GH-300`, `GH-200`, `GH-600`) | 140 |
| 4 | `MS-AI-BIZ-FUND` | AI Business Solutions — Fundamentals | AI Business Solutions | Fundamentals | 2 (`AB-900`, `PL-900`) | 30 |
| 5 | `MS-AI-BIZ-ROLE` | AI Business Solutions — Role-based | AI Business Solutions | Role-based | 16 (`MD-102`..`MS-700`, `MB-230`..`MB-820`, `AB-400`..`AB-650`) | 300 |
| 6 | `MS-AI-BIZ-BUS` | AI Business Solutions — Business | AI Business Solutions | Business | 2 (`AB-730`, `AB-731`) | 24 |
| 7 | `MS-SEC-FUND` | Security — Fundamentals | Security | Fundamentals | 1 (`SC-900`) | 18 |
| 8 | `MS-SEC-ROLE` | Security — Role-based | Security | Role-based | 5 (`SC-100`, `SC-200`, `SC-300`, `SC-401`, `SC-500`) | 120 |
| 9 | `MS-SEC-SPEC` | Security — Specialty | Security | Specialty | 1 (`GH-500`) | 24 |

- **Legacy Record Preservation:** The 2 pre-existing legacy programmes (`66666666-6666-4666-8666-666666666661` and `66666666-6666-4666-8666-666666666662`) are safely transitioned to `status = ARCHIVED` on first seed so existing courses (`18`), enrollments (`13`), quiz attempts, and certificates remain intact while public/student listings display strictly the 9 Microsoft Certification programmes.

---

## 2. Database & Migration Implementation

- **Schema:** [schema.prisma](file:///d:/Final%20LMS/backend/prisma/schema.prisma)
  - Extended `Programme` with `code` (`@unique` duplicate prevention), `shortDescription`, `certificationCategory`, `certificationLevel`, `targetRole`, `learningObjectives`, `skillsCovered`, `prerequisitesSummary`, `estimatedDurationHours`, `iconName`, `imageUrl`, `displayOrder`, `publishedAt`, `archivedAt`, `createdById`, and `updatedById`.
  - Added `ProgrammeCertification` (`@@unique([programmeId, examCode])`) storing exact poster credential titles, exam codes, certification types (`Microsoft technical`, `Microsoft business`, `GitHub`), `isExpert`, `hasPrerequisites`, and `isNew` flags.
  - Added `ProgrammePrerequisite` (`@@unique([programmeId, prerequisiteProgrammeId])`) modeling progression pathways across tiers.
- **Migration:** [migration.sql](file:///d:/Final%20LMS/backend/prisma/migrations/20261215080000_phase2_microsoft_programmes/migration.sql) (additive, idempotent SQL verified against embedded PGlite).
- **Seed Logic:** [microsoftProgrammesSeed.ts](file:///d:/Final%20LMS/backend/prisma/microsoftProgrammesSeed.ts) integrated into [seed.ts](file:///d:/Final%20LMS/backend/prisma/seed.ts) using non-overwriting `update: {}` upserts so Admin edits, publications, and archival actions persist across restarts.

---

## 3. Backend API & Access Control Implementation

- **Validation:** [programmeValidation.ts](file:///d:/Final%20LMS/backend/src/validations/programmeValidation.ts)
- **Controller:** [programmeController.ts](file:///d:/Final%20LMS/backend/src/controllers/programmeController.ts)
- **Routes:** [programmeRoutes.ts](file:///d:/Final%20LMS/backend/src/routes/programmeRoutes.ts)

| Method & Endpoint | Access Control | Purpose |
|---|---|---|
| `GET /api/v1/programmes` | Public / Optional Auth | Lists `ACTIVE` programmes for Public/Students/Trainers; all statuses for `ADMIN`. Supports `search` (including exam codes), `certificationCategory`, `certificationLevel`, `programmeType`, `sortBy`, `sortOrder`, `page`, `limit`. |
| `GET /api/v1/programmes/filters` | Public / Optional Auth | Returns live database categories and poster-ordered levels with counts. |
| `GET /api/v1/programmes/:id` | Public / Optional Auth | Lookup by UUID or `code`. Enforces `ACTIVE` check for non-Admins and role-scoped course visibility (`PUBLISHED`+`PUBLIC` for anonymous, enrolled/cohort-authorized for students). |
| `POST /api/v1/programmes` | `ADMIN` only | Creates programme with duplicate `code`/`title` conflict detection (`409`) and `AuditLog`. |
| `PUT` / `PATCH /api/v1/programmes/:id` | `ADMIN` only | Updates metadata, certifications, prerequisites, and audit timestamps. |
| `POST /api/v1/programmes/:id/publish` | `ADMIN` only | Publishes (`ACTIVE`) with `publishedAt` and audit record. |
| `POST /api/v1/programmes/:id/unpublish` | `ADMIN` only | Moves programme to `DRAFT` with audit record. |
| `POST /api/v1/programmes/:id/archive` | `ADMIN` only | Safely sets `ARCHIVED` + `archivedAt` while retaining courses/enrollments. |
| `PUT /api/v1/programmes/:id/courses` | `ADMIN` only | Transactional course assignment (`REPLACE` / `ADD` / `REMOVE`). |
| `DELETE /api/v1/programmes/:id/courses/:courseId` | `ADMIN` only | Detaches a single course from the programme cleanly. |
| `PATCH /api/v1/programmes/reorder` | `ADMIN` only | Batch updates `displayOrder`. |
| `DELETE /api/v1/programmes/:id` | `ADMIN` only | Permanently removes programme record cleanly (used after confirmation). |

---

## 4. Frontend Implementation

- **Types:** [lms.ts](file:///d:/Final%20LMS/frontend/src/types/lms.ts) (`Programme`, `ProgrammeCertificationItem`, `ProgrammePrerequisiteItem`)
- **Programmes Listing Page:** [ProgrammesPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/student/ProgrammesPage.tsx) (`/programmes` and `/student/programmes`) — responsive card grid, poster certification pills, key skills summary, course counts, search, dynamic category/level filters, sorting, pagination (`limit=6`), keyboard card navigation, loading/empty/error states.
- **Programme Detail Page:** [ProgrammeDetailPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/student/ProgrammeDetailPage.tsx) (`/programmes/:programmeId`, `/student/programmes/:programmeId`, `/admin/programmes/:programmeId`) — database-driven overview, included certifications, related courses with open-course actions, learning objectives, skills & competency mappings, prerequisites & next-step progression links, and attribution/audit metadata.
- **Admin Portal Management:** [ProgrammeManagementPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/admin/ProgrammeManagementPage.tsx) — create/edit full poster metadata, assign courses modal, trainer & competency assignment modals, publish/unpublish toggle, safe archive confirmation modal, and delete confirmation modal.
- **Navigation & Routing:** [App.tsx](file:///d:/Final%20LMS/frontend/src/App.tsx), [PublicLayout.tsx](file:///d:/Final%20LMS/frontend/src/components/layouts/PublicLayout.tsx), [StudentLayout.tsx](file:///d:/Final%20LMS/frontend/src/components/layouts/StudentLayout.tsx), [HomePage.tsx](file:///d:/Final%20LMS/frontend/src/pages/HomePage.tsx).

---

## 5. Acceptance & Verification Results

| Verification Check | Tool / File | Result |
|---|---|---|
| **Backend Production Build (`tsc`)** | `backend` | **Passed** (`0` errors) |
| **Frontend Production Build (`tsc && vite build`)** | `frontend` | **Passed** (`0` errors, built chunked bundle) |
| **Backend Phase 2 E2E & RBAC Suite (Real PGlite + Migrations)** | [phase2_microsoft_programmes.test.ts](file:///d:/Final%20LMS/backend/tests/phase2_microsoft_programmes.test.ts) | **Passed** (`5/5` tests): 9 active programmes, 53 poster certs, legacy archived cleanly, dynamic filters/search/pagination, role-scoped course visibility, `401`/`403` enforcement for Trainers/Students/Public, Admin CRUD/publish/archive/course assignment & persistence across re-seed. |
| **Full Backend Regression Suite (`vitest run`)** | `backend` | **Passed** (`36/36` files; `481` passed, `1` skipped out of `482` total tests) |
| **Frontend Phase 2 UI + Full Regression Suite (`vitest run`)** | [ProgrammesPages.test.tsx](file:///d:/Final%20LMS/frontend/src/pages/student/ProgrammesPages.test.tsx) & `frontend` | **Passed** (`9/9` files; `100/100` tests) |
| **Live `dev-db` Copy Two-Boot Persistence Verification** | `.runtime` verification run against snapshot of `backend/dev-db` | **Passed**: Boot 1 verified `activeProgrammes: 9`, `totalAdminProgrammes: 11` (including 2 archived legacy), `totalPosterCerts: 53`, `preservedCourses: 18`, `trainerCreateStatus: 403`, `studentCreateStatus: 403`, `adminCreateStatus: 201`; Boot 2 verified the created programme persisted across full DB shutdown & `seedDatabase()` startup. |

### Observed Runtime / Operational Note
- An existing background LMS instance from a prior session remains bound on host ports `5000`/`5432` outside the sandbox (`EADDRINUSE :::5432` when attempting to start a second `dist/server.js` inside the sandbox). The Phase 2 SQL migration applied cleanly to `backend/dev-db`, and full two-boot persistence was verified on an isolated snapshot copy of `backend/dev-db`. To serve the newly compiled Phase 2 build on localhost in your browser, restart the running local host service (`scripts/stop-local.ps1` followed by `scripts/start-local.ps1`).
