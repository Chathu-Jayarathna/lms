# Master Implementation Roadmap — TGL AI-Powered LMS

**Governing Rule:** Every phase upgrades the **existing repository (`d:\Final LMS`) incrementally** with additive Prisma migrations, backward-compatible `/api/v1/*` contracts, and **zero mandatory paid APIs**. No implementation begins until approved.

---

## Phase Overview

| Phase | Name | Primary Focus | Prerequisite |
| :--- | :--- | :--- | :--- |
| **Phase A** | Security & Schema Parity Hardening | Close critical/high security gaps (`SEC-01..SEC-07`), align UI/DB fields, update Docker/Nginx for zero-cost Ollama | Current baseline approved |
| **Phase B** | Learning Delivery & Progress Unification | Inline Video/PDF/Link players, canonical `progressService`, `MyCourses` Withdraw UI, Forgot/Reset Password UI, notification sync | Phase A |
| **Phase C** | Practical Employability Assessments & Certificates | Assignments, Instructor Rubrics, `SUBMITTED` manual grading queue for `SHORT_ANSWER`/essays, verifiable completion Certificates | Phase A–B |
| **Phase D** | Competency Matrix, Career Profiles & Full-Document RAG | `EMP-01..EMP-06` Competency tracking, Student career profiles (`targetRole`, `bio`, links), local PDF/DOCX text extraction (`LessonChunk`) + Ollama SSE streaming | Phase B–C |
| **Phase E** | Institutional Polish, Testing & Accessibility | Bulk Admin CSV user/enrollment tools, accessibility fixes (Modal focus trap), persistent Vitest/Playwright E2E expansion, Docker + Tunnel verification | Phase A–D |

---

## Detailed Phase Breakdown

### Phase A — Security, Schema Parity & Operational Parity
1. **Fix Cross-Instructor File IDOR (`SEC-02`):** Create `FileAsset` Prisma model; verify `course.instructorId === user.id` in `uploadController.ts` `downloadFile` and `getSignedDownloadUrl`; remove/sandbox `image/svg+xml`.
2. **Harden Login & Sessions (`SEC-01`, `SEC-03`, `SEC-04`):** Remove `name contains` login lookup (`authController.ts:156-170`); gate demo password shortcut strictly on `ALLOW_DEMO_LOGIN_SHORTCUT === 'true'`; persist `RevokedToken` & `WebhookEvent` in PostgreSQL; migrate browser SPA from `localStorage` JWT to cookie+CSRF.
3. **Fix Webhook & Enrollment Edge Cases (`SEC-05`, `SEC-07`):** Capture `req.rawBody` in `app.ts`; fix `courseController.ts:182` so `DROPPED` enrollments never report `isEnrolled: true`.
4. **Honest Email Status (`SEC-06`):** Wire optional open-source `nodemailer` transport only when SMTP credentials exist; otherwise surface clear `IN_APP_ONLY` telemetry rather than simulated `ACCEPTED`.
5. **Additive Schema Parity Migration:** Add `Lesson.durationMinutes`, `QuizAttempt.overallFeedback`/`gradedById`/`gradedAt`, `Quiz.passingPercentage`, `CourseAnnouncement` (replacing fragile title-prefix filtering).
6. **Container Config Parity:** Update `docker-compose.yml` (`AI_PROVIDER=ollama`, `OLLAMA_BASE_URL=http://host.docker.internal:11434`, persistent `uploads` volume) and `frontend/nginx.conf` (`proxy_read_timeout 180s`).

### Phase B — Rich Curriculum Delivery & Canonical Analytics
1. **Canonical `progressService.ts`:** Unify `/student/dashboard`, `/student/progress`, Instructor gradebook, and Admin reports around one consistent formula excluding `DROPPED` lessons.
2. **Inline Multimedia Player (`CourseLearningPage.tsx`):** Render embedded YouTube/Vimeo `<iframe>` / HTML5 `<video>` (leveraging `externalResourceService`), inline PDF preview + signed download button, and styled `LINK` resource cards.
3. **Complete Existing Backend-Only Flows in UI:**
   - Add `/forgot-password` & `/reset-password` pages + link on `LoginPage.tsx`.
   - Add `"Drop / Withdraw"` confirmation flow on `MyCoursesPage.tsx` using existing `POST /drop`.
   - Lift notification unread count into shared context/event so badge updates live after marking read.

### Phase C — Practical Employability Assessments & Verified Credentials
1. **Assessments Enhancement:** Keep `SHORT_ANSWER` / essay attempts in `AttemptStatus.SUBMITTED` when manual grading is required; surface `"Pending Review"` badge cleanly across Instructor & Student views.
2. **Assignments & Rubrics:** Add `Assignment`, `Rubric`, `AssignmentSubmission` models & UI so students upload CVs, cover letters, and case-study deliverables evaluated against transparent rubrics.
3. **Verifiable Completion Certificates:** Replace static `StudentProgressPage.tsx` callout with real `Certificate` generation (PDF/printable HTML + public `/verify/:code` endpoint) unlocked upon 100% completion + passing assessments.

### Phase D — Competency Framework, Career Profiles & Full-Document AI
1. **Student Employability Profiles:** Extend `User` & `ProfilePage.tsx` (`targetJobRole`, `bio`, `portfolioLinks`) per FR-01.5.
2. **Competency Framework (`EMP-01..EMP-06`):** Add `Competency` & `CourseCompetency` tagging; render Learner Competency Readiness breakdown and Institutional Admin cohort attainment exports.
3. **Full Uploaded-Document AI Grounding + Streaming:** Extract text from uploaded course PDFs/DOCX locally (`pdf-parse` / `mammoth` -> `LessonChunk` table) so Ollama answers questions using full lecture PDFs rather than `350`-char excerpts, streamed over SSE.

### Phase E — Institutional Scale, Accessibility & Verification Expansion
1. **Admin Cohort Controls:** Wire existing Admin on-behalf enrollment API into UI + bulk CSV user/enrollment import + `/uploads/cleanup` trigger in `/admin/system`.
2. **Accessibility & Refactoring:** Add keyboard focus-trap & focus-return to `Modal.tsx`; modularize `quizController.ts` (`1,775` lines) & `dashboardController.ts` (`1,082` lines); eliminate React `act(...)` test warnings; expand live Chromium E2E tests to cover full quiz submission, manual grading, and file uploads.
