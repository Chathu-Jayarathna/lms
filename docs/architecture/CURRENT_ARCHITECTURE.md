# Current Architecture Audit — TGL AI-Powered LMS

**Audit Scope:** Direct inspection of `d:\Final LMS\frontend`, `d:\Final LMS\backend`, `d:\Final LMS\scripts`, and deployment manifests (`docker-compose.yml`, `backend/Dockerfile`, `frontend/Dockerfile`, `frontend/nginx.conf`).  
**Note:** Outdated baseline docs (`docs/ARCHITECTURE.md`) still describe SQLite fallback and OpenAI as the primary AI provider; this document reflects the **actual code running today**.

---

## 1. Technology Stack (Verified from Source)

| Layer | Technology & Version (`package.json`) | Actual Implementation Notes |
| :--- | :--- | :--- |
| **Frontend SPA** | React `19.2.0`, TypeScript `~5.7.2`, Vite `^6.2.0`, React Router `^7.1.5`, Tailwind CSS `^3.4.17`, `lucide-react` | `frontend/src/` has 33 page components (`admin/`, `instructor/`, `student/`, public), React Context auth (`AuthContext`), fetch API wrapper (`frontend/src/services/api.ts`). |
| **Backend API** | Node.js `v24+` (Docker uses `node:20-alpine`), Express `^4.21.2`, TypeScript `^5.7.2`, Zod `^3.24.2` | Stateless-style REST API mounted twice (`/api/*` legacy alias + `/api/v1/*` canonical prefix) in `backend/src/app.ts:154-194`. |
| **Database & ORM** | Prisma `^6.5.0` (`@prisma/client`), PostgreSQL 16 (prod/Docker), Embedded PGlite (`@electric-sql/pglite`, `pglite-server`) in dev | `backend/src/server.ts` auto-starts persistent file-backed PGlite (`backend/dev-db/`) on port `5432` when `NODE_ENV !== 'production'` and seeds baseline data. |
| **AI Inference** | Local Ollama REST API (`http://127.0.0.1:11434`, `qwen2.5:7b` default, `qwen2.5:3b` fallback); optional lazy `openai` `^7.47.0` SDK | `backend/src/services/aiService.ts`: defaults `AI_PROVIDER=ollama`, limits local concurrency to `2`, 120s timeout, academic integrity regex filter, zero OpenAI calls unless explicitly configured. |
| **File Storage** | `multer` (`memoryStorage`, 25 MB cap) + local filesystem `backend/uploads` (`storageService.ts`) | UUID binary + `.meta.json` sidecar + in-memory `fileRegistry` `Map`. Supports HTTP `Range` (`206 Partial Content`) and HMAC-signed short-lived download tokens. |
| **Security & Edge** | `helmet`, `cors`, `express-rate-limit` (in-memory), `bcryptjs`, `jsonwebtoken`, `cookie-parser` | `frontend/dist` is also served directly by Express in single-origin local production (`app.ts:207-227`). |
| **Testing & Tooling** | Vitest `^3.2.4` / `^3.2.0`, Supertest `^7.0.0`, `@testing-library/react`, ESLint `9.x`, Chromium E2E | Root `package.json` orchestrates workspaces; Windows operational scripts live in `scripts/windows/`. |

---

## 2. Runtime Topology Diagram

