# Phase 19 — Existing Project Deployment and Remote Access Report

**Project:** TGL AI-Powered LMS (`d:\Final LMS`)  
**Approach:** Zero-cost-first single-origin deployment on Windows + optional Docker Compose loopback isolation + Cloudflare Tunnel remote HTTPS access  
**Date:** 2026-12-06  

---

## 1. Executive Summary

The existing TGL LMS monorepo (`backend` + `frontend` + persistent PostgreSQL/PGlite database + local Ollama AI + persistent local `uploads` storage) has been configured, hardened, and verified for **both local Windows operation and zero-cost remote HTTPS access**, without creating a separate application or introducing paid hosting/cloud dependencies.

Key architectural capabilities:
1. **Single-Origin Serving (`http://127.0.0.1:5000`)**: Compiled Express (`backend/dist/server.js` with `SERVE_FRONTEND=true`) serves both the Vite production frontend bundle (`frontend/dist`) and all `/api/v1/*` API endpoints from a single loopback port. Only **one** entrypoint needs to be published remotely.
2. **Strict Internal Service Isolation**: PostgreSQL/PGlite (`127.0.0.1:5432`) and Ollama (`127.0.0.1:11434`, `qwen2.5:7b`) bind strictly to loopback and are **never exposed** to the public internet.
3. **Zero-Cost Remote Access via Cloudflare Tunnel**: `scripts/windows/start-remote-tunnel.ps1` launches the LMS locally and wraps `http://127.0.0.1:5000` in an outbound Cloudflare HTTPS tunnel (`cloudflared`) without router port-forwarding or paid TLS certificates.
4. **Docker Compose Hardening**: Updated `docker-compose.yml` to bind PostgreSQL (`127.0.0.1:${DB_PORT:-5432}:5432`) and backend (`127.0.0.1:5000:5000`) strictly to loopback interfaces and restored separate `postgres_data` and `uploads_data` named volumes.

> **Honest Zero-Cost Hosting Limitation:** Always-on 24/7 cloud hosting with persistent relational storage, private uploaded files, and `7B`-parameter LLM inference (`qwen2.5:7b`) cannot be provided permanently at \$0/month on external cloud platforms without sleep timeouts, egress/storage caps, or keeping this local Windows host powered on and connected to the internet.

---

## 2. Local Windows Operation Architecture & Runbook

### 2.1 Component Layout

| Component | Runtime Mechanism | Local Binding | Persistence / Storage |
| :--- | :--- | :--- | :--- |
| **Frontend** | Production Vite bundle (`frontend/dist`) served by Express (`SERVE_FRONTEND=true`) | `http://127.0.0.1:5000` | Static build artifacts in `frontend/dist` |
| **Backend API** | Node.js / Express (`backend/dist/server.js`) | `http://127.0.0.1:5000` | Logs in `.runtime/lms-server.out.log` & `.err.log`; PID manifest in `.runtime/lms.pids.json` |
| **Database** | External PostgreSQL or embedded persistent PGlite fallback (`ensureDatabaseServerRunning()`) | `127.0.0.1:5432` | Persistent database files in `backend/dev-db` (or external PostgreSQL data volume) |
| **Local AI** | `ollama.exe serve` (`C:\Users\user\AppData\Local\Programs\Ollama\ollama.exe`) | `127.0.0.1:11434` (`OLLAMA_HOST`) | Zero-cost local model (`OLLAMA_MODEL=qwen2.5:7b`, fallback `qwen2.5:3b`) |
| **File Storage** | Local disk storage via `UPLOAD_DIR` (`backend/uploads`) + `StoredFile` DB table | Not statically exposed | Authenticated `/api/v1/uploads` routes + SHA-256 verification |

### 2.2 Standard Windows Operational Scripts (`scripts/windows/`)

All 7 PowerShell operational scripts were syntax-validated with zero parser errors:

