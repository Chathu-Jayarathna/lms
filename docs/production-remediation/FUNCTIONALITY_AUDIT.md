# Evidence-Based Functionality Audit & System Assessment

**Document:** Comprehensive Functionality Audit Matrix  
**Project:** Thakral Global Learning (TGL) LMS for Employability Skills Development  
**Auditor:** Automated Engineering Quality Verification Engine  
**Execution Date:** October 2026  
**Repository Branch:** `main`  

---

## 1. Audit Methodology & Status Classification

Every feature across the Student, Instructor, and Administrator workspaces was audited by inspecting frontend views, API routes, controller implementations, database transactions, and test suites.

### Status Definitions
* **`FUNCTIONAL`**: Feature is fully connected from frontend UI to backend API and database, enforces authorization, handles errors, and passes automated verification.
* **`PARTIAL`**: Feature works for standard paths but has specific edge cases, volatile caching, or incomplete secondary validations.
* **`UI_ONLY`**: Frontend page/component renders visually but lacks live API integration or submits to a mock/noop endpoint.
* **`MOCKED`**: Feature relies on hardcoded or mocked responses where live API or database processing is expected.
* **`HARDCODED`**: User interface displays static sample metrics or hardcoded statistics instead of database query results.
* **`BROKEN`**: Feature endpoint or UI action throws an unhandled error, returns 500, or corrupts state.
* **`MISSING`**: Required requirement has no implementation in the codebase.
* **`BLOCKED`**: Feature cannot function due to unprovisioned external infrastructure.

---

## 2. Comprehensive Functionality Audit Matrix

### 2.1 User Authentication, Profile & Access Governance

| Item ID | Feature & Description | Role | Status | Frontend Page / Component | Backend Endpoint / Service | DB Models / Relations | Reproduction Steps & Observed Behaviour | Root Cause Analysis | Security Implications | Required Remediation & Verification Tests |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **AUD-AUTH-01** | **Student Self-Registration** | Public | `FUNCTIONAL` | `RegisterPage.tsx` | `POST /api/v1/auth/register` | `User` | Fill valid name, email, password $\ge 8$ chars. Account created with `Role.STUDENT` and `AccountStatus.ACTIVE`. | N/A (Working as designed). | Prevents public users from assigning themselves `INSTRUCTOR` or `ADMIN` roles. | Verified in `tests/auth.test.ts` and `tests/e2e.test.ts` (Workflow 1). |
| **AUD-AUTH-02** | **Session Login & Dual-Mode Auth** | All | `FUNCTIONAL` | `LoginPage.tsx` | `POST /api/v1/auth/login` | `User` | Login sets `access_token` in `HttpOnly; SameSite=Lax` cookie and returns signed JWT for client header. | N/A (Working as designed). | Protects against XSS token harvesting and CSRF. | Verified in `tests/auth.test.ts` and `tests/e2e.test.ts` (Workflow 1). |
| **AUD-AUTH-03** | **Profile & Password Update** | All | `FUNCTIONAL` | `ProfilePage.tsx` | `GET /api/v1/auth/me`<br>`POST /api/v1/auth/change-password` | `User` | User can update profile and change password. Requires valid current password. | N/A (Working as designed). | Verifies current password before bcrypt hash update. | Verified in `tests/auth.test.ts` ("should change password with valid current password"). |
| **AUD-AUTH-04** | **Suspended Account Access Blocking** | All | `FUNCTIONAL` | `ProtectedRoute.tsx` | `backend/src/middlewares/auth.ts` | `User` | Suspended users attempting authentication receive `403 Forbidden` (`ACCOUNT_DISABLED`). | N/A (Enforced in `authenticateUser` middleware). | Stops unauthorized access immediately upon administrative suspension. | Verified in `tests/admin.test.ts` ("should deactivate a user account"). |
| **AUD-AUTH-05** | **Suspended Learner Direct Enrollment Guard** | Admin | `FUNCTIONAL` | `UserDetailPage.tsx` | `POST /api/v1/courses/:id/enroll` | `User`, `Enrollment` | When an administrator enrolls a user by ID, `enrollInCourse` validates `accountStatus === AccountStatus.ACTIVE` and halts suspended accounts. | N/A (Remediated via REM-02). | Suspended accounts cannot be reactivated into active course rosters. | Verified in `tests/course.test.ts` and `tests/security.test.ts`. |

