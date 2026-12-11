# Backend API, Middleware, Services & Scheduled Jobs Inventory — TGL LMS

**Backend Stack:** Express 4 + TypeScript (`backend/src/app.ts`, `backend/src/server.ts`)  
**Total Unique `/api/v1/*` Endpoints:** **246** (`243` across 18 route modules + `3` `/api/v1/health*` probes)  
**Mirror Prefixes:** Every route module is mounted at both `/api/v1/<resource>` and legacy `/api/<resource>`; `studentRouter` is also mounted at `/api/v1/students` and `/api/students` (`+32` plural aliases each); health probes also mount at `/api/health*` and `/health*`.

---

## 1. Global Application Middleware & Security Pipeline (`backend/src/app.ts`)

1. **`requestCorrelation`** (`middlewares/requestCorrelation.ts:18-46`) — Validates/generates `X-Request-ID`, logs slow (>500ms) or error (>=400) requests via Winston.
2. **`helmet`** (`app.ts:45-56`) — Security headers with CSP allowing YouTube-nocookie/YouTube/Vimeo frames and `blob:`/`https:` media; disables `upgrade-insecure-requests` for local HTTP.
3. **`cors`** (`app.ts:67-99`) — Allows `CORS_ORIGIN`, localhost/127.0.0.1 (`:5173`, `:${env.PORT}`), and `Host`/`X-Forwarded-Host` matches (Cloudflare Tunnel); blocks others with `403 CORS_ORIGIN_BLOCKED`.
4. **`express.json` (`limit: '5mb'`) & `express.urlencoded` (`limit: '1mb'`)** (`app.ts:102-110`) — Captures `req.rawBody` for inbound HMAC webhook signature checks.
5. **`cookieParser` & `createCsrfOriginProtection`** (`app.ts:111-112`, `middlewares/csrfOriginProtection.ts`) — Validates `Origin`/`Referer`/`Sec-Fetch-Site` on state-changing requests authenticated solely via cookie (skips Bearer requests and `/webhooks`).
6. **`generalRateLimiter`** (`app.ts:115`, `middlewares/rateLimiter.ts:23-37`) — `120 req/min` across `/api` (skipped in `test`).
7. **`authenticateUser` & `optionalAuthenticateUser`** (`middlewares/auth.ts`) — Verifies HS256 JWT (Bearer or cookie), queries `RevokedToken`, rejects disabled/suspended accounts (`403 ACCOUNT_DISABLED`).
8. **`requireRole(...roles)`** (`middlewares/requireRole.ts`) — Enforces RBAC (`STUDENT`, `INSTRUCTOR`, `ADMIN`) and blocks `PENDING`/`REJECTED` instructors (`403 TRAINER_APPROVAL_REQUIRED`).
9. **`validate(schema)`** (`middlewares/validate.ts`) — Zod schema validation returning `422 VALIDATION_ERROR`.
10. **Route Rate Limiters** (`middlewares/rateLimiter.ts`) — `authRateLimiter` (10 req/15m in prod), `aiRateLimiter` (30 req/min per user/IP), `uploadRateLimiter` (30 req/15m), `passwordChangeRateLimiter` (10 req/hr).
11. **`errorHandler`** (`middlewares/errorHandler.ts`) — Centralized formatting for `ApiError`, JWT (`401`), Multer (`413`/`400`), and Prisma errors (`P2002` `409`, `P2003` `400`, `P2025` `404`, `P1001`/`P1002` `503`).

---

## 2. Background & Startup Server Actions (`backend/src/server.ts`, `maintenanceService.ts`, `devDb.ts`)

| Mechanism | Trigger / Interval | Purpose & Behavior |
| :--- | :--- | :--- |
| **`ensureDatabaseServerRunning`** | Startup (`NODE_ENV !== 'production'`, port `5432` free) | Boots embedded persistent PGlite on `127.0.0.1:5432` over `backend/dev-db` and runs unapplied SQL migrations tracked in `_tgl_devdb_migrations`. |
| **`seedDatabase`** | Non-production startup when DB connected | Upserts demo accounts, ESDP/Corporate programmes, courses, lessons, resources, quizzes, and initial competency framework (`backend/prisma/seed.ts`). |
| **`startMaintenanceScheduler`** | Every `MAINTENANCE_INTERVAL_MINUTES` (default `60m`, skipped in `test`) | Executes `runMaintenanceCycle()`: purges expired `RevokedToken` rows and cleans orphaned/expired files in `UPLOAD_DIR` (`storageService.cleanupOrphanedFiles`). |
| **`gracefulShutdown`** | `SIGTERM` / `SIGINT` | Stops maintenance scheduler, closes HTTP server (10s forced timeout), disconnects Prisma. |

