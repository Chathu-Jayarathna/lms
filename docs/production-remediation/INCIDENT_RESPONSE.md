# Operational Incident Response, Alerting & Troubleshooting Runbook

**Document:** Authoritative Operational Incident Response Manual  
**Project:** Thakral Global Learning (TGL) LMS for Employability Skills Development  
**Auditor:** Automated Engineering Quality Verification Engine  
**Version:** 1.0.0  
**Status:** **OPERATIONAL & ACTIVE**  

---

## 1. Incident Severity Classification Matrix

| Severity Level | Definition | SLA: First Response | SLA: Target Resolution | Examples |
| :---: | :--- | :---: | :---: | :--- |
| **SEV-1 (Critical Outage)** | Complete service unavailability, catastrophic database failure, or critical security breach impacting all users. | **< 15 minutes** | **< 2 hours** | - Database down, all API calls failing (`503 Service Unavailable`).<br>- Production frontend inaccessible.<br>- Active credential leak or unauthorized administrative access. |
| **SEV-2 (Major Degradation)** | Core workflows impaired for a significant subset of users; key integrations failing without full outage. | **< 30 minutes** | **< 4 hours** | - Students unable to submit quizzes.<br>- File uploads failing due to disk pressure.<br>- Transactional email delivery completely stalled. |
| **SEV-3 (Minor Degradation)** | Non-critical functionality degraded with available workarounds. System remains operational. | **< 2 hours** | **< 24 hours** | - OpenAI AI assistant returning offline fallback due to provider rate limit.<br>- Admin analytics chart rendering slowly.<br>- Minor non-blocking UI layout glitches. |
| **SEV-4 (Informational / Inconvenience)** | Routine cosmetic anomalies, minor documentation questions, non-urgent feature requests. | **< 1 business day** | Next release cycle | - Typo in lesson summary.<br>- Minor audit log formatting nuance. |

---

## 2. Standard Incident Lifecycle

```
[ Incident Detection ] (Alert / Health Probe Failure / User Report)
         |
         v
[ 1. Triage & Severity Assignment ] (Designate Incident Commander)
         |
         v
[ 2. Containment & Mitigation ] (Failover, Rate Limit, Secret Revocation)
         |
         v
[ 3. Eradication & Root Cause Resolution ] (Fix Bug, Restore DB, Scale Disk)
         |
         v
[ 4. Verification & Recovery ] (Health Probe Verification, Smoke Tests)
         |
         v
[ 5. Post-Incident Review (PIR) ] (Publish Blameless Post-Mortem within 48h)
```

---

## 3. Incident Troubleshooting Runbooks

### Runbook 1: Database Unavailability / Outage (503 Service Unavailable)
* **Symptom:** Ingress load balancers return HTTP 503; backend readiness probe (`GET /health/ready`) returns `status: unready`.
* **Diagnostic Steps:**
  1. Inspect container status:
     ```bash
     docker compose ps
     ```
  2. Inspect PostgreSQL container logs:
     ```bash
     docker compose logs --tail=100 postgres
     ```
  3. Verify PostgreSQL network listener:
     ```bash
     docker compose exec postgres pg_isready -U lms_user -d tgl_lms
     ```