```mermaid
flowchart TB
    User["User Browser (Student / Instructor / Admin)"]
    Cloudflare["Optional Zero-Cost Cloudflare Tunnel (HTTPS Edge)"]

    subgraph SingleOriginHost ["Local Windows Host or Docker Runtime (:5000 / :80)"]
        Express["Express 4 Backend (backend/src/app.ts)\n+ Serves frontend/dist Static SPA"]
        Middleware["helmet + CORS + rateLimiter (in-memory)\n+ JWT Cookie / Bearer Auth + RBAC"]
        Controllers["15 Route Groups -> Controllers -> Services"]
        Uploads[("Local Disk Storage\nbackend/uploads/ (.bin + .meta.json)")]
    end

    subgraph DataAndAI ["Local Data & Inference Services"]
        PGlite[("PGlite (Dev: backend/dev-db)\nor PostgreSQL 16 (Prod: :5432)")]
        Ollama["Local Ollama Server\n127.0.0.1:11434\n(qwen2.5:7b / qwen2.5:3b)"]
        OpenAI["Optional OpenAI SDK\n(Inert unless AI_PROVIDER=openai)"]
    end

    User -->|HTTP / HTTPS| Cloudflare --> Express
    User -->|Direct Localhost| Express
    Express --> Middleware --> Controllers
    Controllers --> Uploads
    Controllers -->|Prisma Client| PGlite
    Controllers -->|fetch /api/chat (concurrency<=2, 120s)| Ollama
    Controllers -.->|Optional Disabled Default| OpenAI
```

---

## 3. Codebase Inventory Summary

### 3.1 Backend Architecture (`backend/src/`)
- **Entry & App Setup:** `server.ts` (HTTP server timeouts `135s`/`65s`, embedded PGlite bootstrap), `app.ts` (`trust proxy`, correlation IDs, Helmet/CORS, dual `/api` & `/api/v1` routing, `/health` & `/health/ready`, SPA static fallback), `config/env.ts` (Zod env validation).
- **Middlewares (`middlewares/`):**
  - `auth.ts`: `authenticateUser`, `optionalAuthenticateUser` (reads Bearer header or `access_token` cookie, checks `revokedTokens` set, verifies JWT, queries DB for active status).
  - `requireRole.ts`: `requireRole(...roles)`.
  - `validate.ts`: Zod request body/query/params validator.
  - `rateLimiter.ts`: `authRateLimiter`, `aiRateLimiter`, `uploadRateLimiter`, `passwordChangeRateLimiter` (disabled when `NODE_ENV === 'test'`).
  - `errorHandler.ts`: Unified `ApiError` & Prisma error mapping (`P2002`, `P2025`, `P2003`, `MulterError`).
- **Route Modules (15 in `routes/`):** `authRoutes`, `adminRoutes`, `programmeRoutes`, `courseRoutes`, `moduleRoutes`, `lessonRoutes`, `quizRoutes`, `attemptRoutes`, `studentRoutes`, `instructorRoutes`, `progressRoutes`, `aiRoutes`, `notificationRoutes`, `uploadRoutes`, `webhookRoutes`.
- **Services (`services/`):** `aiService.ts`, `emailService.ts`, `externalResourceService.ts`, `notificationService.ts`, `passwordService.ts`, `storageService.ts`, `tokenService.ts`, `webhookService.ts`.

### 3.2 Frontend Architecture (`frontend/src/`)
- **Routing (`App.tsx`):**
  - Public: `/`, `/login`, `/register`, `/diagnostics`, `/unauthorized`, `*` (`NotFoundPage`).
  - Student (`DashboardLayout` -> `StudentLayout`): `/student/dashboard`, `/student/courses`, `/student/courses/:courseId`, `/student/my-courses`, `/student/learn/:courseId`, `/student/learn/:courseId/lessons/:lessonId`, `/student/quizzes/:quizId`, `/student/quizzes/:quizId/results/:attemptId`, `/student/quizzes/:quizId/history`, `/student/progress`, `/student/ai`, `/student/notifications`, `/student/profile`.
  - Instructor (`InstructorLayout`): `/instructor/dashboard`, `/instructor/courses`, `/instructor/courses/new`, `/instructor/courses/:courseId/edit`, `/instructor/courses/:courseId/curriculum`, `/instructor/courses/:courseId/students`, `/instructor/courses/:courseId/progress`, `/instructor/courses/:courseId/quizzes`, `/instructor/quizzes/new`, `/instructor/quizzes/:quizId/edit`, `/instructor/quizzes/:quizId/questions`, `/instructor/quizzes/:quizId/results`, `/instructor/gradebook`, `/instructor/progress`, `/instructor/assessments`, `/instructor/notifications`, `/instructor/profile`.
  - Admin (`AdminLayout`): `/admin/dashboard`, `/admin/programmes`, `/admin/courses`, `/admin/users`, `/admin/users/:userId`, `/admin/reports`, `/admin/system`, `/admin/notifications`, `/admin/profile`.
