# Thakral Global Learning (TGL) LMS - Production Deployment & Operations Guide

**System:** TGL Employability Skills AI-Powered LMS  
**Target Environments:** Docker Compose, Cloud VPS (AWS EC2 / DigitalOcean / GCP), Container Services (AWS ECS / GCP Cloud Run), Managed PaaS (Render / Railway)  
**Version:** 1.0.0

---

## 1. System Architecture & Prerequisites

### 1.1 Architecture Topology
```
[ Client Browser ]
        |
        v  (HTTPS / 443)
[ Reverse Proxy / Ingress: Nginx / Cloudflare / ALB ]
        |
        +---> [ Frontend (Nginx SPA Static Server) ]
        |
        +---> [ Backend API (Node.js 20 Express :5000) ]
                    |
                    +---> [ PostgreSQL 16 (Relational DB) ]
                    |
                    +---> [ OpenAI API (HTTPS :443) ]
                    |
                    +---> [ Persistent Volume (/app/uploads) ]
```

### 1.2 System Requirements
* **Operating System:** Linux (Ubuntu 22.04 LTS or Debian 12 recommended) / Docker Engine 24+
* **Compute:** Minimum 2 vCPU, 4GB RAM (8GB recommended for production with PostgreSQL on the same host).
* **Storage:** 20GB+ SSD storage (persistent volumes for database and user uploads).
* **Network:** Static public IPv4/IPv6, domain name configured with DNS A/AAAA records.

---

## 2. Environment Variables & Secret Configuration

Production configuration is strictly validated on startup by `backend/src/config/env.ts`. Any missing, malformed, or weak credential causes the service to exit cleanly with a diagnostic error.

### 2.1 Backend Environment Variables

| Variable | Requirement | Production Rule / Guidance |
| :--- | :---: | :--- |
| `NODE_ENV` | **Required** | Must be set to `production`. Activates strict validation and disables dev auto-seed. |
| `PORT` | Optional | Defaults to `5000`. Port the Node application listens on. |
| `DATABASE_URL` | **Required** | Must start with `postgresql://` or `postgres://`. Example: `postgresql://user:pass@db-host:5432/tgl_lms?sslmode=require`. |
| `JWT_SECRET` | **Required** | Minimum 32 characters. Must NOT contain "placeholder" or "replace_with". Generate via `openssl rand -base64 32`. |
| `JWT_EXPIRES_IN` | Optional | Defaults to `24h`. Sets token validity duration. |
| `CORS_ORIGIN` | **Required** | Exact frontend domain (e.g. `https://lms.tgl.edu`). Wildcard (`*`) is strictly rejected. |
| `OPENAI_API_KEY` | Optional | Live OpenAI secret key (`sk-proj-...`). If omitted or left as placeholder, the system runs safely in offline pedagogical fallback mode. |
| `OPENAI_MODEL` | Optional | Defaults to `gpt-4o-mini`. Recommended for pedagogical responsiveness and cost efficiency. |

### 2.2 Frontend Environment Variables

| Variable | Requirement | Guidance |
| :--- | :---: | :--- |
| `VITE_API_BASE_URL` | Optional | URL to API root. When using Nginx reverse proxy, leave empty or set to `/api/v1` to route through the proxy. |
| `VITE_APP_NAME` | Optional | Application title displayed in header and page titles. |

### 2.3 Generating Production Secrets
Never reuse development keys or commit secrets to version control. Generate cryptographically strong random secrets:
```bash
# Generate 32-character base64 secret for JWT_SECRET
openssl rand -base64 32

# Generate strong database password
openssl rand -base64 24
```

---

## 3. CORS, Cookie, HTTPS & Proxy Configuration

### 3.1 Reverse Proxy & IP Forwarding (`trust proxy`)
When running behind Nginx, AWS ALB, Traefik, or Cloudflare, Express must trust the reverse proxy to correctly detect HTTPS and parse client IP addresses for rate limiting:
* In `backend/src/app.ts`, `app.set('trust proxy', 1)` is automatically enabled when `NODE_ENV === 'production'`.
* Your reverse proxy MUST forward the following headers:
  ```nginx
  proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
  proxy_set_header X-Forwarded-Proto $scheme;
  proxy_set_header Host $host;
  ```

