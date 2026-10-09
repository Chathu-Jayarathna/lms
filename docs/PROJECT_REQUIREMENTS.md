# Project Requirements Specification

## AI-Powered Learning Management System (LMS) for Employability Skills Development
**Client Organization**: Thakral Global Learning (TGL)  
**Academic Context**: BSc (Honours) in Computer Science Final Year Project  
**Author**: Wanniarachchillage Chathushi Dilhari Jayarathna (Supervisor: Mr. Suryanto)  
**Document Status**: Baseline Approved  

---

## 1. Project Background & Business Context

Thakral Global Learning (TGL) delivers Employability Skills Development Programmes (ESDP), corporate training, government-funded vocational initiatives, and professional development courses. Currently, TGL operates with fragmented tools across course registration, learning material distribution, assessments, and learner communication.

This fragmented operational model introduces:
1. High administrative overhead for trainers and system coordinators.
2. Inconsistent learner experience and disjointed progress visibility.
3. Lack of on-demand academic guidance for learners during independent study.

The objective of this project is to centralize course delivery, learning resources, assessments, learner progress tracking, and AI-assisted academic support into a unified, secure, high-performance web-based Learning Management System.

---

## 2. Core Stakeholders & Role-Based Access Control (RBAC)

The system enforces strict Role-Based Access Control for three primary user personas:

### 2.1 Student (Learner)
* **Authentication**: Register, log in, manage personal profile, change password.
* **Course Discovery**: Browse the TGL course catalogue, filter by categories/skills/levels, view course syllabus, and self-enroll.
* **Learning Path & Materials**: View enrolled courses, progress through modules and lessons, watch video lectures, read PDFs, access resource links, and track completion.
* **Assessments**: Attempt module/course quizzes under timed conditions, review instant auto-graded scores, and examine question explanations.
* **AI Academic Assistant**: Engage with a course-aware AI assistant to ask academic questions, receive concept breakdowns, obtain lesson summaries, and generate on-demand practice quiz questions.
* **Progress Tracking**: View personal progress metrics, module completion percentages, quiz history, and employability skill competency indicators.

### 2.2 Instructor (Trainer)
* **Curriculum Management**: Create and update courses, organise modules, define lesson sequences, and set prerequisites.
* **Learning Resources**: Upload and organize learning materials (video URLs, document links, downloadable attachments).
* **Assessment Management**: Build and edit quizzes, define question banks (MCQ, short answer), set time limits, specify correct answers, and configure passing thresholds.
* **Cohort Monitoring**: View enrolled student rosters, monitor submission status, inspect individual and cohort completion rates, and review assessment scores.
* **Learner Communication**: Post course announcements and review learner inquiries.

### 2.3 Administrator
* **User Management**: Manage student and instructor accounts (create, activate, deactivate, assign roles).
* **Programme & Course Oversight**: Create and manage overarching training programmes (ESDP, Corporate Training, Government-Funded, Professional Development) and associate courses to programmes.
* **Platform Analytics**: Access organization-level dashboards displaying enrollment trends, course completion statistics, quiz success rates, and AI assistant engagement metrics.
* **System Configuration**: Manage taxonomy categories, skill tags, audit logs, and global platform settings.

---

## 3. Detailed Functional Requirements

### FR-01: User Authentication & Profile Management
* **FR-01.1**: The system shall provide secure email/password registration for students.
* **FR-01.2**: The system shall provide secure login issuing signed JWT tokens (or HTTP-only session cookies).
* **FR-01.3**: Passwords must be hashed using a secure cryptographic hashing algorithm (bcryptjs / argon2) with appropriate work factor prior to persistence.
* **FR-01.4**: The system shall enforce role-based route protection on both backend API endpoints and frontend route guards.
* **FR-01.5**: Users shall be able to view and update their profile details (name, target job role, bio, links).

### FR-02: Training Programmes & Course Catalogue
* **FR-02.1**: Administrators shall manage training programmes categorized into ESDP, Corporate, Government-funded, and Professional development streams.
* **FR-02.2**: Instructors and administrators shall create courses with metadata: title, description, category, difficulty level (Beginner, Intermediate, Advanced), thumbnail, and published status.
* **FR-02.3**: Students shall search and filter available published courses by keyword, category, and skill level.
* **FR-02.4**: Students shall be able to enroll in published courses, creating a verified enrollment record.

### FR-03: Curriculum & Learning Materials Delivery
* **FR-03.1**: Courses shall contain ordered modules, and each module shall contain ordered lessons.
* **FR-03.2**: Lessons shall support multimedia content: formatted rich text, embedded video players, PDF view/download links, and external resource references.
* **FR-03.3**: The system shall track lesson completion per learner and calculate aggregate course progress percentage in real time.

