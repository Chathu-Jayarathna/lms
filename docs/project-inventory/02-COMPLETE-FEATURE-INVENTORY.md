# Complete Feature Inventory — TGL AI-Powered LMS

**Base URL (Verified Local Runtime):** `http://127.0.0.1:5000` (Vite dev proxy: `http://localhost:5173`)  
**Production Domain:** Not configured / not verified in repository configuration (`CORS_ORIGIN` defaults to `http://localhost:5173`).

This inventory catalogues all implemented, partial, UI-only, broken, mocked/hardcoded, and missing features discovered in `frontend/src`, `backend/src`, and `backend/prisma/schema.prisma`. Every explanation describes what the feature does, who uses it, what happens on interaction, how it connects to the backend/database, and what result the user receives.

---

## Status Classification Key

- **FULLY FUNCTIONAL:** Implemented end-to-end and verified against live application, DB records, or automated integration suites.
- **PARTIALLY FUNCTIONAL:** Core workflow operates, but important supporting capabilities or edge cases are incomplete.
- **UI ONLY:** User interface elements exist without live backend integration.
- **BROKEN:** Implemented UI/backend link currently fails due to an identified code defect.
- **MOCKED / HARDCODED:** Relies on static UI values or in-memory test sinks rather than live persistence/transport.
- **NOT IMPLEMENTED:** Absent from schema, backend routes, and frontend views.
- **NOT VERIFIED:** Insufficient verification evidence to establish runtime behavior cleanly.

---

## Summary Counts (Calculated Directly From Feature Inventory)

| Classification | Count |
| :--- | :---: |
| **FULLY FUNCTIONAL** | **45** |
| **PARTIALLY FUNCTIONAL** | **10** |
| **UI ONLY** | **1** |
| **BROKEN** | **2** |
| **MOCKED / HARDCODED** | **1** |
| **NOT IMPLEMENTED** | **13** |
| **NOT VERIFIED** | **2** |
| **Total Audited Features** | **74** |

---

## 1. Authentication, Account Security & Public Features

### F1. Student Self-Registration
- **URL:** `/register` (`http://127.0.0.1:5000/register`)
- **Role:** Public Visitor
- **Status:** `FULLY FUNCTIONAL`
- **Backend Endpoint:** `POST /api/v1/auth/register`
- **Database Tables:** `User`, `AuditLog`
- **How it works:** Public visitors submit name, email, and strong password on the registration form. The backend validates input, hashes the password via bcryptjs, creates an active `STUDENT` record in `User`, sets an HttpOnly session cookie, and redirects the user into the student dashboard.

### F2. Unified Role Login & Session Cookies
- **URL:** `/login` (`http://127.0.0.1:5000/login`)
- **Role:** Student, Instructor, Administrator
- **Status:** `FULLY FUNCTIONAL`
- **Backend Endpoints:** `POST /api/v1/auth/login`, `GET /api/v1/auth/me`
- **Database Tables:** `User`, `AuditLog`
- **How it works:** Users enter email or username and password through role-labeled login tabs. The backend verifies credentials via bcryptjs, checks account status, issues an HttpOnly JWT cookie and bearer token, updates `lastLoginAt`, and routes the user to their authorized role dashboard.

### F3. Session Logout & Token Revocation
- **URL:** Authenticated Layouts (`Student` / `Instructor` / `Admin` / `Public`)
- **Role:** Student, Instructor, Administrator
- **Status:** `FULLY FUNCTIONAL`
- **Backend Endpoint:** `POST /api/v1/auth/logout`
- **Database Tables:** `RevokedToken`, `AuditLog`
- **How it works:** Authenticated users click Sign Out in the header menu or sidebar footer. The backend extracts the active JWT identifier, inserts it into `RevokedToken` in PostgreSQL, clears the session cookie, and redirects the browser to the login screen cleanly.

### F4. Password Reset Token Generation & Reset Flow
- **URL:** `/forgot-password`, `/reset-password`
- **Role:** Public Visitor / Existing User
- **Status:** `PARTIALLY FUNCTIONAL`
- **Backend Endpoints:** `POST /api/v1/auth/forgot-password`, `POST /api/v1/auth/reset-password`
- **Database Tables:** `User`, `RevokedToken`, `AuditLog`
- **How it works:** Users submit their email to generate a 15-minute password-hash-fingerprinted JWT reset token and can reset their password at `/reset-password`. However, external email delivery is non-functional without a mail transport SDK, so non-test users never receive the reset token unless provided out-of-band.

### F5. Personal Profile, Preferences & Password Update
- **URL:** `/student/profile`, `/instructor/profile`, `/admin/profile`
- **Role:** Student, Instructor, Administrator
- **Status:** `FULLY FUNCTIONAL`
- **Backend Endpoints:** `PATCH /api/v1/auth/profile`, `PUT /api/v1/auth/password`
- **Database Tables:** `User`, `AuditLog`
- **How it works:** Authenticated users update their display name, bio, timezone, daily study goal minutes, and notification toggles, or change passwords via current-password verification. Backend Zod schemas validate updates against `User`, log security changes in `AuditLog`, and refresh live session context state.

### F6. Profile Avatar Image Upload & Removal
- **URL:** `/student/profile`, `/instructor/profile`, `/admin/profile`
- **Role:** Student, Instructor, Administrator
- **Status:** `FULLY FUNCTIONAL`
- **Backend Endpoints:** `POST /api/v1/uploads/profile-image`, `DELETE /api/v1/uploads/files/:fileId`
- **Database Tables:** `StoredFile`, `User`
- **How it works:** Users upload PNG, JPEG, GIF, or WEBP profile images up to 5 MB or remove existing avatars. The backend validates magic bytes, stores the file locally in `UPLOAD_DIR`, persists `StoredFile` metadata, updates `User.avatarUrl`, and immediately displays the updated photo.

### F7. Public Certificate Verification Lookup
- **URL:** `/verify`, `/verify/:code`
- **Role:** Public Visitor / Employer
- **Status:** `FULLY FUNCTIONAL`
- **Backend Endpoint:** `GET /api/v1/certificates/verify/:code`
- **Database Tables:** `Certificate`, `User`, `Course`, `Programme`
- **How it works:** Public visitors enter a certificate number or verification code or follow a verification link. The backend queries `Certificate`, strips private learner contact or grade data, and returns recipient name, course or programme title, issue date, and active or revoked status.

### F8. System Health & Live Diagnostics Probe
- **URL:** `/diagnostics` (`http://127.0.0.1:5000/diagnostics`)
- **Role:** Public Visitor, Student, Instructor, Administrator
- **Status:** `FULLY FUNCTIONAL`
- **Backend Endpoints:** `GET /api/v1/health`, `GET /api/v1/health/live`, `GET /api/v1/health/ready`
- **Database Tables:** PostgreSQL connectivity probe (`SELECT 1`)
- **How it works:** Any user opens Diagnostics to check live backend availability. The page calls `/api/v1/health`, which executes a bounded 2.5-second database probe via `checkDatabaseConnection()`, and displays live API status, environment, uptime, and database latency in milliseconds.