- **Client HTTP (`services/api.ts`):** Native `fetch`, automatic `?params` serialization, `credentials: 'include'`, plus `localStorage.getItem('tgl_lms_auth_token')` Bearer injection and JSON error normalization (`ApiClientError`).

---

## 4. Critical Architectural Weaknesses Observed

1. **Non-Persistent In-Memory Single-Process State:**  
   - `tokenService.ts:24`: `revokedTokens = new Set<string>()` resets on restart (logged-out JWTs work again until expiry).
   - `webhookService.ts:16`: `processedEvents = new Map()` resets on restart.
   - `rateLimiter.ts`: MemoryStore resets on restart and will not share state across multiple workers.
   - `storageService.ts`: `fileRegistry = new Map()` caches file metadata alongside `.meta.json` disk sidecars.
   - `emailService.ts`: `deliveryLog` and `sentTestEmails` are in-memory only; **live SMTP dispatch (`emailService.ts:194-206`) does not actually call any transport (`nodemailer` is not even installed or imported) — it logs success and returns `'ACCEPTED'`**.
2. **Duplicate / Divergent Analytics Calculations:**  
   - `dashboardController.ts:181-186` computes student `overallCompletionRate` by **unweighted averaging across courses** and sets `quizzesAttemptedCount = finishedAttempts.length` (including `TIMED_OUT`).
   - `analyticsController.ts:195-202` computes `overallCompletionRate` using **total completed lessons / total lessons available in active courses** (and queries `totalLessonsCompleted` without excluding `DROPPED` courses, creating ratio skew if a user completed lessons in a subsequently dropped course!) and filters only `EVALUATED` attempts.
3. **Weak Container / Production Deployment Parity (`docker-compose.yml` & `frontend/nginx.conf`):**  
   - `docker-compose.yml:46-47` still injects `OPENAI_API_KEY: ${OPENAI_API_KEY:-placeholder-key}` and `OPENAI_MODEL: gpt-4o-mini` instead of `AI_PROVIDER=ollama` / `OLLAMA_BASE_URL` / `OLLAMA_MODEL`.
   - `frontend/nginx.conf:42-44` hardcodes `proxy_read_timeout 60s;` while backend `server.ts` / `aiService.ts` uses `120s–135s` timeouts for local Qwen 7B inference, causing `504 Gateway Timeout` behind Nginx.
   - `docker-compose.yml` mounts no persistent volume for `backend/uploads` (uploaded materials vanish on container rebuild/recreate!).
4. **Raw Webhook Body Capture Missing (`app.ts` & `webhookController.ts:30`):**  
   - `webhookController.ts` looks for `(req as any).rawBody || JSON.stringify(req.body)`, but `app.ts` configures `express.json({ limit: '5mb' })` without a `verify` hook to save `req.rawBody`. Re-stringifying parsed JSON breaks exact HMAC signatures for external webhook callers with key-order or whitespace differences.
5. **String-Based Course Announcements (`courseController.ts` / `notificationController.ts`):**  
   - Announcements are stored in `Notification` with prefix `[Course Title] ...` rather than a `courseId` foreign key or dedicated `Announcement` table. Renaming a course breaks filtering in `getCourseAnnouncements`.
6. **Non-Normalized Assessment Config (`Question`, `QuizAnswer`, `AuditLog`):**  
   - `Question.answerConfig`, `QuizAnswer.submittedAnswer`, and `AuditLog.metadata` are `String` columns holding stringified JSON, preventing SQL indexing, relational option reporting, or schema-level integrity checks.
7. **Missing Course Content Extraction Pipeline for AI:**  
   - `aiController.ts:111-115` truncates `ARTICLE` lessons at `350` chars and passes only titles (`Lesson "..." (DOCUMENT)`) for uploaded PDFs/documents—so the AI Tutor cannot read uploaded course PDFs or DOCX files.
