# External Dependencies & Safe Fallbacks Specification

**Document:** External Services & Resiliency Guide  
**Project:** Thakral Global Learning (TGL) LMS for Employability Skills Development  
**Auditor:** Automated Engineering Quality Verification Engine  
**Date:** October 2026  

---

## 1. Executive Summary

This document specifies all external systems, cloud services, and runtime infrastructure dependencies utilized by the TGL LMS. For each dependency, this guide documents:
- Service role and operational purpose
- Configuration parameters (environment variable names only; zero secrets)
- Behavior during network failure, service outage, or missing configuration
- Safe fallback implementations and testing strategies
- Distinctions between production mode and development/offline testing

---

## 2. External Dependency Catalog

### 2.1 PostgreSQL Relational Database

* **Service Purpose:** Primary data store for all 15 relational entities, relational integrity constraints, foreign key cascades, and transactional consistency.
* **Hosting Options:** Local Docker container (`postgres:16-alpine`), managed cloud database (AWS RDS, Google Cloud SQL, Supabase, Neon), or bare-metal PostgreSQL.
* **Configuration:**
  - `DATABASE_URL`: Connection string format `postgresql://USER:PASSWORD@HOST:PORT/DATABASE?schema=public`
* **Connection Pooling:** Prisma Client connection pool managed in `backend/src/lib/prisma.ts`.
* **Failure Modes & Fallbacks:**
  - **Connection Failure at Startup:** `checkDatabaseConnection()` logs a critical warning; health check endpoint `/api/v1/health` reports `{ database: { status: 'disconnected' } }` with HTTP 503 if strict health check is enabled.
  - **In-Flight Query Failure:** Handled by centralized error middleware (`errorHandler.ts`), emitting standardized error envelope `{ success: false, error: { code: 'DATABASE_ERROR', message: '...' } }`.
  - **Local Development / Offline Fallback:** Fully containerized PostgreSQL service provided via `docker-compose.yml` and `docker-compose.dev.yml` with health-checked readiness.
* **Testing Strategy:**
  - `tests/database.test.ts` provisions a temporary schema or uses mocked prisma instances during unit testing.

---

### 2.2 OpenAI Chat Completions API (AI Academic Assistant)

* **Service Purpose:** Powers the four required AI academic functions (FR-05):
  1. Context-grounded Academic Q&A (`POST /api/v1/ai/chat` & `POST /api/v1/ai/qa`)
  2. Pedagogical Concept Explanations (`POST /api/v1/ai/explain`)
  3. Course Learning Material Summarization (`POST /api/v1/ai/summarize`)
  4. Formative Practice Question Generation (`POST /api/v1/ai/generate-quiz`)
* **Configuration:**
  - `OPENAI_API_KEY`: API authentication bearer token.
  - `OPENAI_MODEL`: LLM identifier (default: `gpt-4o-mini`).
* **Operational Failure Modes & Resiliency:**
  - **Missing / Placeholder API Key:** If `OPENAI_API_KEY` is undefined, empty, or set to `'placeholder-key'`, `aiService.ts` automatically diverts requests to an internal pedagogical fallback generator (`generatePedagogicalFallback`). This produces structured, academically valid responses grounded in the prompt context without making external HTTP requests.
  - **Rate Limiting (HTTP 429):** If OpenAI triggers rate limits, `aiService.ts` logs a warning and gracefully serves a pedagogical fallback response instead of failing the request.
  - **Network Timeout (15-second AbortController):** Requests to OpenAI are bounded by a 15-second timeout via `globalThis.AbortController`. If the upstream API hangs, the request aborts safely and serves the fallback response.
  - **Academic Integrity Guardrail (FR-05.5):** Pattern matching evaluates prompts locally *before* calling OpenAI. Any prompt attempting to cheat on exams or extract direct quiz answer keys is intercepted and rejected locally with an academic integrity notice.
* **Administrative Visibility:**
  - The administrator system health endpoint (`GET /api/v1/admin/system/status`) reports `aiService: { status: 'operational' | 'unconfigured', isApiKeyConfigured: boolean }`, never exposing key bytes.

---

### 2.3 Physical File Storage (Learning Materials & Syllabi)

* **Service Purpose:** Stores uploaded lecture materials, syllabi, PDF notes, slide decks, and multimedia content (FR-03.2).
* **Configuration:**
  - Default directory: `./uploads` (or mounted Docker volume `/app/uploads`).
* **Operational Boundaries:**
  - Maximum upload size: 25 MB (`MAX_FILE_SIZE = 25 * 1024 * 1024`).
  - Prohibited extensions blacklist: Executables, scripts, and server-side runtimes (`.exe`, `.dll`, `.bat`, `.cmd`, `.sh`, `.php`, `.py`, `.js`, etc.).
  - MIME type whitelist: PDF, DOC, DOCX, PPT, PPTX, XLS, XLSX, TXT, MD, CSV, MP4, MP3, PNG, JPG, WEBP, ZIP.
* **Persistence Requirements:**
  - Uploaded files must persist across server reloads and container restarts.
  - File metadata (original name, MIME type, size, uploader ID, course ID, creation timestamp) is persisted in disk-backed sidecar files (`.meta.json`) alongside binary assets.
* **Failure Modes & Fallbacks:**
  - Missing physical file: Emits `404 Not Found` with `ApiError.notFound('Requested file not found')`.
  - Unauthorized download: Files associated with a course require active enrollment or instructor/admin privileges.

---

### 2.4 Node.js & Package Management Runtime

* **Runtime:** Node.js `>= 18.0.0` LTS (Verified on Node.js v22).
* **Package Manager:** npm `>= 9.0.0` with workspace support.
* **TypeScript Compilation:** Strict type checking across both backend and frontend workspaces (`target: ES2022`).
* **Frontend Bundler:** Vite 6 with React plugin and Tailwind CSS post-processing.

---

## 3. Explicitly Out-of-Scope External Services

Per project guidelines and approved architecture, the following services are deliberately excluded from this LMS:

| Excluded System | Rationale | Internal Implementation Alternative |
| :--- | :--- | :--- |
| **Real-Time WebSockets / Chat** | Out of project scope | Asynchronous, turn-based AI study chat (`AIConversation` / `AIMessage`). |
| **External Email Delivery (SMTP/SES)** | Avoid external email dependency | In-app universal notification center (`Notification` model with unread badges). |
| **Payment Gateways (Stripe/PayPal)** | Training programmes are institutionally sponsored (ESDP, Corporate, Government) | Role-governed direct enrollment workflow (`enrollInCourse`). |
| **Digital Certificate Issuers** | Out of initial scope | Course completion telemetry and automated gradebook reports. |
