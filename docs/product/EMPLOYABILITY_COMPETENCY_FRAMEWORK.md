# TGL LMS Employability Competency Framework (Phase 10)

## 1. Framework Design Principles

The TGL LMS Employability Competency Engine embeds employability skills directly into **Programmes**, **Courses**, **Modules**, **Lessons**, **Quizzes**, **Practical Assignments**, **Grading Rubrics**, **Rubric Criteria**, **Trainer Evaluations**, and **Student Evidence Portfolios**. Rather than treating soft and workplace skills as an isolated checklist, every competency milestone is backed by auditable database evidence.

### Critical Evidence Integrity Rule
- **Course or lesson completion (`100%` progress / `Enrollment.status = COMPLETED`) NEVER automatically marks a competency `DEMONSTRATED`.**
- Competency attainment requires explicit **evaluated evidence**:
  - Graded Quizzes (`QUIZ_ATTEMPT`)
  - Graded Assignments (`ASSIGNMENT_SUBMISSION`)
  - Rubric Criterion Evaluations (`RUBRIC_CRITERION`)
  - Direct Trainer Evaluations (`TRAINER_EVALUATION`)
- Self-submitted student portfolio reflections (`STUDENT_EVIDENCE`) are recorded at **`DEVELOPING`** and require trainer verification or graded assessment (`>= 75%`) to reach **`DEMONSTRATED`**.

---

## 2. Standard Performance Levels

| Level | Enum Status | Proficiency Threshold | Definition |
| :--- | :--- | :--- | :--- |
| **Not Yet Demonstrated** | `NOT_YET_DEMONSTRATED` | `0%` (No verified evidence) | Learner has not yet completed a mapped assessment, graded assignment, rubric criterion, or trainer evaluation for this competency (even if course lessons are 100% completed). |
| **Developing** | `DEVELOPING` | `1% – 74.9%` OR unreviewed `STUDENT_EVIDENCE` | Learner shows emerging capability through formative quizzes/assignments scoring below mastery (`< 75%`), self-submitted portfolio artifacts awaiting trainer verification, or trainer coaching feedback. |
| **Demonstrated** | `DEMONSTRATED` | `>= 75%` recency-weighted verified mastery OR explicit Trainer `DEMONSTRATED` evaluation | Learner reliably applies observable workplace behaviors under assessment conditions and meets or exceeds organizational standards with verified evidence. |

### Recency-Weighted Proficiency Calculation
When multiple verified evaluations exist for a learner and competency (`QUIZ_ATTEMPT`, `ASSIGNMENT_SUBMISSION`, `RUBRIC_CRITERION`, `TRAINER_EVALUATION`), `competencyService.recalculateStudentCompetencyProfile` weights `TRAINER_EVALUATION` at `1.5x` and applies a `2x` recency multiplier to the newest verified evaluation so learner growth from early formative `DEVELOPING` attempts (`~50%`) to later summative mastery (`>= 75%`) accurately reflects current workplace readiness.

---

## 3. Core 10 Employability Competencies

### 1. Communication (`COMP-COMM`)
- **Description:** Conveys ideas clearly, accurately, and empathetically across written, verbal, and digital workplace formats.
- **Learning Outcomes:**
  - Structure stakeholder briefings with executive clarity and concise recommendations.
  - Tailor tone, medium, and technical depth to diverse audiences.
  - Practice active listening and summarize action items accurately.
- **Observable Behaviors:**
  - Delivers structured written briefs free of ambiguity.
  - Asks clarifying questions during client or peer discussions.
  - Responds constructively and promptly in team channels and presentations.
- **Assessment Criteria:** Achieve `>= 75%` on mapped communication assessments, briefing assignments, or rubric criteria, or receive trainer `DEMONSTRATED` endorsement.
- **Evidence Requirements:** Graded communication brief, presentation rubric evaluation, or verified trainer observation.

### 2. Teamwork (`COMP-TEAM`)
- **Description:** Collaborates constructively across diverse groups, shares accountability, and supports collective goals.
- **Learning Outcomes:**
  - Contribute equitably to group deliverables and sprint milestones.
  - Resolve interpersonal disagreements constructively without escalation failure.
  - Integrate peer feedback into shared team outputs.
- **Observable Behaviors:**
  - Shares blockers transparently and assists teammates ahead of deadlines.
  - Credits peer contributions and honors group norms.
  - Participates actively in retrospectives and peer reviews.
- **Assessment Criteria:** Achieve `>= 75%` on collaborative project rubrics or receive verified trainer endorsement after peer/cohort observation.
- **Evidence Requirements:** Graded group deliverable rubric, retrospective reflection validated by trainer, or peer collaboration evaluation.

