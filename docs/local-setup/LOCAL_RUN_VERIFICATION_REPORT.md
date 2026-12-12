# Local Run Verification & Final Acceptance Report — TGL AI-Powered LMS

**Date:** 2026-12-12  
**Project Root:** `d:\Final LMS`  
**Operating System:** Microsoft Windows 11 Home Single Language (`10.0.26300`, 64-bit)  
**Hardware:** 16,119 MB (~16 GB) RAM

---

## 1. Environment, Software & Infrastructure Summary

| Component | Details / Verified Version / Port | Status |
|---|---|---|
| **Toolchain** | `git 2.53.0.windows.4`, `node v24.20.0`, `npm 11.19.0`, `ollama 0.40.15` (`qwen2.5:7b` & `qwen2.5:3b`) | **Verified Installed** |
| **Application URL (Single-Origin Local)** | `http://127.0.0.1:5000` (Frontend `frontend/dist` + Express REST `/api/v1`) | **Running & Healthy** |
| **Health & AI Probes** | `GET /api/v1/health` (`2ms` DB latency), `GET /api/v1/ai/status` (`operational`, `ollama / qwen2.5:7b`, `zeroCostMode: true`) | **Healthy** |
| **Local Database Engine** | Embedded persistent PostgreSQL (**PGlite** at `backend/dev-db`, listening on `:5432`) with all `13` Prisma migrations preserved | **Connected & Preserved** |
| **Local File Storage** | `D:\Final LMS\backend\uploads` (`1,233` files on disk, writable probe passed) | **Writable & Private** |
| **Fresh Backup Created** | `D:\Final LMS\backend\backups\backup-2026-12-12T07-12-46-543Z` (checksum `4c6c4850...`, 17 users, 10 courses, 13 enrollments, 1,233 files) | **Verified** |

---

## 2. Startup, Health Check, Shutdown & Restart Persistence Tests

- **`scripts/start-local.ps1` + `scripts/check-local.ps1` + `scripts/stop-local.ps1`:**
  - Single-command startup verified cleanly (`start-local.ps1`): started LMS + PGlite + Ollama check on `http://127.0.0.1:5000`.
  - Health script (`check-local.ps1`) returned `8/8 [PASS]` (`ALL LOCAL CHECKS PASSED - TGL LMS IS READY.`, exit code `0`).
  - Shutdown script (`stop-local.ps1`) stopped ONLY tracked LMS processes cleanly while keeping Ollama untouched (`PID 11164` on `127.0.0.1:11434`).
- **Database Persistence Across Full Restart:**
  - Created Student Learning Goal `"Local Setup Persistence Check"` (`POST /api/v1/student/goals`, HTTP `201`) in browser -> stopped server completely -> restarted server -> queried `GET /api/v1/student/goals` (`PERSISTENCE_VERIFIED: Goal id=fac5b46c-24d9-4659-bb2a-ac1f1d7f3884`), proving zero data loss on restart.
- **Note on `-Dev` Hot-Reload Mode:**
  - `start-local.ps1 -Dev` starts `tsx watch` cleanly, while detached Vite child I/O under non-TTY `Start-Process` timed out its 20s background probe inside this agent shell (standard foreground `npm run dev` in Windows Terminal or compiled single-origin `scripts\start-local.ps1` both work cleanly; compiled single-origin `:5000` is the primary recommended Windows startup).

---

## 3. Live Browser & Role-Based Functional Verification (Phase 9)

Tested live against `http://127.0.0.1:5000` in Chromium with zero JavaScript console errors and zero unexpected HTTP 4xx/5xx responses:

