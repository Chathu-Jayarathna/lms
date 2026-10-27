# Baseline System Audit & Operational State

**Document:** Baseline Operational Specification  
**Project:** Thakral Global Learning (TGL) LMS for Employability Skills Development  
**Auditor:** Automated Engineering Quality Verification Engine  
**Date:** October 2026  
**Repository Branch:** `main`  

---

## 1. Executive Summary

This document establishes the verified baseline of the existing TGL Learning Management System (LMS) codebase prior to production remediation. The application has completed its initial Phase 16 development and quality review cycles. All core features (Authentication, Course Management, Curriculum Delivery, Quizzes & Auto-Grading, AI Academic Assistant, Analytics Dashboards, and Notifications) are implemented and functional.

This baseline captures the verified runtime commands, test metrics, dependencies, environment configuration, database topology, and known constraints.

---

## 2. Monorepo Architecture & Workspace Layout

The application is structured as an npm workspaces monorepo:

```
Final LMS/
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma         # 15 normalized PostgreSQL models
│   │   └── migrations/           # Database schema migrations
│   ├── src/
│   │   ├── config/               # Environment variable validation (Zod)
│   │   ├── controllers/          # Express route controllers
│   │   ├── lib/                  # Prisma client singleton & connection pools
│   │   ├── middlewares/          # Auth, role check, validation, rate limiting
│   │   ├── routes/               # API route definitions
│   │   ├── scripts/              # Seeders and admin provisioning scripts
│   │   ├── services/             # Business logic (AI, tokens, passwords, grading)
│   │   ├── utils/                # Standardized response envelopes & logger
│   │   └── validations/          # Zod request payload schemas
│   └── tests/                    # Vitest unit and integration test suites
├── frontend/
│   ├── src/
│   │   ├── components/           # UI components, cards, tables, layout wrappers
│   │   ├── context/              # AuthContext and state management
│   │   ├── pages/                # Role-specific workspaces (student, instructor, admin)
│   │   ├── services/             # Axios/fetch API client with token interceptors
│   │   └── types/                # TypeScript domain models and API contracts
│   └── vite.config.ts            # Vite bundler configuration
├── database/                     # Backup and restore shell scripts
├── docs/                         # Specifications, audits, and architectural guides
├── docker-compose.yml            # Multi-container production deployment
└── package.json                  # Root monorepo workspace configuration
```

---

## 3. Verified Verification Commands & Quality Baseline

Every quality gate command was executed against the repository. The exact verified outcomes are recorded below:

| Quality Gate | Exact Command | Execution Result | Status |
| :--- | :--- | :--- | :---: |
| **Backend Static Typecheck** | `npm run typecheck --workspace=backend` (`tsc --noEmit`) | 0 type errors | **PASS** |
| **Frontend Static Typecheck** | `npm run typecheck --workspace=frontend` (`tsc --noEmit`) | 0 type errors | **PASS** |
| **Backend Code Style & Lint** | `npm run lint --workspace=backend` (`eslint src`) | 0 errors, 0 warnings | **PASS** |
| **Frontend Code Style & Lint** | `npm run lint --workspace=frontend` (`eslint src`) | 0 errors, 0 warnings | **PASS** |
| **Backend Production Build** | `npm run build --workspace=backend` (`tsc`) | Clean compilation to `backend/dist/` | **PASS** |
| **Frontend Production Build** | `npm run build --workspace=frontend` (`tsc && vite build`) | 1663 modules bundled in 3.48s to `frontend/dist/` | **PASS** |
| **Full Backend Test Suites** | `npm run test:backend` (`vitest run`) | 10 passed test suites (199 passed, 1 skipped) | **PASS** |
| **Full Frontend Test Suites** | `npm run test:frontend` (`vitest run`) | 4 passed test suites (38 passed) | **PASS** |

### Detailed Test Execution Breakdown

#### Backend Test Suites (Vitest v3.2.7)
1. `tests/quiz.test.ts`: 31 passed (333ms) — Quiz authoring, time limits, auto-grading calculations.
2. `tests/course.test.ts`: 70 passed (882ms) — Programme CRUD, course filters, module/lesson ordering, file uploads.
3. `tests/auth.test.ts`: 18 passed (978ms) — Registration, JWT login, cookie issuance, role checks, password changes.
4. `tests/e2e.test.ts`: 10 passed (1461ms) — 10 multi-step critical end-to-end workflows.
5. `tests/admin.test.ts`: 14 passed (209ms) — User directory, role assignment, account status, administrative reports.
6. `tests/progress.test.ts`: 15 passed (199ms) — Lesson completion, course progress %, at-risk student detection.
7. `tests/notifications.test.ts`: 12 passed (164ms) — In-app notification center, unread counters, mark-as-read.
8. `tests/ai.test.ts`: 19 passed, 1 skipped (2659ms) — Academic Q&A, concept explanation, summarization, practice quiz generation, academic integrity guardrail. (1 skipped test requires live external OpenAI API connection).
9. `tests/health.test.ts`: 2 passed (4198ms) — Health check endpoint, database ping, uptime telemetry.
10. `tests/database.test.ts`: 9 passed (17104ms) — 15 normalized tables, foreign keys, cascades, unique constraints, bcrypt hashing.

**Total Backend Tests:** 199 passed, 1 skipped (200 total).