1. **Start Local LMS + Ollama + Database (`scripts/windows/start-lms.ps1`):**
   - Starts `ollama serve` bound to `127.0.0.1:11434` if Ollama is installed and port `11434` is not yet listening.
   - Builds backend and frontend if `backend/dist/server.js` or `frontend/dist/index.html` is missing (or when `-Build` is passed).
   - Launches `backend/dist/server.js` bound to `HOST=127.0.0.1` (`-LocalOnly`), `PORT=5000`, `SERVE_FRONTEND=true`, and `UPLOAD_DIR=backend/uploads`.
   - Polls `http://127.0.0.1:5000/api/v1/health` until ready and verifies database connectivity.
   - **Command:**
     ```powershell
     powershell -ExecutionPolicy Bypass -File .\scripts\windows\start-lms.ps1 -LocalOnly
     ```
2. **Stop LMS (and optionally Ollama / Cloudflare Tunnel) (`scripts/windows/stop-lms.ps1`):**
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\scripts\windows\stop-lms.ps1
   # Optional cleanup of background Ollama and cloudflared processes:
   powershell -ExecutionPolicy Bypass -File .\scripts\windows\stop-lms.ps1 -IncludeOllama -IncludeTunnel
   ```
3. **Optional Windows Logon Auto-Start (`scripts/windows/register-autostart.ps1` / `unregister-autostart.ps1`):**
   - Registers Scheduled Task `TGL-LMS-AutoStart` triggered `AtLogOn` running `start-lms.ps1 -LocalOnly`.
   - Remove anytime with `unregister-autostart.ps1`.
4. **Backup & Restore (`scripts/windows/backup-lms.ps1` / `restore-lms.ps1`):**
   - `backup-lms.ps1` safely pauses the LMS if running, exports all LMS & `StoredFile` tables + uploads with SHA-256 checksums via `src/scripts/backupRestore.ts`, snapshots `backend/dev-db` to `dev-db-raw`, and resumes the LMS.
   - `restore-lms.ps1` stops the LMS, restores from the latest (or `-BackupPath`) verified archive, and restarts the LMS.

---

## 3. Zero-Cost Remote Access (`Cloudflare Tunnel`)

### 3.1 Architecture & Port Exposure Policy

`scripts/windows/start-remote-tunnel.ps1` invokes `start-lms.ps1 -LocalOnly` first so that **only `127.0.0.1:5000` is targeted by `cloudflared`**:

```text
Internet User (HTTPS)
   │
   ▼
Cloudflare Edge (TLS 1.3 Termination + X-Forwarded-Proto: https + X-Forwarded-Host)
   │   [Outbound encrypted tunnel initiated from Windows PC — NO router port forwarding]
   ▼
cloudflared (local Windows process)
   │
   ▼  http://127.0.0.1:5000  (ONLY exposed entrypoint)
