# Production Deployment & Operations Guide

**Document:** Authoritative Production Deployment Specification  
**Project:** Thakral Global Learning (TGL) LMS for Employability Skills Development  
**Auditor:** Automated Engineering Quality Verification Engine  
**Version:** 1.0.0  
**Status:** **OPERATIONAL & PRODUCTION-READY**  

---

## 1. System Architecture & Topology

The TGL LMS utilizes a decoupled, containerized three-tier architecture designed for horizontal scalability, zero-trust network isolation, and standard container orchestrators (Docker Compose, Kubernetes, AWS ECS, GCP Cloud Run).

```
                            [ Public Internet / Clients ]
                                          |
                                          v  HTTPS (TCP 443)
                 +-------------------------------------------------+
                 |  Edge Reverse Proxy / CDN / Cloudflare / WAF    |
                 |  - TLS Termination & HSTS Enforcement           |
                 |  - DDoS & Web Application Firewall Filtering    |
                 |  - Forwards X-Forwarded-For, X-Forwarded-Proto  |
                 +-------------------------------------------------+
                                          |
                        +-----------------+-----------------+
                        | (Static Assets / SPA)             | (API Ingress)
                        v                                   v
        +-------------------------------+   +-------------------------------+
        |  Frontend Service (Nginx)     |   |  Backend Service (Node.js 20) |
        |  - Serves React 19 SPA        |   |  - Express REST API (:5000)   |
        |  - Gzip / Cache-Control       |   |  - Host: 0.0.0.0              |
        |  - CSP & Security Headers     |   |  - Prisma ORM 6.4             |
        |  - Proxies /api/ to backend   |   |  - Rate Limiters & Auth Guard |
        +-------------------------------+   +-------------------------------+
                                                            |
                                    +-----------------------+-----------------------+
                                    |                                               |
                                    v                                               v
                    +-------------------------------+               +-------------------------------+
                    |  PostgreSQL 16 Database       |               |  Persistent File Storage      |
                    |  - 15 Normalized Tables       |               |  - User Uploads & Syllabi     |
                    |  - Compound & Index Triggers  |               |  - .meta.json Sidecar Records |
                    |  - Strict Cascading Controls  |               |  - Mounted Docker Volume      |
                    +-------------------------------+               +-------------------------------+
                                    |
                                    v (Outbound HTTPS / 443)
                    +-----------------------------------------------+
                    |  External Providers (Decoupled & Isolated)   |
                    |  - OpenAI API (Pedagogical AI Assistant)      |
                    |  - SMTP Server (Transactional Email Delivery) |
                    |  - Inbound HMAC-Verified Webhooks             |
                    +-----------------------------------------------+
```

---

## 2. Infrastructure & Hosting Options

