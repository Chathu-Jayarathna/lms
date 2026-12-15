# Existing LMS Catalogue, Routes, Permissions & AI Audit (Phase 1)

**Date:** 2026-12-15  
**Environment Inspected:** `d:\Final LMS` (`http://127.0.0.1:5000`, embedded PGlite `backend/dev-db`, Ollama `qwen2.5:7b`)

---

## 1. Existing Database Inventory (Live Records — Read-Only Inspection)

Queried via authenticated Administrator API (`GET /api/v1/programmes`, `GET /api/v1/courses?limit=100`):

### A. Existing Programmes (`2` Active)
1. `66666666-6666-4666-8666-666666666661` — **Employability Skills Acceleration Programme (ESDP)** (`programmeType: ESDP`, `status: ACTIVE`, Dept: `Employability & Workplace Skills`, Lead Trainer: `Dr. Marcus Vance`, `5` courses, `1` cohort)
2. `66666666-6666-4666-8666-666666666662` — **Corporate Leadership & Professional Communication** (`programmeType: CORPORATE`, `status: ACTIVE`, Dept: `Enterprise Technology & Cloud`, Lead Trainer: `Sarah Connor`, `5` courses, `0` cohorts)

### B. Existing Courses (`18` Rows Total)
All `18` existing courses currently have `category = null` and `difficultyLevel = BEGINNER`:

| Publication Status | Count | Notes on Existing Records & Learner History |
|---|---:|---|
| **`PUBLISHED`** | `10` | Includes `2` primary seeded courses (`Workplace Critical Thinking & Problem Solving` [`3` enrollments, `1` module, `1` quiz], `Professional Team Dynamics & Conflict Resolution` [`1` enrollment, `0` modules, `0` quizzes]) plus `5` `Professional Accountability & Workplace Ethics` rows (`1` enrollment, `1` module, `1` quiz each) and `3` `Test Course 1/3` QA rows (`0–1` enrollments). |
| **`ARCHIVED`** | `4` | `4` historical regression test courses (`d88b5143-c34f-469b-8527-37914feb318d`, `4e546f8d-b603-40aa-93b5-a76d7f9cc321`, `13bd3b82...`, `def17e43...`), each holding `1–2` completed/historical enrollments, `1` module, and `1` quiz. |
| **`DRAFT`** | `4` | `3` `Professional Accountability & Workplace Ethics` drafts (`1` `PENDING_REVIEW`, `2` `NONE`) and `1` `Test Course 1` draft (`NONE`), `0` enrollments. |

**Key Preservation Constraint:** Zero existing courses, enrollments (`13` active/completed/dropped), quiz attempts (`5` total / `3` evaluated), modules, or lessons should be deleted (`prisma.course.delete` must be avoided on courses with history); legacy test/employability courses can be safely transitioned to `ARCHIVED` once approved by the user so historical student access remains intact while the active catalogue shows only Microsoft Certification tracks.

---

## 2. Existing Schema Capabilities ([schema.prisma](file:///d:/Final%20LMS/backend/prisma/schema.prisma))

- **`Programme` (`L341`):** `id`, `title`, `description`, `programmeType` (`ESDP | CORPORATE | GOVERNMENT | PROFESSIONAL`), `status` (`DRAFT | ACTIVE | ARCHIVED`), `organizationId`, `departmentId`. Relates to `Course[]`, `Cohort[]`, `ProgrammeTrainer[]`, `LearningPath[]`, `CompetencyMapping[]`, `Certificate[]`.
  - *Audit Note:* Currently there is **no dedicated Microsoft certification track/code field** on `Programme` or `Course` (`ProgrammeType` enum does not have a `CERTIFICATION` value yet, though `PROFESSIONAL` or `CORPORATE` or a clean additive enum/field extension can support it without breaking existing data).
- **`Course` (`L371`):** `id`, `title`, `description`, `category` (free text `String?`), `learningObjectives` (`String[]`), `prerequisites` (`String?` text summary), `difficultyLevel` (`BEGINNER | INTERMEDIATE | ADVANCED`), `estimatedDurationMinutes`, `visibility` (`PUBLIC | ENROLLED_ONLY | COHORT_ONLY | PRIVATE`), `enrollmentMode` (`SELF_ENROLL | ADMIN_ONLY | COHORT_RESTRICTED | CLOSED`), `approvalStatus` (`NONE | PENDING_REVIEW | APPROVED | REJECTED | CHANGES_REQUESTED`), `publicationStatus` (`DRAFT | PUBLISHED | ARCHIVED`), `version`, certificate eligibility flags, `programmeId`, `instructorId`.
- **`CoursePrerequisite` (`L1301`) & `LearningPath` / `LearningPathCourse` (`L940–964`):** Already support structured prerequisite DAG gating (`CoursePrerequisite`) and ordered multi-course certification roadmaps (`LearningPath` + `LearningPathCourse`)!
- **`Module` & `Lesson` & `LessonResource`:** Support full multi-module hierarchies (`5–10` modules per course, ordered lessons of types `ARTICLE`, `VIDEO`, `DOCUMENT`, `LINK`, downloadable attachments via `StoredFile`).
- **`CourseVersion` (`L893`):** Tracks version snapshots across edits and admin approvals.

