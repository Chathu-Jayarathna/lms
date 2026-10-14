# Thakral Global Learning (TGL) LMS - User & Operational Guide

**Platform:** TGL Employability Skills AI-Powered Learning Management System  
**Audience:** Students, Instructors, and Platform Administrators  
**Version:** 1.0.0

---

## 1. Introduction

The Thakral Global Learning (TGL) LMS is an enterprise-grade education platform specialized in vocational employability skills, workplace communication, problem-solving, and career readiness. It provides:
* **Learners:** Self-paced interactive learning, structured multimedia lessons, auto-graded quizzes, real-time progress tracking, and an AI-assisted academic tutor.
* **Instructors:** Full curriculum and course lifecycle authoring, module/lesson sequencing, assessment creation, learner progress analytics, and formative evaluation tools.
* **Administrators:** Institutional programme structuring, user directory and access governance, role assignment, audit logging, system diagnostics, and macro reporting.

---

## 2. Student Portal Guide

### 2.1 Registration & Authentication
1. **Account Creation:**
   * Navigate to the LMS landing page and click **Register**.
   * Enter your full name, valid email address, and a secure password (minimum 8 characters).
   * Note: All public registrations are automatically provisioned with the `STUDENT` role.
2. **Logging In:**
   * Enter your registered email and password on the **Login** screen.
   * Upon successful login, you are directed to the **Student Dashboard**.
   * Sessions use secure `HttpOnly` cookies. If you leave the application idle and your session expires, you will be redirected to log in again without losing unsaved form states where cached.

### 2.2 Dashboard & Navigation
* **Enrolled Courses:** Displays all courses in which you are actively enrolled with visual progress bars.
* **Overall Metrics:** Summarizes your total completed lessons, average quiz scores, and active courses.
* **Recent Activity:** Lists your most recently completed lessons and recent assessment attempts.
* **Notifications Pill:** Located in the navigation bar, displays unread institutional notices and quiz grading updates.

### 2.3 Course Discovery & Enrollment
1. Open the **Course Catalogue** from the top navigation.
2. Filter courses by Training Programme (e.g. *Employability Skills*, *Technical Foundations*) or use the search box to find specific topics (e.g. *Conflict Resolution*, *Agile Teamwork*).
3. Click on a course card to review its syllabus, description, and module breakdown.
4. Click **Enroll in Course**:
   * If you are not enrolled, your active enrollment is confirmed immediately, and you can begin learning.
   * If already enrolled, the platform displays an "Enrolled" badge and prevents duplicate enrollment.

### 2.4 Navigating Lessons & Learning Materials
1. In **My Courses**, click **Continue Learning** on any enrolled course.
2. The **Learning Workspace** features:
   * **Left Sidebar:** Collapsible module and lesson navigation tree indicating completed lessons with green checkmarks.
   * **Main Content Area:** Displays structured articles, documents, or embedded media references.
   * **Navigation Footer:** Previous and Next lesson controls.
3. **Marking Completion:**
   * When you finish reviewing a lesson's materials, click **Mark as Complete**.
   * The system immediately persists your progress, updates the course completion percentage, and marks the course as `COMPLETED` when all lessons are finished.

### 2.5 Taking Quizzes & Reviewing Results
1. Navigate to a quiz lesson or click on a course assessment.
2. **Instructions & Rules:** Read the instructions, allowed attempts, and time limit.
3. Click **Start Quiz Attempt**:
   * The quiz timer begins counting down.
   * Questions are presented clearly with radio buttons for single-choice or true/false options.
   * Answers autosave automatically in the background.
4. **Submitting Attempt:**
   * Review all answered questions.
   * Click **Submit Quiz**.
   * The backend objectively auto-grades your answers against verified answer keys.
5. **Review:** The results screen displays your total score, percentage, pass/fail status, and per-question feedback. You can review past attempts anytime via **Attempt History**.

