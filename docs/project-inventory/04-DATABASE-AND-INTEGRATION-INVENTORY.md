# Database Schema, Storage & Integrations Inventory — TGL LMS

**Database Provider:** PostgreSQL (Prisma ORM v6.4.1 via `@prisma/client`, `backend/prisma/schema.prisma`)  
**Local Runtime Database:** Embedded persistent PGlite (`backend/dev-db`) auto-started on port `5432` in non-production when external PostgreSQL is not listening (`backend/src/devDb.ts`).  
**Supabase / PostgreSQL RLS:** **Not used.** Zero Supabase SDKs, zero Supabase storage buckets, and zero `CREATE POLICY` / RLS SQL rules exist across migrations. Authorization is handled in Express application middleware and services.

---

## 1. Database Models (`43` Prisma Models + `36` Enums + `_tgl_devdb_migrations`)

*(PostgreSQL tables use exact Prisma PascalCase model names.)*

| # | Model (Table) | Primary Key | Foreign Keys & Relationships | Dependent Pages & Services |
|---:|---|---|---|---|
| 1 | `User` | `id` (UUID) | `organizationId -> Organization`, `departmentId -> Department`; parent to enrollments, authored courses, attempts, competencies, notifications, certificates, uploaded files, audit logs | Auth, Profile, UserDirectory, UserDetail, All Portals (`authController`, `adminUserController`) |
| 2 | `Organization` | `id` (UUID) | Unique `slug`; parent to `Department`, `User`, `Programme`, `Cohort` | `OrganizationAdminPage` (`adminOrganizationController`) |
| 3 | `Department` | `id` (UUID) | `organizationId -> Organization` (Cascade); unique `[organizationId, name]` | `OrganizationAdminPage`, `UserDirectoryPage`, `ProgrammeManagementPage` |
| 4 | `Cohort` | `id` (UUID) | `organizationId -> Organization`, `departmentId -> Department`, `programmeId -> Programme`, `leadTrainerId -> User` | `OrganizationAdminPage`, `UserDirectoryPage`, `courseAccessService` |
| 5 | `CohortMember` | `id` (UUID) | `cohortId -> Cohort` (Cascade), `userId -> User` (Cascade); unique `[cohortId, userId]` | `OrganizationAdminPage`, `UserDetailPage`, `courseAccessService` |
| 6 | `Programme` | `id` (UUID) | `organizationId -> Organization`, `departmentId -> Department` | `ProgrammeManagementPage`, `CourseCataloguePage`, `CourseEditorPage`, `AdminReportsPage` |
| 7 | `ProgrammeTrainer` | `id` (UUID) | `programmeId -> Programme` (Cascade), `trainerId -> User` (Cascade); unique `[programmeId, trainerId]` | `ProgrammeManagementPage`, `courseAccessService`, `trainerAuth` |
| 8 | `Course` | `id` (UUID) | `programmeId -> Programme` (SetNull), `instructorId -> User` (Restrict) | Catalogue, Details, CourseEditor, Oversight, Dashboards (`courseController`, `courseAccessService`) |
| 9 | `CourseVersion` | `id` (UUID) | `courseId -> Course` (Cascade); unique `[courseId, versionNumber]` | Backend snapshot API (`courseController`; unused by UI) |
| 10 | `CoursePrerequisite` | `id` (UUID) | `courseId -> Course`, `prerequisiteCourseId -> Course`; unique `[courseId, prerequisiteCourseId]` | `CourseEditorPage`, `CourseDetailPage`, `recommendationService`, `enrollmentController` |
| 11 | `LearningPath` | `id` (UUID) | `programmeId -> Programme` (SetNull) | `CourseCataloguePage`, `CourseOversightPage` (`learningPathController`) |
| 12 | `LearningPathCourse` | `id` (UUID) | `learningPathId -> LearningPath`, `courseId -> Course`; unique `[learningPathId, courseId]` & `[learningPathId, stepOrder]` | `CourseCataloguePage`, `CourseOversightPage`, `recommendationService` |
| 13 | `Module` | `id` (UUID) | `courseId -> Course` (Cascade); unique `[courseId, ordering]` | `CourseCurriculumPage`, `CourseDetailPage`, `CourseLearningPage` |
| 14 | `Lesson` | `id` (UUID) | `moduleId -> Module` (Cascade); unique `[moduleId, ordering]` | `CourseCurriculumPage`, `CourseLearningPage`, `CourseDetailPage`, `aiController` |
| 15 | `LessonResource` | `id` (UUID) | `lessonId -> Lesson` (Cascade); scalar `storedFileId` | `CourseCurriculumPage`, `CourseLearningPage` |
| 16 | `Enrollment` | `id` (UUID) | `userId -> User` (Cascade), `courseId -> Course` (Cascade), `lastLessonId -> Lesson`; unique `[userId, courseId]` | Dashboards, MyCourses, CourseCatalogue, CourseStudents, Progress, Reports |
| 17 | `LessonProgress` | `id` (UUID) | `userId -> User` (Cascade), `lessonId -> Lesson` (Cascade); unique `[userId, lessonId]` | `CourseLearningPage`, `StudentProgressPage`, `CourseProgressPage`, `progressService` |
| 18 | `LessonBookmark` | `id` (UUID) | `userId -> User`, `lessonId -> Lesson`, `courseId -> Course` (all Cascade); unique `[userId, lessonId]` | `CourseLearningPage`, `StudentDashboardPage`, `StudentProgressPage` |
| 19 | `LearningActivity` | `id` (UUID) | `userId -> User` (Cascade), `courseId -> Course`, `lessonId -> Lesson` | `StudentDashboardPage`, `StudentProgressPage`, `analyticsService` |
| 20 | `Quiz` | `id` (UUID) | `courseId -> Course` (Cascade), `moduleId -> Module` (SetNull) | `CourseQuizzesPage`, `QuizEditorPage`, `QuizPlayerPage`, `InstructorAssessmentsPage` |
| 21 | `Question` | `id` (UUID) | `quizId -> Quiz` (Cascade); unique `[quizId, ordering]` | `QuizQuestionsPage`, `QuizPlayerPage`, `QuizResultPage` |
| 22 | `QuizAttempt` | `id` (UUID) | `quizId -> Quiz` (Cascade), `studentId -> User` (Cascade), `gradedById -> User`; unique `[quizId, studentId, attemptNumber]` | `QuizPlayerPage`, `QuizResultPage`, `QuizResultsPage`, `analyticsService` |
| 23 | `QuizAnswer` | `id` (UUID) | `attemptId -> QuizAttempt` (Cascade), `questionId -> Question` (Cascade); unique `[attemptId, questionId]` | `QuizPlayerPage`, `QuizResultPage`, `QuizResultsPage`, `quizEvaluationService` |
| 24 | `Rubric` | `id` (UUID) | `courseId -> Course` (Cascade), `createdById -> User` (Restrict) | `CourseTeachingHubPage`, `CompetencyMappingModal` |
| 25 | `RubricCriterion` | `id` (UUID) | `rubricId -> Rubric` (Cascade) | `CourseTeachingHubPage`, `competencyService` |
| 26 | `Assignment` | `id` (UUID) | `courseId -> Course` (Cascade), `moduleId -> Module`, `rubricId -> Rubric`, `createdById -> User` | `CourseTeachingHubPage`, `CourseLearningPage`, `InstructorAssessmentsPage`, `StudentProgressPage` |
| 27 | `AssignmentSubmission` | `id` (UUID) | `assignmentId -> Assignment` (Cascade), `studentId -> User` (Cascade), `gradedById -> User`; unique `[assignmentId, studentId]` | `CourseTeachingHubPage`, `CourseLearningPage`, `StudentProgressPage`, `StudentReportModal` |
| 28 | `CourseDiscussion` | `id` (UUID) | `courseId -> Course` (Cascade), `lessonId -> Lesson`, `authorId -> User` (Cascade), `parentId -> CourseDiscussion` (Cascade) | `CourseLearningPage`, `CourseTeachingHubPage` |
| 29 | `TrainingSession` | `id` (UUID) | `courseId -> Course` (Cascade), `cohortId -> Cohort`, `instructorId -> User` (Restrict) | `CourseTeachingHubPage`, `analyticsService` |
| 30 | `SessionAttendance` | `id` (UUID) | `sessionId -> TrainingSession` (Cascade), `studentId -> User` (Cascade), `markedById -> User`; unique `[sessionId, studentId]` | `CourseTeachingHubPage`, `StudentReportModal`, `analyticsService` |
| 31 | `Competency` | `id` (UUID) | Unique `code` | `AdminReportsPage`, `StudentProgressPage`, `CompetencyMappingModal` |
| 32 | `CompetencyMapping` | `id` (UUID) | `competencyId -> Competency` plus optional cascades to `Programme`, `Course`, `Module`, `Lesson`, `Assignment`, `Quiz`, `Rubric`, `RubricCriterion` | `CompetencyMappingModal`, `competencyService` |
| 33 | `CompetencyEvidence` | `id` (UUID) | `studentId -> User`, `competencyId -> Competency`, `courseId -> Course`, `evaluatorId -> User` | `StudentProgressPage`, `StudentReportModal`, `competencyService` |
| 34 | `StudentCompetencyProfile` | `id` (UUID) | `studentId -> User`, `competencyId -> Competency`; unique `[studentId, competencyId]` | `StudentProgressPage`, `AdminReportsPage`, `analyticsService`, `recommendationService` |
| 35 | `LearningGoal` | `id` (UUID) | `studentId -> User`, `targetCourseId -> Course`, `targetCompetencyId -> Competency` | `StudentProgressPage`, `recommendationService` |
| 36 | `RecommendationDismissal` | `id` (UUID) | `studentId -> User`; unique `[studentId, recommendationKey]` | `StudentDashboardPage`, `recommendationService` |
| 37 | `Certificate` | `id` (UUID) | `studentId -> User`, `courseId -> Course`, `programmeId -> Programme`, `issuedById -> User`, `revokedById -> User`; unique `certificateNumber`, `verificationCode` | `StudentProgressPage`, `AdminReportsPage`, `CertificateVerifyPage`, `certificateService` |
| 38 | `AIConversation` | `id` (UUID) | `userId -> User` (Cascade), `courseId -> Course` (SetNull) | `AiAssistantPage` (`aiController`) |
| 39 | `AIMessage` | `id` (UUID) | `conversationId -> AIConversation` (Cascade) | `AiAssistantPage` (`aiController`) |
| 40 | `Notification` | `id` (UUID) | `recipientId -> User` (Cascade), `senderId -> User`, `courseId -> Course` (Cascade) | `NotificationsPage`, `DashboardLayout`, `notificationService` |
| 41 | `AuditLog` | `id` (UUID) | `actorId -> User` (SetNull) | `SystemHealthPage`, `UserDetailPage`, Auth, Admin, Webhooks, Uploads, Certificates |
| 42 | `RevokedToken` | `jti` (String) | Scalar `userId`, indexed `expiresAt` | Logout, Suspension, Password Reset, `maintenanceService` |
| 43 | `StoredFile` | `id` (String UUID) | `uploaderId -> User` (Cascade); scalar `courseId`, `lessonId`, `assignmentId`, `submissionId` | `uploadController`, `storageService`, `maintenanceService` |
| — | `_tgl_devdb_migrations` | `name` (PK) | Runtime-only internal PGlite migration tracker (`backend/src/devDb.ts`) | Embedded development DB boot |