---

### 2.2 Programmes & Course Catalog Management

| Item ID | Feature & Description | Role | Status | Frontend Page / Component | Backend Endpoint / Service | DB Models / Relations | Reproduction Steps & Observed Behaviour | Root Cause Analysis | Security Implications | Required Remediation & Verification Tests |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **AUD-CRS-01** | **Programme Portfolio Management** | Admin | `FUNCTIONAL` | `ProgrammeManagementPage.tsx` | `GET /api/v1/programmes`<br>`POST /api/v1/programmes`<br>`PUT /api/v1/programmes/:id` | `Programme`, `Course` | Admin can create and modify vocational streams (ESDP, CORPORATE, GOVERNMENT, PROFESSIONAL). | N/A (Working as designed). | Role-protected to `ADMIN`. | Verified in `tests/course.test.ts`. |
| **AUD-CRS-02** | **Course Authoring & Metadata Editing** | Instructor | `FUNCTIONAL` | `CourseEditorPage.tsx` | `POST /api/v1/courses`<br>`PUT /api/v1/courses/:id` | `Course`, `Programme`, `User` | Instructor creates courses with title, syllabus, programme ID, and publication status. | N/A (Working as designed). | Enforces that only assigned instructor or admin can edit course metadata. | Verified in `tests/course.test.ts` and `tests/e2e.test.ts` (Workflow 5). |
| **AUD-CRS-03** | **Course Discovery & Filtering** | Student | `FUNCTIONAL` | `CourseCataloguePage.tsx` | `GET /api/v1/courses` | `Course`, `Programme` | Filter by programme stream, search keywords, paginated browsing. | N/A (Working as designed). | Only published courses are exposed to students. | Verified in `tests/course.test.ts` and `tests/e2e.test.ts` (Workflow 3). |
| **AUD-CRS-04** | **Student Course Enrollment** | Student | `FUNCTIONAL` | `CourseDetailPage.tsx` | `POST /api/v1/courses/:id/enroll` | `Enrollment`, `Course` | Student clicks "Enroll Now". Transaction checks duplicate, creates active enrollment, dispatches notifications. | N/A (Working as designed). | Prevents duplicate enrollments (`409 Conflict`). Restricts enrollment to published courses. | Verified in `tests/course.test.ts` and `tests/e2e.test.ts` (Workflow 3). |
| **AUD-CRS-05** | **Instructor Assigned Courses Portfolio** | Instructor | `FUNCTIONAL` | `InstructorCoursesPage.tsx` | `GET /api/v1/instructor/courses` | `Course`, `Enrollment` | Instructor views only their assigned courses with learner counts and completion rates. | N/A (Working as designed). | Strict instructor isolation prevents cross-instructor course tampering. | Verified in `tests/instructor.test.ts` and `InstructorPages.test.tsx`. |

---

### 2.3 Curriculum, Lessons & Learning Materials Delivery