### 3.2 Cookie Flags
* **HttpOnly:** Ensures session cookies cannot be accessed or stolen by client-side scripts.
* **SameSite:** Set to `Lax` for standard top-level navigation. (Use `None` + `Secure` only if frontend and API are hosted across completely disparate parent domains).
* **Secure:** Must be enabled in production so cookies are transmitted strictly over TLS/HTTPS.

### 3.3 CORS Strict Whitelisting
Because the LMS uses credentials (`credentials: true`), browsers reject wildcard (`*`) origins. `CORS_ORIGIN` must exactly match your frontend domain without a trailing slash (e.g., `https://lms.tgl.edu`).

---

## 4. Production Deployment Methods

### Option A: Standard Docker Compose Deployment (Recommended)

1. **Clone repository onto the target server:**
   ```bash
   git clone https://github.com/thakral-learning/tgl-lms.git /opt/tgl-lms
   cd /opt/tgl-lms
   ```

2. **Configure production environment:**
   ```bash
   cp .env.example .env
   # Edit .env with your real domain, database credentials, and generated JWT secret
   nano .env
   ```

3. **Build and launch services:**
   ```bash
   docker compose up -d --build
   ```

4. **Verify container health:**
   ```bash
   docker compose ps
   ```
   All three services (`tgl-lms-db`, `tgl-lms-backend`, and `tgl-lms-frontend`) should show status `healthy`.

5. **Provision the first Administrator:**
   ```bash
   docker compose exec backend npm run admin:provision
   ```
   Follow the prompts to enter the admin name, email, and strong password.

---

### Option B: Cloud VPS / Native Linux Deployment

1. **Prerequisites:**
   * Node.js 20 LTS installed (`node -v` >= 20.0.0).
   * PostgreSQL 16 server running and configured with a dedicated user and database.

2. **Backend Setup:**
   ```bash
   cd /opt/tgl-lms/backend
   npm ci
   npx prisma generate
   npm run build
   npx prisma migrate deploy
   ```

3. **Provision Administrator:**
   ```bash
   npm run admin:provision
   ```

4. **Process Management with PM2:**
   ```bash
   npm install -g pm2
   pm2 start dist/server.js --name "tgl-lms-api"
   pm2 save
   pm2 startup
   ```

5. **Frontend Build & Nginx Hosting:**
   ```bash
   cd /opt/tgl-lms/frontend
   npm ci
   npm run build
   # Copy dist/ artifacts to Nginx web root
   sudo cp -r dist/* /var/www/tgl-lms/
   ```

---

## 5. Database Migration & Provisioning Strategy

### 5.1 Development vs. Production Migrations
* **Development:** Use `npx prisma migrate dev` to create and test schema modifications.
* **Production:** Strictly execute `npx prisma migrate deploy`. This applies already-committed SQL migration files without altering schema definitions or generating ad-hoc migrations.
* **Migration Status Check:** Run `npx prisma migrate status` to confirm that all migrations are applied and the database is up to date.

> [!CAUTION]
> Never run `prisma db push` or `prisma db seed` in production. Seeding is hard-coded to reject execution when `NODE_ENV === 'production'` to protect operational data from accidental corruption.

### 5.2 Initial Administrator Provisioning Workflow
To prevent default credential vulnerabilities, the TGL LMS provides a secure administrative provisioning tool:
```bash
# Interactive mode (prompts for email, name, and masked password)
npm run admin:provision --workspace=backend

# Non-interactive / CI-driven mode
node backend/dist/scripts/provisionAdmin.js \
  --email "admin@tgl.edu" \
  --name "Lead Administrator" \
  --password "SecureAdminP@ss1234!"
```
* The password must contain at least 12 characters, including uppercase, lowercase, numbers, and symbols.
* Passwords are hashed with bcrypt (12 rounds) and immediately written to the database with `Role.ADMIN`.
* An audit log event (`ADMIN_PROVISION_CREATED`) is automatically recorded.

---

## 6. Backup & Recovery Strategy

### 6.1 Daily Logical Backup
Use the included automated backup script in `database/backup.sh`:
```bash
# Execute full logical backup
./database/backup.sh /var/backups/tgl_lms
```
To automate via cron:
```cron
# Run daily at 02:00 UTC
0 2 * * * cd /opt/tgl-lms && ./database/backup.sh /var/backups/tgl_lms >> /var/log/tgl_backup.log 2>&1
```

