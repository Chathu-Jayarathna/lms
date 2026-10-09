# System Architecture Documentation

## AI-Powered Learning Management System (LMS) for Employability Skills Development
**Client**: Thakral Global Learning (TGL)  
**Architecture Style**: Decoupled Client-Server (SPA + RESTful API Backend)  
**Last Updated**: October 9, 2026  

---

## 1. High-Level Architectural Overview

The TGL AI-Powered LMS is engineered as a decoupled modern web application comprising an interactive Single Page Application (SPA) frontend, a stateless Node.js/Express REST API backend, a PostgreSQL relational database managed by Prisma ORM, and an OpenAI-powered academic AI engine isolated entirely behind backend services.

```mermaid
flowchart TB
    subgraph ClientLayer ["Client Layer (Web Browsers)"]
        Browser["User Browser (Desktop / Tablet / Mobile)"]
        SPA["React 19 + TypeScript + Vite SPA\nTailwind CSS + Lucide Icons"]
    end

    subgraph ApiGateway ["Network & Gateway Layer"]
        CORS["CORS & Security Headers (Helmet)"]
        RateLimiter["Rate Limiting (express-rate-limit)"]
        AuthMiddleware["JWT Authentication & RBAC Middleware"]
    end

    subgraph BackendLayer ["Backend Application Server (Node.js + Express)"]
        Router["Express Route Handlers (/api/v1/*)"]
        Validators["Input Validation (Zod Schemas)"]
        Controllers["Controllers (Auth, Course, Quiz, Progress, AI)"]
        Services["Business Logic & Domain Services"]
        PrismaClient["Prisma ORM Client"]
    end

    subgraph DataLayer ["Data & Persistence Layer"]
        PostgresDB[("PostgreSQL Relational Database\nUsers, Courses, Quizzes, Progress, Chat")]
    end

    subgraph ExternalServices ["External AI Provider"]
        OpenAI["OpenAI API (GPT-4o-mini / text models)\nIsolated Server-to-Server HTTPS"]
    end

    Browser -->|HTTPS / JSON| SPA
    SPA -->|REST API Requests with Bearer Token| CORS
    CORS --> RateLimiter
    RateLimiter --> AuthMiddleware
    AuthMiddleware --> Router
    Router --> Validators
    Validators --> Controllers
    Controllers --> Services
    Services --> PrismaClient
    Services -->|Context-Grounded Prompts| OpenAI
    PrismaClient --> PostgresDB
```

---

## 2. Component Boundaries & Responsibilities

### 2.1 Frontend Single Page Application (`/frontend`)
* **Technology**: React 19, TypeScript, Vite, Tailwind CSS.
* **Responsibilities**:
  * Render the 12 primary application views across Student, Instructor, and Admin user journeys.
  * Manage client-side navigation using React Router with authenticated and role-guarded route trees.
  * Store and maintain authentication state (access token, current user profile) via React Context.
  * Present interactive assessment player with client-side timers and validation.
  * Provide the AI assistant drawer/widget with real-time prompt suggestions, history, and markdown rendering.
* **Boundary Rules**:
  * Zero direct calls to external AI APIs or third-party databases.
  * Never store raw passwords or sensitive platform configuration in client code.
  * All mutations require API confirmation; no optimistic writes for graded assessments.

### 2.2 Backend Application Server (`/backend`)
* **Technology**: Node.js 22+, Express 4.x, TypeScript (strict mode), Prisma Client.
* **Responsibilities**:
  * Expose versioned REST endpoints (`/api/v1/auth`, `/api/v1/courses`, `/api/v1/quizzes`, `/api/v1/progress`, `/api/v1/ai`, `/api/v1/admin`).
  * Enforce input contract validation on all requests using Zod schemas.
  * Secure endpoints via JWT verification and role authorization middleware (`verifyToken`, `requireRole('ADMIN' | 'INSTRUCTOR')`).
  * Execute database queries and multi-step mutations within Prisma transactions.
  * Mediate all AI operations: validate prompt parameters, assemble course context, issue OpenAI API requests, parse and validate AI responses, and log turns to `AI_Chat_History`.
