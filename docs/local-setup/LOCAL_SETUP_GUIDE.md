# Windows Beginner Local Setup & Startup Guide — TGL AI-Powered LMS

**Target OS:** Windows 10 or Windows 11 (64-bit, 16 GB RAM recommended)  
**Cost:** **100% Free Local Setup** (`$0.00` mandatory API or hosting cost)  
**Project Folder:** `d:\Final LMS`

---

## 1. Software Needed (and Current Status on This PC)

Only two core tools are needed to run the entire LMS locally on Windows (an external PostgreSQL server and Docker are **not required** because an embedded persistent PostgreSQL engine is built directly into the project):

1. **Node.js LTS (v20+ — currently `v24.20.0`, includes `npm`):** Runs the Express backend, Vite frontend, and Prisma ORM.
2. **Ollama for Windows (currently `v0.40.15`):** Runs the local AI tutor completely free on your computer using open-source Qwen models (`qwen2.5:7b` or `qwen2.5:3b`).
3. **Git *(optional for everyday running; already installed `2.53.0`)*:** Only needed for version control / cloning updates.

---

## 2. How to Install Required Tools (If Setting Up a Clean Windows PC)

If any tool is missing on another Windows machine:

- **Install Node.js LTS:**
  Download the official Windows Installer from <https://nodejs.org/> or run in PowerShell:
  ```powershell
  winget install OpenJS.NodeJS.LTS
  ```
- **Install Ollama for Windows:**
  Download from the official website <https://ollama.com/download/windows> and run the installer.
- **Install Git *(optional)*:**
  Download from <https://git-scm.com/download/win> or run `winget install Git.Git`.

*(Close and reopen PowerShell after any new installation so `node`, `npm`, and `ollama` are recognized in `PATH`.)*

---

## 3. Opening the Project in PowerShell

Open **Windows Terminal** or **PowerShell** and switch into the project root directory (`d:\Final LMS`):

```powershell
cd "D:\Final LMS"
```

Every startup, stop, and check command below runs from **`D:\Final LMS`** unless explicitly noted otherwise.

---

## 4. Configuring Environment Variables (Already Configured on This PC)

Active local environment files already exist and are excluded from Git tracking (`.gitignore`):
- `D:\Final LMS\backend\.env`
- `D:\Final LMS\frontend\.env`

