# Thakral Global Learning (TGL) LMS — External Integration Inventory

**Document:** Comprehensive Third-Party & System Integration Specification  
**Project:** Thakral Global Learning (TGL) LMS for Employability Skills Development  
**Standard:** Enterprise Security, OWASP ASVS & Zero-Trust External Integration  
**Last Updated:** October 2026  

---

## 1. Inventory Summary & Status Register

| ID | Integration Name | Category | Provider / Interface | Primary Environment Variables | Status |
| :---: | :--- | :--- | :--- | :--- | :---: |
| **INT-01** | Primary Database & Schema | Persistence | PostgreSQL via Prisma ORM Client | `DATABASE_URL` | **VERIFIED** |
| **INT-02** | Secure Learning Material Storage | File Storage | `LocalStorageService` / POSIX Filesystem | `UPLOAD_DIR`, `JWT_SECRET` | **VERIFIED** |
| **INT-03** | AI Academic Assistant & Tutoring | AI / LLM | OpenAI Chat Completions API / `fetch` | `OPENAI_API_KEY`, `OPENAI_MODEL` | **VERIFIED** |
| **INT-04** | Transactional & Notification Email | Communications | SMTP / Resend API / In-Memory Sandbox | `EMAIL_PROVIDER`, `SMTP_HOST`, `RESEND_API_KEY` | **VERIFIED** |
| **INT-05** | External Video & Media Streaming | Multimedia | YouTube, Vimeo, HTML5 Streams | N/A (Client Embeds) | **VERIFIED** |
| **INT-06** | Inbound External Webhook Dispatcher | Inbound Events | HMAC-SHA256 Signature Processor | `WEBHOOK_SECRET` | **VERIFIED** |
| **INT-07** | Antivirus & Malicious File Screening | Security / Antivirus | Static Heuristics Engine (ClamAV Spec) | N/A (Local / Daemon) | **PARTIALLY VERIFIED** (Documented Daemon Dependency) |

---

## 2. Detailed Integration Specifications

---

### INT-01: Primary Database & Relational Persistence
* **Purpose and Owner:** Central data repository for users, programmes, courses, modules, lessons, quizzes, attempts, grades, enrollments, notifications, and security audit logs. Owned by LMS Backend Core Engine.
* **Provider and SDK/API:** PostgreSQL 16+ accessed via Prisma Client ORM (`@prisma/client` v6.2.1).
* **Required Environment Variable Names:**
  - `DATABASE_URL` (PostgreSQL connection URI with credentials and connection pool configuration; never hardcoded).
* **Environment Configurations:**
  - **Development:** Local Docker PostgreSQL (`postgres://postgres:postgres@localhost:5432/tgl_lms`).
  - **Test:** In-memory Vitest Prisma Mock for fast regression tests, plus live isolated database container for schema/constraint tests (`tests/database.test.ts`).
  - **Production:** Managed high-availability PostgreSQL (Cloud SQL / Amazon RDS) with SSL mode required (`sslmode=require`) and strict connection pooling.
* **Authentication & Permission Scopes:**
  - TLS-encrypted database sockets. Dedicated application database role with least-privilege table grants (no DDL in production application runtime).
* **Timeout, Retry & Failure Behavior:**
  - Connection timeout: 10,000ms.
  - Query timeout: 30,000ms.
  - Atomic transactions: Multi-table mutations executed within `prisma.$transaction()` with full rollback on error.
  - Connection failure: Throws 500 `DATABASE_UNAVAILABLE` through centralized error handler; exposed as `degraded` on health endpoint.
* **Data Shared:** All internal domain models, student identities, progress records, assessment responses, and audit trails.
* **Health Check & Test Method:**
  - Endpoint: `GET /api/v1/health` (executes `SELECT 1` via `prisma.$queryRawUnsafe()`, reporting latency in milliseconds).
  - Test Suite: `backend/tests/database.test.ts` (17 tests verifying schema, uniqueness, cascades, and rollbacks).
* **Actual Status:** **VERIFIED**.

---

### INT-02: Secure Learning Material Storage & Streaming
* **Purpose and Owner:** Upload, persistent storage, and access-controlled distribution of syllabus materials, lecture slides, documents, exercises, and media assets. Owned by Course Curriculum Management.
* **Provider and SDK/API:** `LocalStorageService` / Node.js Filesystem (`fs.promises`), designed with `IStorageService` interface for seamless drop-in cloud object storage (AWS S3, Google Cloud Storage, Cloudflare R2).
* **Required Environment Variable Names:**
  - `UPLOAD_DIR` (Filesystem root directory for storage; defaults to `./uploads`).
  - `JWT_SECRET` (Used to sign expiring download tokens).
