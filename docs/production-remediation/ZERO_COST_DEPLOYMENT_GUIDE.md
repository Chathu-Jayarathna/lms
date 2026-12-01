# TGL AI-Powered LMS — Zero-Cost Windows & Remote Deployment Guide

**Document ID:** `ZERO_COST_DEPLOYMENT_GUIDE.md`  
**Target Environment:** Windows 10/11 Workstation (16 GB RAM, Zero Cloud Budget `$0.00`)  
**Architecture:** Single-Origin Express + Built React SPA (`127.0.0.1:5000`), Persistent Embedded PostgreSQL (`backend/dev-db/`), Persistent Disk Uploads (`backend/uploads/`), Local Ollama AI (`127.0.0.1:11434`), Optional HTTPS Cloudflare Tunnel (`cloudflared`)  
**Last Verified:** December 1, 2026  

---

## 1. Architecture Overview (Zero Cost, Maximum Security)

The LMS is configured so that **one single Express HTTP server** on loopback port `5000` serves both the compiled React frontend (`frontend/dist`) and all `/api/v1/*` REST APIs, while local services stay isolated on `127.0.0.1`:

```
Remote Learner / Instructor Browser (HTTPS)
   │
   ▼  https://<random>.trycloudflare.com  (Cloudflare Edge TLS)
┌──────────────────────────────────────────────────────────┐
│  cloudflared Tunnel Client (Outbound-only QUIC/HTTPS)    │
└──────────────────────────┬───────────────────────────────┘
                           │ Forwards ONLY http://127.0.0.1:5000
                           ▼
┌──────────────────────────────────────────────────────────┐
│  TGL LMS Backend (Node.js + Express @ 127.0.0.1:5000)    │
│  • Serves compiled React SPA (frontend/dist)             │
│  • Serves /api/v1/* with JWT + HttpOnly; Secure Cookies  │
│  • Request timeout: 135s (supports CPU Qwen inference)   │
│  • Same-host CORS + Rate Limiting + RBAC                 │
└───────────────┬───────────────────────────┬──────────────┘
                │ Localhost Only            │ Localhost Only
                ▼                           ▼
┌────────────────────────────┐  ┌──────────────────────────┐
│ Embedded PostgreSQL        │  │ Ollama Local AI Engine   │
│ (PGlite @ localhost:5432)  │  │ (127.0.0.1:11434)        │
│ Data: backend/dev-db/      │  │ Model: qwen2.5:7b / 3b   │
│ Files: backend/uploads/    │  │ NOT EXPOSED REMOTELY     │
└────────────────────────────┘  └──────────────────────────┘
```