---

## 3. Complete Endpoint Directory (All 246 Unique `/api/v1/*` Endpoints)

### 3.1 Authentication & Profile (`authRoutes.ts` — 8 Endpoints)
| # | Method | Path | Middleware | Controller Handler | Frontend Caller(s) |
|---:|:---:|---|---|---|---|
| 1 | `POST` | `/api/v1/auth/register` | `authRateLimiter`, `validate(registerSchema)` | `authController.register` | `RegisterPage`, `AuthContext` |
| 2 | `POST` | `/api/v1/auth/login` | `authRateLimiter`, `validate(loginSchema)` | `authController.login` | `LoginPage`, `AuthContext` |
| 3 | `POST` | `/api/v1/auth/logout` | None | `authController.logout` | `PublicLayout`, `DashboardLayout` |
| 4 | `POST` | `/api/v1/auth/forgot-password` | `authRateLimiter`, `validate` | `authController.forgotPassword` | `ForgotPasswordPage` |
| 5 | `POST` | `/api/v1/auth/reset-password` | `authRateLimiter`, `validate` | `authController.resetPassword` | `ResetPasswordPage` |
| 6 | `GET` | `/api/v1/auth/me` | `authenticateUser` | `authController.getCurrentUser` | `AuthContext` |
| 7 | `PATCH` | `/api/v1/auth/profile` | `authenticateUser`, `validate` | `authController.updateProfile` | `ProfilePage` |
| 8 | `PUT` | `/api/v1/auth/password` | `authenticateUser`, `passwordChangeRateLimiter`, `validate` | `authController.changePassword` | `ProfilePage` |

