# Environment Variables & Configuration Specification

**Document:** Authoritative Environment Configuration Register  
**Project:** Thakral Global Learning (TGL) LMS for Employability Skills Development  
**Auditor:** Automated Engineering Quality Verification Engine  
**Version:** 1.0.0  
**Status:** **ACTIVE & STRICTLY ENFORCED**  

---

## 1. Principles of Environment Separation

The TGL LMS enforces strict boundaries across deployment tiers (**development**, **test**, **staging**, and **production**).

1. **Secrets Outside Source Control:** No real passwords, private keys, or API tokens are committed to Git. `.env` is listed in [`.gitignore`](file:///d:/Final%20LMS/.gitignore).
2. **Server-Side Isolation:** Secrets (database connection strings, JWT signing keys, webhook secrets, SMTP credentials, OpenAI API keys) reside exclusively on the server process and are NEVER exposed to client bundles or API responses.
3. **Frontend Bundle Hygiene:** Only variables prefixed with `VITE_` are embedded into the client SPA bundle by Vite during build time. Client bundles contain zero private credentials.
4. **Fail-Fast Boot Validation:** Server configuration is validated on process initialization by Zod in [`backend/src/config/env.ts`](file:///d:/Final%20LMS/backend/src/config/env.ts). If any required variable is missing, malformed, or weak, the process logs a clean fatal diagnostic message and halts with exit code 1.
5. **No Production Test Bypasses:** In production, mock mailboxes, default development secrets, and test bypasses are rejected at startup.

---

## 2. Generating Cryptographic Secrets

Always generate high-entropy secrets for staging and production using OpenSSL or Node.js crypto:

```bash
# Generate 32-byte (256-bit) base64-encoded secret for JWT_SECRET
openssl rand -base64 32

# Generate 32-byte (256-bit) base64-encoded secret for WEBHOOK_SECRET
openssl rand -base64 32

# Generate 24-byte base64-encoded database password
openssl rand -base64 24
```

---

## 3. Server-Side Environment Variables (Backend)

| Variable Name | Type | Allowed Values | Default | Required In | Purpose & Format | Failure Behavior |
| :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `NODE_ENV` | `string` | `development`, `staging`, `production`, `test` | `development` | All | Configures runtime mode, logging verbosity, and strict validation checks. | Exits with error if value is outside enum. |
| `PORT` | `number` | `1024 – 65535` | `5000` | Optional | Port the Node.js Express server listens on. | Exits if non-numeric or out of range. |
| `HOST` | `string` | IP address or hostname | `0.0.0.0` | Optional | Network interface to bind HTTP listener to. `0.0.0.0` enables container/cloud ingress. | Defaults to `0.0.0.0`. |
| `DATABASE_URL` | `string` | PostgreSQL URI | None | **All** | Connection string for PostgreSQL database. Format: `postgresql://user:pass@host:port/db?schema=public`. In production, must begin with `postgresql://` or `postgres://`. | Process halts with fatal validation error if missing or invalid scheme. |
| `JWT_SECRET` | `string` | Secret key | None | **All** | Cryptographic key used to sign and verify HS256 authentication tokens. In production, must be at least 32 characters long and must not contain "placeholder" or "replace_with". | Process halts with fatal error if < 32 characters in production. |
| `JWT_EXPIRES_IN` | `string` | Time string (e.g. `24h`, `7d`) | `24h` | Optional | Token validity window before re-authentication is required. | Defaults to `24h`. |
| `CORS_ORIGIN` | `string` | Exact URL origin | `http://localhost:5173` | **Production** | Allowed Origin header for Cross-Origin Resource Sharing. In production with credentials, wildcard (`*`) is strictly rejected. Example: `https://lms.tgl.edu` (no trailing slash). | Process halts if wildcard in production. |
| `WEBHOOK_SECRET` | `string` | Secret key | `dev-webhook-secret-key-12345` | **Production** | Secret key for verifying HMAC-SHA256 signatures on inbound webhooks (`X-Webhook-Signature`). In production, must be at least 32 characters and cannot use default dev key. | Process halts if default or < 32 chars in production. |
| `EMAIL_PROVIDER` | `string` | `smtp`, `resend`, `test` | `test` | **Production** | Transactional email delivery mechanism. In production, `test` provider is forbidden; must be `smtp` or `resend`. | Process halts if `test` in production. |
| `SMTP_HOST` | `string` | FQDN or IP | None | If `smtp` | Mail server host (e.g. `smtp.mailgun.org`, `smtp.sendgrid.net`). Mandatory in production if `EMAIL_PROVIDER="smtp"`. | Process halts if missing when provider is `smtp`. |
| `SMTP_PORT` | `number` | `25`, `465`, `587`, `2525` | `587` | Optional | Mail server port. Typically `587` for STARTTLS or `465` for SSL. | Defaults to `587`. |
| `SMTP_USER` | `string` | Username/email | None | Optional | Mail server authentication username. | None (anonymous SMTP if omitted). |
| `SMTP_PASS` | `string` | Password/API key | None | Optional | Mail server authentication password. | None. |
| `SMTP_SECURE` | `boolean` | `true`, `false` | `false` | Optional | Set `true` for implicit TLS on port 465; `false` for opportunistic STARTTLS on port 587. | Defaults to `false`. |
| `EMAIL_FROM` | `string` | RFC 5322 string | `Thakral Global Learning <no-reply@tgl.local>` | Optional | Friendly name and sender email address shown in outbound email headers. | Defaults to local address. |
| `OPENAI_API_KEY` | `string` | OpenAI API key | `placeholder-key` | Optional | Server-side API key for GPT-4o-mini academic learning assistant. If left as `placeholder-key` or missing, LMS operates in safe offline fallback mode. | AI falls back gracefully; app continues running. |
| `OPENAI_MODEL` | `string` | Model identifier | `gpt-4o-mini` | Optional | Model identifier to target (e.g. `gpt-4o-mini`, `gpt-4o`). | Defaults to `gpt-4o-mini`. |
| `UPLOAD_DIR` | `string` | Filesystem path | `./uploads` or `/app/uploads` | Optional | Target storage directory for uploaded files and `.meta.json` sidecars. | Defaults to local directory. |
| `INITIAL_ADMIN_EMAIL` | `string` | Valid email | None | Bootstrap | Email used by `npm run admin:provision` to seed superadmin. | Prompts interactively if not provided. |
| `INITIAL_ADMIN_NAME` | `string` | Full name | None | Bootstrap | Name used by `npm run admin:provision` to seed superadmin. | Prompts interactively if not provided. |
| `INITIAL_ADMIN_PASSWORD` | `string` | Strong password | None | Bootstrap | Temporary password (min 12 chars, upper, lower, number, symbol). | Prompts interactively if not provided. |

---

## 4. Client-Side Environment Variables (Frontend Vite SPA)

> [!WARNING]
> Variables prefixed with `VITE_` are compiled directly into public client JavaScript bundles. NEVER store database URLs, private keys, or passwords in frontend environment variables.

| Variable Name | Type | Default | Required In | Purpose |
| :--- | :--- | :--- | :---: | :--- |
| `VITE_API_BASE_URL` | `string` | `/api/v1` | Optional | Relative or absolute URL path to the backend REST API. When deployed with Nginx reverse proxy, leave as `/api/v1` to route through Nginx proxy. |
| `VITE_APP_NAME` | `string` | `Thakral Global Learning LMS` | Optional | Application title displayed in browser navigation bar and hero cards. |

---

## 5. Environment Tier Comparison Matrix

| Property | Development | Test | Staging | Production |
| :--- | :--- | :--- | :--- | :--- |
| `NODE_ENV` | `development` | `test` | `staging` | `production` |
| `DATABASE_URL` | Local PostgreSQL or PGlite | Dedicated test database / PGlite | Managed Staging RDS/CloudSQL | Managed Production RDS/CloudSQL |
| `JWT_SECRET` | Dev string allowed | Test secret (>= 32 chars) | Strong random 32+ chars | High-entropy 32+ chars (`openssl rand -base64 32`) |
| `WEBHOOK_SECRET` | Dev default allowed | Test secret (>= 32 chars) | Strong random 32+ chars | High-entropy 32+ chars |
| `EMAIL_PROVIDER` | `test` (in-memory sink) | `test` (in-memory sink) | `smtp` (staging mailbox) | `smtp` or `resend` (verified domain) |
| `CORS_ORIGIN` | `http://localhost:5173` | Not restricted | `https://staging-lms.tgl.edu` | `https://lms.tgl.edu` (strict whitelist) |
| Database Seeding | Automatic on boot (`prisma/seed.ts`) | Isolated test fixtures | Strictly manual / sanitized | **Forbidden (`throw Error`)** |
| Initial Admin | Fictional persona upsert | Test admin | Provisioned via CLI | Provisioned via `npm run admin:provision` |
| Health Probes | `/health` | `/health` | `/health/live` & `/health/ready` | `/health/live` & `/health/ready` |
