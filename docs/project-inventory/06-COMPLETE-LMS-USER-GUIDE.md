# Complete TGL LMS Practical User Guide (Student, Trainer & Administrator)

**Verified Local Application URL:** [http://127.0.0.1:5000](http://127.0.0.1:5000) *(Vite development mode with HMR runs on `http://localhost:5173`; no production domain is configured).*

---

## 1. Starting the Application Locally (Windows)

1. Run the compiled single-origin application (includes embedded persistent PGlite database and local Ollama daemon startup):
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\scripts\windows\start-lms.ps1 -LocalOnly -Foreground
   ```
   *(Use `-Build` after modifying source code so `backend/dist` and `frontend/dist` regenerate.)*
2. Verify health at [http://127.0.0.1:5000/api/v1/health](http://127.0.0.1:5000/api/v1/health) or [http://127.0.0.1:5000/diagnostics](http://127.0.0.1:5000/diagnostics).
3. Stop services cleanly when finished:
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\scripts\windows\stop-lms.ps1
   ```
4. Ensure Ollama is running (`http://127.0.0.1:11434`, default model `qwen2.5:7b`) before using `/student/ai` or AI quiz generation.

---

## 2. Public Access & Account Entry

- **Landing Page (`/`):** View platform overview and jump to Sign In or Diagnostics.
- **Register Student Account (`/register`):** Enter name, email, and strong password (`>= 8` chars with uppercase, lowercase, and digit) to immediately access `/student/dashboard`.
- **Sign In (`/login`):** Select portal tab (`Student Portal`, `Instructor`, or `Admin`) and submit email or username plus password. Seeded development accounts:
  - Student: `student@tgl.local` / `Password123!`
  - Trainer: `instructor@tgl.local` / `Password123!`
  - Administrator: `admin@tgl.local` / `Password123!`
- **Password Recovery (`/forgot-password`, `/reset-password`):** Requesting a reset generates a 15-minute token server-side, **but external email delivery is not configured (`NOT IMPLEMENTED`)**. Contact an operator or test runner if no mail server is attached.
- **Public Credential Verification (`/verify` or `/verify/:code`):** Employers and public visitors can enter a certificate number (`TGL-...`) or verification code (`VRF-...`) to confirm credential authenticity and revocation status without seeing private learner grades.

---

## 3. Student Portal User Guide

1. **Dashboard (`/student/dashboard`):**
   - Click **Continue Learning** on the top banner to jump directly to your most recently studied lesson.
   - Review **Personalized Next Steps & Recommendations** (hover/click **Dismiss** to hide items or **Show Dismissed** to restore them, and click **Generate Study Brief** for a rules/AI study summary).
   - Click any enrolled course card title, **Syllabus**, or **Continue Learning / Review Materials** button.
2. **Course Catalogue (`/student/courses`):**
   - Inspect **Recommended Personalized Learning Paths** and step lock status (`COMPLETED`, `IN_PROGRESS`, `READY_TO_START`, `LOCKED`).
   - Click any course card header or **Details** button to open `/student/courses/:courseId` before enrolling.
   - *Known Caveat:* Searching, programme/difficulty dropdown filtering, and pagination buttons on `/student/courses` currently drop URL query parameters due to a frontend bug in `CourseCataloguePage.tsx:96`.
3. **Course Details (`/student/courses/:courseId`):**
   - Inspect learning objectives, prerequisites, full module/lesson outline, and assessments.
   - Click **Enroll Now** on eligible `PUBLISHED` courses, or **Go to Learning Hub / Review Materials** once enrolled (archived enrolled courses remain accessible read-only).
4. **My Enrolled Courses (`/student/my-courses`):**
   - Filter between **All Courses**, **In Progress**, and **Completed**.
   - Click **Continue Learning** or the course title to resume, **Syllabus** for overview, or **Withdraw** on uncompleted courses.
5. **Course Learning Workspace (`/student/learn/:courseId`):**
   - Use the right-hand curriculum tree to switch modules and lessons, click **Overview** in the top bar to return to `/student/courses/:courseId`, click **Bookmark** to save a lesson, or open **Announcements**.
   - Click **Download** / **Open** on attached documents or supplementary resources, click **Mark as Complete** to persist lesson progress, upload/submit **Course Assignments**, and post or filter questions in **Course Q&A & Discussions**.
   - Click **Course Quiz** / **Start Final Assessment** to open `/student/quizzes/:quizId`, or **Ask AI Tutor** to launch `/student/ai` pre-loaded with the active course.
6. **Quizzes & Results (`/student/quizzes/:quizId` & `/results/:attemptId`):**
   - Review time limits and rules, click **Start Assessment**, answer questions (answers autosave every 1.5 seconds), and submit to inspect scores, question explanations, and attempt history.
7. **Employability Progress, Goals & Certificates (`/student/progress`):**
   - Filter analytics by date or course and click **Export CSV**.
   - Click **Open** on **Saved Lesson Bookmarks** to jump straight to `/student/learn/:courseId/lessons/:lessonId`.
   - Review your **Employability Competency Profile** and click **Submit Portfolio Evidence** to document applied skills.
   - Create and track **Personal Learning Goals**, inspect certificate eligibility checklists, **Claim Certificate**, or **Download PDF**.
8. **AI Learning Assistant (`/student/ai`):**
   - Select a course (or General Study Mode), pick a capability (`Ask Tutor`, `Concept Explainer`, `Notes Summarizer`, `Practice Quiz`, or coaching tools like `Study Plan`, `Revision Questions`, `Knowledge-Gap Analysis`, `Performance Review`, `Employability Guidance`), and manage saved sessions in the sidebar.
9. **Notifications & Profile (`/student/notifications`, `/student/profile`):**
   - Manage unread notifications, configure 7 notification preference toggles, upload/remove a profile photo, update timezone/bio/daily study goal, or change password.

---

## 4. Trainer / Instructor Portal User Guide

1. **Instructor Dashboard (`/instructor/dashboard`):**
   - Monitor assigned course KPIs, learners needing support (`< 50%` progress), recent enrollments, and pending assessment submissions. Click any course card header to open its Curriculum Builder.
2. **Assigned Courses (`/instructor/courses`):**
   - Filter courses (`All`, `Draft`, `Published`, `Archived`), click **Preview** (`/instructor/courses/:courseId/preview`) to inspect student-facing syllabus views, or click **Create New Course** (`/instructor/courses/new`).
   - Submit drafts for Administrator review via **Submit Review**, or **Publish / Unpublish / Archive / Delete**.
3. **Course Editor (`/instructor/courses/new` & `/:courseId/edit`):**
   - Configure programme association, difficulty, visibility (`PUBLIC`, `ENROLLED_ONLY`, `COHORT_ONLY`, `PRIVATE`), enrollment rules, capacity limits, certificate eligibility policies, and structured **Course Prerequisites**.
4. **Curriculum Manager (`/instructor/courses/:courseId/curriculum`):**
   - Add, edit, reorder, and delete Modules and Lessons (`ARTICLE`, `VIDEO`, `LINK`, `DOCUMENT`), upload lesson materials/resources, map employability skills via **Map Skills** (`CompetencyMappingModal`), and submit completed courses for approval.
5. **Course Teaching Hub (`/instructor/courses/:courseId/hub`):**
   - **Assignments Tab:** Create practical assignments with rubrics/attachments, inspect student submissions, score rubric criteria, and attach private feedback files.
   - **Rubrics Tab:** Author reusable scoring rubrics and map criteria to employability competencies.
   - **Discussions Tab:** Pin, resolve, lock, reply to, or delete Q&A threads.
   - **Schedules & Attendance Tab:** Schedule training sessions and mark `PRESENT`, `ABSENT`, `LATE`, or `EXCUSED` attendance (`meetingLink` saves to DB, though it is not shown in the session list UI).
6. **Quizzes, Questions & Grading (`/instructor/assessments`, `/courses/:id/quizzes`, `/quizzes/:id/...`):**
   - Configure quizzes (`/edit`), create/reorder/import questions or click **Generate with AI** (`/questions`), review student attempts, override subjective marks, and click **Release Results** (`/results`).
7. **Roster, Student Progress & Gradebook (`/students`, `/courses/:id/progress`, `/instructor/progress`):**
   - Filter enrolled rosters, broadcast course announcements, open **Report** (`StudentReportModal`) to evaluate individual student competencies and export CSV, or filter portfolio analytics in `/instructor/progress`.
   - *Note:* Non-owner co-trainers assigned via `ProgrammeTrainer` can read courses, AI context, files, and Teaching Hubs, but owner-only checks currently restrict co-trainers on curriculum editing, quiz authoring, course progress, and portfolio analytics.

---

## 5. Administrator Portal User Guide

1. **Admin Overview (`/admin/dashboard`):**
   - Inspect live platform KPIs, role/course/enrollment Donut distributions, assessment pass benchmarks, and recent audit activity.
2. **Training Programmes (`/admin/programmes`):**
   - Create, edit, and archive programmes linked to departments, map programme-level employability competencies, and assign lead or co-trainers via **Trainers**.
3. **Course Oversight & Learning Paths (`/admin/courses` & `/admin/courses/:courseId`):**
   - Filter all platform courses (`Draft`, `Pending Review`, `Published`, `Archived`), click any course title or **Details** for full syllabus inspection, and open **Review** to approve, request changes, or reject with written feedback.
   - Switch to **Structured Learning Paths** to create ordered multi-course pathways.
4. **User & Role Access (`/admin/users` & `/admin/users/:userId`):**
   - Search and filter accounts by role, status, trainer approval, department, or cohort; create accounts; approve/reject trainer applications; run bulk activations or cohort/department assignments; or click the Eye icon (`UserDetailPage`) to inspect history, change departments, and override enrollment statuses.
   - *Note:* Admins cannot reset passwords for existing users directly in the UI.
5. **Organization & Cohorts (`/admin/organization`):**
   - Edit organization profile details, manage institutional departments, and manage cohorts/batches including member assignment rosters.
6. **Institutional Reports, Competencies & Certificates (`/admin/reports`):**
   - Switch across 6 tabs: **Enrollment Trends**, **Course Completions**, **Assessment Outcomes**, **Employability Competencies** (includes **Manage Competency Framework** modal), **Certificates & Credentials** (download PDF, inspect Audit Trail, **Revoke** credentials), and **Platform Analytics**.
   - *Known Caveat:* Clicking **Export CSV** on the **Certificates** tab currently downloads an empty CSV file (`AdminReportsPage.tsx`), and direct sub-URLs (`/admin/reports/completions`, `/assessments`) open on the Enrollments tab.
7. **System Health & Audit Logs (`/admin/system`):**
   - Monitor Node.js memory footprint, live database latency, AI engine status, masked environment secret presence, and filterable security audit logs.