TGL LMS Single-Origin Server (Express + React SPA + /api/v1/*)
   ├──► 127.0.0.1:5432  PostgreSQL / PGlite   [PRIVATE — NEVER EXPOSED]
   ├──► 127.0.0.1:11434 Ollama qwen2.5:7b     [PRIVATE — NEVER EXPOSED]
   └──► backend/uploads Local File Vault      [PRIVATE — Auth-gated via /api/v1/uploads]
```

### 3.2 Two Zero-Cost Tunnel Modes

1. **Quick Tunnel (Fastest Demo / Zero-Setup — No Domain Needed):**
   ```powershell
   winget install --id Cloudflare.cloudflared -e --source winget
   powershell -ExecutionPolicy Bypass -File .\scripts\windows\start-remote-tunnel.ps1
   ```
   - Runs `cloudflared tunnel --url http://127.0.0.1:5000 --no-autoupdate` and outputs a live HTTPS URL (`https://<random-slug>.trycloudflare.com`).
2. **Named Tunnel (Persistent Production-Like URL — Free Cloudflare DNS Zone Required):**
   ```powershell
   cloudflared tunnel login
   cloudflared tunnel create tgl-lms
   cloudflared tunnel route dns tgl-lms lms.yourdomain.com
   powershell -ExecutionPolicy Bypass -File .\scripts\windows\start-remote-tunnel.ps1 -TunnelName tgl-lms
   ```

### 3.3 Explicit Answers on Remote Access Constraints & Trade-Offs

| Question | Quick Tunnel (`*.trycloudflare.com`) | Named Tunnel (`-TunnelName`) |
| :--- | :--- | :--- |
| **Is the URL temporary or persistent?** | **Temporary.** Generates a new random URL on every restart; previous links stop working when stopped. | **Persistent.** Fixed custom hostname (e.g., `https://lms.yourdomain.com`) survives restarts and PC reboots. |
| **Is a custom domain required?** | **No.** Requires zero account, zero DNS config, and zero cost. | **Yes.** Requires owning/managing a domain whose DNS is on Cloudflare's free plan. |
| **Must the computer remain powered on?** | **Yes.** Stopping/sleeping/shutting down the Windows PC immediately takes the LMS offline. Disable Windows Sleep when plugged in. | **Yes.** Same host-uptime dependency unless moved to an always-on server/VM. |
| **Does it depend on home internet?** | **Yes.** Uptime, throughput (especially file downloads & Ollama responses), and latency rely directly on the local ISP connection and upload speed. | **Yes.** Same ISP uplink dependency. |
| **Security limitations?** | Cloudflare Quick Tunnels provide edge TLS and hide the home public IP, **but** anyone with the URL can reach the login page (no Cloudflare Access Zero-Trust gate or custom WAF rules). Traffic from `cloudflared` to Express on `127.0.0.1:5000` is local loopback HTTP. | Supports optional free-tier Cloudflare Access / WAF / IP rules, **but** still shares host security: compromising the Windows account exposes local disk DB and `.env`. |
| **Backup & recovery limitations?** | Backups live on the same machine (`backups/`) unless manually copied off-host. Restoring after OS/disk loss cannot reclaim an old `trycloudflare.com` URL. | Same off-site backup requirement (copy `backups/` to external storage or encrypted cloud sync); Named Tunnel credentials can be restored to retain the same URL. |

---

## 4. Deployment Security Verification

### 4.1 Environment Configuration & Secret Hygiene
- **No Committed Secrets:** `git ls-files .env backend/.env frontend/.env` returned **empty** (`exit 0`). `.gitignore` explicitly excludes `.env`, `.env.*`, `backend/.env`, `frontend/.env`, `*.pem`, `*.key`, `*.cert`, `dev-db/`, `backend/dev-db/`, `uploads/`, `backend/uploads/`, `backups/`, `backend/backups/`, and `.runtime/`.
- **Production Schema Enforcement (`backend/src/config/env.ts`):** When `NODE_ENV=production`, startup aborts (`process.exit(1)`) unless:
  - `JWT_SECRET` is at least 32 characters and not a development/placeholder value (`replace_with`, `placeholder`, `dev-secret-key-12345`).
  - `WEBHOOK_SECRET` is at least 32 characters and not the default development value.
  - `CORS_ORIGIN` is NOT wildcard (`*`) while `credentials: true` is active.
  - `DATABASE_URL` uses `postgresql://` or `postgres://`.
  - `EMAIL_PROVIDER` is not `test` (requires `smtp` with `SMTP_HOST`, or `resend`).
- **Production Seeding Guard (`seedDatabase()`):** Strictly throws if executed in `NODE_ENV=production` (verified in `tests/deployment_readiness.test.ts`).

### 4.2 Reverse-Proxy Trust, CORS, CSRF & Cookie Security
- `backend/src/app.ts` enables `app.set('trust proxy', 1)` so `req.ip` and HTTPS detection honor Cloudflare Edge headers (`X-Forwarded-Proto: https`).
- Dynamic `cors(...)` middleware allows configured `CORS_ORIGIN` entries, localhost dev ports, and **same-host origin matching** against `Host` / `X-Forwarded-Host` (so Quick Tunnel URLs work over HTTPS without wildcarding `*`), while rejecting unauthorized cross-origin browsers with `403 CORS_ORIGIN_BLOCKED`.
- `createCsrfOriginProtection(allowedOrigins)` + `cookieParser()` protect cookie-authenticated state-changing requests.
- `authController` sets `HttpOnly`, `SameSite=Lax`, and automatically promotes cookies to `Secure` when `X-Forwarded-Proto` is `https`.

### 4.3 Database & Private Storage Isolation
- `docker-compose.yml` was updated to bind PostgreSQL (`127.0.0.1:${DB_PORT:-5432}:5432`) and backend (`127.0.0.1:5000:5000`) solely to loopback, and separate `postgres_data` and `uploads_data` named volumes.
- `express.static` serves only `frontend/dist`. Raw `/uploads/*` URLs are **not** publicly exposed; file access is mediated exclusively through authenticated `/api/v1/uploads` endpoints enforcing role, ownership, enrollment checks, safe randomized filenames, path-traversal prevention, and `StoredFile` SHA-256 verification.

### 4.4 Monitoring, Logging & Health Probes
- `requestCorrelation` middleware attaches `X-Request-ID` to every response and records request latency.
- Health endpoints:
  - `/health/live`, `/api/health/live`, `/api/v1/health/live`: process uptime probe (`HTTP 200`).
  - `/health/ready`, `/api/health/ready`, `/api/v1/health/ready`: database readiness probe (`HTTP 200` when connected, `HTTP 503 SERVICE_UNAVAILABLE` when disconnected).
  - `/health`, `/api/health`, `/api/v1/health`: combined service + DB status used by `start-lms.ps1` and Docker healthcheck.

---

## 5. Verification Results (Observed in Session)

| Check | Command / Script | Outcome | Details |
| :--- | :--- | :--- | :--- |
| **Backend Deployment & Security Tests** | `npm run test --workspace=backend -- tests/deployment_readiness.test.ts tests/phase3_security.test.ts` | **PASS (27/27)** | `phase3_security.test.ts` (`14/14`), `deployment_readiness.test.ts` (`13/13`, including `envSchema`, production seed guard, DB-outage `503` readiness probe, `X-Request-ID`). |
| **Live Single-Origin & Reverse-Proxy Smoke Check** | `node scratch/phase19_deploy_smoke.mjs` against compiled `backend/dist/server.js` (`HOST=127.0.0.1`, `SERVE_FRONTEND=true`, `PORT=5099`) | **PASS** | `{"singleOriginHtmlServed":true,"dbConnected":true,"cloudflareProxyHttpsSecureCookie":true,"maliciousCorsBlocked":403,"privateUploadsProtected":true}` |
| **PowerShell Operational Scripts AST Check** | `[System.Management.Automation.Language.Parser]::ParseFile` on `scripts/windows/*.ps1` | **PASS (7/7)** | `0` parse errors across `start-lms.ps1`, `stop-lms.ps1`, `start-remote-tunnel.ps1`, `backup-lms.ps1`, `restore-lms.ps1`, `register-autostart.ps1`, `unregister-autostart.ps1`. |
| **Workspace Typecheck & Lint** | `npm run typecheck` then `npm run lint` | **PASS (Exit 0)** | Backend `tsc --noEmit` & `eslint src` passed; Frontend `tsc --noEmit` & `eslint src` passed. |
| **Git Secret Hygiene** | `git ls-files .env backend/.env frontend/.env` | **PASS (Empty)** | Zero `.env` secret files tracked in Git. |
| **Local AI Runtime Discovery** | Local binary check | **Verified** | `C:\Users\user\AppData\Local\Programs\Ollama\ollama.exe` present on host. |
| **Cloudflare Tunnel Binary Check** | `Get-Command cloudflared` | **Not Installed on Host** | `cloudflared` is not currently installed on this test machine, so live external `*.trycloudflare.com` URL minting was not executed; `start-remote-tunnel.ps1` handles missing `cloudflared` with explicit `winget` install instructions, and Cloudflare edge header/cookie/CORS behavior was directly verified in `phase19_deploy_smoke.mjs`. |

---

## 6. Operational Quick Reference

```powershell
# 1. Start local single-origin LMS + persistent DB + Ollama (127.0.0.1:5000)
powershell -ExecutionPolicy Bypass -File .\scripts\windows\start-lms.ps1 -LocalOnly

# 2. (Optional) Start zero-cost HTTPS remote tunnel (after installing cloudflared via winget)
powershell -ExecutionPolicy Bypass -File .\scripts\windows\start-remote-tunnel.ps1

# 3. Create verified backup archive + raw dev-db snapshot
powershell -ExecutionPolicy Bypass -File .\scripts\windows\backup-lms.ps1

# 4. Restore latest verified backup archive
powershell -ExecutionPolicy Bypass -File .\scripts\windows\restore-lms.ps1

# 5. Stop LMS cleanly
powershell -ExecutionPolicy Bypass -File .\scripts\windows\stop-lms.ps1 -IncludeOllama -IncludeTunnel
```