* **Boundary Rules**:
  * Stateless request handling (JWT tokens contain user claims; no in-memory session pinning).
  * Standardized HTTP status codes and structured JSON response bodies.

### 2.3 Data Persistence Layer (`/prisma`)
* **Technology**: PostgreSQL (supported by Prisma schema and migrations). For environments lacking a live PostgreSQL instance, an SQLite fallback configuration is maintained to permit local unit testing and development.
* **Responsibilities**:
  * Store and enforce relational integrity across Users, Courses, Modules, Lessons, Materials, Quizzes, Questions, Attempts, Progress, and AI Chat records.
  * Enforce unique constraints (`email`, `slug`, `composite user_course enrollments`, `composite user_lesson progress`).
  * Index frequently queried columns (`role`, `category`, `courseId`, `userId`, `moduleId`).

---

## 3. End-to-End Request & Data Flow

### 3.1 Authentication & Authorization Flow
```mermaid
sequenceDiagram
    autonumber
    actor User as User (Client)
    participant UI as React SPA
    participant API as Express API
    participant Auth as Auth Middleware
    participant DB as Prisma / PostgreSQL

    User->>UI: Submits Login Credentials (email, password)
    UI->>API: POST /api/v1/auth/login { email, password }
    API->>DB: Query User by unique email
    DB-->>API: User record with passwordHash
    API->>API: Verify password using bcryptjs.compare()
    alt Invalid Credentials
        API-->>UI: 401 Unauthorized { error: "Invalid email or password" }
    else Valid Credentials
        API->>API: Generate signed JWT (userId, role, email; 24h expiry)
        API-->>UI: 200 OK { token, user: { id, name, email, role } }
        UI->>UI: Store token & redirect to role dashboard
    end
```

### 3.2 Course Progress & Quiz Evaluation Flow
```mermaid
sequenceDiagram
    autonumber
    actor Student
    participant UI as Quiz Player
    participant API as Quiz Controller & Service
    participant DB as Prisma / Database

    Student->>UI: Submits Answers for Quiz Attempt
    UI->>API: POST /api/v1/quizzes/:id/submit { answers: [{ questionId, selectedOptionId }] } (Bearer Token)
    API->>API: Authenticate user & validate schema
    API->>DB: Fetch Quiz with ground-truth Questions & correct options
    API->>API: Calculate score, percentage, and pass/fail status
    API->>DB: Transaction: Create Assessment / QuizAttempt record + Update Course Progress
    DB-->>API: Persisted Attempt Details
    API-->>UI: 200 OK { score, maxScore, percentage, isPassed, feedback }
    UI->>Student: Display immediate results & explanations
```

---

## 4. AI Integration Architecture

The AI module implements a course-aware retrieval-augmented academic support mechanism. All AI capabilities are governed by server-side validation and prompt guardrails.

```mermaid
flowchart TD
    subgraph Client ["Client Interface"]
        QueryInput["Student Query / Action Request\n(Question, Summarize, Explain, Quiz Gen)"]
    end

    subgraph BackendAI ["Backend AI Service (/api/v1/ai)"]
        RateCheck{"Rate Limit OK?"}
        ContextExtractor["Context Extractor\nFetch Lesson & Course Content from DB"]
        PromptAssembler["System Prompt & Guardrail Assembler"]
        OpenAIClient["OpenAI API Client (GPT-4o-mini)"]
        ResponseValidator["Response Sanitizer & Zod Parser"]
        HistoryLogger["Audit & History Persister (AI_Chat_History)"]
    end

    subgraph Database ["Prisma Database"]
        CourseContext[("Course & Lesson Materials")]
        ChatLog[("AI_Chat_History Table")]
    end

    QueryInput --> RateCheck
    RateCheck -->|Within Limits| ContextExtractor
    RateCheck -->|Exceeded| Error429["Return 429 Too Many Requests"]
    ContextExtractor --> CourseContext
    CourseContext --> ContextExtractor
    ContextExtractor --> PromptAssembler
    PromptAssembler --> OpenAIClient
    OpenAIClient --> ResponseValidator
    ResponseValidator --> HistoryLogger
    HistoryLogger --> ChatLog
    ResponseValidator --> ReturnResponse["Return Structured AI Response to Client"]
```