---

## 3. Existing Catalogue Routes & Frontend Pages

### Frontend Routes ([App.tsx](file:///d:/Final%20LMS/frontend/src/App.tsx))
- **Public:** `/courses` (`CourseCataloguePage`), `/courses/:courseId` (`CourseDetailPage`), `/verify` (`CertificateVerifyPage`).
- **Student Portal (`/student/*`):** `/student/courses`, `/student/courses/:courseId`, `/student/courses/:courseId/preview`, `/student/my-courses`, `/student/learn/:courseId`, `/student/learn/:courseId/lessons/:lessonId`, `/student/ai` (`AiAssistantPage`), `/student/progress`.
- **Instructor / Trainer Portal (`/instructor/*`):** `/instructor/dashboard`, `/instructor/courses`, `/instructor/courses/new`, `/instructor/courses/:courseId/edit` (`CourseEditorPage`), `/instructor/courses/:courseId/curriculum` (`CourseCurriculumPage`), `/instructor/courses/:courseId/hub` (`CourseTeachingHubPage`), `/instructor/courses/:courseId/students`, `/instructor/courses/:courseId/progress`, `/instructor/courses/:courseId/quizzes`, `/instructor/assessments`.
- **Admin Portal (`/admin/*`):** `/admin/programmes` ([ProgrammeManagementPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/admin/ProgrammeManagementPage.tsx)), `/admin/courses` ([CourseOversightPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/admin/CourseOversightPage.tsx)), `/admin/courses/:courseId`, `/admin/reports`.

### Backend Endpoints ([courseRoutes.ts](file:///d:/Final%20LMS/backend/src/routes/courseRoutes.ts), [programmeRoutes.ts](file:///d:/Final%20LMS/backend/src/routes/programmeRoutes.ts))
- `GET /api/v1/programmes`, `GET /api/v1/programmes/:id` (optional auth), `POST/PUT/PATCH/DELETE /api/v1/programmes*` (`ADMIN`).
- `GET /api/v1/courses` (supports `search`, `programmeId`, `instructorId`, `category`, `difficultyLevel`, `visibility`, `approvalStatus`, `publicationStatus`, `page`, `limit`), `GET /api/v1/courses/categories`, `GET /api/v1/courses/:id`, `POST /api/v1/courses`, `PUT/PATCH/DELETE /api/v1/courses/:id`, `POST /api/v1/courses/:id/publish|unpublish|archive`, `POST /api/v1/courses/:id/submit-approval`, `POST /api/v1/courses/:id/review`, `GET/POST /api/v1/courses/:id/versions`, `POST /api/v1/courses/:id/enroll`.

---

## 4. Permissions, Approval Workflow & Notifications

