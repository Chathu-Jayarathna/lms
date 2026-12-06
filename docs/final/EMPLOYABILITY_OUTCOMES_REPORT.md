# Employability Outcomes Report — TGL AI-Powered LMS

**Report Date:** 2026-12-06  
**Authoritative Framework Specification:** [`docs/product/EMPLOYABILITY_COMPETENCY_FRAMEWORK.md`](file:///d:/Final%20LMS/docs/product/EMPLOYABILITY_COMPETENCY_FRAMEWORK.md)

---

## 1. Objectives & Architectural Integration

The TGL LMS embeds measurable employability outcomes directly inside curriculum delivery, assessments, trainer feedback, and student evidence portfolios rather than maintaining an isolated skills checklist.

### 10 Core Institutional Competencies
Defined in [`schema.prisma`](file:///d:/Final%20LMS/backend/prisma/schema.prisma) (`Competency`, `CompetencyMapping`, `CompetencyEvidence`, `StudentCompetencyProfile`):
1. `COMP-COMM` — Communication
2. `COMP-TEAM` — Teamwork
3. `COMP-LEAD` — Leadership
4. `COMP-PROB` — Problem-Solving
5. `COMP-CRIT` — Critical Thinking
6. `COMP-DIGI` — Digital Literacy
7. `COMP-ADAP` — Adaptability
8. `COMP-PROF` — Professionalism
9. `COMP-TIME` — Time Management
10. `COMP-CARR` — Career Readiness

Each competency records structured descriptions, learning outcomes, observable behaviors, assessment criteria, three standard performance levels (`NOT_YET_DEMONSTRATED`, `DEVELOPING`, `DEMONSTRATED`), and evidence requirements.

---

## 2. Curriculum, Assessment & Evidence Linkage

Competencies connect across the full instructional hierarchy (`CompetencyTargetType`):
- **Programmes (`PROGRAMME`)**, **Courses (`COURSE`)**, **Modules (`MODULE`)**, **Lessons (`LESSON`)**, **Learning Activities (`ACTIVITY`)**
- **Assignments (`ASSIGNMENT`)**, **Quizzes (`QUIZ`)**, **Rubrics (`RUBRIC`)**, and **Rubric Criteria (`RUBRIC_CRITERION`)**

### Integrity Rules Enforced in Code (`competencyService.ts`)
1. **No Passive Completion Inflation:** Completing 100% of lessons (`LessonProgress`) never marks a competency `DEMONSTRATED` on its own.
2. **Evidence-Backed Mastery:** Attainment requires evaluated proof (`QUIZ_ATTEMPT`, `ASSIGNMENT_SUBMISSION`, `RUBRIC_CRITERION`, or explicit `TRAINER_EVALUATION`).
3. **Self-Submitted Student Evidence:** Student reflections (`POST /api/v1/student/competencies/:competencyId/evidence`) enter as `DEVELOPING` and require trainer verification or `>= 75%` evaluated mastery to promote to `DEMONSTRATED`.
4. **Recency-Weighted Proficiency:** `competencyService.recalculateStudentCompetencyProfile` weights `TRAINER_EVALUATION` (`1.5x`) and newest verified evaluation (`2x`) so learner progression reflects current capability.
5. **Certificate Gating Integration:** Courses configured with `certificateRequireCompetency = true` block certificate issuance (`403 CERTIFICATE_NOT_ELIGIBLE`) until all mapped competencies reach `DEMONSTRATED`.

---

## 3. Verified Implementation Evidence

- **Backend Automated Verification:** `tests/phase10_competency_engine.test.ts` (**5/5 passed** against PGlite) verified all 10 competency definitions, curriculum/assessment mappings, non-inflation on lesson-only completion, student evidence submission (`DEVELOPING`), rubric/quiz/trainer promotion to `DEMONSTRATED`, and cross-trainer authorization blocks (`403`).
- **Live API Verification (`2026-12-06`):** `GET /api/v1/student/competencies` returned **HTTP `200`** in **`33ms`** with **`10` active competency profiles** for `student@tgl.local`.
- **Cross-Module Consumption:** Competencies directly drive Phase 11 knowledge-gap recommendations, Phase 12 AI Coach employability guidance (`COMPETENCY_GUIDANCE`), Phase 14 certificate eligibility checks, and Phase 15 Student/Trainer/Admin competency analytics (`AdminReportsPage.tsx`, `StudentProgressPage.tsx`, `CourseTeachingHubPage.tsx`).