* **Remediation:**
  1. If PostgreSQL container terminated due to OOM:
     - Increase host RAM or adjust `shared_buffers` in `postgresql.conf`.
     - Restart database container: `docker compose restart postgres`.
  2. If connection pool exhausted:
     - Check active backend connections:
       ```sql
       SELECT count(*), state FROM pg_stat_activity GROUP BY state;
       ```
     - Restart backend containers to recycle connection pools.
  3. If database corrupted:
     - Follow [`BACKUP_AND_RESTORE.md`](file:///d:/Final%20LMS/docs/production-remediation/BACKUP_AND_RESTORE.md) to restore from the latest verified snapshot.

---

### Runbook 2: Storage Volume Full / Upload Failure
* **Symptom:** File uploads fail with HTTP 500 (`ENOSPC: no space left on device`).
* **Diagnostic Steps:**
  1. Inspect host disk usage:
     ```bash
     df -h
     ```
  2. Check uploads volume size:
     ```bash
     du -sh /var/lib/docker/volumes/tgl_lms_uploads_data/_data
     ```
* **Remediation:**
  1. Trigger automated orphan file cleanup via administrative API:
     ```bash
     curl -X POST http://localhost:5000/api/v1/uploads/cleanup \
       -H "Authorization: Bearer <ADMIN_TOKEN>"
     ```
  2. Clean dangling Docker build layers:
     ```bash
     docker image prune -f
     ```
  3. Expand underlying host volume or attach expanded EBS/Persistent Disk.

---

### Runbook 3: Third-Party Provider Outages (OpenAI / SMTP)
* **Symptom:** AI assistant returns fallback answers or errors; emails fail to dispatch.
* **OpenAI API Outage or Quota Exhaustion:**
  - **Behavior:** The LMS AI assistant automatically degrades gracefully to offline pedagogical guidance. It NEVER returns fabricated answers or crashes the application.
  - **Remediation:**
    1. Inspect OpenAI status dashboard (`https://status.openai.com`).
    2. Check API usage quotas and billing credits on platform.openai.com.
    3. If rotating keys: update `OPENAI_API_KEY` in `.env` and run `docker compose up -d backend`.
* **SMTP Provider Failure:**
  - **Behavior:** Outbound emails are queued in the transactional delivery table with status `FAILED` and recorded error messages.
  - **Remediation:**
    1. Check SMTP credentials and port configuration (587 STARTTLS vs 465 SSL).
    2. Test direct SMTP handshake via `openssl s_client -connect smtp.mailgun.org:587 -starttls smtp`.
    3. Switch to secondary SMTP relay in `.env` if primary vendor experiences an extended outage.

---

### Runbook 4: Secret Compromise & Emergency Secret Rotation
* **Symptom:** `JWT_SECRET`, database password, or webhook secret suspected of exposure.
* **Remediation:**
  1. **JWT Secret Rotation:**
     - Generate new high-entropy secret: `NEW_JWT=$(openssl rand -base64 32)`.
     - Update `JWT_SECRET` in `.env`.
     - Restart backend: `docker compose up -d backend`.
     - *Impact:* All active student, instructor, and admin sessions are invalidated immediately, forcing re-authentication with current credentials.
  2. **Database Password Rotation:**
     - Alter password in PostgreSQL:
       ```sql
       ALTER USER lms_user WITH PASSWORD 'NewUltraSecurePassword2026!';
       ```
     - Update `DATABASE_URL` in `.env`.
     - Restart backend: `docker compose up -d backend`.
  3. **Webhook Secret Rotation:**
     - Generate new `WEBHOOK_SECRET` and update both `.env` and external third-party webhook sender configurations.

---

### Runbook 5: Account Recovery & Administrator Lockout
* **Symptom:** Administrator password forgotten, or last administrator account deactivated.
* **Remediation:**
  1. The platform prohibits deactivation of the last active administrator via API guard REM-11.
  2. To create or reset an emergency administrator account directly on the host:
     ```bash
     docker compose exec backend npm run admin:provision
     ```
  3. Follow interactive prompts to enter email, name, and new password. The utility upserts the user with `Role.ADMIN` and `AccountStatus.ACTIVE`.

---

## 4. Post-Incident Review (PIR) Template

Publish within 48 hours of any SEV-1 or SEV-2 incident:

```markdown
# Post-Incident Review (PIR) - [Incident Title]
**Date:** YYYY-MM-DD  
**Severity:** SEV-1 / SEV-2  
**Incident Commander:** [Name]  
**Duration:** [Start Time] to [Resolution Time] (Total: Xh Ym)  

## Summary
Brief 2-3 sentence overview of what broke, the user impact, and how it was resolved.

## Impact
- Total users affected:
- Failed transactions / uploads / quiz attempts:
- Service availability impact:

## Root Cause
Detailed technical explanation of the trigger and underlying systemic vulnerability.

## Timeline (UTC)
- HH:MM - First anomaly detected by [monitoring / user].
- HH:MM - Incident Commander paged; SEV-X declared.
- HH:MM - Containment action applied.
- HH:MM - Root cause identified.
- HH:MM - Fix deployed and verified.
- HH:MM - All health probes green; incident resolved.

## Action Items & Preventative Measures
1. [Preventative Engineering Fix] - Owner: [Engineer] - Due: [Date]
2. [Monitoring / Alert Improvement] - Owner: [Engineer] - Due: [Date]
```