### F9. Diagnostics Static SPA Port & AI Readiness Cards
- **URL:** `/diagnostics` (`http://127.0.0.1:5000/diagnostics`)
- **Role:** Public Visitor, Student, Instructor, Administrator
- **Status:** `MOCKED / HARDCODED`
- **Backend Endpoints:** None
- **Database Tables:** None
- **How it works:** Beside the live health card, Diagnostics renders a hardcoded port `5173` frontend label and static AI capability readiness cards instead of querying `/api/v1/ai/status`. Users see static instructional readiness indicators even when served from port `5000` or when Ollama is offline.

---

## 2. Student Portal & Learning Workspace Features

### F10. Student Personalized Dashboard & KPI Overview
- **URL:** `/student/dashboard` (`http://127.0.0.1:5000/student/dashboard`)
- **Role:** Student (also accessible to Admin)
- **Status:** `FULLY FUNCTIONAL`
- **Backend Endpoint:** `GET /api/v1/student/dashboard`
- **Database Tables:** `Enrollment`, `LessonProgress`, `QuizAttempt`, `LessonBookmark`, `LearningActivity`, `Notification`
- **How it works:** Students open their dashboard to monitor enrolled courses, completion percentages, quiz averages, bookmarks, and recent study activity. The backend aggregates authorized `Enrollment`, `LessonProgress`, and `QuizAttempt` records while filtering dropped enrollments and returns resume links and interactive charts.

### F11. Course Catalogue Browsing & Course Detail Inspection
- **URL:** `/student/courses`, `/student/courses/:courseId`
- **Role:** Student (also accessible to Admin; Trainer/Admin via preview routes)
- **Status:** `FULLY FUNCTIONAL`
- **Backend Endpoints:** `GET /api/v1/courses`, `GET /api/v1/courses/:id`, `GET /api/v1/programmes`, `GET /api/v1/learning-paths`
- **Database Tables:** `Course`, `Module`, `Lesson`, `LessonResource`, `Quiz`, `CoursePrerequisite`, `Enrollment`, `Programme`
- **How it works:** Learners click any course card or `Details` action via mouse or keyboard `Enter`. The backend checks role, publication, visibility, cohort, and enrollment rules via `evaluateCourseAccess`, and `CourseDetailPage` unwraps `{ course, enrollment }` payloads to show full syllabus and progress.

### F12. Course Catalogue Search, Filters & Pagination
- **URL:** `/student/courses` (`http://127.0.0.1:5000/student/courses`)
- **Role:** Student
- **Status:** `BROKEN`
- **Backend Endpoint:** `GET /api/v1/courses` (supports query params server-side, broken in client call)
- **Database Tables:** `Course`, `Programme`
- **How it works:** Students type search keywords, filter by programme or difficulty, or click Next Page on `/student/courses`. Because `CourseCataloguePage` passes `params` directly instead of `{ params }` to `api.get()`, the client strips query parameters and always fetches default unfiltered page 1.

### F13. Student Self-Enrollment & Course Withdrawal
- **URL:** `/student/courses/:courseId`, `/student/my-courses`
- **Role:** Student
- **Status:** `FULLY FUNCTIONAL`
- **Backend Endpoints:** `POST /api/v1/courses/:courseId/enroll`, `POST /api/v1/courses/:courseId/drop`, `GET /api/v1/student/courses`
- **Database Tables:** `Enrollment`, `Course`, `CoursePrerequisite`, `CohortMember`, `LearningActivity`, `Notification`
- **How it works:** Students click `Enroll Now` on eligible courses or `Withdraw` inside My Courses. The backend validates `enrollmentMode`, capacity, deadlines, cohort membership, and prerequisites, saves or drops `Enrollment` records, creates enrollment notifications, and updates accessible courses immediately.

### F14. Lesson Content Player & Supplementary Resources
- **URL:** `/student/learn/:courseId`, `/student/learn/:courseId/lessons/:lessonId`
- **Role:** Student
- **Status:** `FULLY FUNCTIONAL`
- **Backend Endpoints:** `GET /api/v1/lessons/:id`, `GET /api/v1/courses/:courseId/modules`, `POST /api/v1/uploads/files/:fileId/signed-url`, `GET /api/v1/uploads/files/:fileId/download`
- **Database Tables:** `Lesson`, `LessonResource`, `StoredFile`, `Enrollment`, `LearningActivity`
- **How it works:** Enrolled learners open lessons from the syllabus tree to read articles, watch YouTube, Vimeo, or HTML5 videos, or download attached documents. The backend verifies active or completed enrollment, mints 1-hour HMAC-signed download URLs, logs view history, and streams authorized files cleanly.

### F15. Lesson Completion Tracking & Persistent Progress
- **URL:** `/student/learn/:courseId`, `/student/progress`
- **Role:** Student
- **Status:** `FULLY FUNCTIONAL`
- **Backend Endpoints:** `POST /api/v1/lessons/:id/complete`, `GET /api/v1/courses/:courseId/progress`, `GET /api/v1/student/progress`
- **Database Tables:** `LessonProgress`, `Enrollment`, `LearningActivity`
- **How it works:** Learners click `Mark as Complete` while studying a lesson. The backend upserts `LessonProgress` with completion timestamps, records a `LearningActivity` event, recalculates course completion via `progressService`, updates `Enrollment` status when complete, and persists progress across page reloads.

### F16. Lesson Bookmarks & Study Activity History
- **URL:** `/student/learn/:courseId`, `/student/progress`, `/student/dashboard`
- **Role:** Student
- **Status:** `FULLY FUNCTIONAL`
- **Backend Endpoints:** `GET /api/v1/student/bookmarks`, `POST /api/v1/student/bookmarks`, `DELETE /api/v1/student/bookmarks/:lessonId`, `GET /api/v1/student/activity`
- **Database Tables:** `LessonBookmark`, `LearningActivity`, `Lesson`, `Course`
- **How it works:** Students toggle bookmarks inside the lesson player and view bookmarked lessons and study logs on Dashboard and Progress pages. The backend persists unique user-lesson bookmarks, logs learning activities, and routes clicking `Open` directly to `/student/learn/:courseId/lessons/:lessonId`.

### F17. Course Assignments Submission & Annotated Feedback Review
- **URL:** `/student/learn/:courseId`, `/student/progress`
- **Role:** Student
- **Status:** `FULLY FUNCTIONAL`
- **Backend Endpoints:** `GET /api/v1/courses/:courseId/assignments`, `GET /api/v1/student/assignments`, `POST /api/v1/uploads/submissions`, `POST /api/v1/courses/:courseId/assignments/:assignmentId/submit`
- **Database Tables:** `Assignment`, `AssignmentSubmission`, `StoredFile`, `Notification`
- **How it works:** Students view published course assignments, attach submission files or written responses, and resubmit when allowed. The backend scans and saves uploaded submissions, stores `AssignmentSubmission` history in PostgreSQL, notifies instructors, and displays numeric scores, rubric breakdowns, and trainer feedback attachments.