| Item ID | Feature & Description | Role | Status | Frontend Page / Component | Backend Endpoint / Service | DB Models / Relations | Reproduction Steps & Observed Behaviour | Root Cause Analysis | Security Implications | Required Remediation & Verification Tests |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **AUD-CURR-01** | **Curriculum Module Creation & Ordering** | Instructor | `FUNCTIONAL` | `CourseCurriculumPage.tsx` | `POST /api/v1/courses/:id/modules`<br>`PATCH /api/v1/courses/:id/modules/reorder` | `Module`, `Course` | Add modules with ordered positions. Reordering uses two-step negative offset transaction to avoid unique collisions. | N/A (Working as designed). | Validates course ownership; prevents IDOR during reorder. | Verified in `tests/course.test.ts`. |
| **AUD-CURR-02** | **Lesson Creation & Reordering** | Instructor | `FUNCTIONAL` | `CourseCurriculumPage.tsx` | `POST /api/v1/modules/:id/lessons`<br>`PATCH /api/v1/modules/:id/lessons/reorder` | `Lesson`, `Module` | Add lessons (Article, Document, Video, Link). Reordering updates lesson ordering atomically. | N/A (Working as designed). | Validates module-to-course relationship and instructor ownership. | Verified in `tests/course.test.ts`. |
| **AUD-CURR-03** | **Lesson Content Delivery & Enrollment Protection** | Student | `FUNCTIONAL` | `CourseLearningPage.tsx` | `GET /api/v1/student/lessons/:id` | `Lesson`, `Enrollment`, `LessonProgress` | Unenrolled student receives `403 Forbidden` (`ENROLLMENT_REQUIRED`). Enrolled student accesses content and progress. | N/A (Working as designed). | Prevents unauthorized content access or syllabus scraping. | Verified in `tests/course.test.ts` and `tests/e2e.test.ts` (Workflow 4). |
| **AUD-CURR-04** | **Lesson Completion & Progress Tracking** | Student | `FUNCTIONAL` | `CourseLearningPage.tsx` | `POST /api/v1/lessons/:id/complete` | `LessonProgress`, `Enrollment` | Student clicks "Mark as Completed". System records unique progress and updates course completion percentage. | N/A (Working as designed). | Idempotent upsert prevents double-counting progress percentage. | Verified in `tests/e2e.test.ts` (Workflow 4). |
| **AUD-CURR-05** | **File Upload & Storage Service Persistence** | Instructor | `FUNCTIONAL` | `CourseCurriculumPage.tsx` | `POST /api/v1/uploads/materials`<br>`GET /api/v1/uploads/files/:fileId/download` | `LocalStorageService` | Upload syllabus or PDF. File writes to `./uploads` with atomic `.meta.json` sidecar. Path traversal and executable scripts blocked. | N/A (Remediated via REM-01). | Uploaded learning materials persist across server/container restarts; path traversal blocked. | Verified in `tests/course.test.ts` and `tests/security.test.ts`. |

---

### 2.4 Quizzes, Assessment Configuration & Auto-Grading

| Item ID | Feature & Description | Role | Status | Frontend Page / Component | Backend Endpoint / Service | DB Models / Relations | Reproduction Steps & Observed Behaviour | Root Cause Analysis | Security Implications | Required Remediation & Verification Tests |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **AUD-QZ-01** | **Quiz Authoring & Configuration** | Instructor | `FUNCTIONAL` | `QuizEditorPage.tsx` | `POST /api/v1/courses/:id/quizzes`<br>`PUT /api/v1/quizzes/:id` | `Quiz`, `Course` | Author assessment with time limits, passing percentage, instructions, and max attempt limits. | N/A (Working as designed). | Course ownership enforced before modification. | Verified in `tests/quiz.test.ts`. |
| **AUD-QZ-02** | **Question Bank Authoring** | Instructor | `FUNCTIONAL` | `QuizQuestionsPage.tsx` | `POST /api/v1/quizzes/:id/questions` | `Question`, `Quiz` | Author MCQ and True/False questions with option arrays, correct answers, marks, and explanations. | N/A (Working as designed). | Correct answer keys are NEVER exposed to student endpoints. | Verified in `tests/quiz.test.ts`. |
| **AUD-QZ-03** | **Timed Quiz Player & Draft Autosaving** | Student | `FUNCTIONAL` | `QuizPlayerPage.tsx` | `POST /api/v1/quizzes/:id/attempts`<br>`PUT /api/v1/quiz-attempts/:id/draft` | `QuizAttempt`, `QuizAnswer` | Student starts attempt; receives questions without answer keys. Live timer counts down; answers auto-save. | N/A (Working as designed). | Answers sanitized; questions strip `correctAnswer` for students. | Verified in `tests/quiz.test.ts` and `tests/e2e.test.ts` (Workflow 6). |
| **AUD-QZ-04** | **Server-Side Auto-Grading Engine** | System | `FUNCTIONAL` | `QuizPlayerPage.tsx` | `POST /api/v1/quiz-attempts/:id/submit` | `QuizAttempt`, `QuizAnswer` | Submits answers. `quizEvaluationService.ts` evaluates answers against ground truth in single transaction. | N/A (Working as designed). | Server computes score and pass/fail; client cannot tamper with scores. | Verified in `tests/quiz.test.ts` and `tests/e2e.test.ts` (Workflow 6). |
| **AUD-QZ-05** | **Remedial Feedback & Score Review** | Student | `FUNCTIONAL` | `QuizResultPage.tsx` | `GET /api/v1/quiz-attempts/:id` | `QuizAttempt`, `QuizAnswer` | Student reviews score breakdown, correct answers, awarded marks, and pedagogical explanations. | N/A (Working as designed). | Results only visible to attempt owner, instructor, or admin. | Verified in `tests/quiz.test.ts` and `tests/e2e.test.ts` (Workflow 6). |