### 4.1 Four Core AI Capabilities
1. **Academic Q&A**: Resolves student questions regarding syllabus topics.
   * *Context*: Current lesson content and course outline are injected into the prompt.
   * *Guardrail*: System prompt instructs model: "Answer strictly based on educational concepts. If the question asks for solutions to an active quiz or exam, refuse with an educational prompt."
2. **Concept Explanations**: Breaks down complex employability and technical concepts.
   * *Output*: Definition, real-world workplace scenario, and 3-5 bulleted key takeaways.
3. **Course & Lesson Summarization**: Provides structured summaries.
   * *Output*: High-level synopsis, core learning objectives, and review checklist.
4. **Practice Quiz Generation**: Creates on-the-fly practice questions to test understanding before real assessments.
   * *Output*: Validated JSON array of `{ question, options: string[], correctIndex: number, explanation: string }`.

---

## 5. Security Architecture & Threat Boundaries

### 5.1 Perimeter Protection
* **CORS Policy**: Configured to accept requests only from designated frontend origin(s).
* **Security Headers**: Standardized HTTP security headers via `helmet`.
* **Rate Limiting**: Tiered rate limiters:
  * Authentication endpoints (`/api/v1/auth/*`): 10 requests per 15 minutes per IP (brute-force defense).
  * AI endpoints (`/api/v1/ai/*`): 20 requests per hour per user (API cost and resource protection).
  * General API endpoints: 100 requests per minute per IP.

### 5.2 Authentication & Secret Management
* **JWT Secret**: Cryptographically random secret stored in server `.env` only.
* **OpenAI API Key**: Injected at server startup via environment variables; never exposed to frontend code.
* **Password Security**: Passwords hashed with `bcryptjs` using a minimum salt rounds factor of 10. Passwords are stripped before returning any user record (`omit: { passwordHash: true }`).

### 5.3 Authorization Matrix
| Resource / Action | Student | Instructor | Administrator |
| :--- | :---: | :---: | :---: |
| Browse Course Catalogue | Read | Read | Read |
| Enroll in Course | Create (Self) | Create (Self) | Create (Any) |
| Access Lessons & Materials | Read (Enrolled) | Read (Assigned/All) | Read (All) |
| Author Courses / Modules | ❌ | Create/Update/Delete (Own) | Create/Update/Delete (All) |
| Upload Learning Materials | ❌ | Create/Update/Delete (Own) | Create/Update/Delete (All) |
| Create Quizzes & Questions | ❌ | Create/Update/Delete (Own) | Create/Update/Delete (All) |
| Submit Quiz Attempts | Create (Self) | ❌ | ❌ |
| View Cohort Gradebook | ❌ | Read (Assigned Courses) | Read (All) |
| Use AI Academic Assistant | Read/Create (Self) | Read/Create (Self) | Read/Create (Self) |
| User Account Administration | ❌ | ❌ | Create/Update/Delete |
| Manage Training Programmes | ❌ | ❌ | Create/Update/Delete |

---

## 6. Deployment & Container Architecture

For deployment consistency and reproducible environments, the system architecture supports Docker Compose deployment with three primary services:

1. **`db`**: PostgreSQL 16 Alpine container with persistent named volume `pgdata`.
2. **`backend`**: Node.js Alpine container running the compiled Express TypeScript server, executing Prisma migrations on container boot.
3. **`frontend`**: Nginx container serving production Vite build artifacts, reverse-proxying `/api` requests to the backend service.