### F18. Course Q&A & Discussion Participation
- **URL:** `/student/learn/:courseId`, `/instructor/courses/:courseId/hub`
- **Role:** Student, Instructor, Administrator
- **Status:** `FULLY FUNCTIONAL`
- **Backend Endpoints:** `GET /api/v1/courses/:courseId/discussions`, `POST /api/v1/courses/:courseId/discussions`, `DELETE /api/v1/courses/:courseId/discussions/:discussionId`
- **Database Tables:** `CourseDiscussion`, `Lesson`, `Course`, `Notification`
- **How it works:** Enrolled students and authorized trainers filter course Q&A by lesson, start new threads, post replies, or delete their own posts. Backend guards check course membership and block replies on locked threads before persisting `CourseDiscussion` rows and notifying participants.

---

## 3. Quizzes & Assessments Features

### F19. Timed Quiz Taking, Autosave & Objective Auto-Grading
- **URL:** `/student/quizzes/:quizId`
- **Role:** Student
- **Status:** `PARTIALLY FUNCTIONAL`
- **Backend Endpoints:** `GET /api/v1/quizzes/:id`, `POST /api/v1/quizzes/:quizId/attempts`, `PUT /api/v1/attempts/:attemptId/answers`, `POST /api/v1/attempts/:attemptId/submit`
- **Database Tables:** `Quiz`, `Question`, `QuizAttempt`, `QuizAnswer`, `CompetencyEvidence`
- **How it works:** Students start timed attempts, rely on 1.5-second debounced answer autosave, and submit for objective auto-grading. Functionality works end-to-end, except the pre-attempt instructions screen initializes `remainingAttempts` to a hardcoded `1` until the attempt actually starts.

### F20. Assessment Results, Explanations & Attempt History
- **URL:** `/student/quizzes/:quizId/results/:attemptId`, `/student/quizzes/:quizId/results/history`
- **Role:** Student
- **Status:** `FULLY FUNCTIONAL`
- **Backend Endpoints:** `GET /api/v1/quizzes/:id/attempts`, `GET /api/v1/attempts/:attemptId`
- **Database Tables:** `QuizAttempt`, `QuizAnswer`, `Question`, `Quiz`
- **How it works:** After submitting or clicking attempt history, students inspect scores, pass/fail badges, per-question answer explanations, and instructor feedback when `resultsReleased` is enabled. If results are withheld pending manual grading, the backend redacts answer keys until released.

### F21. Instructor Quiz Creation & Configuration
- **URL:** `/instructor/courses/:courseId/quizzes`, `/instructor/quizzes/new`, `/instructor/quizzes/:quizId/edit`
- **Role:** Instructor, Administrator
- **Status:** `FULLY FUNCTIONAL`
- **Backend Endpoints:** `GET /api/v1/courses/:courseId/quizzes`, `POST /api/v1/courses/:courseId/quizzes`, `PATCH /api/v1/quizzes/:id`, `POST /api/v1/quizzes/:id/publish`, `POST /api/v1/quizzes/:id/archive`, `DELETE /api/v1/quizzes/:id`
- **Database Tables:** `Quiz`, `Course`, `Module`
- **How it works:** Course owners and administrators configure quiz time limits, max attempts, passing scores, random draw counts, availability windows, and result release toggles. Backend controllers persist settings in `Quiz` and expose publish, archive, and delete lifecycle actions on `CourseQuizzesPage`.

### F22. Question Bank Management, Reordering & Import
- **URL:** `/instructor/quizzes/:quizId/questions`
- **Role:** Instructor, Administrator
- **Status:** `FULLY FUNCTIONAL`
- **Backend Endpoints:** `POST /api/v1/quizzes/:quizId/questions`, `PATCH /api/v1/quizzes/questions/:id`, `DELETE /api/v1/quizzes/questions/:id`, `POST /api/v1/quizzes/:quizId/questions/reorder`, `GET /api/v1/instructor/question-bank`, `POST /api/v1/quizzes/:quizId/questions/import`
- **Database Tables:** `Question`, `Quiz`
- **How it works:** Instructors create multiple-choice, multiple-select, true/false, short-answer, or long-answer questions, reorder them, or import reusable questions from their bank. The backend validates `answerConfig` JSON schemas, stores ordered `Question` records, and clones imported bank items into the quiz.

### F23. Instructor Manual Attempt Grading & Score Release
- **URL:** `/instructor/quizzes/:quizId/results`
- **Role:** Instructor, Administrator
- **Status:** `FULLY FUNCTIONAL`
- **Backend Endpoints:** `GET /api/v1/instructor/quizzes/:quizId/results`, `PATCH /api/v1/attempts/:attemptId/grade`, `POST /api/v1/quizzes/:quizId/release-results`
- **Database Tables:** `QuizAttempt`, `QuizAnswer`, `Quiz`, `Notification`, `CompetencyEvidence`
- **How it works:** Course owners review student quiz attempts, override question marks and feedback for subjective answers, and release withheld results. The backend recalculates total percentage and pass status, records quiz competency evidence, notifies learners, and unlocks student result views.

---

## 4. Employability Competency, Personalization & Certificates

### F24. Student Competency Profile & Portfolio Evidence Submission
- **URL:** `/student/progress` (`http://127.0.0.1:5000/student/progress`)
- **Role:** Student
- **Status:** `FULLY FUNCTIONAL`
- **Backend Endpoints:** `GET /api/v1/student/competencies`, `POST /api/v1/student/competencies/:competencyId/evidence`
- **Database Tables:** `Competency`, `StudentCompetencyProfile`, `CompetencyEvidence`
- **How it works:** Students inspect demonstrated strengths, developing areas, and evidence history, and submit portfolio evidence URLs or descriptions. Verified quizzes, rubrics, and trainer evaluations drive mastery attainment, while self-submitted student evidence caps at `DEVELOPING` (30%) until verified by a trainer.

### F25. Curriculum & Assessment Competency Mapping
- **URL:** `/instructor/courses/:courseId/curriculum`, `/instructor/courses/:courseId/quizzes`, `/instructor/courses/:courseId/hub`, `/admin/programmes`
- **Role:** Instructor, Administrator
- **Status:** `FULLY FUNCTIONAL`
- **Backend Endpoints:** `GET /api/v1/competencies`, `GET /api/v1/competencies/mappings`, `POST /api/v1/competencies/mappings`, `DELETE /api/v1/competencies/mappings/:mappingId`
- **Database Tables:** `Competency`, `CompetencyMapping`
- **How it works:** Staff open `CompetencyMappingModal` from programmes, courses, modules, quizzes, assignments, rubrics, or criteria to link employability skills with target weights. The backend stores normalized `CompetencyMapping` foreign-key links so automated grading feeds competency attainment profiles accurately.

### F26. Trainer Student Competency Evaluation
- **URL:** `/instructor/courses/:courseId/students`, `/instructor/courses/:courseId/progress` (`StudentReportModal`)
- **Role:** Instructor, Administrator
- **Status:** `FULLY FUNCTIONAL`
- **Backend Endpoints:** `GET /api/v1/instructor/courses/:courseId/students/:studentId/competencies`, `POST /api/v1/instructor/courses/:courseId/students/:studentId/competencies`
- **Database Tables:** `CompetencyEvidence`, `StudentCompetencyProfile`, `Notification`
- **How it works:** Trainers open a learner's individual report modal to review existing evidence and submit rubric-level competency ratings with feedback. The backend records `TRAINER_EVALUATION` evidence, recalculates recency-weighted proficiency in `StudentCompetencyProfile`, and notifies the student in-app.

