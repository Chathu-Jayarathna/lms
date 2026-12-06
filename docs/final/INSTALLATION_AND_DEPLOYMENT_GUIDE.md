# Installation and Deployment Guide — TGL AI-Powered LMS

**Last Updated:** 2026-12-06  
**Deployment Model:** Zero-cost-first single-origin Express + React bundle on Windows, optional Docker Compose, and optional Cloudflare Tunnel HTTPS remote access.

---

## 1. Prerequisites & Zero-Cost Software Stack

- **Operating System:** Windows 10/11 (or Linux/macOS with Node.js 20+)
- **Hardware:** 16 GB RAM recommended for running Node.js + PGlite/PostgreSQL + local `qwen2.5:7b` (`~5.2 GB` active RAM; `qwen2.5:3b` uses `~1.9 GB` disk and fits tighter RAM budgets)
- **Node.js:** `v20+` LTS (verified on `v24.20.0`) & `npm` `v10+`
- **Ollama (Free Local AI):** Install Ollama for Windows and pull at least one Qwen model:
  ```powershell
  ollama pull qwen2.5:7b
  # Optional lighter fallback on 16 GB CPU systems:
  ollama pull qwen2.5:3b
  ```
- **Database:** Embedded zero-config persistent `PGlite` (`backend/dev-db`) runs automatically in development when port `5432` has no PostgreSQL service; **external PostgreSQL 15+ is mandatory in `NODE_ENV=production`**.
- **Optional Remote HTTPS CLI:** `winget install --id Cloudflare.cloudflared -e --source winget` (required only for remote tunnel sharing; not pre-installed on every host).

---

## 2. Environment Configuration

Copy [`backend/.env.example`](file:///d:/Final%20LMS/backend/.env.example) to `backend/.env` (never commit `.env` files to Git; verified `.gitignore` blocks all `.env*` files):

```dotenv
PORT=5000
NODE_ENV=development
CORS_ORIGIN=http://localhost:5173
DATABASE_URL=postgresql://lms_user:lms_password@localhost:5432/tgl_lms?schema=public
JWT_SECRET=<32+ character random secret>
WEBHOOK_SECRET=<32+ character random secret>
AI_PROVIDER=ollama
OLLAMA_BASE_URL=http://127.0.0.1:11434
OLLAMA_MODEL=qwen2.5:7b
OLLAMA_TIMEOUT_MS=180000
SERVE_FRONTEND=true
```

**Production Guardrails (`NODE_ENV=production`):**
- `JWT_SECRET` and `WEBHOOK_SECRET` must each be at least `32` characters and non-placeholder.
- `CORS_ORIGIN` cannot be wildcard (`*`); specify the exact HTTPS origin.
- `DATABASE_URL` must start with `postgresql://` or `postgres://`.
- `EMAIL_PROVIDER` cannot remain `test` (`smtp` with `SMTP_HOST`, or `resend` is enforced).
- `npm run db:seed` aborts automatically in production; run `npm run admin:provision` instead.

---

## 3. Native Development Startup

```powershell
npm install
npm run build --workspaces    # Verifies TypeScript & Vite production build
npm run dev                   # Runs Backend (:5000) and Vite Frontend (:5173)
```

If running against external PostgreSQL for the first time:
```powershell
npm run db:migrate:deploy
# Development demo data only (forbidden in production):
npm run db:seed
```

---

## 4. Windows Single-Origin Local Operation (`scripts/windows/`)

All 7 scripts are located in [`scripts/windows/`](file:///d:/Final%20LMS/scripts/windows):

1. **Start LMS + Ollama + Persistent DB (`127.0.0.1:5000`):**
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\scripts\windows\start-lms.ps1 -LocalOnly
   ```
   Starts `ollama serve` on `127.0.0.1:11434`, builds missing bundles if needed, launches `backend/dist/server.js` with `SERVE_FRONTEND=true` and `UPLOAD_DIR=backend/uploads`, and verifies `/api/v1/health`.
2. **Stop Services:**
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\scripts\windows\stop-lms.ps1 -IncludeOllama -IncludeTunnel
   ```
3. **Optional Windows Auto-Start at Logon:**
   - Enable: `powershell -ExecutionPolicy Bypass -File .\scripts\windows\register-autostart.ps1`
   - Remove: `powershell -ExecutionPolicy Bypass -File .\scripts\windows\unregister-autostart.ps1`
4. **Backup & Verified Restore:**
   - Backup: `powershell -ExecutionPolicy Bypass -File .\scripts\windows\backup-lms.ps1` (exports DB + `StoredFile` uploads with SHA-256 manifest + `dev-db-raw` snapshot to `backups/`)
   - Restore: `powershell -ExecutionPolicy Bypass -File .\scripts\windows\restore-lms.ps1`
   - **Important:** Periodically copy `backups/` off the Windows host to an external drive or encrypted backup location.

---

## 5. Zero-Cost Remote Access (`Cloudflare Tunnel`)

Exposes **only** `http://127.0.0.1:5000` over outbound Cloudflare HTTPS (PostgreSQL `5432` and Ollama `11434` remain strictly loopback-only):

- **Quick Tunnel (Temporary `*.trycloudflare.com` URL — Zero Cost, No Domain Required):**
  ```powershell
  powershell -ExecutionPolicy Bypass -File .\scripts\windows\start-remote-tunnel.ps1
  ```
- **Named Tunnel (Persistent Custom Domain URL — Free Cloudflare DNS Plan):**
  ```powershell
  cloudflared tunnel login
  cloudflared tunnel create tgl-lms
  cloudflared tunnel route dns tgl-lms lms.yourdomain.com
  powershell -ExecutionPolicy Bypass -File .\scripts\windows\start-remote-tunnel.ps1 -TunnelName tgl-lms
  ```
- **Operational Constraints:** Quick Tunnel URLs change on every restart; remote access requires the Windows host PC to stay powered on, awake, and connected to home/office internet.

---

## 6. Hardened Docker Compose Alternative

[`docker-compose.yml`](file:///d:/Final%20LMS/docker-compose.yml) binds PostgreSQL (`127.0.0.1:5432:5432`) and backend (`127.0.0.1:5000:5000`) strictly to loopback interfaces with isolated `postgres_data` and `uploads_data` persistent volumes:

```powershell
docker compose up -d --build
```