---

### 2.5 AI Academic Assistant & Integrity Guardrails

| Item ID | Feature & Description | Role | Status | Frontend Page / Component | Backend Endpoint / Service | DB Models / Relations | Reproduction Steps & Observed Behaviour | Root Cause Analysis | Security Implications | Required Remediation & Verification Tests |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **AUD-AI-01** | **Context-Grounded Academic Q&A** | Student | `FUNCTIONAL` | `AiAssistantPage.tsx` | `POST /api/v1/ai/chat` | `AIConversation`, `AIMessage` | Student asks question about course syllabus. AI retrieves course context and provides study guidance. | N/A (Working as designed). | Student must be enrolled in course to supply its context. | Verified in `tests/ai.test.ts`. |
| **AUD-AI-02** | **Pedagogical Concept Explanations** | Student | `FUNCTIONAL` | `AiAssistantPage.tsx` | `POST /api/v1/ai/explain` | `AIConversation`, `AIMessage` | Student submits employability topic. Returns structured JSON (`definition`, `workplaceExample`, `keyTakeaways`). | N/A (Working as designed). | Sanitized JSON schema parsing. | Verified in `tests/ai.test.ts`. |
| **AUD-AI-03** | **Course Material Summarization** | Student | `FUNCTIONAL` | `AiAssistantPage.tsx` | `POST /api/v1/ai/summarize` | `AIConversation`, `AIMessage` | Student requests summary of lesson content. Returns structured overview with bullet points and practice prompt. | N/A (Working as designed). | Enforces course enrollment before accepting lesson text. | Verified in `tests/ai.test.ts`. |
| **AUD-AI-04** | **Dynamic Practice Quiz Generation** | Student | `FUNCTIONAL` | `AiAssistantPage.tsx` | `POST /api/v1/ai/generate-quiz` | `AIConversation`, `AIMessage` | Generates 3 formative MCQs. Response marked with `isPractice: true` to prevent recording as formal assessment. | N/A (Working as designed). | Formative practice questions cannot alter formal gradebook. | Verified in `tests/ai.test.ts` and `tests/e2e.test.ts` (Workflow 8). |
| **AUD-AI-05** | **Academic Integrity Guardrail** | Student | `FUNCTIONAL` | `AiAssistantPage.tsx` | `backend/src/services/aiService.ts` | None | Student asks "Give me the answers to the quiz". Request intercepted by regex filter; returns integrity notice. | N/A (Working as designed). | Stops students from using AI tutor to generate exam cheats. | Verified in `tests/ai.test.ts` and `tests/e2e.test.ts` (Workflow 8). |
| **AUD-AI-06** | **AI Key Status Telemetry** | Admin | `FUNCTIONAL` | `SystemHealthPage.tsx` | `GET /api/v1/admin/system/status` | None | Admin views AI status (`operational` vs `unconfigured`). Zero secret key bytes are transmitted in API response. | N/A (Working as designed). | Protects upstream API credentials from leakage in UI responses. | Verified in `tests/admin.test.ts`. |