### F27. Admin Competency Framework Management & Organization Report
- **URL:** `/admin/reports` (Competencies tab & Manager modal)
- **Role:** Administrator
- **Status:** `FULLY FUNCTIONAL`
- **Backend Endpoints:** `GET /api/v1/admin/competencies/report`, `POST /api/v1/admin/competencies`, `PATCH /api/v1/admin/competencies/:id`
- **Database Tables:** `Competency`, `StudentCompetencyProfile`, `CompetencyEvidence`
- **How it works:** Administrators review organization-wide competency attainment rates and create or edit competency definitions, learning outcomes, observable behaviors, and evidence requirements. The backend persists `Competency` definitions in PostgreSQL and aggregates `StudentCompetencyProfile` distributions across cohorts.

### F28. Rules-Based Personalized Recommendations, Paths & Dismissals
- **URL:** `/student/dashboard`, `/student/courses`
- **Role:** Student
- **Status:** `FULLY FUNCTIONAL`
- **Backend Endpoints:** `GET /api/v1/student/recommendations`, `POST /api/v1/student/recommendations/dismiss`, `DELETE /api/v1/student/recommendations/dismiss/:recommendationKey`
- **Database Tables:** `Enrollment`, `LessonProgress`, `QuizAttempt`, `AssignmentSubmission`, `CompetencyEvidence`, `CoursePrerequisite`, `LearningPath`, `RecommendationDismissal`
- **How it works:** The rules engine analyzes each learner's enrollments, lesson progress, quiz scores, feedback, competencies, and prerequisites to rank next lessons, eligible courses, revision priorities, and learning path lock states with transparent reasons, while persisting user dismissals in `RecommendationDismissal`.

### F29. Hybrid AI Study Brief Generation
- **URL:** `/student/dashboard` (`http://127.0.0.1:5000/student/dashboard`)
- **Role:** Student
- **Status:** `PARTIALLY FUNCTIONAL`
- **Backend Endpoint:** `POST /api/v1/student/recommendations/ai-brief`
- **Database Tables:** Uses live `recommendationService` queries (`Enrollment`, `LessonProgress`, `QuizAttempt`, `LearningGoal`)
- **How it works:** Clicking `Generate Study Brief` calls `generateValidatedAiStudyBrief`, which attempts an Ollama summary within a 3-second timeout and otherwise falls back cleanly to deterministic `RULES_ENGINE` summary bullets. Because local CPU inference often exceeds 3 seconds, users frequently receive the deterministic fallback brief.

### F30. Student Personal Learning Goals & Live Progress Tracking
- **URL:** `/student/progress` (`http://127.0.0.1:5000/student/progress`)
- **Role:** Student
- **Status:** `FULLY FUNCTIONAL`
- **Backend Endpoints:** `GET /api/v1/student/goals`, `POST /api/v1/student/goals`, `PATCH /api/v1/student/goals/:goalId`, `DELETE /api/v1/student/goals/:goalId`
- **Database Tables:** `LearningGoal`, `Course`, `Competency`
- **How it works:** Students create targeted learning goals (`COURSE_COMPLETION`, `COMPETENCY_TARGET`, `ASSESSMENT_SCORE`, `LESSONS_COMPLETED`, or `CUSTOM`) with deadlines. The backend stores `LearningGoal` records and dynamically computes real completion percentages from live enrollments, lesson counts, quiz scores, and competency profiles.

### F31. Server-Verified Certificate Eligibility, Claiming & PDF Download
- **URL:** `/student/progress` (`http://127.0.0.1:5000/student/progress`)
- **Role:** Student
- **Status:** `FULLY FUNCTIONAL`
- **Backend Endpoints:** `GET /api/v1/certificates/my`, `GET /api/v1/certificates/courses/:courseId/eligibility`, `POST /api/v1/certificates/courses/:courseId/claim`, `POST /api/v1/certificates/programmes/:programmeId/claim`, `GET /api/v1/certificates/:id/download`
- **Database Tables:** `Certificate`, `Enrollment`, `LessonProgress`, `QuizAttempt`, `AssignmentSubmission`, `StudentCompetencyProfile`, `AuditLog`
- **How it works:** Students check live course eligibility checklists, claim earned course or programme certificates, and download PDFs. The server verifies completion, quiz floors, graded assignments, and required competencies before issuing unique numbered certificates and streaming a generated `%PDF-1.4` vector file.

### F32. Certificate Issuance, Revocation & Audit Trail
- **URL:** `/admin/reports` (Certificates tab)
- **Role:** Administrator (and Course Owner Instructor via API)
- **Status:** `FULLY FUNCTIONAL`
- **Backend Endpoints:** `GET /api/v1/certificates`, `POST /api/v1/certificates/issue`, `POST /api/v1/certificates/:id/revoke`, `GET /api/v1/certificates/:id/audit`, `GET /api/v1/certificates/:id/download`
- **Database Tables:** `Certificate`, `AuditLog`, `Notification`
- **How it works:** Administrators inspect issued and revoked certificates, download PDFs, view issuance/revocation audit timelines, or revoke credentials with a documented reason. The backend enforces role/ownership permissions, updates `Certificate.status` to `REVOKED`, logs `AuditLog`, and notifies the recipient.

---

## 5. Local AI Learning Intelligence Features

### F33. Course-Aware AI Tutor, Concept Explainer & Summarizer
- **URL:** `/student/ai` (`http://127.0.0.1:5000/student/ai`)
- **Role:** Student, Instructor, Administrator
- **Status:** `FULLY FUNCTIONAL`
- **Backend Endpoints:** `GET /api/v1/ai/status`, `POST /api/v1/ai/chat`, `POST /api/v1/ai/qa`, `POST /api/v1/ai/explain`, `POST /api/v1/ai/summarize`, `GET/DELETE /api/v1/ai/conversations`
- **Database Tables:** `AIConversation`, `AIMessage`, `Course`, `Module`, `Lesson`, `Competency`
- **How it works:** Users select an authorized course context and submit chat questions, concept queries, or text summaries. Backend controllers sanitize inputs, check enrollment/ownership, enforce academic integrity rules, query local Ollama (`qwen2.5:7b` by default) or optional OpenAI, persist conversation history, and return grounded answers. Requires local Ollama to be running (`503` otherwise).

### F34. AI Guided Coaching Modes (Study Plan, Revision, Gaps, Performance, Employability)
- **URL:** `/student/ai` (`http://127.0.0.1:5000/student/ai`)
- **Role:** Student, Instructor, Administrator
- **Status:** `PARTIALLY FUNCTIONAL`
- **Backend Endpoints:** `POST /api/v1/ai/coach`, `POST /api/v1/ai/study-plan`, `POST /api/v1/ai/revision-questions`
- **Database Tables:** `AIConversation`, `AIMessage`, `Enrollment`, `LessonProgress`, `QuizAttempt`, `StudentCompetencyProfile`, `LearningGoal`
- **How it works:** Learners select 5 coaching modes backed by their authorized grades, gaps, and competencies, persisted in `AIConversation`/`AIMessage`. However, a 6th `RECOMMENDATIONS` mode exists in the frontend `AIMode` type and backend controller without any UI sidebar button, making it unreachable in the interface.

