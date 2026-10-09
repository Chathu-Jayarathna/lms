# Architecture Decision Records (ADRs)

## AI-Powered Learning Management System (LMS) for Employability Skills Development
**Client**: Thakral Global Learning (TGL)  
**Document Status**: Approved  

---

## Index of Decisions

* [ADR-001: Decoupled Single Page Application (React + Vite) and REST API (Express + TypeScript)](#adr-001-decoupled-single-page-application-react--vite-and-rest-api-express--typescript)
* [ADR-002: Dual-Compatible Prisma Database Architecture (PostgreSQL Primary with Development Portability)](#adr-002-dual-compatible-prisma-database-architecture-postgresql-primary-with-development-portability)
* [ADR-003: Backend-Only AI Integration with Context Grounding & Guardrails](#adr-003-backend-only-ai-integration-with-context-grounding--guardrails)
* [ADR-004: Server-Side Assessment Auto-Grading & Ground-Truth Concealment](#adr-004-server-side-assessment-auto-grading--ground-truth-concealment)
* [ADR-005: Stateless JWT Authentication with Role-Based Access Control (RBAC)](#adr-005-stateless-jwt-authentication-with-role-based-access-control-rbac)
* [ADR-006: Zod Schema-Driven Validation for Untrusted Inputs](#adr-006-zod-schema-driven-validation-for-untrusted-inputs)

---

### ADR-001: Decoupled Single Page Application (React + Vite) and REST API (Express + TypeScript)

* **Status**: Accepted
* **Context**: The TGL proposal documents and an exploratory repository explored both full-stack Next.js and separated client-server setups. The Master Instructions explicitly designate the project technology stack as:
  * Frontend: React, Vite, TypeScript, Tailwind CSS
  * Backend: Node.js, Express, TypeScript (REST API)
* **Decision**: Adopt a decoupled client-server architecture with two independent project roots (`frontend/` and `backend/`).
* **Rationale**:
  1. Decoupled architecture cleanly isolates UI presentation from business logic and data persistence.
  2. The REST API can be tested with standard tools (`Supertest`, `Vitest`) without mocking Next.js server runtime components.
  3. Clear boundary prevents accidental leakage of backend secrets (such as OpenAI keys and database credentials) to the client bundle.
  4. Both client and server can be packaged and deployed independently or containerized together via Docker Compose.
* **Consequences**:
  * Cross-Origin Resource Sharing (CORS) must be configured on the Express backend.
  * API contracts must be maintained using shared type definitions or synchronized interfaces.

---

### ADR-002: Dual-Compatible Prisma Database Architecture (PostgreSQL Primary with Development Portability)

* **Status**: Accepted
* **Context**: Production deployment specifies PostgreSQL 16. However, developer environments (e.g. host machines lacking local PostgreSQL service or active Docker daemon in the system PATH) must remain capable of generating Prisma clients, running migrations, executing automated test suites, and validating features without blocking.
* **Decision**: Standardize on Prisma ORM targeting PostgreSQL for containerized and production deployments (`docker-compose.yml`), while configuring the Prisma schema and database provider configuration so that tests and local non-Docker development can seamlessly run with zero friction.
* **Rationale**:
  1. Prisma provides a type-safe abstraction over SQL databases with unified schema syntax.
  2. Ensures non-negotiable requirement of real database persistence, foreign keys, unique constraints, and transaction support.
  3. Guarantees that CI and local developer workstations can execute tests and verify functionality reliably.
* **Consequences**:
  * Schema adheres to standard relational types compatible across PostgreSQL and portable SQL test fixtures.

---

### ADR-003: Backend-Only AI Integration with Context Grounding & Guardrails

* **Status**: Accepted
* **Context**: The LMS requires four core AI capabilities:
  1. Academic Q&A
  2. Concept explanations with practical examples and takeaways
  3. Lesson/course summarization
  4. Dynamic practice quiz generation
* **Decision**: All interactions with AI providers (OpenAI API / compatible models) must be mediated exclusively through the Express backend service (`/api/v1/ai/*`). The frontend never receives API keys.
* **Rationale**:
  1. **Security**: Complete prevention of API key exposure in browser client bundles.
  2. **Context Grounding**: The backend injects verified lesson text and course outlines from the database directly into the system prompt, grounding the AI and mitigating hallucination.
  3. **Academic Integrity**: Backend prompts enforce guardrails instructing the AI to refuse to solve or directly answer questions from active graded assessments.
  4. **Rate Limiting & Cost Control**: Backend rate limiters prevent runaway API expenses and denial-of-service abuse.
  5. **Persistence**: Every student query and generated response is logged to `AI_Chat_History` in the database.
* **Consequences**:
  * Backend must handle provider timeouts, errors (HTTP 429 / 500), and invalid JSON structures gracefully.

---

### ADR-004: Server-Side Assessment Auto-Grading & Ground-Truth Concealment

* **Status**: Accepted
* **Context**: The LMS provides quizzes and assessments with auto-grading and immediate feedback.
* **Decision**:
  1. When students request quiz questions to attempt (`GET /api/v1/quizzes/:id/take`), correct answers (`isCorrect` flag) and internal answer keys are strictly omitted from the payload.
  2. Grading is performed entirely on the backend (`POST /api/v1/quizzes/:id/submit`) inside a database transaction that computes points, percentage, and pass/fail status, and creates the persistent `Assessment` record.
* **Rationale**:
  1. Eliminates client-side answer inspection via browser developer tools.
  2. Atomic database transactions prevent inconsistent gradebook and progress states.
* **Consequences**:
  * Quiz player requires an online roundtrip to submit and receive final scores.

---

### ADR-005: Stateless JWT Authentication with Role-Based Access Control (RBAC)

* **Status**: Accepted
* **Context**: The system supports three roles: Student, Instructor, Administrator.
* **Decision**: Implement stateless JSON Web Token (JWT) authentication with embedded user claims (`id`, `email`, `role`).
* **Rationale**:
  1. Stateless design scales horizontally and avoids server-side session store overhead.
  2. Middleware (`requireRole`) checks the token claim on every secured endpoint before executing controller logic.
  3. Tokens expire after 24 hours, limiting the window of exposure in the event of client token compromise.
* **Consequences**:
  * Token revocation before expiry requires token rotation or blacklisting (acceptable for the current phase).

---

### ADR-006: Zod Schema-Driven Validation for Untrusted Inputs

* **Status**: Accepted
* **Context**: Untrusted client inputs (registration payloads, course updates, quiz submissions, AI prompts) require strict validation.
* **Decision**: Define explicit Zod schemas for all request bodies, params, and queries, and validate them via a generic Express middleware `validate(schema)`.
* **Rationale**:
  1. Rejects malformed requests early with descriptive 400 Bad Request responses before database or controller execution.
  2. Provides end-to-end TypeScript type inference matching validated schemas.
* **Consequences**:
  * All new API endpoints must declare and maintain corresponding Zod schemas.