### 3. Leadership (`COMP-LEAD`)
- **Description:** Inspires alignment, takes ownership under ambiguity, delegates fairly, and drives outcomes with accountability.
- **Learning Outcomes:**
  - Align a team around clear goals, owners, and measurable timelines.
  - Coach peers through obstacles while taking responsibility for team quality.
  - Facilitate decision-making when trade-offs arise.
- **Observable Behaviors:**
  - Voluntarily steps up to organize workflows and unblock peers.
  - Models ethical ownership when issues occur rather than deflecting blame.
  - Delegates responsibilities clearly with supportive check-ins.
- **Assessment Criteria:** Score `>= 75%` on leadership simulation assessments/rubrics or achieve trainer sign-off in cohort leadership tasks.
- **Evidence Requirements:** Graded project leadership artifact, facilitation rubric scores, or trainer leadership evaluation.

### 4. Problem-Solving (`COMP-PROB`)
- **Description:** Diagnoses root causes systematically, evaluates trade-offs, and implements practical, verifiable solutions.
- **Learning Outcomes:**
  - Decompose ambiguous operational or technical failures into root causes.
  - Compare multiple candidate solutions against time, cost, and risk constraints.
  - Validate implemented fixes with measurable evidence.
- **Observable Behaviors:**
  - Gathers diagnostic facts before proposing changes.
  - Documents repeatable troubleshooting steps and preventive controls.
  - Adapts proposed fixes when initial hypotheses are disproven.
- **Assessment Criteria:** Achieve `>= 75%` on root-cause case studies, practical troubleshooting assignments, or mapped problem-solving rubric criteria.
- **Evidence Requirements:** Graded root-cause analysis submission, practical lab rubric, or trainer evaluation.

### 5. Critical Thinking (`COMP-CRIT`)
- **Description:** Evaluates evidence objectively, detects flawed assumptions, and forms reasoned, defensible conclusions.
- **Learning Outcomes:**
  - Distinguish verified data from unsubstantiated claims or bias.
  - Synthesize competing viewpoints into structured arguments.
  - Defend recommendations using explicit criteria and trade-offs.
- **Observable Behaviors:**
  - Cites credible data sources when justifying decisions.
  - Identifies hidden assumptions and edge-case risks in proposals.
  - Updates conclusions promptly when stronger counter-evidence emerges.
- **Assessment Criteria:** Score `>= 75%` on analytical case assessments, written evaluations, or mapped critical analysis rubric criteria.
- **Evidence Requirements:** Evaluated analytical essay/case brief, rubric criterion score, or trainer review.

### 6. Digital Literacy (`COMP-DIGI`)
- **Description:** Uses modern workplace software, cloud collaboration tools, data workflows, and security hygiene effectively.
- **Learning Outcomes:**
  - Navigate LMS, cloud documents, spreadsheets, and role-relevant digital tools fluently.
  - Apply basic cybersecurity and data privacy hygiene in daily workflows.
  - Produce structured digital deliverables ready for team handoff.
- **Observable Behaviors:**
  - Formats digital files, links, and submissions cleanly without broken permissions.
  - Protects credentials and sensitive files following organizational rules.
  - Automates or organizes repetitive digital workflows cleanly.
- **Assessment Criteria:** Score `>= 75%` on digital skills quizzes, practical tool submissions, or technical workflow rubrics.
- **Evidence Requirements:** Graded digital deliverable, practical quiz result, or trainer tool-fluency evaluation.

### 7. Adaptability (`COMP-ADAPT`)
- **Description:** Adjusts smoothly to changing priorities, feedback, tools, and unexpected constraints without losing effectiveness.
- **Learning Outcomes:**
  - Re-prioritize work calmly when project scope or requirements shift.
  - Apply constructive trainer or client feedback rapidly in iterative revisions.
  - Acquire unfamiliar workflows or tools proactively.
- **Observable Behaviors:**
  - Incorporates rubric feedback visibly on assignment resubmissions.
  - Maintains composure and clarity during schedule or scope changes.
  - Documents updated plans rather than stalling under change.
- **Assessment Criteria:** Demonstrate measurable improvement (`>= 75%`) across revised submissions/assessments or earn trainer adaptability endorsement.
- **Evidence Requirements:** Resubmitted graded deliverable showing feedback adoption or trainer evaluation.

### 8. Professionalism (`COMP-PROF`)
- **Description:** Upholds workplace ethics, reliability, accountability, confidentiality, and respectful conduct at all times.
- **Learning Outcomes:**
  - Meet commitments reliably and escalate delays proactively.
  - Maintain integrity, confidentiality, and respectful workplace standards.
  - Represent team and organization values consistently with internal and external stakeholders.