### F35. AI Practice Quiz Generator (Self-Study & Trainer Question Import)
- **URL:** `/student/ai`, `/instructor/quizzes/:quizId/questions`
- **Role:** Student, Instructor, Administrator
- **Status:** `FULLY FUNCTIONAL`
- **Backend Endpoint:** `POST /api/v1/ai/generate-quiz`
- **Database Tables:** `Course`, `Module`, `Lesson`, `AIConversation`, `AIMessage` (for students); `Question` on trainer import
- **How it works:** Students generate self-study practice MCQs and instructors generate course-grounded candidate quiz questions for selective import. The backend requests strict JSON from Ollama/OpenAI, validates output against Zod schemas, persists chat history when invoked by learners, and displays explicit errors if Ollama is offline.

---

## 6. Notifications, Announcements & Communication Features

### F36. In-App Notification Center, Preferences & Deadline Reminders
- **URL:** `/student/notifications`, `/instructor/notifications`, `/admin/notifications`
- **Role:** Student, Instructor, Administrator
- **Status:** `FULLY FUNCTIONAL`
- **Backend Endpoints:** `GET /api/v1/notifications`, `PATCH .../read`, `PATCH .../unread`, `POST .../read-all`, `DELETE .../notifications/:id`, `GET/PATCH .../preferences`
- **Database Tables:** `Notification`, `User`, `Assignment`, `AssignmentSubmission`
- **How it works:** Users filter, read, unread, and delete notifications and configure 7 granular preferences. Real backend events and automatic 48-hour unsubmitted assignment deadline scans create deduplicated `Notification` rows respecting preferences, while firing window events to synchronize the header notification badge counter.

### F37. Instructor Course Announcement Broadcasting
- **URL:** `/instructor/courses/:courseId/students`, `/student/learn/:courseId`
- **Role:** Instructor, Administrator (send); Student (view)
- **Status:** `FULLY FUNCTIONAL`
- **Backend Endpoints:** `POST /api/v1/courses/:id/announcements`, `GET /api/v1/courses/:id/announcements`
- **Database Tables:** `Notification`, `Enrollment`, `User`, `Course`
- **How it works:** Course instructors and administrators broadcast announcements to all active or completed learners in a course. The backend validates ownership, respects each student's `inAppAnnouncementNotifications` preference, deduplicates 15-minute repeats, stores `ANNOUNCEMENT` notifications, and surfaces them inside `CourseLearningPage`.

### F38. External Email Transport (`SMTP` / `Resend` Delivery)
- **URL:** Triggered by `/forgot-password`, enrollments, announcements, quiz releases, account status changes
- **Role:** System / All Users
- **Status:** `NOT IMPLEMENTED`
- **Backend Endpoint:** Status inspected via `GET /api/v1/notifications/email-status` (`emailService.ts`)
- **Database Tables:** None (logs to in-memory `sentTestEmails` / Winston logger)
- **How it works:** `backend/package.json` includes no `nodemailer` or `resend` transport dependency. In test/default mode `emailService` queues emails only in an in-memory array; even if SMTP credentials are set, `emailService` rejects dispatch at runtime (`FAILED`) and relies solely on in-app notifications.

---

## 7. Trainer / Instructor Portal & Workspace Features

### F39. Instructor Portfolio Dashboard & Assigned Course Management
- **URL:** `/instructor/dashboard`, `/instructor/courses`
- **Role:** Instructor, Administrator
- **Status:** `FULLY FUNCTIONAL`
- **Backend Endpoints:** `GET /api/v1/instructor/dashboard`, `GET /api/v1/instructor/courses`, `POST /api/v1/courses/:id/(publish|unpublish|archive|submit-for-approval)`, `DELETE /api/v1/courses/:id`
- **Database Tables:** `Course`, `Module`, `Enrollment`, `QuizAttempt`, `AssignmentSubmission`
- **How it works:** Approved instructors monitor class KPIs, learners needing academic support, and assigned courses. Clicking a course title opens Curriculum or `Preview` (`/instructor/courses/:courseId/preview`), while lifecycle buttons submit courses for admin review, publish, unpublish, archive, or delete drafts cleanly.

### F40. Course Metadata Editor & Structured Prerequisites
- **URL:** `/instructor/courses/new`, `/instructor/courses/:courseId/edit`
- **Role:** Instructor, Administrator
- **Status:** `FULLY FUNCTIONAL`
- **Backend Endpoints:** `POST /api/v1/courses`, `PATCH /api/v1/courses/:id`, `GET/POST/DELETE /api/v1/courses/:courseId/prerequisites`
- **Database Tables:** `Course`, `CoursePrerequisite`, `Programme`, `CourseVersion`
- **How it works:** Instructors create or edit courses with visibility (`PUBLIC`, `ENROLLED_ONLY`, `COHORT_ONLY`, `PRIVATE`), enrollment modes, capacity limits, certificate eligibility rules, learning objectives, and mandatory prerequisite course links. Submissions validate via Zod and persist in PostgreSQL with approval workflow transitions.

### F41. Curriculum Builder (Modules, Lessons & Materials Upload)
- **URL:** `/instructor/courses/:courseId/curriculum`
- **Role:** Instructor, Administrator
- **Status:** `FULLY FUNCTIONAL`
- **Backend Endpoints:** `POST/PATCH/DELETE /api/v1/courses/:id/modules`, `POST .../modules/reorder`, `POST/PATCH/DELETE /api/v1/lessons/:id`, `POST .../lessons/reorder`, `POST /api/v1/uploads/materials`, `POST/DELETE /api/v1/lessons/:id/resources`
- **Database Tables:** `Module`, `Lesson`, `LessonResource`, `StoredFile`, `AuditLog`
- **How it works:** Instructors build and reorder modules and lessons (`ARTICLE`, `VIDEO`, `LINK`, `DOCUMENT`), upload lesson files or supplementary materials via `multer` into local storage, and attach validated external video/web links. The backend checks SSRF URL safety, stores `StoredFile` metadata, and updates course structures.

### F42. Course Student Roster & Progress Analytics Drilldown
- **URL:** `/instructor/courses/:courseId/students`, `/instructor/courses/:courseId/progress`, `/instructor/progress`
- **Role:** Instructor, Administrator
- **Status:** `PARTIALLY FUNCTIONAL`
- **Backend Endpoints:** `GET /api/v1/courses/:id/enrollments`, `GET /api/v1/instructor/courses/:courseId/progress`, `GET /api/v1/instructor/analytics`, `GET /api/v1/instructor/courses/:courseId/students/:studentId/report`
- **Database Tables:** `Enrollment`, `LessonProgress`, `QuizAttempt`, `AssignmentSubmission`, `SessionAttendance`, `CourseDiscussion`
- **How it works:** Trainers inspect course rosters, learner completion tables, sortable performance charts, CSV exports, and individual student reports. While course owners see all views cleanly, `ProgrammeTrainer` co-trainers are blocked on `/progress` and `/analytics` due to strict `instructorId` checks, and `StudentReportModal` CSV export omits the proper auth header key.

