# Implementation Plan

## AI-Powered Learning Management System (LMS) for Employability Skills Development
**Client**: Thakral Global Learning (TGL)  
**Execution Strategy**: Incremental Milestone-Driven Architecture  
**Document Status**: Approved  

---

## 1. Overview & Phased Roadmap

This implementation plan organizes the development of the TGL AI-Powered LMS into distinct, sequential, and testable stages. Each stage defines clear prerequisites, concrete implementation tasks, and rigorous acceptance criteria.

```mermaid
flowchart LR
    Stage0["Stage 0: Scaffolding"] --> Stage1["Stage 1: DB & Prisma"]
    Stage1 --> Stage2["Stage 2: Auth & RBAC"]
    Stage2 --> Stage3["Stage 3: Courses & Materials"]
    Stage3 --> Stage4["Stage 4: Quizzes & Progress"]
    Stage4 --> Stage5["Stage 5: AI Engine"]
    Stage5 --> Stage6["Stage 6: Frontend UI"]
    Stage6 --> Stage7["Stage 7: Core Views"]
    Stage7 --> Stage8["Stage 8: Testing & QA"]
    Stage8 --> Stage9["Stage 9: Docker & Docs"]
```

---

## 2. Detailed Stages, Tasks, and Acceptance Criteria

### Stage 0: Workspace Scaffolding & Configuration
* **Prerequisites**: None.
* **Tasks**:
  1. Initialize Git repository and standard `.gitignore`.
  2. Scaffold `backend/` directory with `package.json`, `tsconfig.json` (strict mode), and dependencies (`express`, `cors`, `helmet`, `dotenv`, `zod`, `bcryptjs`, `jsonwebtoken`, `@prisma/client`, `prisma`, `tsx`).
  3. Scaffold `frontend/` directory with React 19, Vite, TypeScript, Tailwind CSS, `lucide-react`, and `react-router-dom`.
  4. Create safe `.env.example` templates for both frontend and backend.
* **Acceptance Criteria**:
  * Both frontend and backend build/transpile without TypeScript errors.
  * Git tracks clean initial commits.

---

### Stage 1: Database Architecture & Data Modeling (Prisma)
* **Prerequisites**: Stage 0.
* **Tasks**:
  1. Define `prisma/schema.prisma` modeling the approved ERD:
     * `User` (roles: `STUDENT`, `INSTRUCTOR`, `ADMIN`) & `Profile`
     * `Programme` (types: `ESDP`, `CORPORATE`, `GOVERNMENT`, `PROFESSIONAL`)
     * `Course`, `CourseProgramme`, `Module`, `Lesson`, `CourseMaterial`
     * `Enrollment` and `LessonProgress`
     * `Quiz`, `Question` (MCQ, Short, Essay), `QuizOption`, `Assessment` (QuizAttempt)
     * `AIChatHistory`
     * `Announcement` and `Notification`
  2. Implement an automated seed script (`prisma/seed.ts`) creating:
     * Default accounts: Admin, Instructor (Trainer), Student.
     * Sample TGL employability courses (e.g., "Professional Communication & Workplace Ethics", "Applied Problem Solving & Critical Thinking").
     * Real modules, lessons, and multimedia materials.
     * Graded quizzes with questions, options, and explanations.
* **Acceptance Criteria**:
  * Prisma client generates cleanly (`npx prisma generate`).
  * Database schema validates and seeds successfully without relational constraint errors.

---

### Stage 2: Authentication, Authorization & User Management
* **Prerequisites**: Stage 1.
* **Tasks**:
  1. Implement password hashing service using `bcryptjs` with salt rounds >= 10.
  2. Implement JWT token service for signing and verifying tokens with configurable expiration.
  3. Implement middleware:
     * `authenticateJWT`: Validates Bearer token and attaches user payload.
     * `requireRole(...roles)`: Authorizes access based on user role (`STUDENT`, `INSTRUCTOR`, `ADMIN`).
     * `validate(schema)`: Validates request body, params, and query using Zod.
  4. Implement Auth Controller & Routes:
     * `POST /api/v1/auth/register` (Student registration)
     * `POST /api/v1/auth/login` (Authentication & token issuance)
     * `GET /api/v1/auth/me` (Current authenticated user profile)
     * `PUT /api/v1/auth/profile` (Update profile details)
     * `PUT /api/v1/auth/change-password`
  5. Implement Admin User Management Controller:
     * `GET /api/v1/admin/users`, `POST /api/v1/admin/users`, `PUT /api/v1/admin/users/:id/role`, `DELETE /api/v1/admin/users/:id`.