### 3.2 Administration (`adminRoutes.ts` — 41 Endpoints; All Protected by `authenticateUser` + `requireRole(ADMIN)`)
| # | Method | Path | Extra Middleware | Handler | Frontend Caller(s) |
|---:|:---:|---|---|---|---|
| 9 | `GET` | `/api/v1/admin/overview` | — | Inline handler | Backend API check only |
| 10 | `GET` | `/api/v1/admin/dashboard` | — | `dashboardController.getAdminDashboard` | `AdminDashboardPage` |
| 11 | `GET` | `/api/v1/admin/users` | `validate(query)` | `adminUserController.getUsers` | `UserDirectoryPage`, `ProgrammeManagementPage`, `OrganizationAdminPage` |
| 12 | `POST` | `/api/v1/admin/users` | `validate(body)` | `adminUserController.createUser` | `UserDirectoryPage` |
| 13 | `POST` | `/api/v1/admin/users/bulk` | `validate(body)` | `adminUserController.bulkUserAction` | `UserDirectoryPage` |
| 14 | `GET` | `/api/v1/admin/users/:id` | — | `adminUserController.getUserById` | `UserDetailPage` |
| 15 | `PATCH` | `/api/v1/admin/users/:id/status` | `validate(body)` | `adminUserController.updateUserStatus` | `UserDirectoryPage`, `UserDetailPage` |
| 16 | `PATCH` | `/api/v1/admin/users/:id/role` | `validate(body)` | `adminUserController.updateUserRole` | `UserDirectoryPage`, `UserDetailPage` |
| 17 | `PATCH` | `/api/v1/admin/users/:id/trainer-approval` | `validate(body)` | `adminUserController.updateTrainerApproval` | `UserDirectoryPage`, `UserDetailPage` |
| 18 | `PATCH` | `/api/v1/admin/users/:id/department` | `validate(body)` | `adminUserController.assignUserDepartment` | `UserDetailPage` |
| 19 | `PATCH` | `/api/v1/admin/enrollments/:enrollmentId/status` | `validate(body)` | `adminUserController.updateEnrollmentStatus` | `UserDetailPage` |
| 20 | `GET` | `/api/v1/admin/organization` | — | `adminOrganizationController.getOrganization` | `OrganizationAdminPage` |
| 21 | `PATCH` | `/api/v1/admin/organization` | `validate(body)` | `adminOrganizationController.updateOrganization` | `OrganizationAdminPage` |
| 22 | `GET` | `/api/v1/admin/departments` | — | `adminOrganizationController.listDepartments` | `OrganizationAdminPage`, `UserDirectoryPage`, `UserDetailPage`, `ProgrammeManagementPage` |
| 23 | `POST` | `/api/v1/admin/departments` | `validate(body)` | `adminOrganizationController.createDepartment` | `OrganizationAdminPage` |
| 24 | `PATCH` | `/api/v1/admin/departments/:id` | `validate(body)` | `adminOrganizationController.updateDepartment` | `OrganizationAdminPage` |
| 25 | `DELETE` | `/api/v1/admin/departments/:id` | — | `adminOrganizationController.deleteDepartment` | `OrganizationAdminPage` |
| 26 | `GET` | `/api/v1/admin/cohorts` | — | `adminOrganizationController.listCohorts` | `UserDirectoryPage`, `OrganizationAdminPage` |
| 27 | `GET` | `/api/v1/admin/cohorts/:id` | — | `adminOrganizationController.getCohortById` | `OrganizationAdminPage` |
| 28 | `POST` | `/api/v1/admin/cohorts` | `validate(body)` | `adminOrganizationController.createCohort` | `OrganizationAdminPage` |
| 29 | `PATCH` | `/api/v1/admin/cohorts/:id` | `validate(body)` | `adminOrganizationController.updateCohort` | `OrganizationAdminPage` |
| 30 | `DELETE` | `/api/v1/admin/cohorts/:id` | — | `adminOrganizationController.deleteCohort` | `OrganizationAdminPage` |
| 31 | `POST` | `/api/v1/admin/cohorts/:id/members` | `validate(body)` | `adminOrganizationController.assignCohortMembers` | `OrganizationAdminPage` |
| 32 | `DELETE` | `/api/v1/admin/cohorts/:id/members/:userId` | — | `adminOrganizationController.removeCohortMember` | `OrganizationAdminPage` |
| 33 | `GET` | `/api/v1/admin/programmes/:programmeId/trainers` | — | `adminOrganizationController.listProgrammeTrainers` | `ProgrammeManagementPage` |
| 34 | `POST` | `/api/v1/admin/programmes/:programmeId/trainers` | `validate(body)` | `adminOrganizationController.assignProgrammeTrainer` | `ProgrammeManagementPage` |
| 35 | `DELETE` | `/api/v1/admin/programmes/:programmeId/trainers/:trainerId` | — | `adminOrganizationController.removeProgrammeTrainer` | `ProgrammeManagementPage` |
| 36 | `GET` | `/api/v1/admin/reports/enrollments` | — | `reportController.getEnrollmentReport` | `AdminReportsPage` |
| 37 | `GET` | `/api/v1/admin/reports/enrollments/export` | — | `reportController.getEnrollmentReport` | API CSV export (unused by UI) |
| 38 | `GET` | `/api/v1/admin/reports/completions` | — | `reportController.getCompletionReport` | `AdminReportsPage` |
| 39 | `GET` | `/api/v1/admin/reports/completions/export` | — | `reportController.getCompletionReport` | API CSV export (unused by UI) |
| 40 | `GET` | `/api/v1/admin/reports/assessments` | — | `reportController.getAssessmentReport` | `AdminReportsPage` |
| 41 | `GET` | `/api/v1/admin/reports/assessments/export` | — | `reportController.getAssessmentReport` | API CSV export (unused by UI) |
| 42 | `GET` | `/api/v1/admin/analytics` | `validate(query)` | `analyticsController.getAdminAnalytics` | `AdminReportsPage` |
| 43 | `GET` | `/api/v1/admin/analytics/export` | `validate(query)` | `analyticsController.getAdminAnalytics` | API CSV export (unused by UI) |
| 44 | `GET` | `/api/v1/admin/competencies/report` | — | `competencyController.getOrganizationReport` | `AdminReportsPage` |
| 45 | `POST` | `/api/v1/admin/competencies` | `validate(body)` | `competencyController.createCompetency` | `AdminReportsPage` |
| 46 | `PATCH` | `/api/v1/admin/competencies/:id` | `validate(body)` | `competencyController.updateCompetency` | `AdminReportsPage` |
| 47 | `GET` | `/api/v1/admin/audit-logs` | — | `adminUserController.getAuditLogs` | `SystemHealthPage` |
| 48 | `GET` | `/api/v1/admin/system/status` | — | `adminUserController.getSystemHealthAndConfig` | `SystemHealthPage` |
| 49 | `GET` | `/api/v1/admin/system-health` | — | `adminUserController.getSystemHealthAndConfig` | Alias (unused by UI) |