### Option A: Standard Multi-Container Docker Compose (Recommended Default)
The LMS provides a battle-tested [`docker-compose.yml`](file:///d:/Final%20LMS/docker-compose.yml) deploying:
- `postgres` (PostgreSQL 16 Alpine with healthcheck `pg_isready`)
- `backend` (Node.js 20 Alpine with Prisma migration on boot and `/health/ready` probe)
- `frontend` (Nginx Alpine reverse proxy and SPA static file server)

#### Host Requirements:
- **Operating System:** Linux (Ubuntu 22.04 LTS / Debian 12 / RHEL 9 recommended).
- **Compute:** Minimum 2 vCPU, 4GB RAM (8GB RAM recommended for production workloads).
- **Disk:** 25GB SSD minimum with persistent Docker volumes (`postgres_data`, `uploads_data`).
- **Network:** Public IPv4/IPv6, static DNS domain with valid SSL certificate.

### Option B: Cloud Kubernetes / AWS ECS / GCP Cloud Run
For enterprise horizontal autoscaling:
- **Database:** Managed PostgreSQL instance (AWS RDS PostgreSQL 16, Google Cloud SQL, Azure Database for PostgreSQL).
- **Backend Service:** Deployed as Stateless Deployment/Task Definition using container image built from [`backend/Dockerfile`](file:///d:/Final%20LMS/backend/Dockerfile).
- **Frontend Service:** Static SPA deployed to AWS CloudFront + S3, Cloudflare Pages, or containerized Nginx pods.
- **Storage:** Persistent Volume Claim (PVC) backed by AWS EFS / GCP Filestore or S3-compatible object storage.

---

## 3. Build & Runtime Procedures

### 3.1 Clean Dependency Installation
Always install dependencies cleanly using `npm ci` to ensure strict lockfile reproducibility:
```bash
# Clean install monorepo dependencies
npm ci
```

### 3.2 Verification Gates
Before deploying to production, execute all mandatory verification gates:
```bash
# 1. Static type checking (Backend & Frontend)
npm run typecheck

# 2. Linting & code inspection
npm run lint

# 3. Automated backend unit, integration & E2E tests
npm run test:backend

# 4. Automated frontend SPA tests
npm run test:frontend

# 5. Production build
npm run build
```

### 3.3 Production Build Output
- **Backend Artifact:** Compiled JavaScript in `backend/dist/` (entrypoint: `backend/dist/server.js`).
- **Frontend Artifact:** Optimized static SPA assets in `frontend/dist/` (entrypoint: `frontend/dist/index.html`), split into optimized vendor chunks (`vendor-react`, `vendor-icons`, `vendor-utils`).

---

## 4. Network, Security & Reverse Proxy Configuration

### 4.1 Reverse Proxy & Trusted Proxy Configuration
In `backend/src/app.ts`, `app.set('trust proxy', 1)` is automatically enabled when `NODE_ENV === 'production'`. Upstream reverse proxies (Nginx, Cloudflare, AWS ALB) must forward standard client identification headers:
```nginx
proxy_set_header Host $host;
proxy_set_header X-Real-IP $remote_addr;
proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
proxy_set_header X-Forwarded-Proto $scheme;
```

### 4.2 TLS Termination & Secure Cookie Rules
- **HTTPS Termination:** All production traffic must terminate TLS at the reverse proxy with TLS 1.2/1.3.
- **Strict Transport Security:** Nginx emits `add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;`.
- **Cookies:** Session and authentication tokens are configured with `HttpOnly`, `SameSite=Lax`, and `Secure` (in HTTPS production).

### 4.3 CORS Origin Whitelisting
In production, `CORS_ORIGIN` must match the exact public frontend domain (e.g. `https://lms.tgl.edu`). Wildcard (`*`) origins are strictly rejected on startup by `env.ts`.

### 4.4 Port & Host Binding
The backend server listens on `HOST` (default: `0.0.0.0`) and `PORT` (default: `5000`), ensuring network accessibility across Docker bridges and cloud container interfaces.

---

## 5. Database Deployment & Migration Process

### 5.1 Reviewed Migration Execution
Never use `prisma db push` or `prisma migrate reset` in production. Run migrations exclusively with:
```bash
# Apply pending migrations safely in topological sequence
npm run db:migrate:deploy
```
This is automated in container startup via [`backend/Dockerfile`](file:///d:/Final%20LMS/backend/Dockerfile):
```dockerfile
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/server.js"]
```

### 5.2 Seeding & Production Isolation
The database seed script ([`backend/prisma/seed.ts`](file:///d:/Final%20LMS/backend/prisma/seed.ts)) strictly enforces:
```ts
if (process.env.NODE_ENV === 'production') {
  throw new Error('[CRITICAL] Database seeding is strictly forbidden in production environments.');
}
```
Development seed accounts and test fixtures can never be inserted into production databases.

### 5.3 Initial Super-Administrator Provisioning
To create the first production administrator without seeding, run the audited provisioning utility:
```bash
npm run admin:provision
```
Or supply environment variables during first container boot:
```bash
INITIAL_ADMIN_EMAIL="admin@tgl.edu"
INITIAL_ADMIN_NAME="Chief Administrator"
INITIAL_ADMIN_PASSWORD="StrongTemporaryPassword123!"
```
The utility validates password complexity (12+ characters, uppercase, lowercase, number, symbol), hashes with bcrypt, creates the user with `Role.ADMIN`, and records an audit log entry.

---

## 6. Health Probing & Container Lifecycle

### 6.1 Container Health Probes
- **Liveness Probe (`GET /health/live`):** Returns HTTP 200 immediately if process is alive.
- **Readiness Probe (`GET /health/ready`):** Executes active `SELECT 1` database query via Prisma. Returns HTTP 200 `{"status": "ready"}` or HTTP 503 `{"status": "unready"}` if PostgreSQL is unavailable.

### 6.2 Connection Timeouts & Graceful Shutdown
- **Keep-Alive Timeout:** Set to 65,000 ms (headersTimeout: 66,000 ms) in `server.ts` to prevent premature socket termination by AWS ALB or Cloudflare (60s default).
- **Request Timeout:** Set to 30,000 ms to defend against slowloris socket exhaustion.
- **Graceful Shutdown:** Intercepts `SIGTERM` and `SIGINT`, closes HTTP listener to finish pending requests, disconnects Prisma connection pool via `prisma.$disconnect()`, and exits with code 0.

---

## 7. Operational Deployment Step-by-Step

### Step 1: Provision Target Infrastructure
1. Prepare host VM or cloud cluster with Docker 24+ and Docker Compose 2+.
2. Configure DNS A/AAAA records pointing `lms.tgl.edu` to the host IP.

### Step 2: Configure Production Environment
1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Generate strong secrets:
   ```bash
   # JWT secret (min 32 chars)
   openssl rand -base64 32
   # Webhook secret (min 32 chars)
   openssl rand -base64 32
   # Database password
   openssl rand -base64 24
   ```
3. Populate `.env` with real credentials (see [`ENVIRONMENT_VARIABLES.md`](file:///d:/Final%20LMS/docs/production-remediation/ENVIRONMENT_VARIABLES.md)).

### Step 3: Launch Containers & Execute Migrations
```bash
# Build and launch production containers in detached mode
docker compose up -d --build

# Inspect migration and startup logs
docker compose logs -f backend
```

### Step 4: Verify Deployment Health
```bash
# Verify backend readiness
curl -f http://localhost:5000/health/ready

# Verify frontend Nginx
curl -f http://localhost/health
```

### Step 5: Provision Initial Administrator
```bash
docker compose exec backend npm run admin:provision
```

---

## 8. Truthful Hosting & Credential Disclosure

> [!IMPORTANT]
> **Operator Disclosure:** Live production hosting access (AWS/GCP/Cloudflare credentials, domain registrar DNS control, live SMTP accounts) is retained exclusively by the system operator. Automated verification has thoroughly confirmed local build reproducibility, container specifications, migration commands, and automated test gates. Live deployment occurs when the operator executes the documented deployment steps with their authorized cloud credentials.