- **Observable Behaviors:**
  - Submits complete work following instructions and formatting norms.
  - Communicates proactively before deadlines are at risk.
  - Treats peers, trainers, and clients with consistent courtesy.
- **Assessment Criteria:** Score `>= 75%` on workplace ethics/conduct scenarios or receive trainer professionalism endorsement backed by attendance and submission conduct.
- **Evidence Requirements:** Graded ethics/conduct assessment, trainer evaluation, or verified cohort conduct review.

### 9. Time Management (`COMP-TIME`)
- **Description:** Plans, prioritizes, estimates, and executes competing deliverables reliably within deadlines.
- **Learning Outcomes:**
  - Break large milestones into sequenced tasks with realistic time buffers.
  - Distinguish urgent requests from high-impact priorities.
  - Deliver timed assessments and coursework on schedule without quality collapse.
- **Observable Behaviors:**
  - Meets assignment deadlines and completes timed assessments within limits.
  - Uses explicit work plans to track progress across multi-step deliverables.
  - Communicates realistic revised ETAs early when dependencies shift.
- **Assessment Criteria:** Score `>= 75%` on time-boxed practical assessments/planning assignments or verified trainer schedule-execution evaluation.
- **Evidence Requirements:** Completed timed assessment results, graded project schedule submission, or trainer sign-off.

### 10. Career Readiness (`COMP-CAREER`)
- **Description:** Translates learning achievements into compelling workplace portfolios, interview narratives, and continuous career growth plans.
- **Learning Outcomes:**
  - Articulate measurable project impact in resumes, portfolios, and interviews.
  - Align personal skill gaps against target role expectations.
  - Execute a concrete post-programme job-search or progression plan.
- **Observable Behaviors:**
  - Connects coursework artifacts to real employer problem statements.
  - Reflects accurately on personal strengths and growth areas using assessment feedback.
  - Submits polished career portfolio materials ready for employer review.
- **Assessment Criteria:** Achieve `>= 75%` on mock interview/portfolio capstone rubrics or obtain trainer career-readiness endorsement.
- **Evidence Requirements:** Graded portfolio capstone, mock interview rubric score, or verified trainer evaluation.

---

## 4. End-to-End Competency Journeys

### Journey A: Completion Without Evidence Remains `NOT_YET_DEMONSTRATED`
1. Admin maps `COMP-TEAM` and `COMP-COMM` to the ESDP Programme and Course.
2. Learner views every lesson and marks 100% of lessons complete (`Enrollment.status = COMPLETED`).
3. Learner opens **Employability Progress** (`/student/progress`):
   - **Result:** All mapped competencies remain **`NOT_YET_DEMONSTRATED`** (`0%`), clearly reinforcing that passive lesson clicking does not prove workplace competence.

### Journey B: Formative Assessment + Portfolio Artifact + Rubric Mastery -> `DEMONSTRATED`
1. **Formative Quiz (`50%`):** Learner takes `Stakeholder Communication Diagnostic` mapped to `COMP-COMM` and scores `50%`. Backend automatically writes `QUIZ_ATTEMPT` evidence (`DEVELOPING`) and highlights `COMP-COMM` under **Developing Areas** with an actionable recommendation.
2. **Portfolio Reflection:** Learner submits a peer retrospective reflection for `COMP-TEAM` via **Submit Portfolio Evidence**. Profile records `STUDENT_EVIDENCE` at **`DEVELOPING`** (awaiting trainer review; never auto-promoted to `DEMONSTRATED`).
3. **Rubric-Graded Practical Assignment (`88%`):** Learner submits `Incident Root-Cause Practical Brief` mapped to `COMP-PROB` and its `Root-Cause Analysis Depth` rubric criterion (`50 pts`). Trainer grades `44/50` (`88%`) and `88/100` overall with detailed feedback. Backend records `RUBRIC_CRITERION` evidence (`88%`) -> `COMP-PROB` automatically elevates to **`DEMONSTRATED`** and moves into **Demonstrated Strengths**.
4. **Trainer Evaluation & Institutional Reporting:** Trainer inspects the learner inside `StudentReportModal`, records a formal `TRAINER_EVALUATION` (`92%`, `DEMONSTRATED`, `Exemplary` rubric level, and coaching notes) for `COMP-COMM`. Admin reviews the organization-wide breakdown under `/admin/reports` -> **Employability Competencies** (and exports CSV), seeing exact learner counts across `Demonstrated`, `Developing`, and `Not Yet Demonstrated`.