### 3.3 Programmes & Learning Paths (`programmeRoutes.ts` — 6, `learningPathRoutes.ts` — 5)
| # | Method | Path | Middleware | Handler | Frontend Caller(s) |
|---:|:---:|---|---|---|---|
| 50 | `GET` | `/api/v1/programmes` | `optionalAuthenticateUser`, `validate(query)` | `programmeController.getProgrammes` | `CourseCataloguePage`, `CourseEditorPage`, `InstructorGradebookPage`, `ProgrammeManagementPage`, `CourseOversightPage`, `OrganizationAdminPage`, `AdminReportsPage` |
| 51 | `GET` | `/api/v1/programmes/:id` | `optionalAuthenticateUser` | `programmeController.getProgrammeById` | API consumer |
| 52 | `POST` | `/api/v1/programmes` | `authenticateUser`, `requireRole(ADMIN)`, `validate` | `programmeController.createProgramme` | `ProgrammeManagementPage` |
| 53 | `PUT` | `/api/v1/programmes/:id` | `authenticateUser`, `requireRole(ADMIN)`, `validate` | `programmeController.updateProgramme` | API alias |
| 54 | `PATCH` | `/api/v1/programmes/:id` | `authenticateUser`, `requireRole(ADMIN)`, `validate` | `programmeController.updateProgramme` | `ProgrammeManagementPage` |
| 55 | `DELETE` | `/api/v1/programmes/:id` | `authenticateUser`, `requireRole(ADMIN)` | `programmeController.deleteProgramme` | `ProgrammeManagementPage` |
| 56 | `GET` | `/api/v1/learning-paths` | `optionalAuthenticateUser` | `learningPathController.listLearningPaths` | `CourseCataloguePage`, `CourseOversightPage` |
| 57 | `GET` | `/api/v1/learning-paths/:id` | `optionalAuthenticateUser` | `learningPathController.getLearningPathById` | API consumer |
| 58 | `POST` | `/api/v1/learning-paths` | `authenticateUser`, `requireRole(ADMIN, INSTRUCTOR)`, `validate` | `learningPathController.createLearningPath` | `CourseOversightPage` |
| 59 | `PATCH` | `/api/v1/learning-paths/:id` | `authenticateUser`, `requireRole(ADMIN, INSTRUCTOR)`, `validate` | `learningPathController.updateLearningPath` | API consumer |
| 60 | `DELETE` | `/api/v1/learning-paths/:id` | `authenticateUser`, `requireRole(ADMIN)` | `learningPathController.deleteLearningPath` | `CourseOversightPage` |