*(Prisma schema defines **36 enums** covering roles, statuses, visibility, enrollment modes, question/assessment types, competency states, certificates, and file categories.)*

---

## 2. File Storage & Security Architecture

- **Provider:** Local filesystem storage (`LocalStorageService` in `backend/src/services/storageService.ts`), storing binaries + `.meta.json` sidecar files inside `UPLOAD_DIR` (`backend/uploads` default).
- **Categories (`FileCategory`):** `COURSE_MATERIAL`, `LESSON_ATTACHMENT`, `ASSIGNMENT_ATTACHMENT`, `STUDENT_SUBMISSION`, `TRAINER_FEEDBACK`, `PROFILE_IMAGE`.
- **Security Controls:** Size caps (`25 MB` files, `5 MB` avatars), path traversal checks, 40 forbidden extensions, extension/MIME compatibility validation, magic-byte inspection, heuristic/signature malware check (`EICAR`, `MZ`, `ELF`, PDF `/JS`, SVG XSS), optional external `clamscan` hook (`ENABLE_CLAMAV_SCAN=false` default), SHA-256 checksums, versioning (`versionGroupId`, `versionNumber`), retention cleanup, HMAC-SHA256 signed download URLs, and IDOR permission enforcement.

---

## 3. External & Local Integrations