* **Acceptance Criteria**:
  * Unauthorized requests receive HTTP 401; forbidden role requests receive HTTP 403.
  * Passwords are never exposed in any API response or log.
  * Zod validation rejects invalid email formats and weak passwords.

---

### Stage 3: Programmes, Courses & Learning Materials Management
* **Prerequisites**: Stage 2.
* **Tasks**:
  1. Implement Programme Controller & Routes (`GET`, `POST`, `PUT`, `DELETE` for TGL training streams).
  2. Implement Course Controller & Routes:
     * Public/Student: `GET /api/v1/courses` (filtering, search), `GET /api/v1/courses/:slug` (syllabus and details).
     * Enrollment: `POST /api/v1/courses/:id/enroll`, `GET /api/v1/courses/enrolled/me`.
     * Instructor/Admin: `POST /api/v1/courses`, `PUT /api/v1/courses/:id`, `DELETE /api/v1/courses/:id`.
  3. Implement Curriculum & Materials Management:
     * Modules and Lessons CRUD endpoints.
     * Learning Materials upload/link endpoints (Video URL, PDF link, Document).
     * Mark lesson completed: `POST /api/v1/courses/:courseId/lessons/:lessonId/complete`.
* **Acceptance Criteria**:
  * Non-enrolled students cannot access restricted lesson content.
  * Instructors can only edit courses assigned to them; Admins can edit any course.
  * Completing lessons dynamically recalculates and updates course completion percentage.

---

### Stage 4: Quizzes, Assessments & Progress Tracking
* **Prerequisites**: Stage 3.
* **Tasks**:
  1. Implement Quiz Management (Instructor/Admin):
     * `POST /api/v1/quizzes` (Create quiz with time limit and passing score).
     * `POST /api/v1/quizzes/:id/questions` (Add questions and multiple-choice options with designated correct answer).
     * `GET /api/v1/quizzes/:id` (Full quiz definition with answers for instructor).
  2. Implement Student Quiz Player & Evaluation:
     * `GET /api/v1/quizzes/:id/take` (Returns quiz questions without exposing ground-truth answers).
     * `POST /api/v1/quizzes/:id/submit` (Accepts selected answers, verifies against ground-truth in a database transaction, calculates score, saves `Assessment`, and returns breakdown).
  3. Implement Progress Tracking Endpoints:
     * `GET /api/v1/progress/summary` (Student overall courses, completed modules, average quiz score).
     * `GET /api/v1/progress/instructor/:courseId` (Instructor gradebook and student progress breakdown).
* **Acceptance Criteria**:
  * Ground-truth answers are never leaked to students before quiz submission.
  * Submissions are calculated atomically and update learner progress records.
  * Timed assessments enforce time-limit validation.

---

### Stage 5: AI Academic Support Engine
* **Prerequisites**: Stage 3, Stage 4.
* **Tasks**:
  1. Build backend OpenAI client wrapper with support for model selection, timeouts, rate limiting, and fallback responses.
  2. Implement course context extractor service:
     * Fetches current lesson description, content, and parent course syllabus to inject into AI system prompt.
  3. Implement four required AI services:
     * `askQuestion(userId, courseId, lessonId, question)`: Academic Q&A with course grounding and academic integrity guardrail.
     * `explainConcept(concept, context)`: Detailed explanation, workplace example, and key takeaways.
     * `summarizeContent(courseId, lessonId)`: Structured synopsis, key objectives, and takeaway list.
     * `generatePracticeQuiz(topic, count, difficulty)`: Returns validated JSON array of practice questions.
  4. Implement `AI_Chat_History` persistence service to log user turns and retrieve past conversations.
  5. Enforce user-level rate limiting on AI endpoints to prevent abuse.
