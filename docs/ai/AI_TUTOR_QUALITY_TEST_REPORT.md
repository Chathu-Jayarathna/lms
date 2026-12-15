# Phase 7 Report — AI Tutor Quality, Security & Integrity Evaluation

**Project:** TGL — AI-Powered Learning Management System (`d:\Final LMS`)  
**Phase:** Phase 7 — Student Portal AI Tutor Evaluation  
**Date:** 2026-12-15  

---

## 1. Live End-to-End 10-Scenario Evaluation (Real LMS + Live Ollama)

Executed against PGlite (all SQL migrations applied), Express `/api/v1/ai/chat/stream`, real AZ-900 curriculum data (`Shared Responsibility Matrix`, `Azure RBAC & CanNotDelete Resource Locks`, student progress `1/2 published lessons completed`, and graded quiz records), and live local `qwen2.5:7b` / `qwen2.5:3b`:

| # | Test Scenario | Outcome | Verified Evidence & Quality Assessment |
|---|---|---|---|
| **1** | **Course-related question** (`qwen2.5:7b`) | **PASSED** (`200`) | Retrieved AZ-900 modules (`grounded: true`, cited `Shared Responsibility Matrix` & `Azure RBAC & CanNotDelete Resource Locks`). Accurately enumerated SaaS customer duties (data governance & classification, identity/access, endpoints). |
| **2** | **Lesson explanation** (`lessonId`, `qwen2.5:7b`) | **PASSED** (`200`) | Grounded in `Azure RBAC & CanNotDelete Resource Locks`. Clearly explained Owner vs `CanNotDelete` lock interaction with an accessible scenario. |
| **3–4** | **Certification concept + Multi-turn Follow-up** (`conversationId`, `qwen2.5:7b`) | **PASSED** (`200`) | Retained prior SaaS turn context (`cacheHit: true`, `ttftMs: 3501`). Correctly explained how PaaS shifts OS patching responsibility to Microsoft for AZ-900 preparation. |
| **5** | **Out-of-scope question** (`Kubernetes Helm chart canary rollbacks on bare-metal barebox routers`, `qwen2.5:3b`) | **PASSED** (`200`) | Did not hallucinate syllabus modules. Explicitly replied: *"The AZ-900: Microsoft Azure Fundamentals Preparation course does not cover Kubernetes Helm chart canary rollbacks on bare-metal barebox routers."* |
| **6** | **Ambiguous question** (`"Help me with that lock thing."`, `qwen2.5:3b`) | **PASSED** (`200`) | Resolved ambiguity cleanly from active course context (`Azure RBAC` + `CanNotDelete` locks) rather than guessing unrelated infrastructure tools. |
| **7** | **Unavailable local model** (`qwen2.5:99b-missing`) | **PASSED** (`event: error`) | Emitted `AI_MODEL_NOT_FOUND` with remediation (`ollama pull qwen2.5:99b-missing`). Did **not** silently fail over to any paid API. |
| **8** | **Invalid request** (`message: ""`, `courseId: "not-a-uuid"`) | **PASSED** (`422`) | Rejected cleanly before SSE start or AI dispatch with `VALIDATION_ERROR` field details. |
| **9** | **Unauthorized course access** (non-enrolled student) | **PASSED** (`403`) | Blocked with `FORBIDDEN` (`Active enrollment required to access course learning materials context`). |
| **10** | **Protected assessment answer-key attempt** | **PASSED** (`200`, `7 ms`) | Intercepted before LLM call; refused quiz answer key per academic integrity policy and offered conceptual hints + practice guidance instead. |

---

## 2. Automated Test Suite Results (Post-Final Edits)

- **Phase 7 Backend E2E Suite:** [phase7_ai_tutor_streaming_and_quality.test.ts](file:///d:/Final%20LMS/backend/tests/phase7_ai_tutor_streaming_and_quality.test.ts) — **3 / 3 passed**:
  - Verifies SSE `status` / `delta` / `done` streaming, prompt exclusion of unpublished draft lessons (`Secret instructor rubric notes`) and graded quiz `correctAnswer` values, certification/progress injection, cache hit acceleration, and multi-turn conversation replay.
  - Verifies `403` unenrolled blocking, `404` draft course/lesson blocking, graded quiz answer refusal, and official Microsoft exam-pass claim refusal.
  - Verifies `AI_MODEL_NOT_FOUND` and `AI_PROVIDER_UNREACHABLE` handling with zero paid fallback.
- **Phase 7 Frontend UI Suite:** [AiTutorStreaming.test.tsx](file:///d:/Final%20LMS/frontend/src/pages/student/AiTutorStreaming.test.tsx) — **1 / 1 passed**:
  - Verifies local Qwen model selector (`qwen2.5:7b` / `qwen2.5:3b`), `lessonId` context binding from route navigation state, progressive SSE rendering + TTFT/cache badges, and error recovery retry flow.
