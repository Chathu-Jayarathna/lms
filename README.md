# Thakral Global Learning (TGL) LMS

**AI-Powered Learning Management System for Employability Skills Development**  
*Zero-Cost Local-First Architecture • Employability Competency Engine • Analytics & Certificates*

[![TypeScript](https://img.shields.io/badge/TypeScript-Strict%20Mode-blue.svg)]()
[![ESLint](https://img.shields.io/badge/ESLint-0%20Warnings-brightgreen.svg)]()
[![Backend Tests](https://img.shields.io/badge/Backend%20Tests-34%20Suites%20(468%20Passed%20|%201%20Skipped)-blue.svg)]()
[![Frontend Tests](https://img.shields.io/badge/Frontend%20Tests-8%20Suites%20(82%20Passed)-blue.svg)]()
[![Zero-Cost AI](https://img.shields.io/badge/Local%20AI-Ollama%20qwen2.5%3A7b-success.svg)]()

---

## 1. System Overview

The Thakral Global Learning (TGL) LMS is an integrated full-stack educational platform built for Employability Skills Development Programmes (ESDP), corporate vocational training, and career readiness.

### Core Platform Capabilities
* **Three Role-Scoped Workspaces:**
  * **Student Portal:** Course discovery with prerequisite enforcement, multi-format curriculum player, bookmarks, discussions, assignment submissions, timed assessments, 10-competency employability profile, rules-based learning recommendations/goals, numbered PDF certificates, notifications/preferences, and local AI academic coaching.
  * **Instructor / Trainer Workspace:** Course authoring & versioning, curriculum & versioned material uploads, competency mapping, assignment/rubric authoring, private trainer feedback attachments, training sessions & attendance, question bank, manual grading, and portfolio analytics.
  * **Administrator Workspace:** Organization/departments/cohorts governance, user/role/trainer-approval workflows, programme & course approval oversight, institutional analytics & CSV exports, certificate issuance/revocation & audit trail, and system health telemetry.
* **Zero-Cost Local AI Learning Intelligence (`AI_PROVIDER=ollama`):**
  * Course-grounded Q&A, structured concept explanations & workplace exercises, study plans, revision questions, formative practice quiz generation (`isPractice: true`), knowledge-gap analysis, performance review, and employability skill guidance powered locally by Ollama (`qwen2.5:7b` default, `qwen2.5:3b` fast CPU fallback) with zero mandatory paid API keys.
* **Security, Storage & Reliability:**
  * `HttpOnly; SameSite=Lax` cookies (`Secure` promoted behind HTTPS proxies), JWT revocation (`RevokedToken`), RBAC & IDOR enforcement, CSRF origin protection, dynamic reverse-proxy-aware CORS, authenticated private storage (`UPLOAD_DIR` + `StoredFile` SHA-256 + magic-byte/heuristic scanning + streaming `Range` downloads), and bounded TTL read caching.

---

## 2. Architecture & Technology Stack

```text
[ Web Browser Client (React 19 + TypeScript + Vite + Tailwind CSS) ]
        |
        v  (Single-Origin HTTPS / Cloudflare Tunnel or Localhost :5000)
[ Backend: Node.js + Express + Prisma 6 ORM + Zod ]
        |
        +---> [ PostgreSQL 15+ / Persistent PGlite (43 Normalized Models, 127.0.0.1:5432) ]
        |
        +---> [ Local Ollama Inference Engine (qwen2.5:7b / qwen2.5:3b, 127.0.0.1:11434) ]
        |
        +---> [ Private Persistent Local File Vault (backend/uploads + StoredFile DB) ]
```

---

## 3. Final Acceptance & Project Documentation

Final acceptance evidence, evaluations, and role guides reside in [`docs/final/`](file:///d:/Final%20LMS/docs/final):

| Document | Description |
| :--- | :--- |
| **[`FINAL_PRODUCT_ACCEPTANCE_REPORT.md`](file:///d:/Final%20LMS/docs/final/FINAL_PRODUCT_ACCEPTANCE_REPORT.md)** | Holistic functional, technical, product, and deployment readiness verdict. |
| **[`FINAL_FEATURE_COMPLETENESS_MATRIX.md`](file:///d:/Final%20LMS/docs/final/FINAL_FEATURE_COMPLETENESS_MATRIX.md)** | Honest feature-by-feature classification (`Verified`, `Implemented`, `Partial`, `Missing`, `Blocked`). |
| **[`FINAL_TEST_RESULTS.md`](file:///d:/Final%20LMS/docs/final/FINAL_TEST_RESULTS.md)** | Observed automated suites (`34` backend, `8` frontend), build, lint, typecheck, and live checks. |
| **[`FINAL_SECURITY_REVIEW.md`](file:///d:/Final%20LMS/docs/final/FINAL_SECURITY_REVIEW.md)** | Auth, RBAC, IDOR, CSRF, storage security, secret hygiene, and `npm audit --omit=dev` status. |
| **[`AI_EVALUATION_REPORT.md`](file:///d:/Final%20LMS/docs/final/AI_EVALUATION_REPORT.md)** | Live `qwen2.5:7b` evaluation cases (grounding, unsupported prompts, recommendations, quizzes, gaps, auth). |
| **[`EMPLOYABILITY_OUTCOMES_REPORT.md`](file:///d:/Final%20LMS/docs/final/EMPLOYABILITY_OUTCOMES_REPORT.md)** | 10-competency framework integration, evidence integrity rules, and verification results. |
| **[`KNOWN_LIMITATIONS.md`](file:///d:/Final%20LMS/docs/final/KNOWN_LIMITATIONS.md)** | Zero-cost external dependency audit, hardware/CPU latency limits, and future roadmap. |
| **[`USER_GUIDE_STUDENT.md`](file:///d:/Final%20LMS/docs/final/USER_GUIDE_STUDENT.md)** | Student portal walkthroughs (courses, discussions, assignments, quizzes, AI, certificates). |
| **[`USER_GUIDE_TRAINER.md`](file:///d:/Final%20LMS/docs/final/USER_GUIDE_TRAINER.md)** | Trainer portal walkthroughs (curriculum, teaching hub, grading, competencies, analytics). |
| **[`USER_GUIDE_ADMIN.md`](file:///d:/Final%20LMS/docs/final/USER_GUIDE_ADMIN.md)** | Administrator walkthroughs (organization, cohorts, approvals, reports, certificate governance). |
| **[`INSTALLATION_AND_DEPLOYMENT_GUIDE.md`](file:///d:/Final%20LMS/docs/final/INSTALLATION_AND_DEPLOYMENT_GUIDE.md)** | Setup, Windows single-origin scripts, backup/restore, Docker Compose, and Cloudflare Tunnel. |

Additional technical and phase reports remain indexed in [`docs/`](file:///d:/Final%20LMS/docs).

---

## 4. Quickstart (Windows Single-Origin & Local Development)

### Option 1: Compiled Windows Single-Origin Mode (Recommended)
```powershell
# Start local Ollama + persistent DB + Backend serving built Frontend (:5000)
powershell -ExecutionPolicy Bypass -File .\scripts\windows\start-lms.ps1 -LocalOnly

# Optional: Expose port 5000 securely over Cloudflare Tunnel (requires cloudflared CLI)
powershell -ExecutionPolicy Bypass -File .\scripts\windows\start-remote-tunnel.ps1

# Backup & restore (with SHA-256 manifest verification)
powershell -ExecutionPolicy Bypass -File .\scripts\windows\backup-lms.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\windows\restore-lms.ps1
```

### Option 2: Native Development Mode
```powershell
npm install
cp backend/.env.example backend/.env
npm run dev
```
* **Frontend:** `http://localhost:5173` (dev) or `http://127.0.0.1:5000` (single-origin build)
* **Health Check:** `http://127.0.0.1:5000/api/v1/health`

---

## 5. Development Accounts & Admin Provisioning

* **Production:** `npm run db:seed` is blocked automatically (`NODE_ENV=production`). Provision your administrator via `npm run admin:provision`.
* **Development Personas (local evaluation only):**
  * UI Seeded Accounts (`Password123!`): `admin@tgl.local`, `instructor@tgl.local`, `student@tgl.local`
  * Extended Seed Personas (`DevDemoPassword123!`): `dev.admin@test.tgl.local`, `dev.trainer.marcus@test.tgl.local`, `dev.student.alex@test.tgl.local`, `dev.student.priya@test.tgl.local`

---

## 6. Verification Commands & Latest Observed Results

```powershell
npm run test:backend    # 34/34 suites passed (468 passed, 1 skipped live OpenAI key check)
npm run test:frontend   # 8/8 suites passed (82 passed)
npm run typecheck       # Exit 0 across backend and frontend
npm run lint            # Exit 0 across backend and frontend
npm run build           # Exit 0 (Vite main entry: 294.55 kB / 84.57 kB gzipped)
```

---

## 7. Attribution

Developed for **Thakral Global Learning (TGL)**.  
Project Author: Wanniarachchillage Chathushi Dilhari Jayarathna.  
Supervised by: Mr. Suryanto.  
All Rights Reserved.