### F43. Rubrics, Assignments & Submission Grading (Teaching Hub)
- **URL:** `/instructor/courses/:courseId/hub`, `/instructor/assessments`
- **Role:** Instructor, Administrator
- **Status:** `FULLY FUNCTIONAL`
- **Backend Endpoints:** `GET/POST/PUT/DELETE /api/v1/courses/:id/rubrics`, `GET/POST/PATCH/DELETE /api/v1/courses/:id/assignments`, `GET /api/v1/instructor/assignments/:id/submissions`, `POST /api/v1/uploads/feedback`, `PATCH /api/v1/instructor/submissions/:id/grade`
- **Database Tables:** `Rubric`, `RubricCriterion`, `Assignment`, `AssignmentSubmission`, `StoredFile`, `CompetencyEvidence`, `Notification`
- **How it works:** Trainers design multi-criterion rubrics, publish assignments with attachments, review student submissions, upload private feedback files, and score criteria in `CourseTeachingHubPage`. Grading persists rubric breakdowns, updates `CompetencyEvidence` and `StudentCompetencyProfile`, notifies learners, and surfaces in student progress reports.

### F44. Course Discussion Moderation
- **URL:** `/instructor/courses/:courseId/hub`
- **Role:** Instructor, Administrator
- **Status:** `FULLY FUNCTIONAL`
- **Backend Endpoints:** `PATCH /api/v1/courses/:courseId/discussions/:discussionId/moderate`, `DELETE /api/v1/courses/:courseId/discussions/:discussionId`
- **Database Tables:** `CourseDiscussion`, `AuditLog`
- **How it works:** Authorized instructors and admins pin important questions, mark threads resolved, lock threads against further student replies, or delete inappropriate posts. Backend moderation endpoints verify trainer course authorization, update `CourseDiscussion` flags in PostgreSQL, and enforce locks on subsequent reply submissions.

### F45. Live Training Sessions & Attendance Tracking
- **URL:** `/instructor/courses/:courseId/hub`
- **Role:** Instructor, Administrator
- **Status:** `PARTIALLY FUNCTIONAL`
- **Backend Endpoints:** `GET /api/v1/courses/:courseId/sessions`, `POST .../sessions`, `DELETE .../sessions/:sessionId`, `PUT .../sessions/:sessionId/attendance`
- **Database Tables:** `TrainingSession`, `SessionAttendance`, `AuditLog`
- **How it works:** Instructors schedule training sessions with dates, locations, cohorts, and optional meeting links, and record `PRESENT`/`ABSENT`/`LATE`/`EXCUSED` attendance per learner. Backend persistence and analytics integration work completely, though the Teaching Hub UI list omits displaying saved `meetingLink` URLs after creation.

### F46. `ProgrammeTrainer` Co-Trainer Access Across Curriculum, Quizzes & Progress
- **URL:** `/instructor/courses/:courseId/curriculum`, `/quizzes`, `/progress`, `/analytics`
- **Role:** Instructor (assigned via `ProgrammeTrainer`)
- **Status:** `PARTIALLY FUNCTIONAL`
- **Backend Endpoints:** Various under `/api/v1/instructor/*`, `/quizzes/*`, `/modules/*`, `/lessons/*`, `/certificates/*`
- **Database Tables:** `ProgrammeTrainer`, `Course`, `Cohort`
- **How it works:** Assigned programme trainers can read course details, AI context, course files, and Teaching Hub data via `courseAccessService` and `trainerAuth`. However, curriculum editing, quiz management, course progress, trainer analytics, and certificate endpoints still check strict `course.instructorId === user.id`, blocking co-trainers.

---

## 8. File Storage & Security Management Features

### F47. Secure File Upload, Magic-Byte Validation, Versioning & Streaming Download
- **URL:** Used across Lesson Materials, Assignments, Submissions, Feedback, Profile Images
- **Role:** Student, Instructor, Administrator
- **Status:** `FULLY FUNCTIONAL`
- **Backend Endpoints:** `POST /api/v1/uploads/(materials|submissions|feedback|profile-image)`, `POST/GET .../files/:id/versions`, `GET .../files/:id/metadata`, `GET .../files/:id/download`, `POST .../files/:id/signed-url`, `DELETE .../files/:id`
- **Database Tables:** `StoredFile`
- **How it works:** Authenticated users upload allowed files or new file versions through size-bounded `multer` endpoints. `LocalStorageService` verifies extensions and magic bytes, computes SHA-256 checksums, writes binaries plus `.meta.json` sidecars to `UPLOAD_DIR`, enforces role/ownership download checks, and streams byte-ranges cleanly.

### F48. Upload Malware Scanning & Optional ClamAV Integration
- **URL:** Upload endpoints (`/api/v1/uploads/*`)
- **Role:** System / All Uploaders
- **Status:** `PARTIALLY FUNCTIONAL`
- **Backend Function:** `storageService.scanForMalware` & `runOptionalClamAvScan`
- **Database Tables:** `StoredFile` (`scanStatus`, `scanEngine`, `scanDetails`)
- **How it works:** Every upload passes built-in heuristic checks blocking executable headers, EICAR signatures, PHP tags, PDF `/JavaScript`, risky ZIP entries, and SVG XSS. Optional ClamAV integration is disabled by default (`ENABLE_CLAMAV_SCAN=false`) and silently falls back to `BUILTIN_HEURISTIC` if `clamscan` is missing.

### F49. Orphaned File Cleanup & Token Purge Scheduler
- **URL:** `POST /api/v1/uploads/cleanup` + Background Interval
- **Role:** Administrator / System Scheduler
- **Status:** `FULLY FUNCTIONAL`
- **Backend Service:** `maintenanceService.runMaintenanceCycle`, `storageService.cleanupOrphanedFiles`
- **Database Tables:** `StoredFile`, `RevokedToken`
- **How it works:** On a configurable interval (default 60 minutes, disabled in tests) or manual admin cleanup call, the backend deletes expired `RevokedToken` rows, purges `.quarantine` and stale `.tmp` files, removes expired retention files, and cleans orphaned `.meta.json` sidecars on disk.

---

## 9. Administrator Portal, Analytics & Operations Features

### F50. Administrator Governance Dashboard
- **URL:** `/admin/dashboard` (`http://127.0.0.1:5000/admin/dashboard`)
- **Role:** Administrator
- **Status:** `FULLY FUNCTIONAL`
- **Backend Endpoint:** `GET /api/v1/admin/dashboard`
- **Database Tables:** `User`, `Programme`, `Course`, `Enrollment`, `QuizAttempt`, `AuditLog`
- **How it works:** Administrators open the Admin Overview to inspect live platform totals across users, active trainers, courses, enrollments, completion rates, quiz averages, and recent audit events. Data queries run directly against PostgreSQL and populate interactive Donut charts and oversight shortcuts.