### 3.4 Courses, Modules inside Courses, Enrollments, Trainer Workspace & Prerequisites (`courseRoutes.ts` — 53)
| # | Method | Path | Auth / Role Middleware | Handler | Frontend Caller(s) |
|---:|:---:|---|---|---|---|
| 61 | `GET` | `/api/v1/courses` | `optionalAuthenticateUser`, `validate(query)` | `courseController.getCourses` | `CourseCataloguePage`, `CourseEditorPage`, `CourseOversightPage`, `AdminReportsPage` |
| 62 | `GET` | `/api/v1/courses/enrolled/me` | `authenticateUser` | `enrollmentController.getMyEnrolledCourses` | API alias |
| 63 | `GET` | `/api/v1/courses/:id` | `optionalAuthenticateUser` | `courseController.getCourseById` | `CourseDetailPage`, `CourseLearningPage`, `CourseEditorPage`, `CourseCurriculumPage`, `CourseStudentsPage`, `CourseQuizzesPage`, `CourseTeachingHubPage` |
| 64 | `POST` | `/api/v1/courses` | `authenticateUser`, `requireRole(INSTRUCTOR, ADMIN)`, `validate` | `courseController.createCourse` | `CourseEditorPage` |
| 65–66 | `PUT`/`PATCH` | `/api/v1/courses/:id` | `authenticateUser`, `requireRole(INSTRUCTOR, ADMIN)`, `validate` | `courseController.updateCourse` | `CourseEditorPage`, `CourseOversightPage` |
| 67–70 | `POST` | `/api/v1/courses/:id/(publish|unpublish|archive|submit-for-approval)` | `authenticateUser`, `requireRole(INSTRUCTOR, ADMIN)` | `courseController.*` | `InstructorCoursesPage`, `CourseOversightPage`, `CourseEditorPage`, `CourseCurriculumPage` |
| 71 | `POST` | `/api/v1/courses/:id/review` | `authenticateUser`, `requireRole(ADMIN)`, `validate` | `courseController.reviewCourse` | `CourseOversightPage` |
| 72–73 | `GET`/`POST` | `/api/v1/courses/:id/versions` | `authenticateUser`, `requireRole(INSTRUCTOR, ADMIN)` | `courseController.*Version*` | Unused by UI |
| 74 | `GET` | `/api/v1/courses/:id/enrollments` | `authenticateUser`, `requireRole(INSTRUCTOR, ADMIN)` | `courseController.getCourseEnrollments` | `CourseStudentsPage`, `CourseTeachingHubPage` |
| 75–76 | `POST`/`GET` | `/api/v1/courses/:id/announcements` | `authenticateUser` (`POST` requires `INSTRUCTOR`/`ADMIN`) | `courseController.*Announcement*` | `CourseStudentsPage`, `CourseLearningPage` |
| 77 | `DELETE` | `/api/v1/courses/:id` | `authenticateUser`, `requireRole(INSTRUCTOR, ADMIN)` | `courseController.deleteCourse` | `InstructorCoursesPage`, `CourseOversightPage` |
| 78 | `GET` | `/api/v1/courses/:courseId/modules` | `optionalAuthenticateUser` | `curriculumController.getCourseModules` | API endpoint |
| 79–83 | `POST`/`PUT`/`PATCH`/`DELETE` | `/api/v1/courses/:courseId/modules*` (`modules`, `modules/:moduleId`, `modules/reorder`) | `authenticateUser`, `requireRole(INSTRUCTOR, ADMIN)`, `validate` | `curriculumController.*Module*` | `CourseCurriculumPage` |
| 84–85 | `POST` | `/api/v1/courses/:courseId/modules/:moduleId/lessons*` (`lessons`, `lessons/reorder`) | `authenticateUser`, `requireRole(INSTRUCTOR, ADMIN)`, `validate` | `curriculumController.*Lesson*` | `CourseCurriculumPage` (uses `/api/v1/modules/...`) |
| 86 | `POST` | `/api/v1/courses/:courseId/enroll` | `authenticateUser`, `validate(adminEnrollSchema)` | `enrollmentController.enrollInCourse` | `CourseCataloguePage`, `CourseDetailPage` |
| 87–88 | `POST` | `/api/v1/courses/:courseId/(drop|unenroll)` | `authenticateUser` | `enrollmentController.dropCourse` | `MyCoursesPage` (`/drop`) |
| 89 | `GET` | `/api/v1/courses/:courseId/progress` | `authenticateUser` | `enrollmentController.getCourseProgress` | `CourseLearningPage` |
| 90 | `POST` | `/api/v1/courses/:courseId/lessons/:lessonId/complete` | `authenticateUser` | `enrollmentController.markLessonComplete` | API alias |
| 91–92 | `GET`/`POST` | `/api/v1/courses/:courseId/quizzes` | `authenticateUser` (`POST` requires `INSTRUCTOR`/`ADMIN`) | `quizController.*` | `CourseQuizzesPage`, `QuizEditorPage` |
| 93 | `GET` | `/api/v1/courses/:courseId/analytics` | `authenticateUser`, `requireRole(INSTRUCTOR, ADMIN)` | `analyticsController.getCourseAnalytics` | API analytics endpoint |
| 94–97 | `GET`/`POST`/`PUT`/`DELETE` | `/api/v1/courses/:courseId/rubrics*` | `authenticateUser` (writes require `INSTRUCTOR`/`ADMIN`) | `trainerWorkspaceController.*Rubric*` | `CourseTeachingHubPage` |
| 98–102 | `GET`/`POST`/`PATCH`/`DELETE` | `/api/v1/courses/:courseId/assignments*` (`assignments`, `assignments/:id`, `.../submit`) | `authenticateUser` (CRUD requires `INSTRUCTOR`/`ADMIN`) | `trainerWorkspaceController.*Assignment*` | `CourseTeachingHubPage`, `CourseLearningPage` |
| 103–106 | `GET`/`POST`/`PATCH`/`DELETE` | `/api/v1/courses/:courseId/discussions*` (`discussions`, `.../moderate`, `/:id`) | `authenticateUser` (`moderate` requires `INSTRUCTOR`/`ADMIN`) | `trainerWorkspaceController.*Discussion*` | `CourseLearningPage`, `CourseTeachingHubPage` |
| 107–110 | `GET`/`POST`/`DELETE`/`PUT` | `/api/v1/courses/:courseId/sessions*` (`sessions`, `/:sessionId`, `.../attendance`) | `authenticateUser` (writes require `INSTRUCTOR`/`ADMIN`) | `trainerWorkspaceController.*Session*` | `CourseTeachingHubPage` |
| 111–113 | `GET`/`POST`/`DELETE` | `/api/v1/courses/:courseId/prerequisites*` | `optionalAuthenticateUser` / `authenticateUser` + `INSTRUCTOR`/`ADMIN` | `recommendationController.*Prerequisite*` | `CourseEditorPage` |

