# Administrator User Guide — TGL AI-Powered LMS

Welcome to the **Thakral Global Learning (TGL) AI-Powered LMS** Administrator Workspace.

---

## 1. Initial Provisioning & Governance Overview
- Never use seeded development passwords in production (`db:seed` is blocked automatically when `NODE_ENV=production`). Provision your first production admin safely with:
  ```powershell
  npm run admin:provision
  ```
- Sign in at `/login` to access **Admin Overview** (`/admin/dashboard`) displaying platform-wide student, approved trainer, programme, course completion, and assessment pass KPIs.

## 2. User, Role & Trainer Approval Management
Open **User & Role Access** (`/admin/users`):
- Search and filter users by role (`STUDENT`, `INSTRUCTOR`, `ADMIN`), account status (`ACTIVE`, `SUSPENDED`, `INACTIVE`), or trainer approval status.
- Create accounts directly, inspect user timelines (`/admin/users/:id`), update roles/status (protected against self-demotion and removing the last active administrator), approve/reject pending trainers, and execute bulk user governance actions.

## 3. Organization, Departments & Cohorts
Open **Organization & Cohorts** (`/admin/organization`):
- Configure institution profile and settings.
- Create and manage **Departments** and assign learners/staff.
- Create **Cohorts / Training Groups**, enroll cohort members, and assign `LEAD_TRAINER`, `CO_TRAINER`, or `MENTOR` roles per programme.

## 4. Programmes, Course Approval & Learning Paths
- **Training Programmes (`/admin/programmes`):** Create and maintain `ESDP`, `CORPORATE`, `GOVERNMENT`, and `PROFESSIONAL` programme streams.
- **Curriculum & Courses (`/admin/courses`):** Review courses submitted by trainers, inspect syllabus/competency readiness, and approve/publish or reject with audit trails. Configure multi-course **Learning Paths** with ordered steps and prerequisites.

## 5. Platform Analytics, Competency Distribution & Certificate Oversight
Open **Platform Reports** (`/admin/reports`):
- **Real-Time Analytics:** Analyze enrollment vs. completion trends, assessment score bands, engagement events, programme performance, and institutional competency attainment across `COMP-COMM` – `COMP-CARR`. Filter by date range, programme, or course and download formula-sanitized CSV exports.
- **Certificates & Credentials:** Inspect issued/revoked credentials, download official certificate PDFs, review certificate **Audit Trails**, issue programme/course certificates for eligible learners, or **Revoke** compromised/erroneous credentials with a mandatory audit reason (immediately updating `/verify/:code`).

## 6. System Health, Audit Logs & Operations
Open **System Health** (`/admin/system`) or public `/diagnostics` for live database connectivity, AI provider status (`ollama` / `qwen2.5:7b`), email transport configuration, and immutable `AuditLog` inspection. Use `scripts/windows/backup-lms.ps1` and `restore-lms.ps1` for SHA-256 verified backups.