### F51. Programme Management & Programme Trainer Assignment
- **URL:** `/admin/programmes` (`http://127.0.0.1:5000/admin/programmes`)
- **Role:** Administrator
- **Status:** `FULLY FUNCTIONAL`
- **Backend Endpoints:** `GET/POST/PATCH/DELETE /api/v1/programmes`, `GET/POST/DELETE /api/v1/admin/programmes/:programmeId/trainers`
- **Database Tables:** `Programme`, `Department`, `ProgrammeTrainer`, `User`, `AuditLog`
- **How it works:** Administrators filter training programmes by track (`ESDP`, `CORPORATE`, `GOVERNMENT`, `PROFESSIONAL`) or status, create/edit/delete programmes linked to departments, map programme competencies, and assign lead or co-trainers. Changes persist in `Programme` and `ProgrammeTrainer` tables with audit logging.

### F52. Course Oversight, Approval Review Queue & Learning Paths CRUD
- **URL:** `/admin/courses`, `/admin/courses/:courseId`
- **Role:** Administrator
- **Status:** `FULLY FUNCTIONAL`
- **Backend Endpoints:** `GET /api/v1/courses`, `POST /api/v1/courses/:id/review`, `POST .../publish|archive`, `GET/POST/DELETE /api/v1/learning-paths`
- **Database Tables:** `Course`, `LearningPath`, `LearningPathCourse`, `Notification`, `AuditLog`
- **How it works:** Administrators oversee all draft, pending-review, published, and archived courses, open detailed course inspections (`/admin/courses/:courseId`), issue review decisions (`APPROVED`, `CHANGES_REQUESTED`, `REJECTED`) with feedback, notify course authors, and build multi-step structured learning paths across courses.

### F53. User Directory, Account Creation, Roles, Trainer Approval & Bulk Ops
- **URL:** `/admin/users` (`http://127.0.0.1:5000/admin/users`)
- **Role:** Administrator
- **Status:** `FULLY FUNCTIONAL`
- **Backend Endpoints:** `GET/POST /api/v1/admin/users`, `POST .../users/bulk`, `PATCH .../status`, `PATCH .../role`, `PATCH .../trainer-approval`
- **Database Tables:** `User`, `Department`, `Cohort`, `CohortMember`, `Notification`, `AuditLog`
- **How it works:** Administrators search, filter, create accounts, update active/suspended/inactive statuses, reassign roles, approve or reject pending trainers, and execute bulk activations or department/cohort assignments. All mutations persist to `User`/`CohortMember`, revoke tokens when suspended, notify users, and log `AuditLog` entries.

### F54. Admin User Inspection & Enrollment Status Overrides
- **URL:** `/admin/users/:userId`
- **Role:** Administrator
- **Status:** `FULLY FUNCTIONAL`
- **Backend Endpoints:** `GET /api/v1/admin/users/:id`, `PATCH /api/v1/admin/users/:id/department`, `PATCH /api/v1/admin/enrollments/:enrollmentId/status`
- **Database Tables:** `User`, `Enrollment`, `CohortMember`, `ProgrammeTrainer`, `AuditLog`
- **How it works:** Administrators drill into any user's profile to inspect authored or enrolled courses, cohorts, programme assignments, and security logs, reassign departments, or manually update enrollment statuses (`ACTIVE`/`COMPLETED`/`DROPPED`), writing audit history entries on every administrative change.

### F55. Organization Profile, Departments & Cohorts Governance
- **URL:** `/admin/organization` (`http://127.0.0.1:5000/admin/organization`)
- **Role:** Administrator
- **Status:** `FULLY FUNCTIONAL`
- **Backend Endpoints:** `GET/PATCH /api/v1/admin/organization`, `GET/POST/PATCH/DELETE /api/v1/admin/departments`, `GET/POST/PATCH/DELETE /api/v1/admin/cohorts`, `POST/DELETE /api/v1/admin/cohorts/:id/members`
- **Database Tables:** `Organization`, `Department`, `Cohort`, `CohortMember`, `AuditLog`
- **How it works:** Administrators edit organization branding and contact settings, create and manage departments with optional head trainers, manage cohorts/batches linked to programmes, and assign or remove cohort members. Backend endpoints enforce uniqueness constraints, persist updates, and log all changes.

### F56. Admin Institutional Reports & Real-Time Platform Analytics
- **URL:** `/admin/reports` (`http://127.0.0.1:5000/admin/reports`)
- **Role:** Administrator
- **Status:** `PARTIALLY FUNCTIONAL`
- **Backend Endpoints:** `GET /api/v1/admin/reports/(enrollments|completions|assessments)`, `GET /api/v1/admin/analytics`
- **Database Tables:** `Enrollment`, `Course`, `QuizAttempt`, `LearningActivity`, `StudentCompetencyProfile`, `Certificate`
- **How it works:** Administrators view paginated enrollments, completions, assessments, and real-time analytics charts across date, course, and programme filters. Core analytics work accurately, but deep-link subroutes (`/admin/reports/completions`, `/assessments`) fail to pre-select tabs, date filters do not apply to competencies/certificates, and CSV export only downloads client-side page rows.

### F57. Admin Reports Certificates CSV Export
- **URL:** `/admin/reports` (Certificates Tab -> `Export CSV`)
- **Role:** Administrator
- **Status:** `BROKEN`
- **Backend Endpoints:** None called on `CERTIFICATES` tab
- **Database Tables:** None
- **How it works:** When an administrator switches to the `Certificates & Credentials` tab on `/admin/reports` and clicks `Export CSV`, `exportCurrentTableToCSV` has no case for `'CERTIFICATES'` and downloads an empty CSV string with zero headers or rows.

### F58. System Infrastructure Telemetry & Audit Logs Viewer
- **URL:** `/admin/system` (`http://127.0.0.1:5000/admin/system`)
- **Role:** Administrator
- **Status:** `FULLY FUNCTIONAL`
- **Backend Endpoints:** `GET /api/v1/admin/system/status`, `GET /api/v1/admin/audit-logs`
- **Database Tables:** `AuditLog`, PostgreSQL health probe, process telemetry
- **How it works:** Administrators inspect live Node.js memory metrics, database latency, AI provider/model readiness, masked secret indicators, and paginated `AuditLog` records. Note that while the backend supports filtering any action or entity string, the UI filter dropdowns currently pre-list only 4 actions and 3 entity types.

### F59. Inbound Signature-Verified Webhook Receiver
- **URL:** `POST /api/v1/webhooks` (API only; no UI page)
- **Role:** External System Integration (HMAC-authenticated)
- **Status:** `PARTIALLY FUNCTIONAL`
- **Backend Endpoint:** `POST /api/v1/webhooks`
- **Database Tables:** `AuditLog`
- **How it works:** External systems send signed POST events with `X-Webhook-Signature` and `X-Webhook-Timestamp` headers. `webhookService` verifies HMAC-SHA256 signatures, enforces 5-minute replay windows, deduplicates event IDs, and logs `AuditLog` records, though no domain models (`Enrollment`, notifications) are mutated and no outbound webhooks or UI exist.

