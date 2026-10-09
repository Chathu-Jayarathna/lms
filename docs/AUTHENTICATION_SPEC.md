# Authentication & Session Security Specification

## AI-Powered Learning Management System (LMS) for Employability Skills Development
**Client Organization**: Thakral Global Learning (TGL)  
**Authentication Standard**: JWT + HttpOnly Session Cookies with Role-Based Access Control (RBAC)  
**Last Updated**: October 9, 2026  

---

## 1. Architectural Strategy & Design

Authentication in the TGL LMS is designed according to defense-in-depth principles:
* **Stateless Tokens with Server-Side Revocation**: JSON Web Tokens (JWT) contain verified identity claims (`userId`, `email`, `role`, and unique `jti`).
* **Secure Token Delivery**:
  * Emitted as both a Bearer token in the JSON response payload and stored in an `HttpOnly`, `SameSite=Lax`, `Secure` (production) browser cookie (`access_token`).
  * **Strict Storage Rule**: The application client MUST NEVER store privileged tokens in browser `localStorage` or `sessionStorage` (preventing Cross-Site Scripting [XSS] token exfiltration).
* **Cryptographic Password Hashing**: Passwords are saved strictly as salted cryptographic hashes generated using `bcrypt` (10 rounds) or Argon2id. Raw passwords and password hashes are permanently excluded from API responses and log files.

---

## 2. Token Lifecycle & Specifications

| Property | Value | Security Rationale |
| :--- | :--- | :--- |
| **Algorithm** | HMAC-SHA256 (`HS256`) | Cryptographically signed using 256-bit `JWT_SECRET` |
| **Token Lifetime** | 24 Hours (`24h`) | Limits window of opportunity in event of credential leak |
| **Issuer (`iss`)** | `tgl-lms-auth` | Prevents cross-service token confusion |
| **Token Identifier (`jti`)** | UUIDv4 | Unique identifier per token used for instant revocation |
| **Cookie Name** | `access_token` | Standardized session cookie |
| **Cookie Flags** | `HttpOnly`, `Secure` (prod), `SameSite=Lax` | Protects against XSS and CSRF attacks |

---

## 3. Core Authentication Workflows

### 3.1 Account Registration (`POST /api/auth/register`)
1. Accepts `{ name, email, password }`.
2. Validates payload using Zod `registerSchema` (valid email, minimum 8 characters, uppercase, lowercase, and numeric character).
3. **Privilege Escalation Defense**:
   * The `role` property in public registration is strictly constrained to `STUDENT`.
   * Any attempt to register an `INSTRUCTOR` or `ADMIN` account publicly is rejected with a `422 Unprocessable Entity` validation error.
   * Administrative and Instructor accounts must be provisioned via database seed scripts or authenticated administrative user creation.
4. Generates a signed JWT, sets the HttpOnly cookie, logs the event in `AuditLog`, and returns the sanitized user profile.

### 3.2 User Login (`POST /api/auth/login`)
1. Accepts `{ email, password }`.
2. Enforces strict IP rate limiting (`10 attempts / 15 minutes`) via `authRateLimiter`.
3. If the user does not exist or password comparison fails:
   * Returns a generic `401 Unauthorized` with error code `INVALID_CREDENTIALS` ("Invalid email or password").
   * **Account Enumeration Defense**: The server returns identical generic error messages and response times regardless of whether the email exists.
4. **Account Lifecycle Verification**:
   * If `accountStatus !== 'ACTIVE'` (e.g. `SUSPENDED` or `INACTIVE`), returns `403 Forbidden` (`ACCOUNT_DISABLED`).
5. On success, issues signed JWT, sets the cookie, emits an `AuditLog` entry, and returns sanitized user data.

### 3.3 Session Termination & Logout (`POST /api/auth/logout`)
1. Extracts the token from either the `Authorization: Bearer` header or `access_token` cookie.
2. **Server-Side Token Revocation**:
   * Extracts the unique token identifier (`jti`) and adds it to the token revocation blacklist (`tokenService.revokeToken`).
   * Any subsequent API requests presenting this revoked token are immediately rejected with `401 Unauthorized` (`TOKEN_REVOKED`).
3. Clears the HttpOnly session cookie via `res.clearCookie('access_token')`.

### 3.4 Current User Profile (`GET /api/auth/me`)
1. Authenticated via `authenticateUser` middleware (checks Bearer token or HttpOnly cookie).
2. Verifies cryptographic signature, expiration, and checks the blacklist.
3. Retrieves current user status from the database.
4. Attaches sanitized user to `req.user` (`id`, `name`, `email`, `role`, `accountStatus`). `passwordHash` is NEVER attached.

### 3.5 Password Recovery & Single-Use Reset (`POST /api/auth/forgot-password` & `POST /api/auth/reset-password`)
1. **Password Reset Request**:
   * Accepts `{ email }`.
   * Enforces rate limiting.
   * If the account exists, creates a single-use cryptographic token expiring in 15 minutes.
   * The token embeds a SHA-256 fingerprint of the user's current password hash.
   * **Enumeration Defense**: The endpoint always returns:
     `"If an account with that email exists, password reset instructions have been sent."`
2. **Password Reset Execution**:
   * Accepts `{ token, newPassword }`.
   * Validates new password strength.
   * Verifies the token signature and expiration.
   * Compares the token fingerprint against the current database password hash.
   * **Guaranteed Single-Use**: As soon as the password is updated, the database password hash changes, permanently invalidating the token. Any replay attempt fails with `TOKEN_ALREADY_USED`.
   * The token's `jti` is also explicitly revoked.
   * Records `PASSWORD_RESET_COMPLETED` in `AuditLog`.

---

## 4. Administrative Role Protection

All administrative routes (`/api/admin/*`, `/api/v1/admin/*`) are protected by a chain of two server-side middlewares:
```ts
adminRouter.use(authenticateUser);
adminRouter.use(requireRole(Role.ADMIN));
```
* If an unauthenticated user attempts access -> `401 Unauthorized`.
* If a valid `STUDENT` or `INSTRUCTOR` attempts access -> `403 Forbidden` with code `FORBIDDEN` ("Access denied. Insufficient role permissions.").