- **Permissions:**
  - `ADMIN` (`requireRole(Role.ADMIN)`): Full CRUD on Programmes, Organizations/Departments/Cohorts, Category rename, Course Approval reviews, Course Publishing/Archiving, and User Management.
  - `INSTRUCTOR` (`APPROVED` `trainerApprovalStatus`): Can create/edit/manage owned courses AND courses under programmes where assigned via `ProgrammeTrainer` or active `Cohort.leadTrainerId` ([trainerAuth.ts](file:///d:/Final%20LMS/backend/src/utils/trainerAuth.ts) `canManageCourse`). Cannot self-approve reviews or manage programmes.
  - `STUDENT` & Anonymous: Anonymous visitors see only `PUBLISHED` + `PUBLIC` courses (`GET /api/v1/courses`); authenticated students also see `COHORT_ONLY` courses for active cohorts and active/completed `ENROLLED` / `ARCHIVED` courses for review (`courseAccessService.ts`).
- **Course Approval Workflow:**
  - Trainers save drafts (`DRAFT` / `NONE`) -> submit for review (`POST /api/v1/courses/:id/submit-approval` -> `PENDING_REVIEW`) -> Admins review via `POST /api/v1/courses/:id/review` (`APPROVED`, `CHANGES_REQUESTED`, `REJECTED` + optional `publishImmediately`), creating an immutable `CourseVersion` snapshot on approval.
- **Notifications ([notificationRoutes.ts](file:///d:/Final%20LMS/backend/src/routes/notificationRoutes.ts)):**
  - In-app `Notification` table (`SYSTEM`, `COURSE`, `QUIZ`, `ANNOUNCEMENT`) with read/unread, preferences (`emailNotifications`, `courseUpdates`, etc.), and announcements works reliably. External SMTP/Resend email delivery remains intentionally disabled (`EMAIL_PROVIDER=test`) for zero-cost local execution.

---

## 5. AI Tutor & Local Model Status

- **Backend Integration ([aiController.ts](file:///d:/Final%20LMS/backend/src/controllers/aiController.ts), `aiService.ts`):**
  - Configured for zero-cost local **Ollama** (`AI_PROVIDER=ollama`, `OLLAMA_BASE_URL=http://127.0.0.1:11434`, `OLLAMA_MODEL=qwen2.5:7b` with `qwen2.5:3b` also installed locally).
  - Status verified live: `GET /api/v1/ai/status` returns `status: "operational"`, `zeroCostMode: true`.
  - Authorizes course/lesson context server-side before querying Ollama (`validateCourseContext`, `validateLessonContext`) and extracts syllabus outlines, learning objectives, attached resources, assessments (excluding quiz answer keys!), and competencies.
- **Identified Gaps / Considerations for a Large Microsoft Catalogue:**
  1. **Curriculum Grounding Depth:** Existing `validateCourseContext` truncates `description`, module outlines, and lesson summaries to keep CPU prompt sizes manageable (`~15–70s` latency on 16 GB RAM `qwen2.5:7b`). Microsoft certification prep courses with `5–10` modules and many subtopics will need concise, structured module/lesson descriptions and key concepts so Ollama grounding remains fast and accurate without overflowing context budgets.
  2. **Legacy Test Courses Cluttering UI:** `10` currently `PUBLISHED` courses include `8` test/duplicate `"Professional Accountability & Workplace Ethics"` / `"Test Course"` records that will crowd out Microsoft tracks unless cleanly transitioned (`ARCHIVED`) during Phase 2+ rollout.
  3. **Category & Track Taxonomy:** `Course.category` is currently `null` on all `18` courses, and `DifficultyLevel` currently has 3 values (`BEGINNER | INTERMEDIATE | ADVANCED`) whereas Microsoft certifications often distinguish *Fundamentals*, *Role-Based (Associate / Expert)*, or *Specialty* — requiring clean mapping rules once the poster is inspected.

---

## 9. Update Following Poster Source Verification (December 2026 Poster)

Following inspection of `docs/microsoft-certifications/Certification-Poster-en-us.pdf` (`aka.ms/CertificationsPoster`, `LAST UPDATED DECEMBER 2026`), the Phase 1 poster source blocker is **resolved**. Schema compatibility findings against the 53 extracted certifications are summarized below:

1. **Programmes (`Programme` model):**
   - `ProgrammeType` (`ESDP | CORPORATE | GOVERNMENT | PROFESSIONAL`) uses enum values; the 3 poster Solution Areas (`Cloud & AI Platforms`, `AI Business Solutions`, `Security`) fit `PROFESSIONAL` programmes differentiated by `code` (e.g., `MS-CLOUD-AI`, `MS-AI-BIZ`, `MS-SEC`) and `department` without requiring a destructive DB migration.
2. **Courses (`Course` model):**
   - Existing fields support certification mapping cleanly: `code` (can store exam code such as `AZ-900`, `SC-200`, `GH-300`), `category` (`Fundamentals | Role-based | Specialty | Business`, or sub-category tags), `tags` (`["Microsoft technical"]` / `["GitHub"]` / `["Microsoft business"]` + `"Expert"` / `"New"`), `difficultyLevel` (`BEGINNER` for Fundamentals/Business, `INTERMEDIATE` for Associate/Specialty, `ADVANCED` for `★` Expert), `learningObjectives` (arrays for outcomes), and `programmeId` foreign key.
   - All `18` existing courses currently have `category: null` and `difficultyLevel: BEGINNER`; migrating legacy active/draft courses to `ARCHIVED` (preserving `enrollments`, `quizAttempts`, and `certificates`) keeps historical data intact while giving the Microsoft catalogue a clean storefront.
3. **Prerequisites & Progression (`CoursePrerequisite` & `LearningPath`):**
   - `CoursePrerequisite` and `LearningPath` / `LearningPathCourse` already exist in Prisma (`backend/prisma/schema.prisma`) and can model both hard prerequisites for the 5 `★` Expert certifications (`AZ-305`, `AZ-400`, `AI-500`, `AB-100`, `SC-100`) and recommended pathway sequences from Fundamentals → Role-based → Specialty/Business.
4. **AI Tutor Readiness:**
   - Local Ollama (`qwen2.5:7b`) is already connected to course title, description, modules, and lessons in the backend; populating structured module/lesson outlines and `learningObjectives` for each certification course will immediately improve AI Tutor grounding without extra paid APIs.