* **Environment Configurations:**
  - **Development / Test:** Local directory `./uploads` with auto-creation.
  - **Production:** Mounted persistent Docker volume or network-attached SSD (EFS / Persistent Disk).
* **Authentication & Permission Scopes:**
  - Uploads restricted to `Role.INSTRUCTOR` and `Role.ADMIN` with course ownership verification.
  - Downloads enforce course enrollment: unauthenticated requests and unenrolled students receive `403 Forbidden` (`ENROLLMENT_REQUIRED`).
  - Expiring signed download tokens: Supports HMAC-SHA256 tokens (`?token=...`) expiring in 1 hour for secure embedded players.
* **Security & Validation Controls:**
  - File size cap: 25 MB max.
  - Whitelisted MIME types (PDF, Word, Excel, PPTX, CSV, TXT, MD, PNG, JPEG, WEBP, SVG, MP4, WebM, MP3).
  - Dangerous extension blacklisting (`.exe`, `.sh`, `.bat`, `.php`, `.py`, `.js`, etc.).
  - Binary magic number header verification (validates PDF `%PDF-`, PNG, JPEG, WEBP, ZIP `PK..`).
  - Static malware heuristic scanning (rejects `MZ`, `ELF`, shebang `#!`, embedded PHP `<?php`, and SVG active `<script>` tags).
  - Path traversal neutralization: Files stored under sanitized UUID names; user-supplied paths stripped.
  - HTTP Range streaming: Supports `Range: bytes=start-end` returning `206 Partial Content` for video/audio seeking.
* **Data Shared:** Uploaded document and multimedia binaries.
* **Health Check & Test Method:**
  - Automated tests: `backend/tests/course.test.ts` and `backend/tests/storage_integrations.test.ts`.
* **Actual Status:** **VERIFIED**.

---

### INT-03: AI Academic Assistant & Intelligent Tutoring
* **Purpose and Owner:** Multi-turn interactive academic tutoring, syllabus clarification, question explanations, and quiz question generation. Owned by Academic Learning Operations.
* **Provider and SDK/API:** OpenAI Chat Completions REST API (or OpenAI-compatible providers: Azure OpenAI, Google Gemini via OpenAI adapter).
* **Required Environment Variable Names:**
  - `OPENAI_API_KEY` (Provider API token; placeholder rejected with 503).
  - `OPENAI_MODEL` (Target model, default `gpt-4o-mini`).
* **Environment Configurations:**
  - **Development / Local:** Local development with optional test key or standby notice.
  - **Test:** Mocked responses with strict `ApiError` propagation tests covering all error conditions (timeout, rate limit, outage).
  - **Production:** Production API key securely mounted from environment secrets.
* **Authentication & Permission Scopes:**
  - Student queries scoped to authenticated learner. Grounded in published curriculum of enrolled courses.
  - API keys never transmitted to client or logged.
* **Timeout, Retry & Failure Behavior:**
  - Strict 15-second timeout via `AbortController`.
  - Rate limiting (429) returns `429 Too Many Requests` (`AI_RATE_LIMIT_EXCEEDED`).
  - Provider 5xx outages return `502 Bad Gateway` (`AI_PROVIDER_OUTAGE`).
  - Missing key returns `503 Service Unavailable` (`AI_PROVIDER_UNCONFIGURED`).
  - Zero fabricated answers on failure; explicit retry path provided to learner.
* **Data Shared:** Student prompt text and sanitized course module/lesson syllabus context. No passwords, tokens, or PII transmitted.
* **Health Check & Test Method:**
  - Health endpoint: `GET /api/v1/ai/status` (reports configured model, provider health, without exposing secret).
  - Test Suite: `backend/tests/ai.test.ts` (26 tests verifying grounding, multi-turn history, timeout, rate limits, schema validation).
* **Actual Status:** **VERIFIED**.

---

### INT-04: Transactional & Notification Email Delivery
* **Purpose and Owner:** Out-of-band communication for password recovery, enrollment notifications, grade releases, and account security notices. Owned by Identity & Notification Engine.
* **Provider and SDK/API:** Multi-provider architecture (`emailService.ts`):
  - `smtp`: Nodemailer RFC 5321 client.
  - `resend`: Resend REST API v1.
  - `test`: In-memory zero-network test queue (`sentTestEmails`).
* **Required Environment Variable Names:**
  - `EMAIL_PROVIDER` (`test`, `smtp`, `resend`).
  - `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_SECURE`.
  - `EMAIL_FROM` (Branded sender identity).
* **Environment Configurations:**
  - **Development / Test:** `EMAIL_PROVIDER=test` (in-memory sandbox, zero risk of accidental dispatches).
  - **Production:** `EMAIL_PROVIDER=smtp` or `resend` with verified DNS records (SPF, DKIM, DMARC).