If setting up from a fresh copy without `.env` files, `.\scripts\start-local.ps1` automatically creates them from [backend/.env.example](file:///d:/Final%20LMS/backend/.env.example) and [frontend/.env.example](file:///d:/Final%20LMS/frontend/.env.example) with freshly generated random secrets. Never commit `.env` files or share JWT secrets publicly.

---

## 5. Local Database Setup (Automatic Embedded PGlite)

You do **not** need to install PostgreSQL manually:
- When you start the LMS on Windows without a separate PostgreSQL server on port `5432`, `backend/src/devDb.ts` automatically starts the built-in persistent **PGlite** database (`@electric-sql/pglite`), stores all tables and records safely inside **`D:\Final LMS\backend\dev-db`**, and applies pending SQL migrations in `backend/prisma/migrations/` in exact chronological order without overwriting existing records.
- Uploaded files and materials are persisted privately inside **`D:\Final LMS\backend\uploads`**.

*(Important: Do not delete `backend\dev-db\` or `backend\uploads\`.)*

---

## 6. Installing Project Dependencies (From Root Directory)

Dependencies are already installed in `node_modules/`. If setting up from a clean folder or after pulling dependency updates, run from **`D:\Final LMS`** using the existing lockfile (`package-lock.json`):

```powershell
cd "D:\Final LMS"
npm ci
```

---

## 7. Configuring Local AI with Ollama (Free `qwen2.5:7b`)

Both `qwen2.5:7b` (default for 16 GB RAM) and `qwen2.5:3b` (faster lighter option) are **already pulled** on this PC (`ollama list`). On a fresh PC:

```powershell
# Recommended model for 16 GB RAM (free, ~4.7 GB download)
ollama pull qwen2.5:7b

# Optional faster / lower-memory fallback (~1.9 GB download)
ollama pull qwen2.5:3b
```

- Ollama runs strictly locally at `http://127.0.0.1:11434`.
- **Do not expose port `11434` or port `5432` to the public internet.**
- To switch to the faster `qwen2.5:3b` model later, edit `OLLAMA_MODEL=qwen2.5:3b` inside `backend\.env` and restart the LMS.

---

## 8. Starting the Complete LMS with One Command

From **`D:\Final LMS`**, run:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\start-local.ps1
```

What this single command does automatically:
1. Verifies `Node.js`, `npm`, and `Ollama`.
2. Ensures `backend\.env` and `frontend\.env` exist cleanly.
3. Starts local Ollama (`127.0.0.1:11434`) if needed and checks your configured Qwen model.
4. Checks ports (`5000`, `5432`, `11434`) for conflicts.
5. Starts the LMS (`http://127.0.0.1:5000`) serving both the REST API and React frontend cleanly from one local URL.
6. Waits until the database and AI checks pass and displays your ready URLs.

*(Developer hot-reload option: pass `-Dev` to run Vite hot-reload on `http://127.0.0.1:5173` alongside the backend; pass `-Build` after modifying frontend/backend TypeScript files to recompile `dist/`.)*

---

## 9. Opening the LMS in Your Browser

Open Chrome, Edge, or Firefox and visit:

**`http://127.0.0.1:5000`** *(or `http://localhost:5000`)*

Useful local inspection links:
- **Public Course Catalogue:** `http://127.0.0.1:5000/courses`
- **System Diagnostics:** `http://127.0.0.1:5000/diagnostics`
- **Verify Credential:** `http://127.0.0.1:5000/verify`

---

## 10. Logging In with Local Development Accounts

*(Seeded local development accounts; seeding is blocked automatically in `NODE_ENV=production`.)*

| Role | Email | Password | Portal URL After Sign-In |
|---|---|---|---|
| **Student** | `student@tgl.local` | `Password123!` | `/student/dashboard` |
| **Trainer / Instructor** | `instructor@tgl.local` | `Password123!` | `/instructor/dashboard` |
| **Administrator** | `admin@tgl.local` | `Password123!` | `/admin/dashboard` |

Additional dev personas (`DevDemoPassword123!`): `dev.student.alex@test.tgl.local`, `dev.student.sam@test.tgl.local`, `dev.trainer.marcus@test.tgl.local`, `dev.trainer.elena@test.tgl.local`, `dev.admin@test.tgl.local`.

---

## 11. Stopping & Health-Checking the LMS

From **`D:\Final LMS`**:

```powershell
# Verify Frontend, Backend, Database, Storage & Ollama AI health
powershell -ExecutionPolicy Bypass -File .\scripts\check-local.ps1

# Stop ONLY the LMS server processes cleanly (leaves unrelated apps running)
powershell -ExecutionPolicy Bypass -File .\scripts\stop-local.ps1

# Optional: Also stop Ollama daemon
powershell -ExecutionPolicy Bypass -File .\scripts\stop-local.ps1 -IncludeOllama
```

---

## 12. Restarting the LMS Safely

From **`D:\Final LMS`**:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\stop-local.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\start-local.ps1
```

*(Pass `-Build` on `start-local.ps1` whenever you edited code under `backend/src/` or `frontend/src/`.)*

---

## 13. Troubleshooting Common Local Errors

| Symptom | Cause | Fix |
|---|---|---|
| `Port 5000 is already occupied` | Another process or previous server holds port `5000`. | Run `.\scripts\stop-local.ps1` (if another unrelated process holds `5000`, identify its PID and close that application). |
| `AI service unavailable` in AI Tutor | Ollama service is stopped or `qwen2.5:7b` is not pulled. | Start Ollama (`ollama serve` bound to `127.0.0.1:11434`), run `ollama pull qwen2.5:7b`, or switch `OLLAMA_MODEL=qwen2.5:3b` in `backend\.env`. |
| AI Tutor takes >45 seconds | CPU inference on 7B Qwen model with 16 GB RAM. | Wait up to ~70s for 7B replies, or set `OLLAMA_MODEL=qwen2.5:3b` in `backend\.env` for faster replies. |
| Forgot Password sends no email | External paid SMTP relay is disabled (`EMAIL_PROVIDER=test`). | Sign in as `admin@tgl.local`, open **Admin → Users**, and click **Reset PW** to issue a temporary password. |
| Changes in code do not appear at `:5000` | Server serves compiled `dist/` bundles. | Rebuild with `.\scripts\stop-local.ps1` followed by `.\scripts\start-local.ps1 -Build`. |

---

## 14. Backing Up and Restoring Local Data

Always use the repository backup/restore scripts (never copy `backend/dev-db` while the LMS server is running!):

```powershell
cd "D:\Final LMS"

# Create SHA-256 verified backup (database JSON + raw PGlite + uploaded files)
powershell -ExecutionPolicy Bypass -File .\scripts\windows\backup-lms.ps1

# Restore from a backup folder cleanly
powershell -ExecutionPolicy Bypass -File .\scripts\windows\restore-lms.ps1
```

Latest verified backup snapshot created on this PC: `D:\Final LMS\backend\backups\backup-2026-12-12T07-12-46-543Z`.

---

## 15. Updating Dependencies Safely

1. Create a verified backup first (`.\scripts\windows\backup-lms.ps1`).
2. Pull code changes and run `npm ci` from `D:\Final LMS` to stay aligned with `package-lock.json`.
3. Rebuild and run verification checks:
   ```powershell
   npm run build
   npm run test:frontend
   npm run test:backend
   ```