* **Acceptance Criteria**:
  * AI calls occur exclusively from backend services; no API keys exposed to frontend.
  * AI responds accurately and refuses prompts attempting to cheat on active quizzes.
  * Provider errors (e.g. invalid API key or rate limit) return clear, graceful error messages without crashing the server.

---

### Stage 6: Frontend UI Component Library & Layouts
* **Prerequisites**: Stage 0.
* **Tasks**:
  1. Configure Tailwind CSS typography, color palette (aligned with TGL professional brand), and dark/light system variables.
  2. Implement core accessible UI components:
     * `Button`, `Input`, `Card`, `Badge`, `Modal`, `Dropdown`, `ProgressBar`, `Tabs`, `Alert`, `Spinner`.
  3. Implement layouts:
     * `AuthLayout` (Clean center-card layout for Login / Register).
     * `AppLayout` (Responsive sidebar, top navbar, user profile menu, breadcrumbs).
* **Acceptance Criteria**:
  * Components conform to WAI-ARIA accessibility standards and pass keyboard navigation.
  * Layout is responsive on mobile (<640px), tablet (640-1024px), and desktop (>1024px).

---

### Stage 7: Frontend Views & Role-Based Workflows
* **Prerequisites**: Stage 2 through Stage 6.
* **Tasks**:
  1. Build Auth Views: Login, Register, Role Selector.
  2. Build Dashboard View: Active courses, next tasks, progress summary, quick AI action widget.
  3. Build Course Catalogue & Details: Filterable search, course syllabus view, enrollment action.
  4. Build My Courses & Learning Material Player: Lesson navigation tree, rich text viewer, video embed, PDF download, complete lesson button.
  5. Build Quiz Player & Results Review: Timed question flow, submission confirmation, score report card with explanations.
  6. Build AI Academic Assistant Drawer: Conversational interface, context chip (current course/lesson), action shortcuts ("Explain Concept", "Summarize Lesson", "Generate Practice Quiz"), conversation history.
  7. Build Progress & Skill Tracking View: Visual charts, course progress bars, quiz score breakdown.
  8. Build Instructor Management Panel: Course editor, curriculum builder, quiz authoring tool, student gradebook.
  9. Build Administrator Portal: User manager (role promotion/demotion), programme manager, platform analytics.
* **Acceptance Criteria**:
  * All 12 views from the blueprint are functional.
  * Student, Instructor, and Admin workflows function end-to-end against backend REST APIs.
  * No placeholder buttons or hardcoded dashboard numbers.

---

### Stage 8: Automated Testing & Verification
* **Prerequisites**: Stage 2 through Stage 7.
* **Tasks**:
  1. Backend API Unit & Integration Tests (Vitest + Supertest):
     * Auth routes (registration, login, invalid credentials, token verification).
     * Course & enrollment routes (role permissions, data retrieval).
     * Quiz submission & auto-grading calculations.
     * AI service prompt validation and error handling.
  2. Frontend Component & Integration Tests (Vitest):
     * UI component rendering and user event handling.
     * Route guard protection tests.
* **Acceptance Criteria**:
  * 100% of automated test suites pass cleanly.
  * Critical user journeys (Enroll -> Learn -> Take Quiz -> Get Graded -> Ask AI) verified.

---

### Stage 9: Deployment Configuration & Setup Documentation
* **Prerequisites**: Stage 8.
* **Tasks**:
  1. Create `docker-compose.yml` linking Frontend, Backend, and PostgreSQL database.
  2. Create production `Dockerfile` for backend and frontend.
  3. Write exhaustive `README.md` detailing prerequisites, installation commands, environment configuration, database migration and seeding, and test execution.
* **Acceptance Criteria**:
  * Application builds and executes cleanly from standard instructions.