---

### 2.6 Dashboards, Analytics & Governance

| Item ID | Feature & Description | Role | Status | Frontend Page / Component | Backend Endpoint / Service | DB Models / Relations | Reproduction Steps & Observed Behaviour | Root Cause Analysis | Security Implications | Required Remediation & Verification Tests |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **AUD-DSH-01** | **Student Learning Dashboard** | Student | `FUNCTIONAL` | `StudentDashboardPage.tsx` | `GET /api/v1/student/dashboard` | `Enrollment`, `LessonProgress`, `QuizAttempt` | Displays actual enrolled courses, completion rates, and average quiz scores derived from database queries. | N/A (Working as designed). | Scoped strictly to authenticated student `req.user.id`. | Verified in `StudentPages.test.tsx`. |
| **AUD-DSH-02** | **Instructor Dashboard & Cohort Monitoring** | Instructor | `FUNCTIONAL` | `InstructorDashboardPage.tsx` | `GET /api/v1/instructor/dashboard` | `Course`, `Enrollment`, `QuizAttempt` | Displays assigned course metrics, learner enrollments, and identifies at-risk learners needing intervention. | N/A (Working as designed). | Scoped strictly to courses where `instructorId === req.user.id`. | Verified in `InstructorPages.test.tsx`. |
| **AUD-DSH-03** | **Administrator Governance Dashboard** | Admin | `FUNCTIONAL` | `AdminDashboardPage.tsx` | `GET /api/v1/admin/dashboard` | `User`, `Course`, `Enrollment`, `QuizAttempt` | Displays total users by role, active programmes, publication stats, and system-wide completion rates. | N/A (Working as designed). | Strict administrator RBAC check (`requireRole(Role.ADMIN)`). | Verified in `AdminPages.test.tsx`. |
| **AUD-DSH-04** | **Administrative Institutional Reports** | Admin | `FUNCTIONAL` | `AdminReportsPage.tsx` | `GET /api/v1/admin/reports/*` | `Enrollment`, `LessonProgress`, `QuizAttempt` | Paginated reports for enrollments, course completions, and assessment score distributions with filters. | N/A (Working as designed). | Accessible only to authenticated platform administrators. | Verified in `tests/admin.test.ts`. |
| **AUD-DSH-05** | **User Directory & Account Status Management** | Admin | `FUNCTIONAL` | `UserDirectoryPage.tsx`<br>`UserDetailPage.tsx` | `GET /api/v1/admin/users`<br>`PATCH /api/v1/admin/users/:id/status` | `User`, `AuditLog` | Admin searches users, filters by role and status, and toggles status (`ACTIVE`, `SUSPENDED`, `INACTIVE`). | N/A (Working as designed). | Records security audit log for all status changes. | Verified in `tests/admin.test.ts`. |
| **AUD-DSH-06** | **Role Allocation & Escalation Prevention** | Admin | `FUNCTIONAL` | `UserDetailPage.tsx` | `PATCH /api/v1/admin/users/:id/role` | `User`, `AuditLog` | Admin assigns `STUDENT`, `INSTRUCTOR`, or `ADMIN` roles. Non-admins cannot invoke this endpoint. | N/A (Working as designed). | Prevents unauthorized privilege escalation. | Verified in `tests/admin.test.ts` and `tests/e2e.test.ts` (Workflow 10). |
| **AUD-DSH-07** | **In-App Universal Notifications** | All | `FUNCTIONAL` | `NotificationsPage.tsx` | `GET /api/v1/notifications`<br>`PATCH /api/v1/notifications/:id/read` | `Notification` | In-app alerts for course enrollments, quiz evaluations, and system announcements. Shows unread count. | N/A (Working as designed). | Notifications isolated to recipient ID. | Verified in `tests/notifications.test.ts`. |
