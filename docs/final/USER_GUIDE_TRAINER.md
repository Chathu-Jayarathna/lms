# Trainer / Instructor User Guide — TGL AI-Powered LMS

Welcome to the **Thakral Global Learning (TGL) AI-Powered LMS** Instructor Workspace.

---

## 1. Account Approval & Dashboard
- Newly registered or assigned trainer accounts require **Administrator approval** (`APPROVED`) before creating or managing courses.
- Sign in at `/login` to open **Instructor Dashboard** (`/instructor/dashboard`) showing your assigned courses, active learners, assessment averages, pending grading workload, and learners needing support.

## 2. Authoring Courses, Curriculum & Competency Mappings
1. Navigate to **Assigned Courses** (`/instructor/courses`) and click **Create Course** (`/instructor/courses/new`) or **Edit** (`/instructor/courses/:courseId/edit`).
2. Configure title, programme, description, learning objectives, prerequisites, and **Certificate Eligibility Policies** (require completion, passing quizzes, minimum score threshold, or `DEMONSTRATED` competencies).
3. Open **Manage Curriculum** (`/instructor/courses/:courseId/curriculum`) to:
   - Create and reorder **Modules** and **Lessons** (`VIDEO`, `ARTICLE`, `DOCUMENT`, `LINK`).
   - Upload supplementary attachments (`PDF`, `DOCX`, images, media up to 25 MB) with automatic file versioning (`Upload New Version`) and virus/heuristic screening.
   - Map employability competencies (`COMP-COMM` – `COMP-CARR`) directly to courses, modules, lessons, quizzes, assignments, and rubrics.
4. Submit ready courses for **Administrator Approval** (`CourseVersion` history snapshots track published revisions).

## 3. Managing Teaching Hub: Assignments, Rubrics, Attendance & Discussions
Open **Course Teaching Hub** (`/instructor/courses/:courseId/hub`):
- **Practical Assignments & Rubrics:** Create assignments, attach downloadable brief files, define structured `Rubric` criteria, and link employability competencies.
- **Submission Review & Private Feedback:** Review student file uploads, assign rubric criterion scores, enter numeric grades and written feedback, and optionally attach a **private targeted feedback file** (only that specific student and authorized staff can download it).
- **Direct Competency Evaluation:** Verify student reflection evidence or directly record `DEVELOPING` / `DEMONSTRATED` competency assessments.
- **Course Announcements & Discussions:** Broadcast course announcements (respecting learner preferences and 15-minute deduplication) and moderate course discussion threads (pin, resolve, lock, or remove posts).
- **Training Sessions & Attendance:** Schedule sessions and record `PRESENT`, `LATE`, `EXCUSED`, or `ABSENT` attendance.

## 4. Assessments, Question Bank & Grading
- Open **Assessments & Quizzes** (`/instructor/assessments`) or a course's **Quizzes** (`/instructor/courses/:courseId/quizzes`) to build timed assessments (`MULTIPLE_CHOICE`, `SINGLE_CHOICE`, `TRUE_FALSE`, `SHORT_ANSWER`, `LONG_ANSWER`, `MULTIPLE_SELECT`), reuse questions from your **Question Bank**, or draft practice items with the local AI generator.
- Review student submissions under **Quiz Results** (`/instructor/quizzes/:quizId/results`) to override/evaluate manual answers and release feedback.

## 5. Student Progress & Portfolio Analytics
- Inspect enrolled rosters (`/instructor/courses/:courseId/students`), per-course progress (`/instructor/courses/:courseId/progress`), individual student reports, and **Student Gradebook & Live Analytics** (`/instructor/progress`) with date/course/programme filters and sanitized CSV export.