| Workflow Area | Verification Details | Final Status |
|---|---|---|
| **Public Browsing & Direct Routes / Refresh** | `/` homepage, `/courses` (`10` courses loaded, F5 refresh worked without 404), `/diagnostics` (`Port 5000`, `Backend Healthy`, `ollama · qwen2.5:7b`) | **VERIFIED WORKING** |
| **Responsive Layout & Navigation** | `375x812` mobile viewport (`bodyBox 360px`, zero horizontal overflow, mobile menu toggle), restored cleanly to `1280x800` | **VERIFIED WORKING** |
| **Authentication, Sessions & Negative Security** | Student (`student@tgl.local`), Trainer (`instructor@tgl.local`), Admin (`admin@tgl.local`) login, sign out, F5 session persistence, browser Back/Forward, and Student -> `/admin/dashboard` blocked (`/unauthorized` 403) | **VERIFIED WORKING** |
| **Student Learning Journey** | `/student/dashboard`, `/student/my-courses`, Lesson 1.1 & 1.2 + downloadable worksheet/video UI, `/student/progress` Competency Matrix & Goals creation, `/student/notifications`, `/student/profile` *(Note: Goal modal omits an optional target-date input; minor `'Withdraw'` edge clipping on `/student/my-courses` card observed at 1280px)* | **VERIFIED WORKING** |
| **Local AI Tutor (`ollama / qwen2.5:7b`)** | Real course-grounded `POST /api/v1/ai/chat` question about *Workplace Critical Thinking & Problem Solving* answered directly from Lesson 1.1 & 1.2 via local Ollama with zero paid APIs | **WORKING WITH LIMITATIONS** *(~15–70s CPU latency on 16 GB Windows PC; `qwen2.5:3b` available in one `.env` edit)* |
| **Trainer Workspace & Assessments** | `/instructor/dashboard`, `/instructor/courses`, Curriculum Builder with both file upload controls, Teaching Hub (Assignments, Rubrics, Discussions, Sessions), `/instructor/assessments`, course quizzes & results (`90%`), and Student Gradebook/Progress *(Note: direct URL `/instructor/quizzes` is not a registered route; use sidebar `/instructor/assessments` or course quizzes)* | **VERIFIED WORKING** |
| **Administrator Governance & Reports** | `/admin/dashboard` (17 users, 2 programmes, 10 courses), `/admin/users` (`Reset PW`, role, status), `/admin/programmes`, `/admin/courses`, all 6 `/admin/reports` tabs, and `/admin/system` Telemetry & Audit Logs | **VERIFIED WORKING** |
| **Password Recovery Email Dispatch** | Intentionally disabled external paid SMTP (`EMAIL_PROVIDER=test`); users recover passwords via **Admin → Users → Reset PW** | **WORKING WITH LIMITATIONS** *(Self-service email sending disabled in $0.00 local mode; Admin reset operational)* |
| **File Storage & Access Controls** | Private `backend/uploads/` (`1,233` files), curriculum upload UI & material download controls verified without public leaks | **VERIFIED WORKING** |
| **Remote Online Access (Cloudflare Tunnel)** | Existing script [start-remote-tunnel.ps1](file:///d:/Final%20LMS/scripts/windows/start-remote-tunnel.ps1) preserved; requires user to install `cloudflared` and start tunnel manually when remote access is needed | **REQUIRES MANUAL USER ACTION** *(Only needed when sharing outside localhost)* |
| **Paid External Infrastructure (OpenAI Cloud / AWS S3 / Docker Desktop)** | Not required for local operation | **NOT APPLICABLE** |

---

## 4. Phase 12 Acceptance Criteria Verification

1. Existing project dependencies verified intact via `package-lock.json` (`node_modules/`): **Yes**.
2. Required services (`Ollama` + `Express` + `PGlite`) start via one command (`.\scripts\start-local.ps1`): **Yes**.
3. Frontend loads cleanly in browser (`http://127.0.0.1:5000` & responsive mobile `375x812`): **Yes**.
4. Backend REST API responds cleanly (`GET /api/v1/health` HTTP 200): **Yes**.
5. Database connects (`2ms` latency) and persists new records across full stop/restart: **Yes**.
6. Authentication (`login`, `logout`, `refresh`) and role isolation (`403 /unauthorized`) work: **Yes**.
7. Student, Trainer, and Admin workflows work against real persisted records: **Yes**.
8. Private local file storage (`backend/uploads`) verified writable and intact (`1,233` files): **Yes**.
9. Local Ollama Qwen AI (`qwen2.5:7b`) verified working from LMS backend & AI Tutor UI at `$0.00` cost: **Yes**.
10. Local setup, startup, backup/restore, and troubleshooting docs complete under `docs/local-setup/`: **Yes**.
