# Student User Guide — TGL AI-Powered LMS

Welcome to the **Thakral Global Learning (TGL) AI-Powered LMS** Student Portal.

---

## 1. Signing In & Account Security
- Open the portal URL (local default: `http://localhost:5000` or `http://localhost:5173` in dev mode) and click **Sign In** (`/login`) or **Register** (`/register`).
- If you forget your password, use **Forgot Password** (`/forgot-password`) to request a reset token (requires server email configuration when deployed).
- Update your display name, upload a profile photo (`PNG`/`JPEG`/`GIF`/`WEBP` up to 5 MB), or change your password under **Profile & Account** (`/student/profile`).

## 2. Discovering Courses & Enrolling
1. Open **Course Catalogue** (`/student/courses`) from the left navigation bar.
2. Search by keyword or filter by training programme.
3. Click any course to inspect its syllabus, objectives, prerequisites, and certificate criteria (`/student/courses/:courseId`).
4. Click **Enroll** to add the course to **My Enrolled Courses** (`/student/my-courses`). Courses with unmet prerequisites display a lock notice until prerequisites are satisfied.

## 3. Studying Lessons, Discussions & Assignments
Open any enrolled course (`/student/learn/:courseId`):
- **Lessons & Materials:** Watch embedded videos, read articles, download attached PDFs/documents, bookmark important lessons, and click **Mark Lesson Complete** to record progress.
- **Course Discussions:** Ask peer/trainer questions in the course discussion panel, filter posts by the current lesson, reply to active threads, or delete your own unlocked posts.
- **Practical Assignments:** Download assignment brief attachments, upload your completed assignment file (`PDF`, `DOCX`, `TXT`, etc. up to 25 MB) with optional notes, and review your graded score, rubric remarks, and private trainer feedback attachments.

## 4. Taking Quizzes & Reviewing Results
1. Launch a published quiz (`/student/quizzes/:quizId`). Review time limits, passing percentage, and attempt allowance.
2. Answer questions; draft responses auto-save periodically during timed attempts.
3. Click **Submit Quiz** to receive instant automated grading for objective questions (or await trainer review for manual/rubric items) on the **Quiz Results** page.

## 5. Tracking Employability Competencies, Recommendations & Certificates
Open **Employability Progress** (`/student/progress`) to view:
- **Employability Competency Profile:** Track all 10 core workplace competencies (`Not Yet Demonstrated`, `Developing`, `Demonstrated`) and submit reflection/portfolio evidence for trainer verification. Note: simply completing lessons does not award `Demonstrated`; verified quiz/assignment/rubric or trainer evaluation is required.
- **Personalized Next Steps & Learning Goals:** Inspect recommended next lessons, eligible courses, knowledge-gap alerts, revision prompts (with reasons explained and dismiss controls), and manage personal learning goals.
- **Certificates & Verified Achievements:** Monitor real-time eligibility checklists. Once all course/programme rules pass, click **Claim Certificate** to generate your numbered credential (`TGL-YYYY-XXXXXXXX`), download the official **PDF**, or share the public verification link (`/verify/:code`).

## 6. Using the AI Learning Assistant
Open **AI Learning Assistant** (`/student/ai`) for free local AI support powered by Ollama:
- **Academic Q&A:** Ask course-grounded questions (answers cite retrieved syllabus lessons and refuse active quiz answer keys).
- **Explain Concept / Summarize:** Break down difficult topics with workplace examples and practical exercises.
- **Practice Quiz Generator:** Create ungraded formative MCQs (`isPractice: true`) with explanations.
- **Personal Intelligence Coach:** Generate **Study Plans**, **Revision Questions**, **Learning Recommendations**, **Knowledge-Gap Analysis**, **Performance Reviews**, and **Employability Guidance** tailored to your real progress. *(Note: CPU inference with `qwen2.5:7b` typically takes 15–80 seconds per request.)*

## 7. Managing Notifications & Preferences
Open **Notifications** (`/student/notifications`) to view enrollment alerts, 48-hour upcoming assignment deadline reminders, grade-release alerts, and trainer announcements. Mark alerts read/unread, delete alerts, or click **Preferences** to toggle specific notification categories.
