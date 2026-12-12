# Local Environment Audit — TGL AI-Powered LMS (Windows)

**Date:** 2026-12-12  
**Project Root:** `d:\Final LMS`  
**Operating System Detected:** Microsoft Windows 11 Home Single Language (`10.0.26300`, 64-bit)  
**System Memory (RAM):** 16,119 MB (~16 GB)

---

## 1. Repository & Stack Discovery (Phase 1)

| Layer | Technology / Version Discovered | Location / Evidence |
|---|---|---|
| **Monorepo & Package Manager** | npm workspaces (`npm` `11.19.0`, `package-lock.json` lockfile), `concurrently ^10.0.6` | [package.json](file:///d:/Final%20LMS/package.json), `package-lock.json` |
| **Frontend Framework** | React `^19.0.0`, React DOM `^19.0.0`, React Router DOM `^7.18.7`, Vite `^6.1.0` (`6.4.4` resolved), Tailwind CSS `^3.4.17`, Lucide React `^0.475.0`, TypeScript `^5.7.3` | [frontend/package.json](file:///d:/Final%20LMS/frontend/package.json), [vite.config.ts](file:///d:/Final%20LMS/frontend/vite.config.ts) |
| **Backend Framework** | Node.js `v24.20.0`, Express `^4.21.2`, TypeScript `^5.7.3`, Zod `^3.24.2`, Helmet `^8.0.0`, CORS `^2.8.5`, `express-rate-limit ^8.7.1` | [backend/package.json](file:///d:/Final%20LMS/backend/package.json), [app.ts](file:///d:/Final%20LMS/backend/src/app.ts) |
| **Database & ORM** | Prisma ORM (`@prisma/client ^6.4.1`, `prisma ^6.4.1`), PostgreSQL schema (`43` models, `36` enums, `13` migrations). Local Windows runtime uses embedded persistent **PGlite** (`@electric-sql/pglite ^0.5.8` + `pglite-server ^0.1.5`) stored on disk at `backend/dev-db` (`127.0.0.1:5432`) when standalone PostgreSQL is absent. | [schema.prisma](file:///d:/Final%20LMS/backend/prisma/schema.prisma), [devDb.ts](file:///d:/Final%20LMS/backend/src/devDb.ts) |
| **Authentication & Security** | Self-contained server-side JWT (`jsonwebtoken ^9.0.3`), `HttpOnly` cookies (`cookie-parser ^1.4.7`), `bcryptjs ^2.4.3`, `RevokedToken` DB revocation list, RBAC + course/programme authorization middleware | [authController.ts](file:///d:/Final%20LMS/backend/src/controllers/authController.ts), [auth.ts](file:///d:/Final%20LMS/backend/src/middlewares/auth.ts) |
| **File Storage** | Local private disk storage via `multer ^2.5.0` & `LocalStorageService` storing blobs in `backend/uploads` (`1,233` files present) and metadata/SHA-256 hashes in PostgreSQL `StoredFile` | [storageService.ts](file:///d:/Final%20LMS/backend/src/services/storageService.ts) |
| **AI Integration** | Server-side AI router supporting zero-cost local **Ollama** (`AI_PROVIDER=ollama`, `OLLAMA_BASE_URL=http://127.0.0.1:11434`, `OLLAMA_MODEL=qwen2.5:7b`) with optional `openai ^7.47.0` SDK disabled by default | [aiService.ts](file:///d:/Final%20LMS/backend/src/services/aiService.ts), [env.ts](file:///d:/Final%20LMS/backend/src/config/env.ts) |
| **Background Workers & Scheduling** | In-process timer scheduler `startMaintenanceScheduler()` inside backend server process (`maintenanceService.ts`, purges expired revoked tokens & soft-deleted storage on interval); no external Redis/BullMQ queue required | [server.ts](file:///d:/Final%20LMS/backend/src/server.ts), [maintenanceService.ts](file:///d:/Final%20LMS/backend/src/services/maintenanceService.ts) |
| **Email & External Notifications** | In-app `Notification` records persisted in PostgreSQL cleanly without external dependencies. `emailService.ts` has no external mail SDK (`nodemailer`/`resend` absent) and keeps paid email delivery disabled (`FAILED` guard on unconfigured SMTP); Admin Password Reset serves local recovery | [emailService.ts](file:///d:/Final%20LMS/backend/src/services/emailService.ts) |
| **Environment & Deployment** | Active ignored env files: `.env`, `backend/.env`, `frontend/.env`; documented templates `.env.example`, `backend/.env.example`, `frontend/.env.example`. Docker Compose files (`docker-compose.yml`, `docker-compose.dev.yml`) and Windows PowerShell scripts (`scripts/windows/*`, `scripts/*-local.ps1`) exist | [.gitignore](file:///d:/Final%20LMS/.gitignore), [docker-compose.yml](file:///d:/Final%20LMS/docker-compose.yml) |

---

## 2. Installed Windows Software Audit (Phase 2)

| Software / Tool | Requirement in Repo | Detected Version / Path | Audit Classification |
|---|---|---|---|
| **Windows OS** | Windows 10 / 11 (x64) | Windows 11 Home Single Language (`10.0.26300`, 64-bit), `16,119 MB` RAM | **Already installed** |
| **Git** | Optional version control | `git version 2.53.0.windows.4` (GitHub Desktop Git CLI) | **Already installed** |
| **Node.js & npm** | Node.js LTS (v20+ / `@types/node ^22`) + npm workspaces | `node v24.20.0`, `npm 11.19.0` | **Already installed** |
| **Ollama (Local AI)** | Local AI inference (`AI_PROVIDER=ollama`, `127.0.0.1:11434`) | `ollama 0.40.15` (`qwen2.5:7b` `4.7 GB` & `qwen2.5:3b` `1.9 GB` installed locally) | **Already installed** |
| **PostgreSQL CLI (`psql`)** | Optional external PostgreSQL server | Not installed globally (`psql: MISSING`) | **Not required** *(embedded PGlite PostgreSQL is bundled in `backend/dev-db` via `@electric-sql/pglite`)* |
| **Docker / Docker Desktop** | Optional container deployment (`docker-compose.yml`) | Not installed (`docker: MISSING`) | **Not required** *(native Windows Node.js + PGlite + Ollama runtime works without Docker)* |
| **Python** | Not required by runtime | Windows App alias stub only | **Not required** |
| **C/C++ Build Tools** | Not required by runtime | None needed (`pglite`, `bcryptjs`, and Vite bundle cleanly with zero native compilation) | **Not required** |

---

## 3. Existing Database & Storage Inventory (Read-Only Check)

Verified safely against the active running instance (`backend/dev-db`, `backend/uploads`):

- **Database Connectivity:** `GET /api/v1/health` healthy (`4ms` latency, embedded PGlite on port `5432`).
- **Schema Migrations Tracked (`13`):** `20261009183000_init` through `20261206120000_phase16_secure_file_storage`.
- **Persisted Records Present:**
  - `17` Users (`12` Students [`11` active], `3` Instructors/Trainers, `2` Admins)
  - `2` Programmes (`2` active)
  - `10` Courses (`5` Published, `1` Draft, `4` Archived — including `d88b5143-c34f-469b-8527-37914feb318d` and `4e546f8d-b603-40aa-93b5-a76d7f9cc321`)
  - `13` Enrollments (`9` active, `3` completed, `1` dropped)
  - `3` Evaluated Quiz Attempts (`90%` avg score, `100%` pass rate)
  - `1,233` files stored under `backend/uploads/`
  - `4` historical backup snapshots in `backend/backups/` (`2026-12-01`)

---

## 4. Offline Capability & Cloud Dependency Analysis

- **100% Offline-Capable Locally (After Dependencies & Ollama Models Installed):**
  - Frontend React UI (`frontend/dist` or Vite dev server), Backend REST API, Authentication/RBAC, Course & Competency workflows, Quizzes & Assignments, Analytics & Reports, PDF Certificates, Local File Storage (`backend/uploads`), Embedded PostgreSQL/PGlite (`backend/dev-db`), and Local Ollama Qwen inference (`qwen2.5:7b` / `qwen2.5:3b`) operate completely offline on loopback (`127.0.0.1`) with **$0.00 API cost**.
- **When Internet Is Required:**
  - Initial `npm install` (if `node_modules/` is cleared), initial Ollama model pull (`ollama pull qwen2.5:7b`), optional remote Cloudflare Tunnel (`scripts/windows/start-remote-tunnel.ps1`), or optional external video links/SMTP/OpenAI keys (none required for local LMS operation).
- **Zero Cloud Infrastructure Lock-In:**
  - Zero Supabase, Firebase Auth, AWS S3, or managed cloud database dependencies exist in the runtime codebase.

---

## 5. Known Local Environment Constraints

1. **Single-Process Lock on Embedded PGlite (`backend/dev-db`):** While the backend server owns `backend/dev-db` and exposes `pglite-server` on port `5432`, standalone external Prisma/DB tools should not run concurrent heavy writes against port `5432`. Run `scripts/windows/backup-lms.ps1` (which cleanly pauses and restarts the server) before taking offline snapshots or running separate Prisma CLI commands.
2. **CPU Inference Latency on 16 GB Windows PC:** `qwen2.5:7b` (`4.7 GB`) operates well in 16 GB RAM, with typical CPU response times of ~15–70 seconds per interactive request; `qwen2.5:3b` (`1.9 GB`) is already installed locally as a faster low-memory alternative via `OLLAMA_MODEL=qwen2.5:3b`.
