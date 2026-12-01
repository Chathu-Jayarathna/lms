# Security Audit — TGL AI-Powered LMS

**Audit Method:** Direct line-by-line review of backend middlewares, controllers, services, validation schemas, Docker config, and frontend API/auth handling (`d:\Final LMS`).  
**Compliance Context:** Express 4 + Prisma + PostgreSQL/PGlite + Local Ollama (no Supabase/RLS; authorization enforced in Express + Prisma).

---

## 1. Executive Summary & Risk Posture

The codebase demonstrates several **strong security foundations**: `bcryptjs` password hashing, `helmet` security headers, `HttpOnly`/`SameSite=lax` cookies, `timingSafeEqual` HMAC verification on webhooks, AI prompt-injection/academic-integrity guards (`checkAcademicIntegrity`), secret redaction (`sanitizeInput`), CSV formula injection protection (`sanitizeCsvField`), SSRF private-IP filtering (`externalResourceService.ts`), last-admin protection, and role-based route protection.

However, **7 actionable security gaps** exist (2 Critical/High, 4 Medium, 1 Low) that must be remediated before exposing the LMS externally via Cloudflare Tunnel or institutional networks.

---

## 2. Detailed Findings Register

### [SEC-01] HIGH — Non-Production Login Bypass & Partial-Name User Lookup Active Unless `NODE_ENV=production`
- **Evidence:** [`backend/src/controllers/authController.ts`](file:///d:/Final%20LMS/backend/src/controllers/authController.ts#L156-L195)
  1. Lines `156-170`: When email doesn't match `findUnique`, any non-`@` input triggers `prisma.user.findFirst({ where: { name: { contains: rawInput, mode: 'insensitive' } } })` (ambiguous partial substring match — e.g., entering `"a"` matches the first user whose name contains `"a"`).
  2. Lines `189-195`: `if (!isPasswordValid && env.NODE_ENV !== 'production')` accepts `['Password123!', 'DevDemoPassword123!']` for seeded/demo emails (`student@tgl.local`, `instructor@tgl.local`, `admin@tgl.local`, etc.) **bypassing the actual stored password hash**.
- **Risk:** Anyone deploying the Windows startup scripts in default `NODE_ENV=development` (or `staging`) and exposing the server via Cloudflare Quick Tunnel immediately exposes Admin/Instructor accounts to hardcoded password bypasses and partial-name enumeration.
- **Remediation:** Require exact `email` or dedicated unique `username` column; restrict demo password helper behind explicit `ALLOW_DEMO_LOGIN_SHORTCUT=false` (never implicit on `NODE_ENV !== 'production'`), and default production/tunnel mode to `NODE_ENV=production`.

### [SEC-02] HIGH — Cross-Instructor File Access IDOR in Upload Downloads & Signed URLs
- **Evidence:** [`backend/src/controllers/uploadController.ts`](file:///d:/Final%20LMS/backend/src/controllers/uploadController.ts#L87-L95) (`downloadFile`) and lines [`166-172`](file:///d:/Final%20LMS/backend/src/controllers/uploadController.ts#L166-L172) (`getSignedDownloadUrl`).
- **Mechanism:** Both handlers check `user.role === Role.INSTRUCTOR || user.role === Role.ADMIN` and immediately grant access to any `fileData.metadata.courseId` **without querying `prisma.course` to verify `course.instructorId === user.id`**. Additionally, `signed-url` tokens and download checks do not block `DROPPED` enrollments if checking enrollment status inconsistently, and Range `206` responses omit `Content-Disposition: attachment`.
- **Remediation:** Query `prisma.course.findUnique({ where: { id: courseId }, select: { instructorId: true } })`, verify `course.instructorId === user.id` for `INSTRUCTOR`, enforce active enrollment, store file metadata in PostgreSQL (`FileAsset`), and remove `image/svg+xml` (or enforce strict `Content-Disposition: attachment` + CSP sandbox) to eliminate stored SVG XSS risk.

### [SEC-03] MEDIUM — Dual JWT Storage in `localStorage` + Cookie (XSS Token Theft Exposure)
- **Evidence:** [`frontend/src/services/api.ts`](file:///d:/Final%20LMS/frontend/src/services/api.ts#L4) (`const TOKEN_STORAGE_KEY = 'tgl_lms_auth_token'`) alongside [`backend/src/controllers/authController.ts`](file:///d:/Final%20LMS/backend/src/controllers/authController.ts#L66-L72) (`HttpOnly` cookie `access_token`).
- **Mechanism:** Because Express sets an `HttpOnly` cookie AND the frontend persists the raw JWT in `window.localStorage` and sends `Authorization: Bearer`, any third-party script or XSS vulnerability could exfiltrate `tgl_lms_auth_token` from `localStorage`.
- **Remediation:** Rely strictly on `HttpOnly`, `Secure` (in HTTPS/tunnel), `SameSite=Lax` cookies for browser SPA requests + CSRF double-submit or `Origin`/`Referer` verification on state-changing routes, keeping Bearer tokens strictly for explicit API/test clients.

### [SEC-04] MEDIUM — Non-Persistent JWT Revocation, Rate Limiting, and Webhook Replay Stores
- **Evidence:**
  - [`backend/src/services/tokenService.ts`](file:///d:/Final%20LMS/backend/src/services/tokenService.ts#L24): `const revokedTokens = new Set<string>();`
  - [`backend/src/services/webhookService.ts`](file:///d:/Final%20LMS/backend/src/services/webhookService.ts#L16): `private processedEvents = new Map<...>()`
  - [`backend/src/middlewares/rateLimiter.ts`](file:///d:/Final%20LMS/backend/src/middlewares/rateLimiter.ts): `express-rate-limit` default `MemoryStore`
- **Impact:** Restarting the backend immediately un-revokes logged-out tokens (valid for up to 24h), clears failed-login rate limits, and clears processed webhook deduplication history.
- **Remediation:** Persist `RevokedToken` and `WebhookEvent` in PostgreSQL via Prisma (auto-pruned by `expiresAt`), and reduce access token TTL (e.g., 15m access + DB-backed refresh token rotation).

### [SEC-05] MEDIUM — Missing Raw Body Capture for Inbound Webhook HMAC Signatures
- **Evidence:** [`backend/src/controllers/webhookController.ts`](file:///d:/Final%20LMS/backend/src/controllers/webhookController.ts#L30) (`const rawBody = (req as any).rawBody || JSON.stringify(req.body);`) vs. [`backend/src/app.ts`](file:///d:/Final%20LMS/backend/src/app.ts) (`express.json({ limit: '5mb' })` without `verify` callback).
- **Impact:** `req.rawBody` is never populated anywhere in `backend/src/`. Signatures computed over exact HTTP wire bytes fail or behave inconsistently if JSON whitespace or key order varies after parsing. Also `webhookController.ts:22` only checks replay timestamps *if* the optional timestamp header is supplied.
- **Remediation:** Add `verify: (req, _res, buf) => { (req as any).rawBody = buf.toString('utf8'); }` to `express.json(...)` in `app.ts` and require signed timestamp headers on `POST /api/v1/webhooks`.

### [SEC-06] MEDIUM — Stubbed Live Email Dispatch & Missing Frontend Password-Recovery Flow
- **Evidence:** [`backend/src/services/emailService.ts`](file:///d:/Final%20LMS/backend/src/services/emailService.ts#L194-L206) claims `// In production with live SMTP configured, dispatch via SMTP transport` but returns `ACCEPTED` without opening any SMTP socket (`nodemailer` is not installed). Meanwhile `frontend/src/App.tsx` and `LoginPage.tsx` expose no UI for `/forgot-password` or `/reset-password`.
- **Risk:** Admins deploying in `production` with `EMAIL_PROVIDER=smtp` assume password-reset and assessment emails are sent when zero emails ever leave the server.
- **Remediation:** Either install `nodemailer` (zero-cost open-source SMTP client) and send real SMTP messages when `SMTP_HOST` is configured, OR explicitly surface `EMAIL_TRANSPORT=DISABLED_LOCAL` status in `/admin/system` and Admin logs instead of claiming `ACCEPTED`.

### [SEC-07] LOW / OPERATIONAL — Inconsistent `validate()` Route Coverage, Weak Password Policy Depth, and `DROPPED` Flag Leak
- **Evidence:**
  - `GET /api/v1/courses/:id` ([`courseController.ts:181-182`](file:///d:/Final%20LMS/backend/src/controllers/courseController.ts#L181-L182)): sets `isEnrolled = true` whenever an `enrollment` row exists, even if `enrollment.status === 'DROPPED'`, granting `hasContentAccess = true` to dropped students on `GET /api/v1/courses/:id` (even though `getCourseModules` and `getLessonById` properly block `DROPPED`!).
  - [`backend/src/routes/adminRoutes.ts`](file:///d:/Final%20LMS/backend/src/routes/adminRoutes.ts) & [`courseRoutes.ts`](file:///d:/Final%20LMS/backend/src/routes/courseRoutes.ts): Some query/param endpoints validate manually inside controllers or skip UUID param validation (relying on Prisma/PostgreSQL errors).
  - [`backend/src/services/aiService.ts`](file:///d:/Final%20LMS/backend/src/services/aiService.ts): Ollama bound safely to `127.0.0.1:11434` (must remain excluded from Cloudflare Tunnel ingress rules!).
  - `LoginPage.tsx:280-322`: Quick Test Credentials demo buttons should be gated by `import.meta.env.DEV` or an explicit `VITE_ENABLE_DEMO_CREDENTIALS` flag before any external/public institutional launch.

---

## 3. Security Verification Checklist

| Control | Current Status | Notes |
| :--- | :--- | :--- |
| Password Hashing (`bcryptjs`) | Implemented | Cost factor verified in `passwordService.ts` |
| Role-Based Access Control (`requireRole`) | Implemented | Enforced server-side on admin & instructor routes |
| Ownership Check (AI Conversations) | Implemented & Verified | Cross-student reads/deletes return `403` |
| Ownership Check (Quizzes & Curriculum) | Implemented | `course.instructorId === user.id` checked |
| Ownership Check (Uploaded Files) | **Gap (`SEC-02`)** | Any Instructor can download another Instructor's course files |
| Prompt Injection & Integrity Filter | Implemented | Verified in unit & integration tests |
| SSRF Protection on External Links | Implemented | `externalResourceService.ts` blocks RFC-1918 & localhost |
| CSV Formula Injection Protection | Implemented | `sanitizeCsvField` prefixes `= + - @ \t \r` |
| Ollama & PostgreSQL Public Exposure | Blocked Locally | Bound to `127.0.0.1` in `.env` & Windows startup scripts; tunnel must route only `:5000` |
