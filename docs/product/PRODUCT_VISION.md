# Product Vision — TGL AI-Powered Learning Management System (LMS)

**Status:** Audit Baseline & Evolution Vision (Current Project Improvement Plan)  
**Target Domain:** Thakral Global Learning (TGL) — Employability Skills Development Programmes (`ESDP`), Corporate Training, Government-Funded Initiatives, and University/Vocational Partnerships  
**Deployment Model:** Zero-Cost Local Windows Host / Single-Origin Node + PostgreSQL + Local Ollama AI (`qwen2.5:7b` / `qwen2.5:3b`) with optional Cloudflare Tunnel remote access  

---

## 1. Executive Summary

Thakral Global Learning (TGL) already possesses a functioning full-stack LMS (`frontend` React 19 + TypeScript + Vite SPA, `backend` Express + TypeScript + Prisma ORM + PostgreSQL/PGlite API, and local zero-cost Ollama AI Tutor). However, an honest code and workflow audit reveals that the platform currently behaves like an **MVP LMS focused on structural courses + objective MCQ quizzes + general chat tutoring**, rather than a **complete institutional employability-readiness platform**.

Our vision is **not to rewrite or replace the existing system**, but to **evolve the existing codebase incrementally** into a reliable, secure, zero-cost, evidence-driven employability LMS fit for:
1. Universities & higher-education career centres.
2. Professional training institutes (ESDP cohorts, bootcamps).
3. Corporate upskilling and L&D programmes.
4. Government-funded workforce readiness initiatives.

---

## 2. Honest Assessment of Current vs. Target Product Position

| Dimension | Current State (Observed in Repo) | Target State (Incremental Evolution) |
| :--- | :--- | :--- |
| **Learning Delivery** | Text articles (`ARTICLE`), raw external URL cards (`VIDEO`, `LINK`), attachment download links (`DOCUMENT`), manual "Mark as Complete" (`LessonProgress`) | Embedded HTML5/YouTube/Vimeo video players, inline PDF/document preview, structured assignments with file/text submissions, module prerequisites, and cohort announcements linked by FK (`courseId`) |
| **Assessments** | Timed MCQs/True-False/Short-Answer quizzes with auto-grading (`quizController.ts`) and an Instructor manual grading endpoint/UI | Rubric-backed practical employability assignments (CVs, cover letters, mock interview reflections, case studies), partial/pending manual grading workflows (`SUBMITTED` state for `SHORT_ANSWER`), and randomized question banks |
| **Employability Outcomes** | 6 `ProgrammeType` enums (`ESDP`, `CORPORATE`, `GOVERNMENT`, `PROFESSIONAL`, `TECHNICAL`, `BOOTCAMP`) and a static UI callout (`StudentProgressPage.tsx:284-296`) saying "score >=70% to unlock program certification" — **no certificates, no competency taxonomy, no skills radar, no career portfolio** | Explicit Employability Competency Framework (Communication, Teamwork, Problem Solving, Digital Literacy, Career Readiness, Ethics), competency-tagged lessons/quizzes/assignments, verified completion certificates with QR/verification code, and learner skill transcripts |
| **AI Tutor (Zero-Cost Ollama)** | Multi-turn course/lesson-grounded chat, Q&A, concept explainer, summarizer, and practice quiz generator backed by `qwen2.5:7b`/`qwen2.5:3b` and PostgreSQL persistence (`AIConversation`, `AIMessage`) | RAG/full uploaded-document text extraction (PDF/DOCX chunking rather than 350-char snippet truncation in `aiController.ts:112`), rubric-aligned formative feedback, mock interview & CV critique modes grounded strictly in enrolled curriculum, plus streaming SSE responses |
| **Security & Reliability** | JWT Bearer + `HttpOnly` cookie, Zod schemas, HMAC webhooks, local uploads, PGlite/PostgreSQL. Notable gaps: dev login bypass active whenever `NODE_ENV !== 'production'`, cross-instructor file download IDOR (`uploadController.ts:87,166`), in-memory token revocation & rate-limiting, stubbed SMTP in `emailService.ts`, missing `rawBody` capture for webhooks | Persistent token revocation / refresh rotation, strict `course.instructorId` ownership on uploads/downloads, fail-closed production startup checks even behind demos/tunnels, real configurable SMTP (optional zero-cost relay) when configured, persistent rate limiting, and zero XSS exposure from `localStorage` tokens |
| **Operational / Zero-Cost Readiness** | Windows PowerShell lifecycle & backup scripts (`scripts/windows/`) work locally with PGlite + Ollama; `docker-compose.yml` & `nginx.conf` still reference legacy OpenAI env vars and 60s Nginx read timeout | Unified Docker Compose profile supporting Ollama (`host.docker.internal:11434`), PostgreSQL 16, >135s Nginx proxy timeouts, automated scheduled backups, and clear single-host Cloudflare Tunnel hardening |

---

## 3. Product Pillars (Grounded in Existing Modules)

1. **Pillar 1 — Cohort-Ready Curriculum & Multimedia Delivery**  
   Upgrade `CourseLearningPage.tsx` and `curriculumController.ts` so `VIDEO`, `DOCUMENT`, and `LINK` lessons render natively inline (using `externalResourceService.ts` which already parses embeds cleanly on the backend!) while preserving existing `Course` → `Module` → `Lesson` models and endpoints.
2. **Pillar 2 — Practical Employability Assessment & Credentials**  
   Extend existing `Quiz`, `QuizAttempt`, and `Enrollment` workflows with practical assignments, instructor rubrics, manual review queues (`AttemptStatus.SUBMITTED`), and verifiable PDF/HTML completion certificates upon 100% completion + passing threshold.
3. **Pillar 3 — Competency-Driven Progress & Analytics**  
   Unify `dashboardController.ts` and `analyticsController.ts` into one canonical progress calculation service, expand `User` profiles (`targetRole`, `bio`, `portfolioLinks` — already anticipated in `docs/PROJECT_REQUIREMENTS.md` FR-01.5), and connect every course/assessment to measurable employability competencies.
4. **Pillar 4 — Safe, Zero-Cost Local AI Coaching**  
   Preserve the 100% local Ollama (`qwen2.5:7b` / `qwen2.5:3b`) architecture with zero paid dependencies, concurrency guard (`MAX_CONCURRENT_LOCAL_INFERENCES = 2`), prompt-injection controls, and upgraded document indexing for uploaded course PDFs.
5. **Pillar 5 — Institutional Governance & Self-Hosted Resilience**  
   Harden `authController.ts`, `uploadController.ts`, `webhookController.ts`, `AdminReportsPage.tsx`, and `docker-compose.yml` so universities and training centres can audit every grade, enrollment, AI interaction, and user action reliably on modest hardware (16 GB RAM Windows or standard Linux VPS).

---

## 4. Non-Goals & Preserved Boundaries

- **Zero Mandatory Paid Services:** No OpenAI API key, paid vector DB, paid managed email SaaS, or commercial proctoring SDKs will be required to install, start, or operate the core LMS.
- **No Framework/DB Rewrite:** Keep React 19 + Vite + Tailwind 3, Express 4 + Zod, and Prisma 6 + PostgreSQL (`PGlite` dev fallback).
- **Backward Compatibility:** All existing `/api/v1/*` API contracts and existing database records (observed in `manifest.json`: 15 Users, 2 Programmes, 10 Courses, 22 AI Conversations, 50 AI Messages, 130 Audit Logs, etc.) are preserved via additive Prisma migrations.