### 6.2 Restoration Verification
To test or execute a database restoration:
```bash
./database/restore.sh /var/backups/tgl_lms/tgl_lms_backup_20261014_020000.dump
```
The script automatically verifies SHA256 integrity checksums prior to restoring.

---

## 7. Troubleshooting Guide

### 7.1 Database Connection Failures
* **Symptom:** `Can't reach database server at localhost:5432` or startup timeout.
* **Diagnosis:**
  1. Check PostgreSQL service status: `systemctl status postgresql` or `docker compose ps postgres`.
  2. Test TCP reachability: `nc -zv db-host 5432` or `pg_isready -h db-host -p 5432`.
  3. Verify SSL configuration: If using managed databases (AWS RDS, DigitalOcean Managed DB), ensure `?sslmode=require` is appended to `DATABASE_URL`.
  4. Connection pool exhaustion: Ensure database allows sufficient `max_connections` (recommended: at least 100).

### 7.2 AI Provider Failures & Rate Limits
* **Symptom:** AI responses taking a long time or returning fallback pedagogical messages.
* **Diagnosis:**
  1. Inspect `backend` logs for `[OpenAI API call failed]` or `[OpenAI rate limit triggered]`.
  2. **HTTP 429 (Rate Limit):** Your OpenAI account has exceeded its rate limits or monthly billing quota. The backend will automatically return high-quality pedagogical fallback responses without crashing the user session.
  3. **HTTP 401 (Invalid Key):** Verify `OPENAI_API_KEY` in `.env`.
  4. **Timeout:** The AI service enforces a strict 15-second timeout on upstream OpenAI calls. If the OpenAI API is slow, the fallback is served to preserve UI responsiveness.

### 7.3 CORS & Cookie Authentication Issues
* **Symptom:** `CORS blocked request from unauthorized origin` or user logged out on page refresh.
* **Diagnosis:**
  1. Check `CORS_ORIGIN` in backend `.env`. It must match the client browser URL origin character-for-character.
  2. If using HTTPS, ensure `Secure: true` is enabled and `trust proxy` is active in Express so cookies are recognized as secure.
  3. In browser DevTools > Application > Cookies, verify that `access_token` is present and marked `HttpOnly`.

---

## 8. Pre-Deployment Verification Checklist

Before opening the platform to live learners, confirm the following 20 verification items:

- [ ] 1. `NODE_ENV` is explicitly set to `production`.
- [ ] 2. `DATABASE_URL` uses production credentials and has SSL enabled (`sslmode=require`).
- [ ] 3. `JWT_SECRET` is at least 32 random characters and not a default string.
- [ ] 4. `CORS_ORIGIN` matches the live production domain (not `*` or `localhost`).
- [ ] 5. Database migrations have been applied (`npx prisma migrate deploy`).
- [ ] 6. Initial Administrator has been provisioned without a public default password.
- [ ] 7. Database seeding is verified to be disabled (`NODE_ENV === 'production'`).
- [ ] 8. Health check endpoints (`/health` and `/api/v1/health`) return HTTP 200 with status `healthy`.
- [ ] 9. Reverse proxy routes `/api/` to backend:5000 and `/` to frontend SPA assets.
- [ ] 10. SSL/TLS certificate is installed and auto-renewing (Let's Encrypt / Certbot / Cloudflare).
- [ ] 11. All HTTP traffic is permanently redirected to HTTPS (301 Moved Permanently).
- [ ] 12. Security headers are active (Helmet enabled, X-Frame-Options: SAMEORIGIN, nosniff).
- [ ] 13. Rate limiting is active on auth routes (10/15min) and AI routes (30/min).
- [ ] 14. File uploads volume is mounted and writable by the application user.
- [ ] 15. Automated daily backup cron job is scheduled and tested.
- [ ] 16. Server timezone is configured to UTC.
- [ ] 17. Upstream OpenAI API key is verified with sufficient billing credits.
- [ ] 18. Frontend production bundle has been generated with `npm run build`.
- [ ] 19. Log files do not contain passwords, tokens, or raw database connection strings.
- [ ] 20. Self-demotion guard prevents accidental removal of the last administrator.
