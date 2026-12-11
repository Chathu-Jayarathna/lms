# Setup and Deployment Guide — TGL AI-Powered LMS

**Date:** 2026-12-11  
**Cost Tier:** 100% Zero-Cost Local / Self-Hosted First

---

## 1. Prerequisites (Windows / Local Operation)

- **Node.js LTS** (v20+ recommended) with `npm`.
- **PostgreSQL 15+** *(optional in development/local mode)*: When PostgreSQL on `127.0.0.1:5432` is not running, the backend (`backend/src/devDb.ts`) automatically starts an embedded persistent **PGlite** instance backed by `backend/dev-db/` and applies all `backend/prisma/migrations/`.
- **Local AI (Zero-Cost Ollama):** Install Ollama for Windows and ensure `qwen2.5:7b` is pulled (`ollama pull qwen2.5:7b`) listening at `http://127.0.0.1:11434`.

---

## 2. Environment Configuration (`backend/.env`)

Verify required server-side environment variables in `backend/.env` (never commit secrets):

```env
NODE_ENV=development
PORT=5000
SERVE_FRONTEND=true
CORS_ORIGIN=http://localhost:5173,http://127.0.0.1:5000

# Zero-Cost Local Ollama Configuration
AI_PROVIDER=ollama
OLLAMA_BASE_URL=http://127.0.0.1:11434
OLLAMA_MODEL=qwen2.5:7b

# Optional External Transport / Malware Scanner (defaults keep zero-cost operation)
EMAIL_PROVIDER=test
ENABLE_CLAMAV_SCAN=false
```

---

## 3. Clean Install, Migration, Build & Startup

```powershell
# 1. Install workspace dependencies (if starting fresh)
npm install

# 2. Run typechecks, lint, and full production bundle build
npm run typecheck
npm run lint
npm run build

# 3. Start single-origin compiled LMS on http://127.0.0.1:5000
powershell -ExecutionPolicy Bypass -File scripts/windows/start-lms.ps1 -LocalOnly -Foreground
```

- **Health Check:** `http://127.0.0.1:5000/api/v1/health`
- **Diagnostics Page:** `http://127.0.0.1:5000/diagnostics`
- **Public Course Catalogue:** `http://127.0.0.1:5000/courses`
- **Public Credential Verification:** `http://127.0.0.1:5000/verify`

---

## 4. Seeded Development Test Accounts

*(From `backend/prisma/seed.ts`; local development/demo databases only — `seedDatabase()` refuses `NODE_ENV=production`.)*

| Role | Email | Default Password |
|---|---|---|
| **Administrator** | `admin@tgl.local` | `Password123!` |
| **Lead Instructor** | `instructor@tgl.local` | `Password123!` |
| **Student Learner** | `student@tgl.local` | `Password123!` |
| **Dev Admin / Trainers / Students** | `dev.admin@test.tgl.local`, `dev.trainer.marcus@test.tgl.local`, `dev.trainer.elena@test.tgl.local`, `dev.student.alex@test.tgl.local`, `dev.student.sam@test.tgl.local` | `DevDemoPassword123!` |

### Forgotten Password Recovery Without External SMTP
When `EMAIL_PROVIDER` has no external SMTP mail server configured:
1. Sign in as **Administrator** (`admin@tgl.local`).
2. Open **Admin → Users** (`/admin/users`) or inspect a specific user (`/admin/users/:userId`).
3. Click **Reset PW**, optionally leave temporary password blank to auto-generate a strong password, and provide the displayed one-time temporary password securely to the user. Active sessions are revoked immediately and logged to `AuditLog`.

---

## 5. Verification, Backup & Recovery Commands

```powershell
# Run full frontend Vitest suite
npm run test:frontend

# Run full backend Vitest suite (uses embedded PGlite per suite; no sandbox blocking)
npm run test:backend

# Windows database & uploaded files backup / restore scripts
powershell -ExecutionPolicy Bypass -File scripts/windows/backup-lms.ps1
powershell -ExecutionPolicy Bypass -File scripts/windows/restore-lms.ps1
```

- **Zero-Cost Remote Access Note:** To share temporarily via Cloudflare Tunnel (`scripts/windows/start-tunnel.ps1`), expose only port `5000` (never expose port `5432` or Ollama port `11434` directly to the internet). Note that temporary quick tunnels generate ephemeral URLs while the Windows host remains powered on and connected.