#### Frontend Test Suites (Vitest v3.2.7)
1. `src/App.test.tsx`: 8 passed (1461ms) — Foundation layouts, brand header, navigation routing, auth redirection.
2. `src/pages/admin/AdminPages.test.tsx`: 8 passed (1761ms) — Admin portal, user directory, status updates, institutional reports.
3. `src/pages/student/StudentPages.test.tsx`: 11 passed (2366ms) — Catalogue search, course enrollment, lesson player, quiz interface.
4. `src/pages/instructor/InstructorPages.test.tsx`: 11 passed (2647ms) — Course portfolio, curriculum manager, question bank, AI question review.

**Total Frontend Tests:** 38 passed (38 total).

---

## 4. Environment Variables Configuration

The application validates all required environment variables at runtime using Zod schemas (`backend/src/config/env.ts`). In accordance with non-negotiable security requirements, only variable names and requirements are documented here; zero secret values are exposed:

| Variable Name | Required | Default Value | Description / Constraints |
| :--- | :---: | :---: | :--- |
| `PORT` | Optional | `5000` | Port for Express API server (1-65535). |
| `NODE_ENV` | Optional | `development` | Environment mode (`development`, `production`, `test`). |
| `CORS_ORIGIN` | Required | `http://localhost:5173` | Allowed frontend origin. In production with credentials, must NOT be `*`. |
| `DATABASE_URL` | Required | — | PostgreSQL connection string (`postgresql://user:pass@host:5432/dbname`). |
| `JWT_SECRET` | Required | — | Secret for signing auth tokens. Enforced $\ge 32$ characters in production; placeholder strings blocked. |
| `JWT_EXPIRES_IN` | Optional | `24h` | Token lifetime (e.g., `24h`, `7d`). |
| `OPENAI_API_KEY` | Optional | `placeholder-key` | OpenAI API key. When unconfigured or placeholder, system activates safe offline pedagogical generator. |
| `OPENAI_MODEL` | Optional | `gpt-4o-mini` | LLM model target for academic assistant. |

---

## 5. Database Topology (15 Normalized Prisma Models)

The data layer uses PostgreSQL 16 managed via Prisma ORM (`backend/prisma/schema.prisma`):

1. `User`: Identifiers, name, email (unique), passwordHash, role (`STUDENT`, `INSTRUCTOR`, `ADMIN`), accountStatus (`ACTIVE`, `SUSPENDED`, `INACTIVE`).
2. `Programme`: Employability streams (`ESDP`, `CORPORATE`, `GOVERNMENT`, `PROFESSIONAL`), status, timestamps.
3. `Course`: Course metadata, syllabus, instructor relationship, programme association, publication status (`DRAFT`, `PUBLISHED`, `ARCHIVED`).
4. `Enrollment`: Composite unique `(userId, courseId)`, status (`ACTIVE`, `COMPLETED`, `DROPPED`), enrolledAt, completedAt.
5. `Module`: Ordered course modules with unique composite `(courseId, ordering)`.
6. `Lesson`: Ordered learning materials with unique composite `(moduleId, ordering)`, contentType (`VIDEO`, `DOCUMENT`, `ARTICLE`, `LINK`), contentRef.
7. `LessonProgress`: Composite unique `(userId, lessonId)`, completion boolean, completedAt.
8. `Quiz`: Formative/summative assessments linked to course, passingPercentage, timeLimitMinutes, maxAttempts.
9. `Question`: Ordered assessment items with options, correct answer keys, marks, and pedagogical explanations.
10. `QuizAttempt`: Attempt records with score, percentage, passed boolean, status (`IN_PROGRESS`, `SUBMITTED`, `EVALUATED`, `TIMED_OUT`).
11. `QuizAnswer`: Learner answers linked to question and attempt, evaluated marks awarded.
12. `AIConversation`: Student conversational sessions scoped by userId and optional course context.
13. `AIMessage`: AI conversation turn with role (`USER`, `ASSISTANT`, `SYSTEM`) and prompt context.
14. `Notification`: In-app alerts with recipientId, type (`SYSTEM`, `COURSE`, `QUIZ`, `ANNOUNCEMENT`), read state.
15. `AuditLog`: Security-sensitive action telemetry (actorId, action, entity, metadata, IP, timestamp).

---

## 6. Known Constraints and Starting Defect Inventory

The following items represent areas requiring remediation identified during the baseline audit:

1. **Storage Service Metadata Volatility (High Priority)**: `LocalStorageService` maintains its `fileRegistry` exclusively in an in-memory `Map`. Server restarts or container recycles wipe this map, causing `getFile` to return 404 for existing disk files.
2. **Suspended Account Enrollment**: `enrollInCourse` validates user existence but does not check `user.accountStatus !== ACTIVE` when an administrator enrolls a user.
3. **Controller Catch Block Comments**: Catch blocks in `analyticsController`, `courseController`, `dashboardController`, and `enrollmentController` carry comments labeled `// Mock fallback` when executing fallback `prisma.lessonProgress.count` queries.
4. **React Act Warning**: `App.test.tsx` emits a non-fatal warning during test execution regarding state update wrapping in `act(...)`.
5. **AI Live Connection**: AI integration relies on a pedagogical fallback generator when `OPENAI_API_KEY` is not provided, which must be clearly distinguishable from live API responses.