### 3.5 Instructor & Student Portal Routes (`instructorRoutes.ts` — 12, `studentRoutes.ts` — 32)
| # | Method | Path | Middleware | Handler | Frontend Caller(s) |
|---:|:---:|---|---|---|---|
| 114 | `GET` | `/api/v1/instructor/dashboard` | `INSTRUCTOR`/`ADMIN` | `dashboardController.getInstructorDashboard` | `InstructorDashboardPage` |
| 115 | `GET` | `/api/v1/instructor/analytics` | `INSTRUCTOR`/`ADMIN`, `validate` | `analyticsController.getTrainerAnalytics` | `InstructorGradebookPage` |
| 116 | `GET` | `/api/v1/instructor/courses` | `INSTRUCTOR`/`ADMIN`, `validate` | `courseController.getInstructorCourses` | `InstructorCoursesPage`, `QuizEditorPage`, `InstructorGradebookPage`, `InstructorAssessmentsPage` |
| 117 | `GET` | `/api/v1/instructor/courses/:courseId/progress` | `INSTRUCTOR`/`ADMIN` | `dashboardController.getInstructorCourseProgress` | `CourseProgressPage` |
| 118 | `GET` | `/api/v1/instructor/quizzes/:quizId/results` | `INSTRUCTOR`/`ADMIN` | `quizController.getQuizResultsForInstructor` | `QuizResultsPage` |
| 119 | `GET` | `/api/v1/instructor/assignments` | `INSTRUCTOR`/`ADMIN` | `trainerWorkspaceController.listInstructorAssignments` | `InstructorAssessmentsPage` |
| 120 | `GET` | `/api/v1/instructor/assignments/:assignmentId/submissions` | `INSTRUCTOR`/`ADMIN` | `trainerWorkspaceController.listAssignmentSubmissions` | `CourseTeachingHubPage` |
| 121 | `PATCH` | `/api/v1/instructor/submissions/:submissionId/grade` | `INSTRUCTOR`/`ADMIN`, `validate` | `trainerWorkspaceController.gradeSubmission` | `CourseTeachingHubPage` |
| 122 | `GET` | `/api/v1/instructor/courses/:courseId/students/:studentId/report` | `INSTRUCTOR`/`ADMIN` | `trainerWorkspaceController.getIndividualStudentReport` | `StudentReportModal` |
| 123 | `GET` | `/api/v1/instructor/question-bank` | `INSTRUCTOR`/`ADMIN` | `quizController.listQuestionBank` | `QuizQuestionsPage` |
| 124–125 | `GET`/`POST` | `/api/v1/instructor/courses/:courseId/students/:studentId/competencies` | `INSTRUCTOR`/`ADMIN` | `competencyController.*StudentCompetenc*` | `StudentReportModal` |
| 126–129 | `GET` | `/api/v1/student/(dashboard|progress|progress/summary|analytics)` | `STUDENT`/`ADMIN` | `dashboardController` / `analyticsController` | `StudentDashboardPage`, `StudentProgressPage` |
| 130–134 | `GET`/`POST` | `/api/v1/student/(courses|courses/:id/drop|courses/:id/progress|lessons/:id|quiz-attempts)` | `STUDENT`/`ADMIN` | `enrollmentController` / `dashboard` / `curriculum` / `quiz` | `MyCoursesPage`, `AiAssistantPage` |
| 135–141 | `GET`/`PATCH`/`POST`/`DELETE` | `/api/v1/student/notifications*` | `STUDENT`/`ADMIN` | `notificationController.*` | API student-prefixed mirror (UI uses `/api/v1/notifications*`) |
| 142–145 | `GET`/`POST`/`DELETE` | `/api/v1/student/bookmarks*` & `/api/v1/student/activity` | `STUDENT`/`ADMIN` | `studentLearningController.*` | `CourseLearningPage`, `StudentProgressPage` |
| 146–147 | `GET`/`POST` | `/api/v1/student/assignments` & `/assignments/:assignmentId/submit` | `STUDENT`/`ADMIN` | `trainerWorkspaceController.*` | `StudentProgressPage` |
| 148–149 | `GET`/`POST` | `/api/v1/student/competencies*` (`competencies`, `/:competencyId/evidence`) | `STUDENT`/`ADMIN` | `competencyController.*` | `StudentProgressPage` |
| 150–153 | `GET`/`POST`/`DELETE` | `/api/v1/student/recommendations*` (`""`, `/ai-brief`, `/dismiss`, `/dismiss/:key`) | `STUDENT`/`ADMIN` | `recommendationController.*` | `StudentDashboardPage`, `CourseCataloguePage` |
| 154–157 | `GET`/`POST`/`PATCH`/`DELETE` | `/api/v1/student/goals*` (`goals`, `goals/:goalId`) | `STUDENT`/`ADMIN` | `recommendationController.*Goal*` | `StudentProgressPage` |

