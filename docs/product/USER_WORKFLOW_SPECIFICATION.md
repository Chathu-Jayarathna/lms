# User Workflow Specification — TGL AI-Powered LMS

**Purpose:** Formal specification of end-to-end workflows across Student, Instructor, and Administrator personas, grounded in existing routes/pages while closing identified workflow gaps.

---

## 1. Student Workflows

### WF-S1: Authentication, Profile & Password Recovery
- **Preconditions:** Registered user (`ACTIVE` status) or self-registered new student (`registerSchema` locks public signup to `STUDENT`).
- **Current Flow:** `POST /api/v1/auth/login` issues JWT (`HttpOnly` cookie + response payload) -> role-compatible redirect (`LoginPage.tsx:71-106`) to `/student/dashboard`. Profile updates `name` & password (`ProfilePage.tsx`).
- **Required Target Extensions:**
  1. Add Frontend routes `/forgot-password` and `/reset-password` backed by existing `POST /api/v1/auth/forgot-password` and `/reset-password`.
  2. Extend `User` and `ProfilePage.tsx` with `targetJobRole`, `bio`, and `portfolioLinks` so learners can state career objectives used to tailor AI coaching and employability readiness.

### WF-S2: Course Discovery, Enrollment & Withdrawal
- **Current Flow:** Browse `/student/courses` -> inspect syllabus `/student/courses/:courseId` -> enroll (`POST /api/v1/courses/:courseId/enroll`) -> access `/student/my-courses` and `/student/learn/:courseId`.
- **Target Fixes:**
  1. Fix `courseController.ts:182` so `DROPPED` enrollments report `isEnrolled: false, hasContentAccess: false` on `GET /courses/:id`.
  2. Expose "Withdraw / Drop Course" confirmation modal in `MyCoursesPage.tsx` calling existing `POST /api/v1/courses/:courseId/drop`.

### WF-S3: Multimedia Lesson Consumption & Progress Tracking
- **Current Flow:** Open `/student/learn/:courseId/lessons/:lessonId` -> read article or click external link -> click `"Mark as Complete"` (`POST /api/v1/lessons/:lessonId/complete`) -> optional auto-completion check on `Enrollment` (`COMPLETED` when all published lessons done).
- **Target Extensions:**
  1. Render embedded YouTube/Vimeo/HTML5 video player directly inside `CourseLearningPage.tsx` using `resourceDetails` returned by `getLessonById`.
  2. Render inline PDF viewer (`<iframe` / `<object>` with authenticated signed download URL fallback) for `DOCUMENT` lessons and clickable rich card for `LINK` lessons.
  3. Unify `dashboardController` and `analyticsController` progress formulas through one `progressService` helper.

### WF-S4: Assessments (Timed Quizzes & Practical Assignments)
- **Current Flow:** Pre-quiz screen -> `POST /quizzes/:quizId/attempts` -> timed player (`QuizPlayerPage.tsx`) with `PUT /attempts/:id/answers` draft autosave -> `POST /attempts/:id/submit` -> instant scorecard (`QuizResultPage.tsx`).
- **Target Extensions:**
  1. If a quiz contains `SHORT_ANSWER` questions (or essay items), set initial attempt status to `AttemptStatus.SUBMITTED` ("Pending Instructor Review") unless instructor opted into exact-match auto-grading, notifying the instructor cleanly.
  2. Enforce configurable `quiz.passingPercentage` instead of hardcoded `70`.
  3. Add Assignment Submission workflow: view prompt & rubric -> submit file upload / URL / reflection text -> receive rubric score & instructor feedback.

### WF-S5: Course-Grounded AI Tutor
- **Current Flow:** Launch `/student/ai` (standalone or from `CourseLearningPage.tsx` state) -> select mode (`Chat / Q&A`, `Explain Concept`, `Summarize Content`, `Practice Quiz`) + enrolled course/lesson -> persists `AIConversation` + `AIMessage` -> history reloads after refresh/logout/restart.
- **Target Extensions:**
  1. Upgrade course context extraction to index full uploaded lesson text & PDF/DOCX attachments (`LessonChunk`), not just `350`-char `ARTICLE` excerpts.
  2. Stream Ollama tokens via SSE (`text/event-stream`) to improve perceived responsiveness while preserving DB persistence and academic-integrity refusal rules.

### WF-S6: Employability Credential & Certificate Earning
- **Target New Flow:** Complete 100% of required published lessons + meet quiz/assignment pass thresholds -> click `"Claim Verified Certificate"` (or auto-issue) -> download PDF/HTML certificate + public verification endpoint `/verify/:code`.

---

## 2. Instructor (Trainer) Workflows

### WF-I1: Course & Curriculum Authoring
- **Current Flow:** `/instructor/courses` -> `/instructor/courses/new` -> `/instructor/courses/:courseId/curriculum` -> add/reorder Modules & Lessons (`ARTICLE`, `VIDEO`, `DOCUMENT`) -> upload files (`POST /uploads/materials`) -> `/publish`.
- **Target Fixes & Extensions:**
  1. Enforce `course.instructorId === user.id` on `uploadController.ts` download & signed-URL endpoints (`SEC-02`) backed by DB `FileAsset`.
  2. Persist `Lesson.durationMinutes` and `Module.publicationStatus` in `schema.prisma` so UI fields stop being silently dropped.

### WF-I2: Assessment & Manual Grading Queue
- **Current Flow:** `/instructor/courses/:courseId/quizzes` -> create/edit quiz -> `/questions` (manual or AI-assisted question generation) -> `/publish` -> review `/results` -> inspect & adjust marks/per-question feedback (`PATCH /attempts/:attemptId/grade`).
- **Target Fixes & Extensions:**
  1. Persist `overallFeedback`, `gradedById`, `gradedAt` on `QuizAttempt` (`QuizResultsPage.tsx` already submits `overallFeedback`!).
  2. Add dedicated `"Needs Grading"` queue in `/instructor/assessments` filtering `AttemptStatus.SUBMITTED` and `AssignmentSubmission.PENDING`.

### WF-I3: Cohort Monitoring & Announcements
- **Current Flow:** `/instructor/dashboard`, `/instructor/gradebook`, `/instructor/courses/:id/progress`, `/instructor/courses/:id/students` (includes Broadcast Announcement modal).
- **Target Fix:** Back announcements with `CourseAnnouncement` (`courseId` FK) so renaming courses never orphans announcement feeds.

---

## 3. Administrator Workflows

### WF-A1: User, Role & Cohort Enrollment Governance
- **Current Flow:** `/admin/users` (search/filter/create/change status/change role with last-admin guard) -> `/admin/users/:id` (activity + audit logs).
- **Target Extensions:** Add bulk CSV user import and Admin Cohort Enrollment controls on `/admin/courses` / `/admin/users/:id` (wiring existing `enrollmentController` Admin override to UI).

### WF-A2: Institutional Oversight, Reports & Auditability
- **Current Flow:** `/admin/programmes` CRUD, `/admin/courses` oversight & reassignment, `/admin/reports` (Enrollments, Completions, Assessments + CSV export), `/admin/system` health + audit logs.
- **Target Extensions:** Replace simulated email delivery check with clear transport status (`ACTIVE_SMTP` vs `DISABLED_LOCAL`), add `FileAsset` orphan cleanup trigger button in `/admin/system`, and add Competency attainment reporting tab to `/admin/reports`.