### 2.6 AI Academic Assistant
1. Access the **AI Tutor** from the navigation bar or the in-lesson AI button.
2. **Features Available:**
   * **Academic Q&A:** Ask questions about workplace concepts, communication strategies, and curriculum topics.
   * **Explain Concept:** Request structured definitions, real workplace examples, and actionable takeaways for complex topics.
   * **Summarize Lesson:** Provide a lesson ID or topic to receive concise executive summaries.
   * **Practice Quiz Generation:** Generate 3 to 5 formative practice questions to test your knowledge before official assessments.
3. **Academic Integrity Protection:** The AI assistant strictly refuses direct answers to graded tests or active quizzes, redirecting you toward foundational understanding.

---

## 3. Instructor Workspace Guide

### 3.1 Instructor Dashboard
* Displays metrics on your assigned courses, total enrolled learners, overall completion rates, and average assessment scores.
* Highlights at-risk learners who have fallen behind or scored below passing thresholds.

### 3.2 Course Authoring & Management
1. Click **Create New Course** from the instructor workspace.
2. Fill out the course title, syllabus description, and assign it to an approved institutional programme.
3. Courses are created in **DRAFT** status, ensuring unpublished work is never visible to students.

### 3.3 Curriculum Structuring (Modules & Lessons)
1. **Modules:**
   * Click **Add Module** to create logical sections (e.g. *Module 1: Principles of Principled Negotiation*).
   * Reorder modules using the sequence order arrows.
2. **Lessons:**
   * Inside a module, click **Add Lesson**.
   * Select content type: `ARTICLE`, `DOCUMENT`, `VIDEO`, or `RESOURCE`.
   * Provide the text content or secure learning material reference.
3. **Publishing:**
   * When curriculum authoring is complete, click **Publish Course**.
   * Published courses immediately appear in the student catalogue.

### 3.4 Assessment & Quiz Authoring
1. Within a course, click **Create Assessment**.
2. Configure assessment settings:
   * **Title & Instructions:** Clear guidance on expectations.
   * **Time Limit:** Duration in minutes (e.g., 20 minutes).
   * **Max Attempts:** Allowed attempts per student (e.g., 2 or 3).
3. **Adding Questions:**
   * Click **Add Question**.
   * Choose type: `MULTIPLE_CHOICE` or `TRUE_FALSE`.
   * Enter question prompt and options.
   * Select the correct answer(s) and provide pedagogical explanations.
   * Allocate marks per question.
4. Correct answers and explanations are stored securely on the server and never sent to student test-taking interfaces.

### 3.5 Student Progress & Attempt Review
1. Click **Enrolled Learners** on any course to see active students.
2. Review individual completion percentages, module completion dates, and quiz attempt scores.
3. Review question-by-question student responses to identify common conceptual hurdles.

---

## 4. Administrator Workspace Guide

### 4.1 Administrator Dashboard & Health
* Real-time metrics on total platform users, active courses, completed enrollments, and average quiz scores.
* System diagnostics displaying API uptime and PostgreSQL database connection latency.

### 4.2 User Directory & Access Governance
1. Open the **User Directory** to view all registered users with pagination and filters.
2. **Role Management:**
   * Select a user and click **Change Role**.
   * Roles: `STUDENT`, `INSTRUCTOR`, `ADMIN`.
   * Self-Demotion Defense: Administrators cannot demote or suspend their own accounts.
3. **Account Status:**
   * Update status between `ACTIVE`, `SUSPENDED`, or `PENDING_VERIFICATION`.
   * Require an audit reason when suspending accounts. Suspended accounts are immediately blocked from logging in.

### 4.3 Training Programmes Administration
1. Navigate to **Programme Management**.
2. Create or archive institutional programmes (e.g. *Corporate Employability Framework*, *Executive Apprenticeship*).
3. Assign courses to programmes to maintain consistent educational pathways.

### 4.4 Macro Reports & Compliance
* **Enrollment Reports:** Track enrollment trends over time across programmes.
* **Completion Reports:** Detailed breakdown of completion rates per course and instructor.
* **Assessment Reports:** Statistical distribution of quiz marks and pass rates.

### 4.5 Security Audit Log Review
* Immutable log recording administrative actions: user status updates, role modifications, course publications, and system security events.
* Each entry captures timestamp, actor ID, action type, target entity, and safe metadata.