### 3.6 Modules, Lessons, Uploads, Quizzes, Attempts & Progress (`moduleRoutes.ts` — 6, `lessonRoutes.ts` — 9, `uploadRoutes.ts` — 12, `quizRoutes.ts` — 19, `attemptRoutes.ts` — 4, `progressRoutes.ts` — 1)
| # Range | Group | Endpoints Summary | Auth / Special Middleware | Frontend Caller(s) |
|---|---|---|---|---|
| 158–163 | Modules | `PATCH /modules/:moduleId`, `POST .../publish|archive|lessons|lessons/reorder`, `DELETE /modules/:moduleId` | `INSTRUCTOR`/`ADMIN`, `validate` | `CourseCurriculumPage` |
| 164–172 | Lessons | `GET /lessons/:id`, `PUT/PATCH /lessons/:id`, `POST .../publish|archive|complete`, `DELETE /lessons/:id`, `POST/DELETE .../resources*` | `authenticateUser`; edits require `INSTRUCTOR`/`ADMIN` | `CourseLearningPage`, `CourseCurriculumPage` |
| 173–184 | Uploads | `POST /uploads/(materials|submissions|feedback|profile-image|files/:id/versions)`, `GET .../files/:id/(metadata|versions|download)`, `GET .../courses/:id/resources`, `POST .../signed-url`, `DELETE .../files/:id`, `POST /uploads/cleanup` | `uploadRateLimiter`, `multer`, `authenticateUser` (`optional` on `/download`, `ADMIN` on `/cleanup`, `INSTRUCTOR`/`ADMIN` on `materials`/`feedback`) | `CourseCurriculumPage`, `CourseTeachingHubPage`, `CourseLearningPage`, `ProfilePage` |
| 185–203 | Quizzes | `POST /quizzes/:quizId/attempts`, `GET /quizzes/:id/take`, `POST /quizzes/:id/submit`, `GET /quizzes/:id/attempts`, `GET /quizzes/attempts/:attemptId`, `GET/PUT/PATCH/DELETE /quizzes/:id`, `POST .../publish|archive|release-results`, `GET .../results`, `POST .../questions/import|questions|reorder`, `PUT/PATCH/DELETE /quizzes/questions/:id` | `authenticateUser`; management/grading requires `INSTRUCTOR`/`ADMIN` | `QuizPlayerPage`, `QuizResultPage`, `CourseQuizzesPage`, `QuizEditorPage`, `QuizQuestionsPage`, `QuizResultsPage` |
| 204–207 | Attempts | `PUT /attempts/:attemptId/answers`, `POST /attempts/:attemptId/submit`, `GET /attempts/:attemptId`, `PATCH /attempts/:attemptId/grade` | `authenticateUser` (`PATCH /grade` requires `INSTRUCTOR`/`ADMIN`) | `QuizPlayerPage`, `QuizResultPage`, `QuizResultsPage` |
| 208 | Progress | `GET /progress/summary` | `authenticateUser` | API summary alias |