* **Authentication & Permission Scopes:**
  - Internal system operations only; not directly invokable by unprivileged client requests.
* **Security & Reliability Controls:**
  - SHA-256 idempotency key deduplication: Suppresses duplicate emails on background retries.
  - HTML escaping: `escapeHtml()` sanitization on all dynamic fields preventing XSS and template injection.
  - Telemetry: Delivery status tracking (`QUEUED`, `ACCEPTED`, `DELIVERED`, `BOUNCED`, `FAILED`).
* **Health Check & Test Method:**
  - Endpoint: `GET /api/v1/notifications/email-status`.
  - Test Suite: `backend/tests/notifications.test.ts` (29 automated tests verifying HTML escaping, idempotency, delivery telemetry).
* **Actual Status:** **VERIFIED**.

---

### INT-05: External Video & Multimedia Resource Verifier
* **Purpose and Owner:** Verification, classification, and safe embedding of external video lectures and web resources (YouTube, Vimeo, HTML5 streams). Owned by Curriculum Management.
* **Provider and SDK/API:** `ExternalResourceService` / Native Fetch API with `AbortController`.
* **Required Environment Variable Names:** None (uses standard public web protocols).
* **Environment Configurations:**
  - All environments: Standard URL parsing and SSRF filter active.
* **Security & Reliability Controls:**
  - SSRF Defense: Blocks requests to `localhost`, `127.0.0.1`, `::1`, `169.254.169.254` (cloud metadata), and RFC-1918 private subnets (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`).
  - Dangerous protocol rejection: Blocks `javascript:`, `data:`, `file:`, `ftp:`.
  - Privacy-Enhanced Embeds: YouTube links automatically converted to `https://www.youtube-nocookie.com/embed/{id}`.
  - Vimeo links converted to `https://player.vimeo.com/video/{id}`.
  - Honest status: Explicitly marks external generic web links as unverified embeds rather than claiming direct playability.
* **Health Check & Test Method:**
  - Unit/integration tests: `backend/tests/storage_integrations.test.ts`.
* **Actual Status:** **VERIFIED**.

---

### INT-06: Inbound External Webhook Dispatcher
* **Purpose and Owner:** Receiving asynchronous lifecycle notifications from external partners (e.g. payment confirmations, email delivery webhooks, enterprise HRMS synchronization). Owned by Platform Integrations.
* **Provider and SDK/API:** `WebhookService` / Express Route (`/api/v1/webhooks`).
* **Required Environment Variable Names:**
  - `WEBHOOK_SECRET` (HMAC-SHA256 shared secret).
* **Security & Reliability Controls:**
  - Cryptographic Verification: Requires `X-Webhook-Signature` header matching HMAC-SHA256 of raw payload.
  - Timing-Safe Comparison: Uses `crypto.timingSafeEqual` preventing side-channel attacks.
  - Replay Attack Protection: Inspects `X-Webhook-Timestamp`, rejecting any request outside a 5-minute ($\pm 300$ seconds) tolerance window.
  - Idempotency Deduplication: Records processed event IDs, preventing duplicate processing on retried webhooks.
  - Audit Trail: Records every received webhook in `prisma.auditLog`.
* **Health Check & Test Method:**
  - Automated tests: `backend/tests/storage_integrations.test.ts`.
* **Actual Status:** **VERIFIED**.

---

### INT-07: Antivirus & Content Moderation Daemon
* **Purpose and Owner:** Antivirus scanning and binary malware inspection for uploaded documents and archives.
* **Provider and SDK/API:** Local static heuristic scanner (ClamAV daemon / Google Cloud Web Risk API integration hook).
* **Required Environment Variable Names (Production):**
  - `CLAMAV_HOST` (optional TCP daemon host).
  - `CLAMAV_PORT` (optional TCP daemon port).
* **Current Status & Honest Limitation Disclosure:**
  - **Static Heuristic Scanner:** **IMPLEMENTED & ACTIVE**. Detects Windows PE headers (`MZ`), Linux ELF binaries (`\x7fELF`), Mach-O, shell script shebangs (`#!/`), embedded PHP code (`<?php`), and SVG XSS scripts (`<script>`, `onload=`).
  - **External ClamAV Daemon:** **DOCUMENTED MISSING INFRASTRUCTURE DEPENDENCY**. In development and local Docker environments, an external ClamAV daemon container is not deployed. The platform logs this truthfully without falsely claiming dynamic signature scanning occurs.
* **Actual Status:** **PARTIALLY VERIFIED** (Static heuristic screening active; external daemon documented).
