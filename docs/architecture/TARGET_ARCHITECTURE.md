# Target Architecture — TGL AI-Powered LMS

**Design Principle:** Evolutionary upgrade on the existing stack (**React 19 + Vite SPA**, **Node.js + Express 4 REST API**, **Prisma 6 + PostgreSQL 16 / PGlite Dev**, **Local Ollama `qwen2.5:7b` / `qwen2.5:3b`**) — preserving existing tables, API contracts, and zero-cost self-hosted operation without cloud lock-in or paid APIs.

---

## 1. Architecture Evolution Status (Post-Phase 1 & Phase 2)

### Already Achieved in Phases 1 & 2
1. **Canonical Domain Services Extracted:**
   - [`progressService.ts`](file:///d:/Final%20LMS/backend/src/services/progressService.ts): Single canonical student progress & aggregate completion rate helper shared across `dashboardController.ts` and `analyticsController.ts` (excluding `DROPPED` enrollments uniformly).
   - [`quizEvaluationService.ts`](file:///d:/Final%20LMS/backend/src/services/quizEvaluationService.ts): Extracted question sanitization and pure objective grading engine supporting configurable per-quiz `passingPercentage`.
2. **Restart-Persistent Security Stores (Zero Extra Infra):**
   - `RevokedToken` table in PostgreSQL backs `tokenService.ts` + `auth.ts` so logged-out JWTs stay rejected across backend restarts.
   - `AuditLog` composite `(entityType, entityId)` index backs `webhookService.ts` replay deduplication across restarts without duplicating tables.
3. **Relational Integrity, Validation & Edge Readiness:**
   - Foreign keys enforced on `Notification.courseId` (`Course`), `Notification.senderId` (`User`), and `QuizAttempt.gradedById` (`User`).
   - `devDb.ts` automatically executes idempotent `prisma/migrations/*` sequentially without losing data in `backend/dev-db/`.
   - `app.ts` captures exact `req.rawBody` for HMAC webhooks and configures Helmet CSP frames for inline video embeds.
   - `docker-compose.yml` & `frontend/nginx.conf` aligned to zero-cost Ollama + persistent uploads + `180s` proxy timeouts.

---

## 2. Target Topology Diagram

```mermaid
flowchart TB
    User["User Browser (Student / Instructor / Admin)"]
    Cloudflare["Optional Zero-Cost Cloudflare Tunnel (HTTPS Edge -> App Only)"]

    subgraph AppServer ["Single-Origin App Server (Express 4 + Static React SPA)"]
        Gateway["Helmet + Strict CORS + RateLimit + Auth/RBAC + Zod validate() + rawBody"]
        DomainServices["Clean Domain Services\n• progressService [Implemented P2]\n• quizEvaluationService [Implemented P2]\n• notificationService + honest emailService [Implemented P1/P2]\n• Upcoming: Assignment/Rubric, Competency, Certificate, LessonChunk"]
    end

    subgraph PersistenceAndLocalAI ["Persistent Local Storage & AI (127.0.0.1 Only)"]
        DB[("PostgreSQL 16 (Docker/Prod) / Persistent PGlite (Windows Dev)\n• 15 Core Domain Tables + RevokedToken [Implemented P2]\n• Composite Indexes & FKs [Implemented P2]\n• Upcoming: FileAsset, Assignments, Competencies, Certificates")]
        Disk[("Local Disk Storage\nbackend/uploads/ + SHA-256 Backup Snapshots")]
        Ollama["Local Ollama API (127.0.0.1:11434)\nqwen2.5:7b / qwen2.5:3b (concurrency<=2, 120s timeout)"]
    end

    User -->|HTTPS / HTTP| Cloudflare --> Gateway
    User -->|Local Host| Gateway
    Gateway --> DomainServices
    DomainServices -->|Prisma Client| DB
    DomainServices --> Disk
    DomainServices -->|Bound Localhost Only| Ollama
```

---

## 3. Next Architectural Milestones (Awaiting Explicit User Approval)

| Future Target | Current Baseline | Planned Evolution |
| :--- | :--- | :--- |
| **Cookie-First + CSRF Session Model** | Dual `HttpOnly` cookie + `localStorage` JWT in `frontend/src/services/api.ts`; in-memory `rateLimiter.ts` | Eliminate `localStorage` JWT token storage for browser clients with double-submit CSRF header + DB/shared rate-limit option |
| **DB-Backed `FileAsset` Ownership** | `.meta.json` sidecars + `fileRegistry` Map in `storageService.ts` paired with controller `course.instructorId` checks | Add `FileAsset` Prisma table & migrate `.meta.json` sidecars for atomic relational upload governance |
| **Full-Document PDF/DOCX AI Grounding** | `aiController.ts` reads `350`-char `ARTICLE` excerpts and `DOCUMENT` titles | Local open-source text extraction (`pdf-parse`/`mammoth`) -> `LessonChunk` table + Ollama SSE streaming |
| **Practical Employability Engine** | Timed MCQ/TF/Short-Answer quizzes + static credential callout | `Assignment`, `Rubric`, `AssignmentSubmission`, `Competency` (`EMP-01..06`), `User` career profiles, and verified `Certificate` issuance |
| **Optional Zero-Cost SMTP Transport** | `emailService.ts` fails honestly (`FAILED`) when SMTP unimplemented | Install open-source `nodemailer` strictly triggered when operator supplies SMTP relay host/credentials |