### Key Code & Security Enhancements Applied
1. **Single-Origin SPA + API Serving ([`backend/src/app.ts`](file:///d:/Final%20LMS/backend/src/app.ts)):** Serves `frontend/dist` for all UI routes when built (`SERVE_FRONTEND=true`), eliminating separate frontend ports or cross-origin tunnel breakage.
2. **Reverse-Proxy & Cookie Security ([`backend/src/controllers/authController.ts`](file:///d:/Final%20LMS/backend/src/controllers/authController.ts)):** Enables `trust proxy` and dynamically sets `Secure; HttpOnly; SameSite=Lax` session cookies whenever requests arrive over HTTPS (`X-Forwarded-Proto: https`).
3. **16 GB RAM CPU Inference Timeout ([`backend/src/server.ts`](file:///d:/Final%20LMS/backend/src/server.ts)):** Sets `server.requestTimeout = 135000` (135 seconds) to safely accommodate local CPU `qwen2.5:7b` completions (`120s` Ollama abort limit).
4. **Consistent Persistent Paths ([`backend/src/services/storageService.ts`](file:///d:/Final%20LMS/backend/src/services/storageService.ts), [`backend/src/devDb.ts`](file:///d:/Final%20LMS/backend/src/devDb.ts)):** Database state persists in `backend/dev-db/`, and uploaded materials persist in `backend/uploads/`.
5. **15-Table Verified Backup & Restore ([`backend/src/scripts/backupRestore.ts`](file:///d:/Final%20LMS/backend/src/scripts/backupRestore.ts)):** Exports and checksums all 15 normalized tables (including `Enrollment`) plus file assets with SHA-256 integrity verification.

---

## 2. Local Windows Deployment Scripts

All operational scripts live in [`scripts/windows/`](file:///d:/Final%20LMS/scripts/windows):

| Script | Purpose |
| :--- | :--- |
| [`start-lms.ps1`](file:///d:/Final%20LMS/scripts/windows/start-lms.ps1) | Starts Ollama (`127.0.0.1:11434`), builds bundles if missing (`-Build` forces rebuild), starts built LMS on `127.0.0.1:5000`, verifies DB health. |
| [`stop-lms.ps1`](file:///d:/Final%20LMS/scripts/windows/stop-lms.ps1) | Cleanly stops the LMS Node server (`-IncludeOllama` also stops Ollama; `-IncludeTunnel` also stops `cloudflared`). |
| [`backup-lms.ps1`](file:///d:/Final%20LMS/scripts/windows/backup-lms.ps1) | Pauses LMS briefly for lock-free consistency, runs SHA-256 JSON + file backup + raw `dev-db-raw` copy, and restarts LMS automatically. |
| [`restore-lms.ps1`](file:///d:/Final%20LMS/scripts/windows/restore-lms.ps1) | Stops LMS, verifies SHA-256 manifest & table/file hashes, restores all 15 database tables + uploaded assets, and restarts LMS. |
| [`start-remote-tunnel.ps1`](file:///d:/Final%20LMS/scripts/windows/start-remote-tunnel.ps1) | Starts LMS loopback-only (`127.0.0.1:5000`) and opens an HTTPS Cloudflare Tunnel (`Quick Tunnel` by default, or `-TunnelName`). |
| [`register-autostart.ps1`](file:///d:/Final%20LMS/scripts/windows/register-autostart.ps1) | Registers Windows Task Scheduler job `TGL-LMS-AutoStart` (`AtLogOn`) so Ollama and the LMS start automatically after reboot. |
| [`unregister-autostart.ps1`](file:///d:/Final%20LMS/scripts/windows/unregister-autostart.ps1) | Removes the `TGL-LMS-AutoStart` scheduled task. |

### 2.1. First-Time Build & Startup
Open PowerShell in `D:\Final LMS` and run:

```powershell
cd "D:\Final LMS"

# Build frontend + backend and start LMS + Ollama bound strictly to localhost (127.0.0.1)
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\windows\start-lms.ps1 -Build -LocalOnly
```

Verify locally in your browser at **http://127.0.0.1:5000** or via PowerShell:

```powershell
Invoke-RestMethod http://127.0.0.1:5000/api/v1/health
Invoke-RestMethod http://127.0.0.1:5000/api/v1/ai/status
```

### 2.2. Stopping the Application

```powershell
# Stop only the LMS web/database server (keeps Ollama ready)
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\windows\stop-lms.ps1

# Stop LMS, Ollama, and any active Cloudflare Tunnel
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\windows\stop-lms.ps1 -IncludeOllama -IncludeTunnel
```

### 2.3. Automatic Startup After Computer Restart
Task **`TGL-LMS-AutoStart`** has been registered for Windows user logon (`AtLogOn`), executing `start-lms.ps1 -LocalOnly` silently with no admin UAC prompt required.

To check, register, or remove it manually:

```powershell
# Inspect current auto-start task state
Get-ScheduledTask -TaskName "TGL-LMS-AutoStart"

# Re-register if needed
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\windows\register-autostart.ps1

# Disable auto-start
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\windows\unregister-autostart.ps1
```

**Prevent Windows Sleep While Hosting:**
1. Run `powercfg /change standby-timeout-ac 0` in PowerShell so the PC does not sleep while plugged into AC power.
2. *(Optional)* Note that `TGL-LMS-AutoStart` triggers **at Windows user logon**. If the machine reboots unattended without logging in, either sign in to Windows after reboot or configure Windows Task Scheduler manually as an Administrator with an `AtStartup` trigger.

---

## 3. Database & File Backup and Restore Procedures

All backups are stored in `backend\backups\backup-<timestamp>\` and contain:
* Normalized JSON snapshots for all **15 PostgreSQL tables** (`User`, `Programme`, `Course`, `Module`, `Lesson`, `Enrollment`, `LessonProgress`, `Quiz`, `Question`, `QuizAttempt`, `QuizAnswer`, `AIConversation`, `AIMessage`, `Notification`, `AuditLog`)
* `storage\` copy of all uploaded materials and `.meta.json` sidecars from `backend\uploads\`
* `dev-db-raw\` cold physical copy of the entire PGlite PostgreSQL data directory (`backend\dev-db\`)
* `manifest.json` with SHA-256 integrity hashes

### Create a Verified Backup

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\windows\backup-lms.ps1
```

### Restore from Backup (with SHA-256 Tamper Detection)

```powershell
# Restores automatically from the newest backup folder in backend\backups\
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\windows\restore-lms.ps1

# Or restore from a specific snapshot directory:
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\windows\restore-lms.ps1 -BackupPath "D:\Final LMS\backend\backups\backup-2026-12-01T17-09-10-992Z"
```

---

## 4. Zero-Cost Remote Access via Cloudflare Tunnel

Cloudflare Tunnel creates an encrypted **outbound-only** connection from your Windows PC to Cloudflare's global network — **you do not need to open router firewall ports, configure port forwarding, or expose your home IP address**.

### 4.1. Installing `cloudflared` (Zero Cost, Official Source Only)
Install via official Windows Package Manager (`winget`) or official GitHub release MSI:

```powershell
winget install --id Cloudflare.cloudflared
```
*(Official MSI alternative: `https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.msi`)*

### 4.2. Option A — Cloudflare Quick Tunnel (Zero Cost, Recommended for Demos)
Quick Tunnel requires **no domain purchase, no credit card, and no Cloudflare account**. It generates a temporary HTTPS URL (e.g., `https://example-words.trycloudflare.com`):

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\windows\start-remote-tunnel.ps1
```

Look for the printed `https://*.trycloudflare.com` URL in the console and share it with authorized users. Press `Ctrl+C` when finished to close remote access immediately.

### 4.3. Option B — Cloudflare Named Tunnel (Permanent URL Requirements)
If you later want a permanent custom URL (e.g., `https://lms.yourdomain.com`):
* **Cost & Domain Requirement:** Named Tunnels itself (`cloudflared`) is free on Cloudflare's Zero Trust Free tier, **however it requires owning a registered domain name** whose DNS nameservers are managed by Cloudflare. Standard `.com` / `.org` domains typically cost ~\$10–\$15/year through a registrar (do **not** purchase a domain unless you choose to).
* **Setup Summary (only if you already own a Cloudflare-managed domain):**
  1. Authenticate once: `cloudflared tunnel login`
  2. Create tunnel: `cloudflared tunnel create tgl-lms`
  3. Route DNS CNAME: `cloudflared tunnel route dns tgl-lms lms.yourdomain.com`
  4. Run via wrapper: `.\scripts\windows\start-remote-tunnel.ps1 -TunnelName "tgl-lms"`

---

## 5. Security Checklist & Operational Verification

The following security & persistence controls were empirically verified on December 1, 2026:

| Requirement | Verification Result | Technical Evidence |
| :--- | :--- | :--- |
| **Expose ONLY LMS Web App** | **VERIFIED** | LMS bound to `127.0.0.1:5000`; `cloudflared` targets only `http://127.0.0.1:5000`. |
| **PostgreSQL Not Exposed** | **VERIFIED** | Embedded PGlite runs locally on `localhost:5432`; never referenced in tunnel config. |
| **Ollama API Not Exposed** | **VERIFIED** | `Get-NetTCPConnection` verified `127.0.0.1:11434` loopback-only binding. |
| **Authentication & RBAC Enforced** | **VERIFIED** | Unauthenticated requests return `401`; cross-role endpoints return `403`. |
| **HTTPS & Protected Session Cookies** | **VERIFIED** | Simulated Cloudflare HTTPS request returned `Set-Cookie: access_token=...; Path=/; HttpOnly; Secure; SameSite=Lax` and blocked unauthorized cross-origins. |
| **Zero Secrets Exposed** | **VERIFIED** | `OPENAI_API_KEY` absent; secrets stored only in `.env` (excluded via `.gitignore`). |
| **Data Survives App Restarts** | **VERIFIED** | Course `b8ff2a3a...` + uploaded PDF `9adaa6a5...` persisted across `stop-lms.ps1` → `start-lms.ps1` restart cycle. |
| **Backup & Restore Integrity** | **VERIFIED** | Exported all 15 tables + 329 storage files with SHA-256 manifest (`bc930e87...`), deleted record, restored from backup, and verified record recovery. |

*(Note: Physical OS reboot testing could not be executed from inside an active terminal session; auto-start readiness was verified by registering and inspecting Windows Scheduled Task `TGL-LMS-AutoStart` `State: Ready` and executing cold-start cycles of `start-lms.ps1`.)*

---

## 6. Important Operational Limitations (Read Carefully)

1. **Computer Must Stay Powered On & Awake:** Remote learners cannot reach the LMS if this Windows computer is shut down, hibernating, asleep, or disconnected from Wi-Fi/Ethernet.
2. **No 24/7 Availability Guarantee:** Home/office internet outages, Windows Update reboots, or power cuts will interrupt service availability until power and network connectivity return.
3. **Temporary Quick Tunnel URLs:** `*.trycloudflare.com` addresses generated by Quick Tunnel are temporary and change every time you restart `cloudflared`. They are intended for demonstrations and short-term cohorts, not permanent public production hosting.
4. **16 GB RAM CPU AI Latency:** Local `qwen2.5:7b` inference takes ~15–115 seconds per detailed response on CPU, with max concurrency capped at `2` simultaneous requests (`429 AI_LOCAL_BUSY`) to protect system stability. For faster responses (~10–20 seconds), set `OLLAMA_MODEL=qwen2.5:3b` in `backend\.env` and restart via `start-lms.ps1`.
5. **Known Frontend UI Defects Still Pending:** Refer to [`FINAL_ZERO_COST_TEST_REPORT.md`](file:///d:/Final%20LMS/docs/production-remediation/FINAL_ZERO_COST_TEST_REPORT.md) for frontend UI defects identified during acceptance testing before opening to broad external users.

---

## 7. Troubleshooting

| Symptom | Cause | Resolution |
| :--- | :--- | :--- |
| **`EADDRINUSE` / Port 5000 busy on startup** | Previous Node server still running | Run `.\scripts\windows\stop-lms.ps1`, then `.\scripts\windows\start-lms.ps1`. |
| **Backup/Restore shows `Can't reach database server`** | Another running LMS server holds the embedded PGlite connection | Always use `.\scripts\windows\backup-lms.ps1` / `restore-lms.ps1`, which automatically pause the LMS server cleanly before database access. |
| **AI Tutor returns `503 AI_PROVIDER_UNREACHABLE`** | Ollama service stopped | Run `.\scripts\windows\start-lms.ps1` or start Ollama (`ollama serve`). |
| **AI Tutor returns `504 AI_REQUEST_TIMEOUT` on CPU** | Prompt too long for `qwen2.5:7b` within 120s | Switch `OLLAMA_MODEL=qwen2.5:3b` in `backend\.env` and restart LMS. |
| **Remote browser fails login on Cloudflare URL** | Old Vite dev server (5173) used instead of built single-origin server (5000) | Always point `cloudflared` to `http://127.0.0.1:5000` started by `start-lms.ps1`. |