| Integration | Status | Configuration Variables | Notes |
| :--- | :--- | :--- | :--- |
| **PostgreSQL / PGlite** | Active (`FULLY FUNCTIONAL`) | `DATABASE_URL`, `DB_SLOW_QUERY_MS` | Embedded PGlite (`backend/dev-db`) in dev if PostgreSQL port `5432` is idle; PostgreSQL in production/Docker. |
| **Local AI (Ollama)** | Active (`FULLY FUNCTIONAL` when running) | `AI_PROVIDER=ollama`, `OLLAMA_BASE_URL=http://127.0.0.1:11434`, `OLLAMA_MODEL=qwen2.5:7b`, `OLLAMA_TIMEOUT_MS=180000` | Caps concurrent local calls at 2; returns HTTP `503`/`504` when offline/busy (`recommendationService` AI Study Brief falls back after 3s to rules). |
| **OpenAI API** | Optional (`NOT VERIFIED` in local runtime) | `AI_PROVIDER=openai`, `OPENAI_API_KEY`, `OPENAI_MODEL=gpt-4o-mini` | Lazy SDK client supported cleanly when configured; not required. |
| **Email Transport (`SMTP` / `Resend`)** | `NOT IMPLEMENTED` | `EMAIL_PROVIDER` (`test`), `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_SECURE`, `EMAIL_FROM` | No `nodemailer` or `resend` package installed; test/dev uses in-memory sink; SMTP dispatch logs failure and relies on in-app notifications. |
| **ClamAV CLI Scanner** | Optional (`PARTIALLY FUNCTIONAL`) | `ENABLE_CLAMAV_SCAN=false`, `CLAMAV_PATH=clamscan` | Silently falls back to `BUILTIN_HEURISTIC` if `clamscan` is missing or errors. |
| **Inbound Webhooks** | `PARTIALLY FUNCTIONAL` | `WEBHOOK_SECRET` | HMAC-SHA256 + replay check logs inbound payloads to `AuditLog` without mutating LMS tables. |
| **External Media URLs** | Active (`FULLY FUNCTIONAL`) | None (`externalResourceService.ts`) | SSRF protection (blocks localhost/metadata/RFC-1918 IPs and dangerous protocols); embeds YouTube-nocookie & Vimeo iframes. |

**Key Application Configuration Flags (`backend/src/config/env.ts`):** `PORT` (`5000`), `HOST` (`0.0.0.0`), `NODE_ENV` (`development`), `CORS_ORIGIN` (`http://localhost:5173`), `JWT_SECRET`, `JWT_EXPIRES_IN` (`24h`), `SERVE_FRONTEND` (`true`), `ALLOW_DEMO_LOGIN_SHORTCUT` (`false`), `MAINTENANCE_INTERVAL_MINUTES` (`60`). Zero secrets are exposed in documentation.
