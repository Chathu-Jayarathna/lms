# Complete LMS Page Directory & Master Summary — TGL AI-Powered LMS

**Base URL (Verified Local Runtime):** `http://127.0.0.1:5000` (Vite development proxy runs on `http://localhost:5173`)  
**Production Domain Status:** No production domain is configured or verified in repository configs (`frontend/.env*`, `vite.config.ts`, `nginx.conf`, `backend/src/config/env.ts`). Dynamic route parameters such as `:courseId` represent real database UUIDs (e.g., `77777777-7777-4777-8777-777777777771`).

---

## Executive Platform Metrics Summary

| Category | Exact Verified Count | Notes |
| :--- | :---: | :--- |
| **Total Pages Discovered** | **42 UI Files** (`41` routed page components + `1` routed/embedded modal) across `51` active routes (+ `12` redirect routes) | `9` Public/Root, `11` Student, `13` Instructor pages + `StudentReportModal`, `8` Admin (`3` shared pages reused across portals) |
| **Total Backend Endpoints** | **246 Unique `/api/v1/*` Endpoints** | `243` across 18 route modules + `3` `/api/v1/health*` probes (mirrored at `/api/*`, `/api/v1/students/*`, `/api/students/*`, `/health*`) |
| **Total Database Tables** | **43 Prisma Models** (+ `36` Enums) | Plus `1` runtime `_tgl_devdb_migrations` tracking table when embedded PGlite is active (`0` Supabase RLS tables) |
| **Total Integrations** | **6 Implemented / Optional + 7 Unimplemented** | PostgreSQL/PGlite, Ollama local LLM, OpenAI SDK (optional), Local disk storage (`UPLOAD_DIR`), ClamAV CLI (optional), Inbound HMAC Webhooks, YouTube/Vimeo embed parser |
| **Fully Functional Features** | **45** | Verified end-to-end against DB/API or automated/browser suites |
| **Partially Functional Features** | **10** | Core path works with incomplete secondary paths or fallbacks (e.g., Password reset email delivery, AI Study Brief timeout fallback, `ProgrammeTrainer` parity, Inbound-only Webhooks) |
| **UI-Only Features** | **1** | Admin password-reset help prompt on `/forgot-password` without backend support |
| **Broken Features** | **2** | `CourseCataloguePage` search/filter `{ params }` omission (`L96`), `AdminReportsPage` empty `CERTIFICATES` CSV export (`L227-266`) |
| **Mocked / Hardcoded Features** | **1** | `DiagnosticsPage` hardcoded port `5173` & static AI capability boxes (`L108-109, 234-255`) |
| **Missing (`NOT IMPLEMENTED`) Features** | **13** | External SMTP/Resend transport, Public Catalogue/Details pages, Admin reset password, SCORM/xAPI, LTI, OAuth/SSO, 2FA, Payments, iCal, WebSockets, Outbound Webhooks, Category CRUD, Helpdesk |
| **Unverified (`NOT VERIFIED`) Features** | **2** | Course Version Snapshot API UI flow (`/courses/:id/versions`), Remote Cloudflare Tunnel operation |
| **Total Audited Features** | **74** | Full details & workflow explanations in [02-COMPLETE-FEATURE-INVENTORY.md](file:///d:/Final%20LMS/docs/project-inventory/02-COMPLETE-FEATURE-INVENTORY.md) |

---

## Master Summary Table (All Discovered Pages & Features)

### Part 1: Every Discovered UI Page & Component Route (42 Page Files / 44 Distinct Functional Entries)

| No. | Page / Feature | User Role | Actual URL | Functionality | Status |
|---|---|---|---|---|---|
| P1 | Home Landing Page (`HomePage`) | Public | `/` (`http://127.0.0.1:5000/`) | Hero portal entry, value pillars, role login and diagnostics links | `FULLY FUNCTIONAL` |
| P2 | Unified Login Page (`LoginPage`) | Public | `/login` (`http://127.0.0.1:5000/login`) | Role tabs, credential login form, session restore redirect | `FULLY FUNCTIONAL` |
| P3 | Student Registration (`RegisterPage`) | Public | `/register` (`http://127.0.0.1:5000/register`) | Self-registration creating active `STUDENT` account | `FULLY FUNCTIONAL` |
| P4 | Forgot Password (`ForgotPasswordPage`) | Public | `/forgot-password` (`http://127.0.0.1:5000/forgot-password`) | Reset token request form (no external email delivery) | `PARTIALLY FUNCTIONAL` |
| P5 | Reset Password (`ResetPasswordPage`) | Public | `/reset-password` (`http://127.0.0.1:5000/reset-password`) | Token + new password submission resetting bcrypt hash | `FULLY FUNCTIONAL` |
| P6 | System Diagnostics (`DiagnosticsPage`) | Public / All Roles | `/diagnostics` (`http://127.0.0.1:5000/diagnostics`) | Live API/DB probe alongside hardcoded `5173`/AI info cards | `PARTIALLY FUNCTIONAL` |
| P7 | Certificate Verification (`CertificateVerifyPage`) | Public | `/verify`, `/verify/:code` | Public verification lookup by certificate or code without PII | `FULLY FUNCTIONAL` |
| P8 | Not Found (`NotFoundPage`) | Public | `*` | 404 fallback page with dashboard and back buttons | `FULLY FUNCTIONAL` |
| P9 | Unauthorized Access (`UnauthorizedPage`) | Authenticated | `/unauthorized` (`http://127.0.0.1:5000/unauthorized`) | 403 RBAC boundary page routing back to user portal | `FULLY FUNCTIONAL` |
| P10 | Student Dashboard (`StudentDashboardPage`) | Student, Admin | `/student/dashboard` (`http://127.0.0.1:5000/student/dashboard`) | KPI summary, recommendations, paths, enrolled courses, bookmarks, history | `FULLY FUNCTIONAL` |
| P11 | Course Catalogue (`CourseCataloguePage`) | Student, Admin | `/student/courses` (`http://127.0.0.1:5000/student/courses`) | Course grid and learning paths (search/filters/pagination param bug) | `PARTIALLY FUNCTIONAL` |
| P12 | Course Details (`CourseDetailPage` - Student) | Student, Admin | `/student/courses/:courseId`, `/student/courses/:courseId/preview` | Course metadata, syllabus tree, enroll CTA, progress bar | `FULLY FUNCTIONAL` |
| P13 | My Enrolled Courses (`MyCoursesPage`) | Student, Admin | `/student/my-courses` (`http://127.0.0.1:5000/student/my-courses`) | Active/completed filter tabs, clickable cards, course withdrawal | `FULLY FUNCTIONAL` |
| P14 | Course Learning Workspace (`CourseLearningPage`) | Student, Admin | `/student/learn/:courseId`, `/student/learn/:courseId/lessons/:lessonId` | Lesson media player, downloads, completion, bookmarks, Q&A, assignments | `FULLY FUNCTIONAL` |
| P15 | Quiz Player (`QuizPlayerPage`) | Student, Admin | `/student/quizzes/:quizId` | Timed quiz attempt runner, autosave, objective submission | `PARTIALLY FUNCTIONAL` |
| P16 | Quiz Results (`QuizResultPage`) | Student, Admin | `/student/quizzes/:quizId/results/:attemptId`, `.../history` | Score summary, question explanations, retake CTA, attempt history | `FULLY FUNCTIONAL` |
| P17 | Learning Progress & Portfolio (`StudentProgressPage`) | Student, Admin | `/student/progress` (`http://127.0.0.1:5000/student/progress`) | Analytics charts, bookmarks, competencies, goals, certificates PDF/claim | `FULLY FUNCTIONAL` |
| P18 | AI Learning Assistant (`AiAssistantPage`) | Student, Admin | `/student/ai` (`http://127.0.0.1:5000/student/ai`) | Course-aware AI chat, explainer, summarizer, quiz gen, 5 coach modes | `FULLY FUNCTIONAL` |
| P19 | Account Profile (`ProfilePage` - Shared) | Student, Instructor, Admin | `/student/profile`, `/instructor/profile`, `/admin/profile` | Avatar upload/delete, profile prefs, password update | `FULLY FUNCTIONAL` |
| P20 | Notification Center (`NotificationsPage` - Shared) | Student, Instructor, Admin | `/student/notifications`, `/instructor/notifications`, `/admin/notifications` | Filterable notifications inbox, mark read/unread, 7 preferences | `FULLY FUNCTIONAL` |
| P21 | Instructor Dashboard (`InstructorDashboardPage`) | Instructor, Admin | `/instructor/dashboard` (`http://127.0.0.1:5000/instructor/dashboard`) | Teaching KPIs, support alerts, assigned courses, recent submissions | `FULLY FUNCTIONAL` |
| P22 | Instructor Courses (`InstructorCoursesPage`) | Instructor, Admin | `/instructor/courses` (`http://127.0.0.1:5000/instructor/courses`) | Assigned course cards, search/sort, preview, lifecycle actions | `FULLY FUNCTIONAL` |
| P23 | Course Editor (`CourseEditorPage`) | Instructor, Admin | `/instructor/courses/new`, `/instructor/courses/:courseId/edit` | Course creation/editing, visibility, certificate rules, prerequisites | `FULLY FUNCTIONAL` |
| P24 | Instructor Course Preview (`CourseDetailPage`) | Instructor, Admin | `/instructor/courses/:courseId/preview` | Read-only staff preview of modules, lessons, and quizzes | `FULLY FUNCTIONAL` |
| P25 | Curriculum Manager (`CourseCurriculumPage`) | Instructor, Admin | `/instructor/courses/:courseId/curriculum` | Module/lesson CRUD, reordering, file upload, competency mapping | `FULLY FUNCTIONAL` |
| P26 | Course Enrolled Roster (`CourseStudentsPage`) | Instructor, Admin | `/instructor/courses/:courseId/students` | Roster filters, announcements broadcast, student report trigger | `FULLY FUNCTIONAL` |
| P27 | Course Student Progress (`CourseProgressPage`) | Instructor, Admin | `/instructor/courses/:courseId/progress` | Cohort completion KPIs, charts, student drilldown table | `PARTIALLY FUNCTIONAL` |
| P28 | Course Teaching Hub (`CourseTeachingHubPage`) | Instructor, Admin | `/instructor/courses/:courseId/hub` | Rubrics, assignments/grading, discussions moderation, attendance | `PARTIALLY FUNCTIONAL` |
| P29 | Course Quizzes List (`CourseQuizzesPage`) | Instructor, Admin | `/instructor/courses/:courseId/quizzes` | Quiz directory, publish/archive/delete, skill mapping | `FULLY FUNCTIONAL` |
| P30 | Quiz Editor (`QuizEditorPage`) | Instructor, Admin | `/instructor/quizzes/new`, `/instructor/courses/:courseId/quizzes/new`, `/instructor/quizzes/:quizId/edit` | Quiz metadata, timer, draw count, date window, release toggle | `FULLY FUNCTIONAL` |
| P31 | Quiz Questions Manager (`QuizQuestionsPage`) | Instructor, Admin | `/instructor/quizzes/:quizId/questions` | Question CRUD, bank import, AI question generator | `FULLY FUNCTIONAL` |
| P32 | Quiz Results & Grading (`QuizResultsPage`) | Instructor, Admin | `/instructor/quizzes/:quizId/results` | Attempt metrics, score distribution, manual grading, release trigger | `FULLY FUNCTIONAL` |
| P33 | Instructor Gradebook (`InstructorGradebookPage`) | Instructor, Admin | `/instructor/progress` (`http://127.0.0.1:5000/instructor/progress`) | Portfolio analytics, date/course filters, CSV export, course links | `PARTIALLY FUNCTIONAL` |
| P34 | Portfolio Assessments (`InstructorAssessmentsPage`) | Instructor, Admin | `/instructor/assessments` (`http://127.0.0.1:5000/instructor/assessments`) | Cross-course quizzes and assignment grading hub index | `FULLY FUNCTIONAL` |
| P35 | Student Report Modal (`StudentReportModal`) | Instructor, Admin | Embedded in `/instructor/courses/:courseId/students` & `/progress` | Individual student metrics, competency evaluation, CSV export | `PARTIALLY FUNCTIONAL` |
| P36 | Admin Dashboard (`AdminDashboardPage`) | Admin | `/admin/dashboard` (`http://127.0.0.1:5000/admin/dashboard`) | Platform KPIs, 3 donut charts, benchmarks, recent activity | `FULLY FUNCTIONAL` |
| P37 | Programme Management (`ProgrammeManagementPage`) | Admin | `/admin/programmes` (`http://127.0.0.1:5000/admin/programmes`) | Track filters, programme CRUD, trainer assignment, skill mapping | `FULLY FUNCTIONAL` |
| P38 | Course Oversight (`CourseOversightPage`) | Admin | `/admin/courses` (`http://127.0.0.1:5000/admin/courses`) | Course directory, admin review workflow, learning paths CRUD | `FULLY FUNCTIONAL` |
| P39 | Admin Course Details (`CourseDetailPage`) | Admin | `/admin/courses/:courseId` | Full administrative inspection of course syllabus and quizzes | `FULLY FUNCTIONAL` |
| P40 | User Directory (`UserDirectoryPage`) | Admin | `/admin/users` (`http://127.0.0.1:5000/admin/users`) | User search, filters, create user, roles, trainer approval, bulk ops | `FULLY FUNCTIONAL` |
| P41 | User Detail (`UserDetailPage`) | Admin | `/admin/users/:userId` | User profile, department assignment, enrollment overrides, audit log | `FULLY FUNCTIONAL` |
| P42 | Organization & Cohorts (`OrganizationAdminPage`) | Admin | `/admin/organization` (`http://127.0.0.1:5000/admin/organization`) | Organization settings, departments CRUD, cohorts & member rosters | `FULLY FUNCTIONAL` |
| P43 | Institutional Reports (`AdminReportsPage`) | Admin | `/admin/reports` (+ `/enrollments`, `/completions`, `/assessments`) | 6 analytics/report tabs, framework CRUD, certificates revoke, CSV export | `PARTIALLY FUNCTIONAL` |
| P44 | System Health & Audit (`SystemHealthPage`) | Admin | `/admin/system` (`http://127.0.0.1:5000/admin/system`) | Live server/DB/AI status, memory radial gauge, audit logs viewer | `FULLY FUNCTIONAL` |

### Part 2: Complete Feature Entries (`F1`–`F74`)

*(Each row maps 1:1 to `F1`–`F74` in [02-COMPLETE-FEATURE-INVENTORY.md](file:///d:/Final%20LMS/docs/project-inventory/02-COMPLETE-FEATURE-INVENTORY.md).)*

| No. | Page / Feature | User Role | Actual URL | Functionality | Status |
|---|---|---|---|---|---|
| F1 | Student Self-Registration | Public | `/register` | Public signup creating active `STUDENT` user and session cookie | `FULLY FUNCTIONAL` |
| F2 | Unified Role Login & Session Cookies | Student, Instructor, Admin | `/login` | Password verification, JWT + HttpOnly cookie issuance, role redirect | `FULLY FUNCTIONAL` |
| F3 | Session Logout & Token Revocation | Student, Instructor, Admin | Authenticated header/sidebar | JWT JTI revocation in PostgreSQL and cookie clearance | `FULLY FUNCTIONAL` |
| F4 | Password Reset Token & Recovery Flow | Public / User | `/forgot-password`, `/reset-password` | Creates fingerprinted reset JWT; external mail dispatch unimplemented | `PARTIALLY FUNCTIONAL` |
| F5 | Profile, Preferences & Password Change | Student, Instructor, Admin | `/student/profile`, `/instructor/profile`, `/admin/profile` | Profile bio/timezone/goal update and password rotation | `FULLY FUNCTIONAL` |
| F6 | Avatar Image Upload & Deletion | Student, Instructor, Admin | `/student/profile`, `/instructor/profile`, `/admin/profile` | Validated image upload stored on disk with user profile sync | `FULLY FUNCTIONAL` |
| F7 | Public Certificate Verification | Public | `/verify`, `/verify/:code` | PII-safe credential lookup by certificate number or code | `FULLY FUNCTIONAL` |
| F8 | Live Health & Readiness Probe | Public, All Roles | `/diagnostics`, `/api/v1/health*` | Real-time API and bounded PostgreSQL connection latency probe | `FULLY FUNCTIONAL` |
| F9 | Diagnostics Static SPA & AI Cards | Public, All Roles | `/diagnostics` | Hardcoded port `5173` label and static AI capability tiles | `MOCKED / HARDCODED` |
| F10 | Student Dashboard KPIs & Overview | Student, Admin | `/student/dashboard` | Live enrollments, completions, quiz scores, bookmarks, history | `FULLY FUNCTIONAL` |
| F11 | Course Catalogue Browse & Detail View | Student, Instructor, Admin | `/student/courses`, `/student/courses/:courseId` | Role-aware syllabus, enrollment status, objectives, and quiz view | `FULLY FUNCTIONAL` |
| F12 | Catalogue Search, Filter & Pagination | Student, Admin | `/student/courses` | Query parameters dropped due to missing `{ params }` wrapper | `BROKEN` |
| F13 | Student Course Enrollment & Withdrawal | Student, Admin | `/student/courses/:courseId`, `/student/my-courses` | Eligibility-checked enrollment and course drop workflow | `FULLY FUNCTIONAL` |
| F14 | Lesson Content Player & File Streaming | Student, Admin | `/student/learn/:courseId` | Video/article/link/PDF playback and HMAC signed downloads | `FULLY FUNCTIONAL` |
| F15 | Lesson Completion & Progress Persistence | Student, Admin | `/student/learn/:courseId` | `LessonProgress` upsert and weighted completion calculation | `FULLY FUNCTIONAL` |
| F16 | Lesson Bookmarks & Study History | Student, Admin | `/student/learn/:courseId`, `/student/progress` | Persistent lesson bookmarking and deep-link navigation | `FULLY FUNCTIONAL` |
| F17 | Assignment Submission & Feedback | Student, Admin | `/student/learn/:courseId`, `/student/progress` | File/text submissions, resubmissions, rubric scores, feedback files | `FULLY FUNCTIONAL` |
| F18 | Course Q&A Discussions | Student, Instructor, Admin | `/student/learn/:courseId`, `/instructor/courses/:courseId/hub` | Thread creation, lesson filtering, replies, owner deletion | `FULLY FUNCTIONAL` |
| F19 | Timed Quiz Runner & Auto-Grading | Student, Admin | `/student/quizzes/:quizId` | Timer, 1.5s autosave, objective grading (hardcoded initial remaining count) | `PARTIALLY FUNCTIONAL` |
| F20 | Quiz Results, Explanations & History | Student, Admin | `/student/quizzes/:quizId/results/:attemptId` | Scorecard, per-question feedback, and multi-attempt history | `FULLY FUNCTIONAL` |
| F21 | Instructor Quiz Settings & Lifecycle | Instructor, Admin | `/instructor/quizzes/:quizId/edit`, `.../quizzes` | Quiz configuration, random draw, availability dates, publish/archive | `FULLY FUNCTIONAL` |
| F22 | Question Bank & Import Workflow | Instructor, Admin | `/instructor/quizzes/:quizId/questions` | Multi-type question authoring, ordering, and bank import | `FULLY FUNCTIONAL` |
| F23 | Instructor Attempt Grading & Release | Instructor, Admin | `/instructor/quizzes/:quizId/results` | Subjective mark override, overall feedback, result release | `FULLY FUNCTIONAL` |
| F24 | Student Competency Profile & Evidence | Student, Admin | `/student/progress` | Competency status tracking and portfolio evidence submission | `FULLY FUNCTIONAL` |
| F25 | Competency Curriculum Mapping | Instructor, Admin | `CompetencyMappingModal` (`Curriculum`/`Hub`/`Programmes`) | Links competencies to programmes, courses, modules, quizzes, rubrics | `FULLY FUNCTIONAL` |
| F26 | Trainer Competency Evaluation | Instructor, Admin | `StudentReportModal` | Rubric-based trainer competency assertions and feedback | `FULLY FUNCTIONAL` |
| F27 | Competency Framework Management | Admin | `/admin/reports` (Competencies tab) | Create/update competency definitions, outcomes, and criteria | `FULLY FUNCTIONAL` |
| F28 | Personalized Paths & Recommendations | Student, Admin | `/student/dashboard`, `/student/courses` | Rules-based lesson/course recommendations, gap flags, dismissals | `FULLY FUNCTIONAL` |
| F29 | Hybrid AI Study Brief | Student, Admin | `/student/dashboard` | Ollama brief with 3s timeout falling back to `RULES_ENGINE` | `PARTIALLY FUNCTIONAL` |
| F30 | Student Personal Learning Goals | Student, Admin | `/student/progress` | Goal CRUD with real-time DB target progress tracking | `FULLY FUNCTIONAL` |
| F31 | Certificate Eligibility, Claim & PDF | Student, Admin | `/student/progress` | Server eligibility checks, claiming, and vector PDF download | `FULLY FUNCTIONAL` |
| F32 | Admin Certificate Revocation & Audit | Admin, Instructor | `/admin/reports` (Certificates tab) | Certificate directory inspection, revocation, and audit trail | `FULLY FUNCTIONAL` |
| F33 | Course-Aware AI Tutor, Explain & Summarize | Student, Instructor, Admin | `/student/ai` | Ollama/OpenAI grounded Q&A, explanations, summaries, chat history | `FULLY FUNCTIONAL` |
| F34 | AI Guided Coaching Modes | Student, Instructor, Admin | `/student/ai` | 5 active coaching modes (`RECOMMENDATIONS` button missing in UI) | `PARTIALLY FUNCTIONAL` |
| F35 | AI Practice Quiz Generator | Student, Instructor, Admin | `/student/ai`, `/instructor/quizzes/:quizId/questions` | Schema-validated MCQ generation grounded in course materials | `FULLY FUNCTIONAL` |
| F36 | In-App Notifications & Preferences | Student, Instructor, Admin | `*/notifications` | Event notifications, 48h assignment reminders, 7 user toggles | `FULLY FUNCTIONAL` |
| F37 | Course Announcement Broadcasting | Instructor, Admin, Student | `/instructor/courses/:courseId/students`, `/student/learn/:courseId` | Preference-aware announcement broadcast to enrolled cohort | `FULLY FUNCTIONAL` |
| F38 | External Email Dispatch (`SMTP`/`Resend`) | System | Triggered by auth/course/quiz events | Missing transport SDK; logs to in-memory sink or fails safely | `NOT IMPLEMENTED` |
| F39 | Instructor Dashboard & Course Portfolio | Instructor, Admin | `/instructor/dashboard`, `/instructor/courses` | Portfolio KPIs, support flags, lifecycle status transitions | `FULLY FUNCTIONAL` |
| F40 | Course Metadata & Prerequisite Editor | Instructor, Admin | `/instructor/courses/new`, `.../edit` | Visibility, enrollment mode, certificate rules, prerequisites | `FULLY FUNCTIONAL` |
| F41 | Curriculum Builder & Material Upload | Instructor, Admin | `/instructor/courses/:courseId/curriculum` | Module/lesson CRUD, reordering, document uploads, link safety | `FULLY FUNCTIONAL` |
| F42 | Course Roster, Progress & Reports | Instructor, Admin | `.../students`, `.../progress`, `/instructor/progress` | Roster/charts work for owner; co-trainers blocked; modal CSV auth typo | `PARTIALLY FUNCTIONAL` |
| F43 | Rubrics, Assignments & Grading Hub | Instructor, Admin | `/instructor/courses/:courseId/hub`, `/instructor/assessments` | Rubric authoring, assignment grading, private feedback files | `FULLY FUNCTIONAL` |
| F44 | Course Discussion Moderation | Instructor, Admin | `/instructor/courses/:courseId/hub` | Pin, resolve, lock, and delete course Q&A threads | `FULLY FUNCTIONAL` |
| F45 | Training Sessions & Attendance | Instructor, Admin | `/instructor/courses/:courseId/hub` | Session scheduling & attendance works (`meetingLink` hidden in UI list) | `PARTIALLY FUNCTIONAL` |
| F46 | `ProgrammeTrainer` Co-Trainer Access | Instructor | Across `/instructor/*` & `/quizzes/*` | Works on read/AI/uploads/hub; blocked on quiz/curriculum/progress | `PARTIALLY FUNCTIONAL` |
| F47 | Secure File Upload, Versioning & Range Stream | All Authenticated | Used across LMS uploads/downloads | Magic-byte check, versioning, SHA-256, signed URLs, streaming | `FULLY FUNCTIONAL` |
| F48 | Malware Heuristic & Optional ClamAV Scan | System | Upload endpoints | Built-in EICAR/script/magic checks active; ClamAV off by default | `PARTIALLY FUNCTIONAL` |
| F49 | Background Token & Orphan File Cleanup | Admin / System | `POST /api/v1/uploads/cleanup`, Scheduler | Purges expired `RevokedToken` rows and expired/orphaned disk files | `FULLY FUNCTIONAL` |
| F50 | Admin Governance Dashboard | Admin | `/admin/dashboard` | Live platform KPIs, 3 donut charts, and recent activity cards | `FULLY FUNCTIONAL` |
| F51 | Programme CRUD & Trainer Assignment | Admin | `/admin/programmes` | Programme lifecycle management and trainer assignment roster | `FULLY FUNCTIONAL` |
| F52 | Course Oversight, Approval & Paths | Admin | `/admin/courses`, `/admin/courses/:courseId` | Approval queue decisions, oversight filters, learning path builder | `FULLY FUNCTIONAL` |
| F53 | User Directory, Roles & Bulk Actions | Admin | `/admin/users` | User creation, statuses, roles, trainer approvals, bulk ops | `FULLY FUNCTIONAL` |
| F54 | User Inspection & Enrollment Overrides | Admin | `/admin/users/:userId` | Individual history inspection, department & enrollment overrides | `FULLY FUNCTIONAL` |
| F55 | Organization, Departments & Cohorts | Admin | `/admin/organization` | Org settings, departments CRUD, cohorts & member management | `FULLY FUNCTIONAL` |
| F56 | Institutional Reports & Analytics | Admin | `/admin/reports` | Real DB reports/charts; deep-link tab sync & date filters incomplete | `PARTIALLY FUNCTIONAL` |
| F57 | Admin Certificates CSV Export | Admin | `/admin/reports` (Certificates tab) | `exportCurrentTableToCSV` omits `CERTIFICATES` case (empty CSV) | `BROKEN` |
| F58 | System Infrastructure & Audit Logs | Admin | `/admin/system` | Live telemetry, memory usage, masked config, audit log table | `FULLY FUNCTIONAL` |
| F59 | Inbound Signed Webhook Receiver | External Integration | `POST /api/v1/webhooks` | HMAC + replay verification logs to `AuditLog` without domain updates | `PARTIALLY FUNCTIONAL` |
| F60 | Course Version Snapshots API | Instructor, Admin | `GET/POST /api/v1/courses/:id/versions` | Backend snapshots implemented; no UI page consumes endpoints | `NOT VERIFIED` |
| F61 | Admin Password-Reset Help Guidance | Public | `/forgot-password` | Static UI suggestion to contact admin; no admin reset endpoint | `UI ONLY` |
| F62 | Single-Origin Bundle & Tunnel Scripts | System / Operator | `http://127.0.0.1:5000` | Local SPA serving verified; remote Cloudflare Tunnel unverified here | `NOT VERIFIED` |
| F63 | Public Course Catalogue & Details UI | Public | None in `App.tsx` | Unauthenticated visitors cannot browse courses in UI (`/login` redirect) | `NOT IMPLEMENTED` |
| F64 | Admin Password-Reset User Action | Admin | None | No endpoint or UI to reset existing users' passwords | `NOT IMPLEMENTED` |
| F65 | SCORM / xAPI / AICC Player | Instructor, Student | None | No SCORM/xAPI packaging or statement tracking | `NOT IMPLEMENTED` |
| F66 | LTI External Tool Integrations | All Roles | None | No LTI 1.1/1.3 launch or grade passback | `NOT IMPLEMENTED` |
| F67 | OAuth / SSO / SAML / OIDC | All Roles | None | Only local email/password auth exists | `NOT IMPLEMENTED` |
| F68 | Two-Factor Authentication (2FA / TOTP) | All Roles | None | No TOTP, SMS, or backup code challenge | `NOT IMPLEMENTED` |
| F69 | Payments, Billing & Subscriptions | Student, Admin | None | No payment gateway or paid checkout workflow | `NOT IMPLEMENTED` |
| F70 | External Calendar Sync (`.ics`/Google/Outlook) | Student, Instructor | None | No `.ics` feeds or calendar views beyond session lists | `NOT IMPLEMENTED` |
| F71 | Real-Time Direct Messaging / WebSockets | All Roles | None | No WebSocket chat or 1:1 user inbox | `NOT IMPLEMENTED` |
| F72 | Outbound Webhook UI & Subscriptions | Admin | None | No outbound webhook registration or delivery queue | `NOT IMPLEMENTED` |
| F73 | Course Category Entity & CRUD Manager | Admin | None | `Course.category` is plain text without a Category table/UI | `NOT IMPLEMENTED` |
| F74 | Helpdesk / Support Ticket Portal | All Roles | None | No support ticket table, submission form, or admin queue | `NOT IMPLEMENTED` |

---

## Complete Page Directory by Role

Every route below runs under verified local base URL `http://127.0.0.1:5000` (no production domain is configured or verified). Every "Main functionality" description strictly adheres to 10–50 words.

---

### A. Public Pages (`PublicLayout`)

#### 1. Home Landing Page (`HomePage`)
- **User role:** Public Visitor (`ALL`)
- **Actual URL / route:** `/` — [http://127.0.0.1:5000/](http://127.0.0.1:5000/) (Source: [HomePage.tsx](file:///d:/Final%20LMS/frontend/src/pages/HomePage.tsx))
- **How to navigate:** Open root site URL, click `Home` or logo in `PublicLayout`, or click `Return Home` on `NotFoundPage`.
- **Main functionality:** Presents the TGL LMS overview, core platform pillars, role capabilities, and call-to-action buttons routing visitors to sign in or existing authenticated users directly to their role dashboard.
- **Backend API / server action:** None.
- **Relevant database tables:** None.
- **Current status:** `FULLY FUNCTIONAL`

#### 2. Unified Login Page (`LoginPage`)
- **User role:** Public Visitor (entry for `STUDENT`, `INSTRUCTOR`, `ADMIN`)
- **Actual URL / route:** `/login` — [http://127.0.0.1:5000/login](http://127.0.0.1:5000/login) (Aliases: `/student/login`, `/login/student`) (Source: [LoginPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/LoginPage.tsx))
- **How to navigate:** Click `Sign In` in `PublicLayout`, click `Sign In` on `RegisterPage`/`ForgotPasswordPage`, or hit any protected route while signed out.
- **Main functionality:** Displays role selector tabs, active session shortcut, and credential inputs. Submits email or username and password to `/api/v1/auth/login`, stores JWT session context, and redirects users to their authorized role portal.
- **Backend API / server action:** `POST /api/v1/auth/login`, `GET /api/v1/auth/me`
- **Relevant database tables:** `User`, `AuditLog`
- **Current status:** `FULLY FUNCTIONAL`

#### 3. Student Registration Page (`RegisterPage`)
- **User role:** Public Visitor
- **Actual URL / route:** `/register` — [http://127.0.0.1:5000/register](http://127.0.0.1:5000/register) (Source: [RegisterPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/RegisterPage.tsx))
- **How to navigate:** Click `Get Started` in `PublicLayout` or `Register here` link on `LoginPage`.
- **Main functionality:** Collects full name, email address, and confirmed strong password to self-register a learner account. The backend validates input, creates an active `STUDENT` record, issues session credentials, and navigates immediately to `/student/dashboard`.
- **Backend API / server action:** `POST /api/v1/auth/register`
- **Relevant database tables:** `User`, `AuditLog`
- **Current status:** `FULLY FUNCTIONAL`

#### 4. Forgot Password Page (`ForgotPasswordPage`)
- **User role:** Public Visitor / Existing User
- **Actual URL / route:** `/forgot-password` — [http://127.0.0.1:5000/forgot-password](http://127.0.0.1:5000/forgot-password) (Source: [ForgotPasswordPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/ForgotPasswordPage.tsx))
- **How to navigate:** Click `Forgot password?` on `LoginPage`.
- **Main functionality:** Accepts a registered email address and triggers a 15-minute password-reset JWT on the backend. Because external mail transport is unimplemented, non-test environments never deliver the reset link via email cleanly.
- **Backend API / server action:** `POST /api/v1/auth/forgot-password`
- **Relevant database tables:** `User`, `AuditLog`
- **Current status:** `PARTIALLY FUNCTIONAL`

#### 5. Reset Password Page (`ResetPasswordPage`)
- **User role:** Public Visitor / Existing User
- **Actual URL / route:** `/reset-password` — [http://127.0.0.1:5000/reset-password](http://127.0.0.1:5000/reset-password) (accepts `?token=...`) (Source: [ResetPasswordPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/ResetPasswordPage.tsx))
- **How to navigate:** Click `Have a reset token?` on `ForgotPasswordPage` or follow a `?token=` reset URL.
- **Main functionality:** Allows users holding a valid reset token to enter and confirm a new strong password. The backend verifies the fingerprinted token, updates `User.passwordHash`, revokes the token, and displays a login link.
- **Backend API / server action:** `POST /api/v1/auth/reset-password`
- **Relevant database tables:** `User`, `RevokedToken`, `AuditLog`
- **Current status:** `FULLY FUNCTIONAL`

#### 6. System Diagnostics Page (`DiagnosticsPage`)
- **User role:** Public Visitor, `STUDENT`, `INSTRUCTOR`, `ADMIN`
- **Actual URL / route:** `/diagnostics` — [http://127.0.0.1:5000/diagnostics](http://127.0.0.1:5000/diagnostics) (Source: [DiagnosticsPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/DiagnosticsPage.tsx))
- **How to navigate:** Click `System Diagnostics` in `PublicLayout` header/footer, `HomePage` CTA, or `Diagnostics & Health` in authenticated sidebars.
- **Main functionality:** Polls `/api/v1/health` to display live backend API status, uptime, and database latency alongside hardcoded frontend port `5173` metadata and static AI readiness cards.
- **Backend API / server action:** `GET /api/v1/health`
- **Relevant database tables:** Database connectivity check (`SELECT 1`)
- **Current status:** `PARTIALLY FUNCTIONAL` *(Live backend probe + static SPA/AI cards)*

#### 7. Public Certificate Verification Page (`CertificateVerifyPage`)
- **User role:** Public Visitor / External Verifier
- **Actual URL / route:** `/verify` and `/verify/:code` (`:code` = Certificate Number or Verification Code) — [http://127.0.0.1:5000/verify](http://127.0.0.1:5000/verify) (Source: [CertificateVerifyPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/CertificateVerifyPage.tsx))
- **How to navigate:** Click `Verify Credential` in `PublicLayout` desktop header or `Public Verification Registry` on `StudentProgressPage`.
- **Main functionality:** Validates TGL certificate numbers or verification codes via `/api/v1/certificates/verify/:code`. Displays authentic issuer, recipient name, course or programme title, competencies, issue date, and active or revoked state without exposing private learner scores.
- **Backend API / server action:** `GET /api/v1/certificates/verify/:code`
- **Relevant database tables:** `Certificate`, `User`, `Course`, `Programme`
- **Current status:** `FULLY FUNCTIONAL`

#### 8. 404 Not Found Page (`NotFoundPage`)
- **User role:** Public Visitor / All Roles
- **Actual URL / route:** `*` (catch-all route) (Source: [NotFoundPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/NotFoundPage.tsx))
- **How to navigate:** Visit any unrecognized URL path.
- **Main functionality:** Renders an accessible 404 error page explaining the missing route and providing `Go Back` browser navigation alongside a direct return button to the user's dashboard or home page.
- **Backend API / server action:** None.
- **Relevant database tables:** None.
- **Current status:** `FULLY FUNCTIONAL`

#### 9. 403 Unauthorized Page (`UnauthorizedPage`)
- **User role:** Authenticated Users
- **Actual URL / route:** `/unauthorized` — [http://127.0.0.1:5000/unauthorized](http://127.0.0.1:5000/unauthorized) (Source: [UnauthorizedPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/UnauthorizedPage.tsx))
- **How to navigate:** Automatically redirected by `ProtectedRoute` when a user accesses a portal outside their `role`.
- **Main functionality:** Informs authenticated users that their active role lacks permission for the requested portal, shows their current role badge, and links safely back to their permitted workspace dashboard.
- **Backend API / server action:** None.
- **Relevant database tables:** None.
- **Current status:** `FULLY FUNCTIONAL`

> **Unimplemented Example Public Pages (Section 2):** Public Course Catalogue (`/courses`), Public Course Details (`/courses/:courseId`). While backend catalog/detail APIs accept unauthenticated requests, no public UI routes exist for anonymous browsing in `frontend/src/App.tsx`.

---

### B. Student Portal Pages (`StudentLayout` — Roles: `STUDENT`, `ADMIN`)

#### 10. Student Dashboard (`StudentDashboardPage`)
- **User role:** `STUDENT`, `ADMIN`
- **Actual URL / route:** `/student/dashboard` — [http://127.0.0.1:5000/student/dashboard](http://127.0.0.1:5000/student/dashboard) (Aliases: `/student`, `/student/portal`, `/student-portal`, `/portal`, `/portal/student`, `/student-dashboard`) (Source: [StudentDashboardPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/student/StudentDashboardPage.tsx))
- **How to navigate:** Default landing route after student login; `StudentLayout` sidebar `Student Dashboard`.
- **Main functionality:** Displays student KPIs, course completion bar charts, personalized lesson and course recommendations with dismiss/restore controls, hybrid AI study brief generation, clickable enrolled course cards, saved bookmarks, and recent study history.
- **Backend API / server action:** `GET /api/v1/student/dashboard`, `GET/POST/DELETE /api/v1/student/recommendations*`, `POST /api/v1/student/recommendations/ai-brief`
- **Relevant database tables:** `Enrollment`, `LessonProgress`, `QuizAttempt`, `LessonBookmark`, `LearningActivity`, `RecommendationDismissal`, `Notification`
- **Current status:** `FULLY FUNCTIONAL` *(with `PARTIALLY FUNCTIONAL` 3s timeout AI Study Brief fallback)*

#### 11. Course Catalogue (`CourseCataloguePage`)
- **User role:** `STUDENT`, `ADMIN`
- **Actual URL / route:** `/student/courses` — [http://127.0.0.1:5000/student/courses](http://127.0.0.1:5000/student/courses) (Source: [CourseCataloguePage.tsx](file:///d:/Final%20LMS/frontend/src/pages/student/CourseCataloguePage.tsx))
- **How to navigate:** Sidebar `Course Catalogue`, `StudentDashboardPage` `Explore Course Catalog`, `MyCoursesPage` `Browse Catalogue`.
- **Main functionality:** Displays personalized/structured learning paths and published course cards with keyboard/mouse navigation and `Enroll Now` or `Continue Learning` actions. Client search, filter, and pagination parameters fail to transmit due to an `api.get` argument bug.
- **Backend API / server action:** `GET /api/v1/courses`, `GET /api/v1/programmes`, `GET /api/v1/learning-paths`, `GET /api/v1/student/recommendations`, `POST /api/v1/courses/:courseId/enroll`
- **Relevant database tables:** `Course`, `Programme`, `LearningPath`, `LearningPathCourse`, `Enrollment`, `Lesson`
- **Current status:** `PARTIALLY FUNCTIONAL` *(Card browsing/enrollment works; search/filter/pagination is `BROKEN`)*

#### 12. Course Details & Syllabus Preview (`CourseDetailPage` — Student)
- **User role:** `STUDENT`, `ADMIN`
- **Actual URL / route:** `/student/courses/:courseId` & `/student/courses/:courseId/preview` (`:courseId` = Course UUID) — e.g., [http://127.0.0.1:5000/student/courses/77777777-7777-4777-8777-777777777771](http://127.0.0.1:5000/student/courses/77777777-7777-4777-8777-777777777771) (Source: [CourseDetailPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/student/CourseDetailPage.tsx))
- **How to navigate:** Click any course card or `Details` on `CourseCataloguePage`, or `Syllabus` on `StudentDashboardPage`/`MyCoursesPage`.
- **Main functionality:** Renders full course metadata, prerequisites, archived read-only alerts, enrollment action, progress bar, expandable modules/lessons with resource counts, and course quizzes. Shows HTTP diagnostic codes with retry controls on unauthorized or missing courses.
- **Backend API / server action:** `GET /api/v1/courses/:courseId`, `POST /api/v1/courses/:courseId/enroll`
- **Relevant database tables:** `Course`, `Module`, `Lesson`, `LessonResource`, `Quiz`, `Enrollment`, `CoursePrerequisite`, `Programme`, `User`
- **Current status:** `FULLY FUNCTIONAL`

#### 13. My Enrolled Courses (`MyCoursesPage`)
- **User role:** `STUDENT`, `ADMIN`
- **Actual URL / route:** `/student/my-courses` — [http://127.0.0.1:5000/student/my-courses](http://127.0.0.1:5000/student/my-courses) (Source: [MyCoursesPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/student/MyCoursesPage.tsx))
- **How to navigate:** Sidebar `My Enrolled Courses` or header links on `CourseCataloguePage` / `StudentProgressPage` / `CourseLearningPage`.
- **Main functionality:** Lists active and completed student enrollments with `All`, `In Progress`, and `Completed` tabs, archived indicators, clickable course cards, syllabus links, and a confirmation modal to withdraw from uncompleted courses.
- **Backend API / server action:** `GET /api/v1/student/courses`, `POST /api/v1/courses/:courseId/drop`
- **Relevant database tables:** `Enrollment`, `Course`, `LessonProgress`, `User`, `Programme`
- **Current status:** `FULLY FUNCTIONAL`

#### 14. Course Learning Workspace (`CourseLearningPage`)
- **User role:** `STUDENT`, `ADMIN`
- **Actual URL / route:** `/student/learn/:courseId` and `/student/learn/:courseId/lessons/:lessonId` (`:courseId`, `:lessonId` = UUIDs) — e.g., [http://127.0.0.1:5000/student/learn/77777777-7777-4777-8777-777777777771](http://127.0.0.1:5000/student/learn/77777777-7777-4777-8777-777777777771) (Source: [CourseLearningPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/student/CourseLearningPage.tsx))
- **How to navigate:** Click `Continue Learning`, `Review Materials`, `Go to Learning Hub`, or a saved bookmark `Open` button.
- **Main functionality:** Provides the full lesson workspace: video/document/article/link rendering, HMAC signed resource downloads, `Mark as Complete`, lesson bookmarking, announcements drawer, course assignments upload/submission, and lesson-filtered Q&A discussion threads.
- **Backend API / server action:** `GET /api/v1/courses/:courseId`, `/progress`, `/announcements`, `/assignments`, `/discussions`, `GET /api/v1/lessons/:id`, `POST /api/v1/lessons/:id/complete`, `POST/DELETE /api/v1/student/bookmarks*`, `POST /api/v1/uploads/files/:fileId/signed-url`, `POST /api/v1/uploads/submissions`, `POST .../submit`, `POST/DELETE .../discussions*`
- **Relevant database tables:** `Course`, `Module`, `Lesson`, `LessonProgress`, `LessonResource`, `StoredFile`, `LessonBookmark`, `LearningActivity`, `Assignment`, `AssignmentSubmission`, `CourseDiscussion`, `Notification`
- **Current status:** `FULLY FUNCTIONAL`

#### 15. Quiz Player Page (`QuizPlayerPage`)
- **User role:** `STUDENT`, `ADMIN`
- **Actual URL / route:** `/student/quizzes/:quizId` (`:quizId` = Quiz UUID) (Source: [QuizPlayerPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/student/QuizPlayerPage.tsx))
- **How to navigate:** Click `Take Quiz` on `CourseDetailPage`, `Course Quiz` / `Start Final Assessment` on `CourseLearningPage`, or `Retake Assessment` on `QuizResultPage`.
- **Main functionality:** Presents quiz rules before launching timed attempts with countdown auto-submit, 1.5-second answer autosave, multi-question-type inputs, and submission grading. Pre-attempt UI initializes remaining attempts to hardcoded `1` until started.
- **Backend API / server action:** `GET /api/v1/quizzes/:id`, `POST /api/v1/quizzes/:quizId/attempts`, `PUT /api/v1/attempts/:attemptId/answers`, `POST /api/v1/attempts/:attemptId/submit`
- **Relevant database tables:** `Quiz`, `Question`, `QuizAttempt`, `QuizAnswer`, `CompetencyEvidence`
- **Current status:** `PARTIALLY FUNCTIONAL`

#### 16. Quiz Result Breakdown Page (`QuizResultPage`)
- **User role:** `STUDENT`, `ADMIN`
- **Actual URL / route:** `/student/quizzes/:quizId/results/:attemptId` & `/student/quizzes/:quizId/results/history` (`:quizId`, `:attemptId` = UUIDs) (Source: [QuizResultPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/student/QuizResultPage.tsx))
- **How to navigate:** Redirects automatically after submitting `QuizPlayerPage` or via `View Attempt History` button.
- **Main functionality:** Displays attempt score, percentage, pass/fail or withheld status, question-by-question answer review with instructor feedback and explanations, a retake CTA, and an attempt history table across submissions.
- **Backend API / server action:** `GET /api/v1/quizzes/:id`, `GET /api/v1/quizzes/:id/attempts`, `GET /api/v1/attempts/:attemptId`
- **Relevant database tables:** `Quiz`, `QuizAttempt`, `QuizAnswer`, `Question`
- **Current status:** `FULLY FUNCTIONAL`

#### 17. Student Progress, Competencies & Certificates Page (`StudentProgressPage`)
- **User role:** `STUDENT`, `ADMIN`
- **Actual URL / route:** `/student/progress` — [http://127.0.0.1:5000/student/progress](http://127.0.0.1:5000/student/progress) (Source: [StudentProgressPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/student/StudentProgressPage.tsx))
- **How to navigate:** Sidebar `Employability Progress`, `StudentDashboardPage` `View Progress Report`, or `CourseLearningPage` footer link.
- **Main functionality:** Consolidates learning analytics with date/course filters and CSV export, saved lesson bookmarks, study timeline, graded assignments, employability competency profile with evidence submission, personal learning goals CRUD, and certificate claiming/PDF download.
- **Backend API / server action:** `GET /api/v1/student/progress`, `/bookmarks`, `/activity`, `/assignments`, `/competencies`, `POST .../competencies/:id/evidence`, `GET/POST/DELETE /api/v1/student/goals*`, `GET /api/v1/student/analytics*`, `GET /api/v1/certificates/my`, `GET .../download`, `POST .../claim`
- **Relevant database tables:** `Enrollment`, `LessonProgress`, `LessonBookmark`, `LearningActivity`, `AssignmentSubmission`, `Competency`, `StudentCompetencyProfile`, `CompetencyEvidence`, `LearningGoal`, `Certificate`
- **Current status:** `FULLY FUNCTIONAL`

#### 18. AI Learning Assistant Page (`AiAssistantPage`)
- **User role:** `STUDENT`, `ADMIN`
- **Actual URL / route:** `/student/ai` — [http://127.0.0.1:5000/student/ai](http://127.0.0.1:5000/student/ai) (Source: [AiAssistantPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/student/AiAssistantPage.tsx))
- **How to navigate:** Sidebar `AI Learning Assistant`, `StudentDashboardPage` AI banner, or `CourseLearningPage` `Ask AI Tutor`.
- **Main functionality:** Provides course-grounded AI tutoring via local Ollama/OpenAI across chat, concept explainer, summarizer, practice quiz generator, and 5 personal intelligence coaching modes, alongside saved conversation history. Requires Ollama or OpenAI to be active.
- **Backend API / server action:** `GET /api/v1/ai/status`, `GET /api/v1/student/courses`, `GET/DELETE /api/v1/ai/conversations*`, `POST /api/v1/ai/(chat|explain|summarize|generate-quiz|coach)`
- **Relevant database tables:** `AIConversation`, `AIMessage`, `Course`, `Module`, `Lesson`, `QuizAttempt`, `StudentCompetencyProfile`, `LearningGoal`
- **Current status:** `FULLY FUNCTIONAL` *(Minor UI omission: `RECOMMENDATIONS` coach mode has no sidebar trigger)*

#### 19. Profile & Account Settings Page (`ProfilePage` — Shared Across Portals)
- **User role:** `STUDENT`, `INSTRUCTOR`, `ADMIN`
- **Actual URL / routes:** `/student/profile` ([http://127.0.0.1:5000/student/profile](http://127.0.0.1:5000/student/profile)), `/instructor/profile`, `/admin/profile` (Source: [ProfilePage.tsx](file:///d:/Final%20LMS/frontend/src/pages/student/ProfilePage.tsx))
- **How to navigate:** Sidebar `Profile & Account` / `Profile & Security` or header user menu dropdown.
- **Main functionality:** Enables authenticated users to upload or delete avatar images, edit display name, bio, timezone, daily study goal minutes, and notification flags, or rotate their password with current-password verification.
- **Backend API / server action:** `POST /api/v1/uploads/profile-image`, `DELETE /api/v1/uploads/files/:fileId`, `PATCH /api/v1/auth/profile`, `PUT /api/v1/auth/password`
- **Relevant database tables:** `User`, `StoredFile`, `AuditLog`
- **Current status:** `FULLY FUNCTIONAL`

#### 20. Notifications & Announcements Center (`NotificationsPage` — Shared Across Portals)
- **User role:** `STUDENT`, `INSTRUCTOR`, `ADMIN`
- **Actual URL / routes:** `/student/notifications` ([http://127.0.0.1:5000/student/notifications](http://127.0.0.1:5000/student/notifications)), `/instructor/notifications`, `/admin/notifications` (Source: [NotificationsPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/student/NotificationsPage.tsx))
- **How to navigate:** Sidebar `Notifications`, top-right notification bell icon, or header profile menu.
- **Main functionality:** Displays in-app notifications with category filters (`All`, `Unread`, `Courses`, `Quizzes`, `Announcements`), read/unread/delete controls, `Mark All as Read`, header badge sync, and a 7-toggle notification preferences modal.
- **Backend API / server action:** `GET/DELETE /api/v1/notifications*`, `PATCH .../read|unread`, `POST .../read-all`, `GET/PATCH /api/v1/notifications/preferences`
- **Relevant database tables:** `Notification`, `User`
- **Current status:** `FULLY FUNCTIONAL`

> **Unimplemented Example Student Pages (Section 2):** Dedicated standalone routes for Learning Calendar (`/student/calendar`), Certificates (`/student/certificates`), Discussions (`/student/discussions`), Skills Development (`/student/competencies`), Recommendations (`/student/recommendations`), and Learning History (`/student/history`) do not exist; those features are consolidated inside `/student/dashboard`, `/student/learn/:courseId`, and `/student/progress`.

---

### C. Trainer / Instructor Portal Pages (`InstructorLayout` — Roles: `INSTRUCTOR`, `ADMIN`)

#### 21. Instructor Dashboard (`InstructorDashboardPage`)
- **User role:** `INSTRUCTOR`, `ADMIN`
- **Actual URL / route:** `/instructor/dashboard` — [http://127.0.0.1:5000/instructor/dashboard](http://127.0.0.1:5000/instructor/dashboard) (Alias: `/instructor`) (Source: [InstructorDashboardPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/instructor/InstructorDashboardPage.tsx))
- **How to navigate:** Default landing page for instructors after login; `InstructorLayout` sidebar `Instructor Dashboard`.
- **Main functionality:** Displays teaching KPIs, completion bar and donut charts, low-progress learner intervention alerts, clickable assigned course cards linking to curriculum, roster, and quizzes, plus recent enrollments and assessment submissions.
- **Backend API / server action:** `GET /api/v1/instructor/dashboard`
- **Relevant database tables:** `Course`, `Enrollment`, `LessonProgress`, `QuizAttempt`, `AssignmentSubmission`, `ProgrammeTrainer`
- **Current status:** `FULLY FUNCTIONAL`

#### 22. Assigned Courses Portfolio (`InstructorCoursesPage`)
- **User role:** `INSTRUCTOR`, `ADMIN`
- **Actual URL / route:** `/instructor/courses` — [http://127.0.0.1:5000/instructor/courses](http://127.0.0.1:5000/instructor/courses) (Source: [InstructorCoursesPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/instructor/InstructorCoursesPage.tsx))
- **How to navigate:** Sidebar `Assigned Courses` or `InstructorDashboardPage` `Manage Courses` / `View All Courses`.
- **Main functionality:** Lists trainer-owned and programme-assigned courses with status filter pills, sorting, clickable titles, `Preview`, `Manage Curriculum`, `Edit`, `Roster`, `Progress`, `Teaching Hub`, `Quizzes`, and approval/publish/unpublish/archive/delete lifecycle controls.
- **Backend API / server action:** `GET /api/v1/instructor/courses`, `POST /api/v1/courses/:id/(publish|unpublish|archive|submit-for-approval)`, `DELETE /api/v1/courses/:id`
- **Relevant database tables:** `Course`, `Module`, `Quiz`, `Enrollment`, `ProgrammeTrainer`, `AuditLog`
- **Current status:** `FULLY FUNCTIONAL`

#### 23. Course Creation & Metadata Editor (`CourseEditorPage`)
- **User role:** `INSTRUCTOR`, `ADMIN`
- **Actual URL / routes:** `/instructor/courses/new` ([http://127.0.0.1:5000/instructor/courses/new](http://127.0.0.1:5000/instructor/courses/new)) and `/instructor/courses/:courseId/edit` (`:courseId` = Course UUID) (Source: [CourseEditorPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/instructor/CourseEditorPage.tsx))
- **How to navigate:** Click `Create New Course` on Dashboard/Courses/Oversight, or `Edit` on an existing course card.
- **Main functionality:** Authors or edits course details, visibility (`PUBLIC`/`ENROLLED_ONLY`/`COHORT_ONLY`/`PRIVATE`), enrollment rules, capacity limits, certificate eligibility rules, learning objectives, and structured prerequisite links, with draft save, review submission, or publish triggers.
- **Backend API / server action:** `GET /api/v1/programmes`, `GET /api/v1/courses/:courseId`, `GET /api/v1/courses?limit=50`, `POST/PATCH /api/v1/courses*`, `GET/POST/DELETE /api/v1/courses/:courseId/prerequisites*`, `POST .../submit-for-approval`
- **Relevant database tables:** `Course`, `CoursePrerequisite`, `Programme`, `CourseVersion`, `AuditLog`
- **Current status:** `FULLY FUNCTIONAL`

#### 24. Instructor Course Preview (`CourseDetailPage` — Instructor Preview)
- **User role:** `INSTRUCTOR`, `ADMIN`
- **Actual URL / route:** `/instructor/courses/:courseId/preview` (`:courseId` = Course UUID) — e.g., [http://127.0.0.1:5000/instructor/courses/d88b5143-c34f-469b-8527-37914feb318d/preview](http://127.0.0.1:5000/instructor/courses/d88b5143-c34f-469b-8527-37914feb318d/preview) (Source: [CourseDetailPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/student/CourseDetailPage.tsx))
- **How to navigate:** Click `Preview` on any course card in `InstructorCoursesPage`.
- **Main functionality:** Displays full course overview, modules, lessons, resource counts, quizzes, and status/visibility badges from the staff perspective with direct `Manage Curriculum`, `Edit Course`, and `Back to Assigned Courses` actions.
- **Backend API / server action:** `GET /api/v1/courses/:courseId`
- **Relevant database tables:** `Course`, `Module`, `Lesson`, `LessonResource`, `Quiz`, `ProgrammeTrainer`
- **Current status:** `FULLY FUNCTIONAL`

#### 25. Course Curriculum Builder (`CourseCurriculumPage`)
- **User role:** `INSTRUCTOR`, `ADMIN`
- **Actual URL / route:** `/instructor/courses/:courseId/curriculum` (`:courseId` = Course UUID) (Source: [CourseCurriculumPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/instructor/CourseCurriculumPage.tsx))
- **How to navigate:** Click a course title or `Manage Curriculum` button on `InstructorDashboardPage`, `InstructorCoursesPage`, `CourseDetailPage`, or `CourseOversightPage`.
- **Main functionality:** Builds and reorders modules and lessons (`ARTICLE`, `VIDEO`, `LINK`, `DOCUMENT`), uploads document files, attaches supplementary resources, submits courses for approval, and opens `CompetencyMappingModal` for skills mapping.
- **Backend API / server action:** `GET /api/v1/courses/:id`, `/modules*`, `/lessons*`, `POST /api/v1/uploads/materials`, `POST/DELETE /api/v1/lessons/:id/resources*`, `POST .../submit-for-approval`, `GET/POST/DELETE /api/v1/competencies*`
- **Relevant database tables:** `Course`, `Module`, `Lesson`, `LessonResource`, `StoredFile`, `Competency`, `CompetencyMapping`
- **Current status:** `FULLY FUNCTIONAL` *(Strict owner check excludes non-owner `ProgrammeTrainer` co-trainers on curriculum writes)*

#### 26. Enrolled Learners Roster (`CourseStudentsPage`)
- **User role:** `INSTRUCTOR`, `ADMIN`
- **Actual URL / route:** `/instructor/courses/:courseId/students` (`:courseId` = Course UUID) (Source: [CourseStudentsPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/instructor/CourseStudentsPage.tsx))
- **How to navigate:** Click `Roster` on `InstructorDashboardPage`, `InstructorCoursesPage`, or `InstructorGradebookPage`.
- **Main functionality:** Displays course enrollments searchable and filterable by `ACTIVE`/`COMPLETED`/`DROPPED`, supports broadcasting course-wide announcements to learners, links to detailed progress, and opens `StudentReportModal` per student.
- **Backend API / server action:** `GET /api/v1/courses/:id`, `GET /api/v1/courses/:id/enrollments`, `POST /api/v1/courses/:id/announcements`
- **Relevant database tables:** `Enrollment`, `User`, `Course`, `Notification`
- **Current status:** `FULLY FUNCTIONAL`

#### 27. Course Student Progress Analytics (`CourseProgressPage`)
- **User role:** `INSTRUCTOR`, `ADMIN`
- **Actual URL / route:** `/instructor/courses/:courseId/progress` (`:courseId` = Course UUID) (Source: [CourseProgressPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/instructor/CourseProgressPage.tsx))
- **How to navigate:** Click `Progress` on `InstructorCoursesPage`, `CourseOversightPage`, `InstructorDashboardPage`, or `InstructorGradebookPage`.
- **Main functionality:** Visualizes course completion KPIs, enrollment status donut and radial charts, search/status filters, and a sortable student progress table with `StudentReportModal` drilldown. Rejects assigned `ProgrammeTrainer` co-trainers unless course owner.
- **Backend API / server action:** `GET /api/v1/instructor/courses/:courseId/progress`
- **Relevant database tables:** `Course`, `Enrollment`, `LessonProgress`, `QuizAttempt`
- **Current status:** `PARTIALLY FUNCTIONAL`

#### 28. Course Teaching Hub (`CourseTeachingHubPage`)
- **User role:** `INSTRUCTOR`, `ADMIN`
- **Actual URL / route:** `/instructor/courses/:courseId/hub` (`:courseId` = Course UUID) (Source: [CourseTeachingHubPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/instructor/CourseTeachingHubPage.tsx))
- **How to navigate:** Click `Teaching Hub` on `InstructorCoursesPage` or `Open Grading Hub` on `InstructorAssessmentsPage`.
- **Main functionality:** Manages rubrics, assignments, submission grading with private feedback file uploads, competency mappings, discussion moderation, training session scheduling, and learner attendance. Session list UI omits displaying saved `meetingLink` values.
- **Backend API / server action:** `GET/POST/PUT/PATCH/DELETE /api/v1/courses/:id/(assignments|rubrics|discussions|sessions)*`, `GET /api/v1/instructor/assignments/:id/submissions`, `POST /api/v1/uploads/(materials|feedback)`, `POST .../signed-url`, `PATCH /api/v1/instructor/submissions/:id/grade`, `GET/POST/DELETE /api/v1/competencies*`
- **Relevant database tables:** `Assignment`, `AssignmentSubmission`, `Rubric`, `RubricCriterion`, `CourseDiscussion`, `TrainingSession`, `SessionAttendance`, `StoredFile`, `CompetencyEvidence`
- **Current status:** `PARTIALLY FUNCTIONAL`

#### 29. Course Quizzes List (`CourseQuizzesPage`)
- **User role:** `INSTRUCTOR`, `ADMIN`
- **Actual URL / route:** `/instructor/courses/:courseId/quizzes` (`:courseId` = Course UUID) (Source: [CourseQuizzesPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/instructor/CourseQuizzesPage.tsx))
- **How to navigate:** Click `Quizzes` on `InstructorDashboardPage`, `InstructorCoursesPage`, or `CourseCurriculumPage`.
- **Main functionality:** Lists all quizzes for a course with creation shortcuts, competency mapping triggers, links to questions, settings, and results, and confirmation modals for publishing, archiving, or deleting assessments.
- **Backend API / server action:** `GET /api/v1/courses/:id`, `GET /api/v1/courses/:id/quizzes`, `POST /api/v1/quizzes/:id/(publish|archive)`, `DELETE /api/v1/quizzes/:id`, `/api/v1/competencies*`
- **Relevant database tables:** `Quiz`, `Course`, `Question`, `QuizAttempt`, `CompetencyMapping`
- **Current status:** `FULLY FUNCTIONAL`

#### 30. Quiz Settings Editor (`QuizEditorPage`)
- **User role:** `INSTRUCTOR`, `ADMIN`
- **Actual URL / routes:** `/instructor/quizzes/new`, `/instructor/courses/:courseId/quizzes/new`, `/instructor/quizzes/:quizId/edit` (`:courseId`, `:quizId` = UUIDs) (Source: [QuizEditorPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/instructor/QuizEditorPage.tsx))
- **How to navigate:** Click `Create New Quiz` on `CourseQuizzesPage` / `InstructorAssessmentsPage` or `Settings` on a quiz card.
- **Main functionality:** Creates or updates quiz metadata including course association, assessment type, passing percentage, time limit, max attempts, random draw count, availability dates, and automatic vs manual result release policy.
- **Backend API / server action:** `GET /api/v1/instructor/courses`, `GET /api/v1/quizzes/:quizId`, `POST /api/v1/courses/:courseId/quizzes`, `PATCH /api/v1/quizzes/:quizId`
- **Relevant database tables:** `Quiz`, `Course`
- **Current status:** `FULLY FUNCTIONAL`

#### 31. Quiz Questions & AI Bank Manager (`QuizQuestionsPage`)
- **User role:** `INSTRUCTOR`, `ADMIN`
- **Actual URL / route:** `/instructor/quizzes/:quizId/questions` (`:quizId` = Quiz UUID) (Source: [QuizQuestionsPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/instructor/QuizQuestionsPage.tsx))
- **How to navigate:** Click `Manage Questions` on `CourseQuizzesPage`, `Questions` on `InstructorAssessmentsPage`, or redirects automatically after creating a quiz.
- **Main functionality:** Authors, edits, deletes, and reorders quiz questions across 5 question types, imports reusable questions from the instructor question bank, and generates course-grounded draft MCQs via Ollama/OpenAI for selective import.
- **Backend API / server action:** `GET /api/v1/quizzes/:id`, `POST .../questions`, `PATCH/DELETE /api/v1/quizzes/questions/:id`, `POST .../reorder`, `GET /api/v1/instructor/question-bank`, `POST .../import`, `POST /api/v1/ai/generate-quiz`
- **Relevant database tables:** `Question`, `Quiz`, `Course`, `Module`, `Lesson`
- **Current status:** `FULLY FUNCTIONAL`

#### 32. Quiz Results & Manual Grading (`QuizResultsPage`)
- **User role:** `INSTRUCTOR`, `ADMIN`
- **Actual URL / route:** `/instructor/quizzes/:quizId/results` (`:quizId` = Quiz UUID) (Source: [QuizResultsPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/instructor/QuizResultsPage.tsx))
- **How to navigate:** Click `Student Results` on `CourseQuizzesPage` or `Results` on `InstructorAssessmentsPage`.
- **Main functionality:** Displays quiz completion KPIs, score distribution charts, filterable/sortable student attempt records, a manual grading modal for overriding per-question marks and feedback, and a `Release Results` button to notify students.
- **Backend API / server action:** `GET /api/v1/instructor/quizzes/:quizId/results`, `GET /api/v1/attempts/:attemptId`, `PATCH /api/v1/attempts/:attemptId/grade`, `POST /api/v1/quizzes/:quizId/release-results`
- **Relevant database tables:** `Quiz`, `QuizAttempt`, `QuizAnswer`, `Question`, `CompetencyEvidence`, `Notification`
- **Current status:** `FULLY FUNCTIONAL`

#### 33. Instructor Portfolio Gradebook & Analytics (`InstructorGradebookPage`)
- **User role:** `INSTRUCTOR`, `ADMIN`
- **Actual URL / route:** `/instructor/progress` — [http://127.0.0.1:5000/instructor/progress](http://127.0.0.1:5000/instructor/progress) (Source: [InstructorGradebookPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/instructor/InstructorGradebookPage.tsx))
- **How to navigate:** Sidebar `Student Gradebook` or `InstructorDashboardPage` `Student Gradebook` CTA.
- **Main functionality:** Aggregates trainer analytics across courses and programmes with date filters, CSV export, trend and competency outcome charts, grading workload cards, and roster/progress shortcuts. Excludes `ProgrammeTrainer` assignments in analytics queries.
- **Backend API / server action:** `GET /api/v1/instructor/courses`, `GET /api/v1/programmes`, `GET /api/v1/instructor/analytics`, `GET /api/v1/instructor/analytics?format=csv`
- **Relevant database tables:** `Course`, `Enrollment`, `LessonProgress`, `QuizAttempt`, `AssignmentSubmission`, `SessionAttendance`, `StudentCompetencyProfile`, `Certificate`
- **Current status:** `PARTIALLY FUNCTIONAL`

#### 34. Instructor Assessments & Quizzes Portfolio (`InstructorAssessmentsPage`)
- **User role:** `INSTRUCTOR`, `ADMIN`
- **Actual URL / route:** `/instructor/assessments` — [http://127.0.0.1:5000/instructor/assessments](http://127.0.0.1:5000/instructor/assessments) (Source: [InstructorAssessmentsPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/instructor/InstructorAssessmentsPage.tsx))
- **How to navigate:** Sidebar `Assessments & Quizzes` or `InstructorDashboardPage` `AI Assessment Generator` card.
- **Main functionality:** Provides a unified portfolio index of all quizzes and practical assignments across owned courses, showing question counts, submission queues, and quick navigation links to quiz authoring, grading, or Teaching Hubs.
- **Backend API / server action:** `GET /api/v1/instructor/courses`, `GET /api/v1/instructor/assignments`
- **Relevant database tables:** `Course`, `Quiz`, `Assignment`, `AssignmentSubmission`
- **Current status:** `FULLY FUNCTIONAL`

#### 35. Individual Student Report & Competency Modal (`StudentReportModal`)
- **User role:** `INSTRUCTOR`, `ADMIN`
- **Actual URL / route:** Embedded modal inside `CourseStudentsPage` and `CourseProgressPage` (Source: [StudentReportModal.tsx](file:///d:/Final%20LMS/frontend/src/pages/instructor/StudentReportModal.tsx))
- **How to navigate:** Click `Report` button on any student row in `/instructor/courses/:courseId/students` or `/progress`.
- **Main functionality:** Shows per-student progress, lesson views, assignments, quizzes, attendance, and competency evaluations with a trainer assessment submission form. CSV export uses an outdated `localStorage` key, relying on browser session cookies.
- **Backend API / server action:** `GET /api/v1/instructor/courses/:courseId/students/:studentId/report`, `.../competencies`, `POST .../competencies`, `GET .../report?format=csv`
- **Relevant database tables:** `Enrollment`, `LessonProgress`, `QuizAttempt`, `AssignmentSubmission`, `SessionAttendance`, `StudentCompetencyProfile`, `CompetencyEvidence`
- **Current status:** `PARTIALLY FUNCTIONAL`

> **Unimplemented Example Trainer Pages (Section 2):** Dedicated Trainer Profile (`/instructor/profile` reuses shared `ProfilePage`), standalone Calendar page (`/instructor/calendar` does not exist; sessions live in `CourseTeachingHubPage`), and direct 1:1 Trainer Messaging inbox do not exist.

---

### D. Administrator Portal Pages (`AdminLayout` — Role: `ADMIN`)

#### 36. Administrator Overview Dashboard (`AdminDashboardPage`)
- **User role:** `ADMIN`
- **Actual URL / route:** `/admin/dashboard` — [http://127.0.0.1:5000/admin/dashboard](http://127.0.0.1:5000/admin/dashboard) (Alias: `/admin`) (Source: [AdminDashboardPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/admin/AdminDashboardPage.tsx))
- **How to navigate:** Default landing page for Administrators after login; `AdminLayout` sidebar `Admin Overview`.
- **Main functionality:** Displays real-time platform KPIs, 3 donut distribution charts across roles, courses, and enrollments, assessment pass/score benchmarks, oversight quick-navigation cards, and recent audit activity entries.
- **Backend API / server action:** `GET /api/v1/admin/dashboard`
- **Relevant database tables:** `User`, `Programme`, `Course`, `Enrollment`, `QuizAttempt`, `AuditLog`
- **Current status:** `FULLY FUNCTIONAL`

#### 37. Programme Management (`ProgrammeManagementPage`)
- **User role:** `ADMIN`
- **Actual URL / route:** `/admin/programmes` — [http://127.0.0.1:5000/admin/programmes](http://127.0.0.1:5000/admin/programmes) (Source: [ProgrammeManagementPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/admin/ProgrammeManagementPage.tsx))
- **How to navigate:** Sidebar `Training Programmes` or `AdminDashboardPage` `Programmes` CTA.
- **Main functionality:** Searches and filters institutional programmes, renders track distribution charts, supports creating, editing, and deleting programmes linked to departments, maps programme-level employability competencies, and assigns lead/co-trainers to programmes.
- **Backend API / server action:** `GET/POST/PATCH/DELETE /api/v1/programmes*`, `GET /api/v1/admin/departments`, `GET /api/v1/admin/users`, `GET/POST/DELETE /api/v1/admin/programmes/:id/trainers*`, `/api/v1/competencies*`
- **Relevant database tables:** `Programme`, `Department`, `ProgrammeTrainer`, `User`, `CompetencyMapping`, `AuditLog`
- **Current status:** `FULLY FUNCTIONAL`

#### 38. Course Oversight & Learning Paths (`CourseOversightPage`)
- **User role:** `ADMIN`
- **Actual URL / route:** `/admin/courses` — [http://127.0.0.1:5000/admin/courses](http://127.0.0.1:5000/admin/courses) (Source: [CourseOversightPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/admin/CourseOversightPage.tsx))
- **How to navigate:** Sidebar `Curriculum & Courses` or `AdminDashboardPage` `Course Oversight`.
- **Main functionality:** Manages all courses across statuses (`DRAFT`, `PENDING_REVIEW`, `PUBLISHED`, `ARCHIVED`), exposes `Details`, `Curriculum`, `Progress`, `Edit`, `Review` approval decisions, and publish/archive actions, plus structured multi-course Learning Paths CRUD.
- **Backend API / server action:** `GET /api/v1/courses`, `GET /api/v1/programmes`, `POST /api/v1/courses/:id/(publish|archive|review)`, `PATCH/DELETE /api/v1/courses/:id`, `GET/POST/DELETE /api/v1/learning-paths*`
- **Relevant database tables:** `Course`, `Programme`, `LearningPath`, `LearningPathCourse`, `Notification`, `AuditLog`
- **Current status:** `FULLY FUNCTIONAL`

#### 39. Admin Course Details Inspection (`CourseDetailPage` — Admin View)
- **User role:** `ADMIN`
- **Actual URL / route:** `/admin/courses/:courseId` (`:courseId` = Course UUID) — e.g., [http://127.0.0.1:5000/admin/courses/d88b5143-c34f-469b-8527-37914feb318d](http://127.0.0.1:5000/admin/courses/d88b5143-c34f-469b-8527-37914feb318d) (Source: [CourseDetailPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/student/CourseDetailPage.tsx))
- **How to navigate:** Click any course title or `Details` button on `CourseOversightPage`.
- **Main functionality:** Displays complete course metadata, publication/visibility/archived banners, module and lesson curriculum tree, attached resource counts, and quiz summaries with direct `Manage Curriculum`, `Edit Course`, and `Back to Course Oversight` buttons.
- **Backend API / server action:** `GET /api/v1/courses/:courseId`
- **Relevant database tables:** `Course`, `Module`, `Lesson`, `LessonResource`, `Quiz`, `Programme`, `User`
- **Current status:** `FULLY FUNCTIONAL`

#### 40. User & Role Access Directory (`UserDirectoryPage`)
- **User role:** `ADMIN`
- **Actual URL / route:** `/admin/users` — [http://127.0.0.1:5000/admin/users](http://127.0.0.1:5000/admin/users) (Source: [UserDirectoryPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/admin/UserDirectoryPage.tsx))
- **How to navigate:** Sidebar `User & Role Access` or `AdminDashboardPage` `Manage Users & Roles`.
- **Main functionality:** Filters paginated accounts by role, status, trainer approval, department, or cohort; creates users; updates status, role, and trainer approval individually; executes bulk status, approval, department, and cohort actions; and links to `UserDetailPage`.
- **Backend API / server action:** `GET/POST /api/v1/admin/users`, `POST .../bulk`, `PATCH .../status`, `PATCH .../role`, `PATCH .../trainer-approval`, `GET /api/v1/admin/departments`, `GET /api/v1/admin/cohorts`
- **Relevant database tables:** `User`, `Department`, `Cohort`, `CohortMember`, `Notification`, `RevokedToken`, `AuditLog`
- **Current status:** `FULLY FUNCTIONAL`

#### 41. Admin User Detail & History (`UserDetailPage`)
- **User role:** `ADMIN`
- **Actual URL / route:** `/admin/users/:userId` (`:userId` = User UUID) (Source: [UserDetailPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/admin/UserDetailPage.tsx))
- **How to navigate:** Click the Eye (`Inspect Profile & Audit Log`) button on any user row in `UserDirectoryPage`.
- **Main functionality:** Displays full user profile, authored or enrolled course lists, inline department reassignment, manual enrollment status overrides, cohort and programme memberships, audit log timeline, and account role, status, or trainer approval modals.
- **Backend API / server action:** `GET /api/v1/admin/users/:userId`, `GET /api/v1/admin/departments`, `PATCH /api/v1/admin/users/:id/(status|role|trainer-approval|department)`, `PATCH /api/v1/admin/enrollments/:enrollmentId/status`
- **Relevant database tables:** `User`, `Department`, `Enrollment`, `Course`, `CohortMember`, `ProgrammeTrainer`, `AuditLog`
- **Current status:** `FULLY FUNCTIONAL`

#### 42. Organization, Departments & Cohorts Administration (`OrganizationAdminPage`)
- **User role:** `ADMIN`
- **Actual URL / route:** `/admin/organization` — [http://127.0.0.1:5000/admin/organization](http://127.0.0.1:5000/admin/organization) (Source: [OrganizationAdminPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/admin/OrganizationAdminPage.tsx))
- **How to navigate:** Sidebar `Organization & Cohorts`.
- **Main functionality:** Edits global organization profile metadata, creates/edits/deletes institutional departments, and manages training cohorts/batches including interactive cohort member enrollment and removal modals.
- **Backend API / server action:** `GET/PATCH /api/v1/admin/organization`, `POST/PATCH/DELETE /api/v1/admin/departments*`, `GET/POST/PATCH/DELETE /api/v1/admin/cohorts*`, `POST/DELETE .../members*`, `GET /api/v1/programmes`, `GET /api/v1/admin/users`
- **Relevant database tables:** `Organization`, `Department`, `Cohort`, `CohortMember`, `Programme`, `User`, `AuditLog`
- **Current status:** `FULLY FUNCTIONAL`

#### 43. Institutional Reports, Competencies & Certificates (`AdminReportsPage`)
- **User role:** `ADMIN`
- **Actual URL / routes:** `/admin/reports` ([http://127.0.0.1:5000/admin/reports](http://127.0.0.1:5000/admin/reports)), `/admin/reports/enrollments`, `/admin/reports/completions`, `/admin/reports/assessments` (Source: [AdminReportsPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/admin/AdminReportsPage.tsx))
- **How to navigate:** Sidebar `Platform Reports` or `AdminDashboardPage` report CTAs.
- **Main functionality:** Provides 6 report tabs (Enrollments, Completions, Assessments, Competencies + Framework CRUD, Certificates + Revoke/PDF, Analytics). Deep-link sub-routes ignore initial tab selection, two tabs ignore date filters, and Certificate `Export CSV` outputs an empty file.
- **Backend API / server action:** `GET /api/v1/admin/reports/(enrollments|completions|assessments)`, `GET /api/v1/admin/analytics`, `GET/POST/PATCH /api/v1/admin/competencies*`, `GET /api/v1/competencies`, `GET /api/v1/certificates*`, `POST .../revoke`, `GET .../audit`, `GET .../download`
- **Relevant database tables:** `Enrollment`, `Course`, `Programme`, `QuizAttempt`, `LearningActivity`, `Competency`, `StudentCompetencyProfile`, `Certificate`, `AuditLog`
- **Current status:** `PARTIALLY FUNCTIONAL` *(Broken CSV on `CERTIFICATES` tab; ignored route sub-tabs; missing date filters on 2 tabs)*

#### 44. System Health & Security Audit Logs (`SystemHealthPage`)
- **User role:** `ADMIN`
- **Actual URL / route:** `/admin/system` — [http://127.0.0.1:5000/admin/system](http://127.0.0.1:5000/admin/system) (Source: [SystemHealthPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/admin/SystemHealthPage.tsx))
- **How to navigate:** Sidebar `System Health` or `AdminDashboardPage` `System Telemetry`.
- **Main functionality:** Monitors live backend server status, database connection latency, AI engine availability, masked credential presence, and Node.js memory footprint, alongside a paginated security audit log viewer with hardcoded subset filter options.
- **Backend API / server action:** `GET /api/v1/admin/system/status`, `GET /api/v1/admin/audit-logs`
- **Relevant database tables:** `AuditLog`, PostgreSQL health probe
- **Current status:** `FULLY FUNCTIONAL` *(Filter dropdowns omit newer audit actions/entities)*

> **Unimplemented Example Admin Pages (Section 2):** Dedicated Course Category Manager UI/API (`Course.category` is plain text), Outbound Webhook Admin UI, Admin Password-Reset modal/endpoint, and Support Ticket Management queue do not exist. Admin Student/Trainer/Enrollment/Certificate management live inside `/admin/users`, `/admin/programmes`, and `/admin/reports`.