### F60. Course Version Snapshots & History API
- **URL:** `GET/POST /api/v1/courses/:id/versions`
- **Role:** Instructor, Administrator
- **Status:** `NOT VERIFIED`
- **Backend Endpoints:** `GET /api/v1/courses/:id/versions`, `POST /api/v1/courses/:id/versions`
- **Database Tables:** `CourseVersion`, `Course`
- **How it works:** Backend endpoints serialize and list versioned JSON snapshots of courses (`CourseVersion`) with unique version numbers. While present in `courseRoutes.ts` and `courseController.ts`, no frontend page consumes these endpoints (`CourseEditorPage` and `CourseOversightPage` only show `course.version`), leaving UI workflow behavior unverified.

### F61. Legacy & Compatibility Frontend Route Aliases & Course Reset Password UI Link
- **URL:** `/student-portal`, `/portal`, `/admin/reports/*`, `/instructor/courses/:id/preview`
- **Role:** All Roles
- **Status:** `UI ONLY`
- **Backend Endpoints:** N/A (client redirects/help copy)
- **Database Tables:** N/A
- **How it works:** `ForgotPasswordPage` instructs locked-out users to ask an Administrator for password assistance, presenting guidance in the UI without any corresponding backend admin password-reset endpoint or Admin UI control in `UserDirectoryPage` or `UserDetailPage`.

### F62. Single-Origin Production Bundle & Cloudflare Tunnel Support
- **URL:** `http://127.0.0.1:5000` (local Windows scripts + CORS/trust-proxy rules)
- **Role:** System / Operator
- **Status:** `NOT VERIFIED`
- **Backend Endpoints:** `express.static('frontend/dist')` + SPA fallback (`app.ts:270-275`)
- **Database Tables:** Embedded PGlite (`backend/dev-db`) or PostgreSQL
- **How it works:** The Express backend serves compiled `frontend/dist` bundles, trusts first proxy hops (`X-Forwarded-Host`), and supports optional local startup scripts (`scripts/windows/start-lms.ps1`) and Cloudflare Tunnel scripts. Local Windows single-origin operation is verified on `127.0.0.1:5000`, while live remote Cloudflare Tunnel hosting was not verified in this workspace.

---

## 10. Absent / Unimplemented Features (Confirmed Missing From Codebase)

### F63. Public Course Catalogue & Public Course Details Pages (Unauthenticated)
- **URL:** None registered in `frontend/src/App.tsx` (API `/api/v1/courses` allows optional auth, but frontend `/student/courses*` requires `STUDENT`/`ADMIN` login)
- **Role:** Public Visitor
- **Status:** `NOT IMPLEMENTED`
- **How it works:** Although backend `GET /api/v1/courses` and `/api/v1/courses/:id` accept anonymous visitors, no public catalogue or public course preview route exists in `App.tsx`, so unauthenticated visitors browsing course links are redirected to `/login`.

### F64. Administrator Password-Reset Action for Users
- **URL:** Missing from `/admin/users` and `/admin/users/:userId`
- **Role:** Administrator
- **Status:** `NOT IMPLEMENTED`
- **How it works:** Administrators can create users with initial passwords and suspend/activate accounts, but cannot reset or issue temporary passwords for existing users, leaving `ForgotPasswordPage`'s administrator-assistance prompt unbacked.

### F65. SCORM / xAPI / TinCan / AICC Packaging & Runtime Player
- **URL:** None
- **Role:** Instructor, Student
- **Status:** `NOT IMPLEMENTED`
- **How it works:** No SCORM manifest parser, AICC handler, or xAPI LRS statement endpoint exists in `backend/src`, `backend/prisma/schema.prisma`, or `frontend/src`; courses only support native articles, videos, links, and uploaded documents.

### F66. LTI (Learning Tools Interoperability) External Tool Launches
- **URL:** None
- **Role:** Student, Instructor, Administrator
- **Status:** `NOT IMPLEMENTED`
- **How it works:** No LTI 1.1 or LTI 1.3 OAuth/OIDC launch keys, deep-linking, or grade passback handlers exist in the backend or frontend codebase.

### F67. OAuth / SSO / SAML / OIDC Single Sign-On
- **URL:** None
- **Role:** All Users
- **Status:** `NOT IMPLEMENTED`
- **How it works:** Authentication supports only local email/username and bcryptjs password login with self-signed HS256 JWTs; Google, Microsoft, SAML, or OIDC identity providers are absent.

### F68. Two-Factor / Multi-Factor Authentication (2FA / MFA / TOTP)
- **URL:** None
- **Role:** All Users
- **Status:** `NOT IMPLEMENTED`
- **How it works:** No TOTP secret generation, SMS/authenticator verification code step, or recovery backup codes exist in `schema.prisma`, `authController.ts`, or `ProfilePage.tsx`.

### F69. Payments, Tuition Billing, Invoices & Subscriptions
- **URL:** None
- **Role:** Student, Administrator
- **Status:** `NOT IMPLEMENTED`
- **How it works:** No Stripe, PayPal, checkout session, order, or invoice models or APIs exist; all course enrollments are free via self-enroll, cohort assignment, or admin approval rules.

### F70. External Calendar Sync (`.ics` / iCal / Google / Outlook Export)
- **URL:** None (`TrainingSession` exists internally without `.ics` feed or export)
- **Role:** Student, Instructor
- **Status:** `NOT IMPLEMENTED`
- **How it works:** Trainers can schedule `TrainingSession` dates inside `CourseTeachingHubPage`, but there is no student or trainer calendar view, `.ics` file download, or external calendar subscription URL.

### F71. Real-Time Direct Messaging, Chat & WebSockets
- **URL:** None
- **Role:** Student, Instructor, Administrator
- **Status:** `NOT IMPLEMENTED`
- **How it works:** No `socket.io`, `ws`, SSE, or 1-to-1 private inbox models exist; platform communication relies solely on async `CourseDiscussion` threads, trainer course broadcasts, and polling/event-triggered `Notification` queries.

### F72. Outbound Webhook Subscriptions & Admin Webhook UI
- **URL:** None
- **Role:** Administrator
- **Status:** `NOT IMPLEMENTED`
- **How it works:** Only a single inbound `POST /api/v1/webhooks` endpoint exists for external notifications; administrators have no interface or API to register outbound webhook URLs or inspect webhook deliveries.

### F73. Course Categories Entity & CRUD Manager
- **URL:** None (categories are free-text `Course.category` strings)
- **Role:** Administrator
- **Status:** `NOT IMPLEMENTED`
- **How it works:** Courses store an unstructured string `category` column instead of referencing a normalized `Category` table, and no administrator category management screen or CRUD API exists.

### F74. Dedicated Helpdesk / Support Ticket Management System
- **URL:** None
- **Role:** Student, Instructor, Administrator
- **Status:** `NOT IMPLEMENTED`
- **How it works:** No support ticket table, bug-report form, or administrator ticket queue exists anywhere in the frontend or backend codebase; support reliance is limited to offline institution contact guidance.
