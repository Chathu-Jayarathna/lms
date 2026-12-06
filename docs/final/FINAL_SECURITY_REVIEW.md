# Final Security Review — TGL AI-Powered LMS

**Review Date:** 2026-12-06  
**Scope:** Authentication, authorization, API/CORS/CSRF posture, database/service isolation, private storage, AI security, production configuration, secret hygiene, and runtime dependency advisories.

---

## 1. Security Controls Verified

1. **Authentication & Session Protection:**
   - Passwords hashed with `bcryptjs` (`10–12` salt rounds).
   - Dual session support with `HttpOnly; SameSite=Lax` cookies and signed JWT (`jsonwebtoken`).
   - `authController` promotes cookies to `Secure` automatically behind HTTPS reverse proxies (`X-Forwarded-Proto: https`, verified in `phase19_deploy_smoke.mjs`).
   - Token revocation persisted in PostgreSQL (`RevokedToken`) and periodically purged via `maintenanceService.ts`.
   - Note: `ALLOW_DEMO_LOGIN_SHORTCUT` defaults to `false` in `envSchema`.
2. **Authorization & IDOR Defenses:**
   - Server-side `requireRole` middleware protects `/admin/*`, `/instructor/*`, and `/student/*` routes.
   - Verified in live probes (`2026-12-06`): unauthenticated dashboard request -> `401`; Student -> Admin/Trainer dashboard -> `403`; unenrolled Student AI chat -> `403`; Student accessing another Student's AI conversation -> `403`.
   - Quiz answer keys (`Question.answerConfig`) are stripped from student quiz fetch payloads and excluded from AI grounding prompts (`phase12` & `phase17` verification).
3. **CORS, CSRF & HTTP Headers:**
   - `helmet` security headers enabled (`frame-src` scoped for embedded course videos; `upgrade-insecure-requests` disabled only to preserve local HTTP `127.0.0.1:5000` operation).
   - Dynamic CORS validates configured `CORS_ORIGIN`, localhost ports, and same-host `Host` / `X-Forwarded-Host` matches (Cloudflare Tunnel compatible) while rejecting external origins with `403 CORS_ORIGIN_BLOCKED` (verified live).
   - `createCsrfOriginProtection` enforces origin validation on cookie-authenticated mutations.
   - General & sensitive rate limiters (`generalRateLimiter`, `aiRateLimiter`) prevent brute-force & inference saturation.
4. **Private File Storage & Malware Controls:**
   - Uploaded files (`UPLOAD_DIR` / `backend/uploads`) are **never** served via `express.static`; raw `/uploads/*` requests fall through to SPA routing or `404` (verified in `phase19_deploy_smoke.mjs`).
   - File access requires authenticated role/ownership/enrollment checks via `/api/v1/uploads` or short-lived signed download URLs, streaming with `X-Content-Type-Options: nosniff` and `Cache-Control: private, no-store`.
   - Blocks dangerous extensions (`.exe`, `.dll`, `.bat`, `.ps1`, `.php`, `.js`, `.html`, macro Office files), validates extension-to-MIME consistency and magic headers, detects PE/ELF/shebang/EICAR/embedded PHP/PDF active JS/unsafe SVG scripts, enforces `resolveSafePath` containment (`PATH_TRAVERSAL_BLOCKED`), and provides optional `ENABLE_CLAMAV_SCAN=true` integration.
5. **Production Environment & Secret Hygiene:**
   - `git ls-files .env backend/.env frontend/.env` confirmed **0 tracked secret files** in Git; `.gitignore` excludes `.env*`, keys, certificates, `dev-db/`, `uploads/`, `backups/`, and `.runtime/`.
   - When `NODE_ENV=production`, `envSchema` (`backend/src/config/env.ts`) aborts startup if `JWT_SECRET` or `WEBHOOK_SECRET` is `<32` chars or placeholder, `CORS_ORIGIN === '*'`, `DATABASE_URL` is non-PostgreSQL, or `EMAIL_PROVIDER === 'test'`.
   - `seedDatabase()` throws immediately if invoked in `NODE_ENV=production`.
   - Structured JSON logger (`logger.ts`) redacts tokens, cookies, passwords, secrets, and DB URLs.
6. **Service Network Isolation:**
   - `start-lms.ps1 -LocalOnly` binds Express to `127.0.0.1:5000` and Ollama to `127.0.0.1:11434`.
   - `docker-compose.yml` binds `postgres` (`127.0.0.1:5432:5432`) and `backend` (`127.0.0.1:5000:5000`) strictly to loopback interfaces.

---

## 2. Production Dependency Audit & Residual Risks

Running `npm audit --omit=dev --json` against installed production packages returned **8 advisories (0 Critical, 6 High, 2 Moderate)**:

| Package | Severity | Direct Dependency? | Fix Available? | Notes |
| :--- | :---: | :---: | :---: | :--- |
| `prisma` | **High** | Yes | Yes | Coordinated ORM/CLI major upgrade (`prisma` v6 -> v7 ecosystem) |
| `@prisma/config` | **High** | No (via `prisma`) | Yes | Transitive Prisma CLI config dependency |
| `deepmerge-ts` | **High** | No (via `prisma`) | Yes | Transitive dependency under `@prisma/config` |
| `effect` | **High** | No (via `prisma`) | Yes | Transitive dependency under `@prisma/config` |
| `ws` | **High** | No | Yes | Transitive dependency |
| `zod` | **High** | Yes | Yes | Upgrading `zod` `^3.24.2` to `4.x` requires breaking schema migration review |
| `ip-address` | **Moderate** | No | Yes | Transitive dependency |
| `qs` | **Moderate** | No | Yes | Transitive query-string dependency |

**Security Posture Conclusion:** Application-level authentication, RBAC, IDOR, CSRF, file isolation, SQL parameterization (Prisma), and log/prompt redaction controls pass all 36+ dedicated security checks (`security.test.ts`, `phase3_security.test.ts`, `phase16`, `phase17`), while **remaining runtime npm advisories (`6` high, `2` moderate)** and **local-only ClamAV inactivity (`ENABLE_CLAMAV_SCAN=false`)** should be scheduled for maintenance remediation prior to broad public exposure.