### FR-04: Quizzes, Assessments & Automated Grading
* **FR-04.1**: Instructors shall author quizzes linked to courses or specific lessons, specifying title, description, time limit (minutes), and passing percentage.
* **FR-04.2**: Instructors shall configure multiple-choice questions (MCQs) with options, designated correct answer, point weight, and explanation.
* **FR-04.3**: Students shall attempt quizzes in a clean, distraction-free interface with a countdown timer.
* **FR-04.4**: Upon submission, the backend shall automatically evaluate answers against ground truth, calculate percentage score, determine pass/fail status, and persist the assessment attempt atomically.
* **FR-04.5**: Students shall receive immediate feedback showing their score, breakdown of answers, and remedial explanations.

### FR-05: AI-Assisted Academic Support (Core Innovation)
* **FR-05.1: Academic Q&A**: Students shall be able to submit course-related questions to the AI assistant. The backend shall ground the query using lesson and course content context.
* **FR-05.2: Concept Explanations**: The AI shall explain complex vocational and technical concepts with clear definitions, practical workplace examples, and bulleted key takeaways.
* **FR-05.3: Content Summarization**: The AI shall provide concise, structured summaries of specific lessons or modules upon request.
* **FR-05.4: Practice Quiz Generation**: The AI shall dynamically generate practice MCQ quiz questions based on selected lesson topics to reinforce learning prior to graded assessments.
* **FR-05.5: Academic Integrity Safeguards**: The AI assistant shall strictly refuse to provide direct answers to active or graded test questions.
* **FR-05.6: Interaction History**: The system shall persist student-assistant conversation turns (`AI_Chat_History`) linked to the user account, allowing review of previous questions and answers.

### FR-06: Progress Tracking & Employability Analytics
* **FR-06.1**: Students shall access a dedicated Progress Dashboard showing enrolled courses, completion percentage, completed lessons, quiz scores, and target employability skill milestones.
* **FR-06.2**: Instructors shall view course-level analytics including student enrollment count, average completion percentage, and quiz grade distribution.
* **FR-06.3**: Administrators shall view aggregate institutional metrics across all programmes, courses, instructors, and learners.

### FR-07: Announcements & Communication
* **FR-07.1**: Instructors and administrators shall broadcast announcements targeted to all users or specific roles.
* **FR-07.2**: Users shall view announcements on their dashboards with timestamp and author attribution.

---

## 4. Non-Functional Requirements

### NFR-01: Security
* All sensitive endpoints must require Bearer JWT authentication or HTTP-only cookies.
* Passwords must never be returned in API responses or written to logs.
* Role authorization must be checked at the controller/middleware layer for every mutating action.
* Input validation must be strictly enforced using Zod schemas to protect against injection attacks and malformed payloads.
* AI endpoints must be protected by server-side rate limiters to prevent API abuse and cost overruns.

### NFR-02: Performance & Responsiveness
* REST API response times for standard CRUD operations should remain under 200ms under standard loads.
* Frontend application must be fully responsive across mobile, tablet, and desktop viewports (Tailwind CSS breakpoints).
* Client-side bundles must utilize Vite code splitting for optimal initial page load times.

### NFR-03: Data Integrity & Transactions
* Critical operations (such as enrollment creation, quiz submission calculation, and curriculum reordering) must execute inside database transactions.
* Relational constraints (foreign keys, cascading rules, unique indexes) must be maintained via Prisma migrations.

### NFR-04: Reliability & Error Handling
* Standardized JSON error response format: `{ "success": false, "error": { "code": string, "message": string, "details"?: any } }`.
* The AI service must gracefully handle upstream provider timeouts, rate limits (HTTP 429), and content filter triggers without crashing the application.

---

## 5. Scope Boundaries

### In Scope:
* 12 Primary Pages / Screens defined in the system blueprint.
* Full CRUD for Users, Programmes, Courses, Modules, Lessons, Materials, Quizzes, and Questions.
* Automated grading and progress tracking.
* 4 AI capabilities (Q&A, Explanation, Summarization, Practice Quiz Generation) with persistent history.
* Role-based dashboards for Student, Instructor, and Administrator.

### Out of Scope (Explicitly Deferred per Proposal):
* Real-time peer-to-peer chat / WebSockets.
* Live video conferencing streaming server.
* Automated certificate generation (PDF issuance can be stubbed or added in a later phase).
* Third-party payment gateway integration (courses are training-programme managed).