### 3.7 AI, Notifications, Competencies, Certificates, Webhooks & Health (`aiRoutes.ts` — 12, `notificationRoutes.ts` — 8, `competencyRoutes.ts` — 4, `certificateRoutes.ts` — 10, `webhookRoutes.ts` — 1, `app.ts` — 3)
| # Range | Group | Endpoints Summary | Auth / Special Middleware | Frontend Caller(s) |
|---|---|---|---|---|
| 209–220 | AI | `GET /ai/status` (public), `POST /ai/(chat|qa|explain|summarize|generate-quiz|coach|study-plan|revision-questions)`, `GET/DELETE /ai/conversations*` | `authenticateUser` + `aiRateLimiter` on all except `/status` | `AiAssistantPage`, `QuizQuestionsPage` |
| 221–228 | Notifications | `GET /notifications/(email-status|preferences|"" )`, `PATCH /notifications/(preferences|:id/read|:id/unread)`, `POST /notifications/read-all`, `DELETE /notifications/:id` | `authenticateUser` | `DashboardLayout`, `NotificationsPage` |
| 229–232 | Competencies | `GET /competencies`, `GET /competencies/mappings`, `POST /competencies/mappings`, `DELETE /competencies/mappings/:mappingId` | `authenticateUser`; mapping writes require `INSTRUCTOR`/`ADMIN` | `CompetencyMappingModal`, `AdminReportsPage` |
| 233–242 | Certificates | `GET /certificates/verify/:code` (public), `GET /certificates/my`, `GET .../courses/:id/eligibility`, `POST .../courses/:id/claim`, `POST .../programmes/:id/claim`, `GET /certificates`, `POST /certificates/issue`, `GET /certificates/:id/(download|audit)`, `POST /certificates/:id/revoke` | `authenticateUser`; list/issue/revoke/audit require `ADMIN`/`INSTRUCTOR` | `CertificateVerifyPage`, `StudentProgressPage`, `AdminReportsPage` |
| 243 | Webhooks | `POST /api/v1/webhooks` | HMAC-SHA256 signature & replay verification in controller | External system caller (no UI) |
| 244–246 | Health | `GET /api/v1/health/live`, `GET /api/v1/health/ready`, `GET /api/v1/health` | Public (`ready` returns 503 if DB down) | `DiagnosticsPage`, ops probes |

---

## 4. Backend Service & Database Helper Function Summary

All 16 domain services in `backend/src/services/*.ts` encapsulate business logic cleanly above Prisma:
- **Access & Auth:** `courseAccessService` (`evaluateCourseAccess`, `isAssignedProgrammeTrainer`, `validateEntityIdParam`), `tokenService` (`signAuthToken`, `verifyAuthToken`, `revokeTokenAsync`, `isTokenRevokedAsync`, `generatePasswordResetToken`), `passwordService` (`hashPassword`, `comparePassword`, `validateStrength`).
- **Academic & Assessment:** `progressService` (`buildCourseSummary`, `computeAggregateMetrics`), `quizEvaluationService` (`selectQuestionsForAttempt`, `sanitizeQuestionsForStudent`, `evaluateObjectiveAttempt`), `competencyService` (`upsertEvidenceAndRecalculate`, `recordQuizCompetencyEvidence`, `recordAssignmentCompetencyEvidence`, `getStudentCompetencyDashboardData`, `getCourseStudentCompetencyReport`, `getOrganizationCompetencyReport`), `certificateService` (`evaluateCourseEligibility`, `evaluateProgrammeEligibility`, `issueCourseCertificate`, `issueProgrammeCertificate`, `revokeCertificate`, `generateCertificatePdfBuffer`, `verifyPublicByCode`), `recommendationService` (`evaluateCourseEligibility`, `computeStudentLearningGoals`, `getStudentPersonalizationDashboard`, `generateValidatedAiStudyBrief`).
- **AI, Storage, Analytics & Operations:** `aiService` (`checkProviderHealth`, `answerAcademicQuestion`, `explainConcept`, `summarizeContent`, `generatePracticeQuiz`, `generateGuidedCoaching`), `storageService` (`validateFile`, `scanForMalware`, `runOptionalClamAvScan`, `saveFile`, `getFileStream`, `generateSignedDownloadToken`, `cleanupOrphanedFiles`), `analyticsService` (`getStudentAnalytics`, `getTrainerAnalytics`, `getAdminAnalytics` + CSV exporters), `notificationService` (`createNotification`, `dispatchDueAssignmentRemindersForUser`, `broadcastCourseAnnouncement`), `emailService`, `externalResourceService`, `webhookService`, `maintenanceService`.
