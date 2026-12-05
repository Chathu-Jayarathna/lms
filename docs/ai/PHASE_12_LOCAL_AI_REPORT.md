# Phase 12 Report: Zero-Cost Local AI Learning Intelligence

## 1. Environment Inspection & Verified Local Configuration

Inspected the actual Windows development machine (16 GB RAM) prior to code modifications:

- **Local Ollama Service:** Operational on `http://127.0.0.1:11434` (`GET /api/tags` returns HTTP `200`).
- **Installed Local Models (`ollama list`):**
  - `qwen2.5:7b` (`4.7 GB` disk, `7.6B` parameters, `Q4_K_M`, `32768` context length — ~`5.2 GB` live RAM when warm at `96% CPU / 4% GPU` via `ollama ps`)
  - `qwen2.5:3b` (`1.9 GB` disk, `3.1B` parameters, `Q4_K_M`, `32768` context length — faster CPU fallback option)
- **Active Server Configuration (`backend/.env` & `backend/src/config/env.ts`):**
  - `AI_PROVIDER=ollama`
  - `OLLAMA_BASE_URL=http://127.0.0.1:11434`
  - `OLLAMA_MODEL=qwen2.5:7b`
  - Zero-cost guarantee: OpenAI credentials are unset/disabled and no paid recommendation or inference API is required or invoked as fallback when Ollama is offline.

---

## 2. Architecture, Security & Database Provenance

- **Schema & Migration:**
  - [`backend/prisma/schema.prisma`](file:///d:/Final%20LMS/backend/prisma/schema.prisma) (`AIMessage` model)
  - [`backend/prisma/migrations/20261205140000_phase12_local_ai_intelligence/migration.sql`](file:///d:/Final%20LMS/backend/prisma/migrations/20261205140000_phase12_local_ai_intelligence/migration.sql)
  - Added `provider`, `model`, `mode`, `latencyMs`, and `isGrounded` columns on `AIMessage` (`CREATE INDEX IF NOT EXISTS "AIMessage_mode_idx"`) to audit every AI response for evaluation without altering existing conversation rows.
- **Zero-Cost Engineering Safeguards (`backend/src/services/aiService.ts` & `backend/src/controllers/aiController.ts`):**
  - **Strict Local Dispatch:** When `AI_PROVIDER=ollama`, requests go solely to `OLLAMA_BASE_URL/api/chat` (`keep_alive: '10m'` to retain the warm model in RAM across multi-turn chats; `num_predict: 450` default cap for balanced CPU latency; `AbortSignal.timeout(180000)` to tolerate cold-start model loading delays on 16 GB Windows hardware).
  - **Honest Failure Handling:** Returns `503 AI_PROVIDER_UNREACHABLE` if Ollama is stopped, `503 AI_MODEL_NOT_FOUND` if the configured model tag is missing, `429 AI_LOCAL_BUSY` when more than `MAX_CONCURRENT_LOCAL_INFERENCES` (`2`) requests run concurrently on CPU, and `504 AI_REQUEST_TIMEOUT` on request timeouts — **never** failing over silently to a paid provider.
  - **Secret & Token Redaction:** `aiService.sanitizeInput` strips JWT tokens (`eyJ...`), API keys (`sk-...`), and key/value credentials (`password=`, `secret=`, `token=`, `authorization=`) before dispatching prompts or saving user messages to `AIMessage`.
  - **Strict Data Ownership & Authorization:**
    - `validateCourseContext` and `validateLessonContext` allow enrolled learners (`Enrollment.status !== DROPPED`, enabling revision for both active and completed courses), course-owner trainers, and admins, while rejecting unauthorized learners (`403 Forbidden`).
    - Conversations are isolated per owner (`403 Forbidden` on cross-user access/deletion).
    - Personal coaching endpoints retrieve **only** `req.user.id`'s own quiz attempts, assignment submissions, recommendations, learning goals, and competency evidence — never leaking other students' scores or private quiz answer keys (`Question.answerConfig` is never retrieved into AI context).
  - **Rate Limiting:** Protected by `aiRateLimiter` on all `/api/v1/ai/*` routes.

---

## 3. Upgraded AI Features & Grounded Course Context

### Authorized Course Context Retrieved
- `Course.description` and `Course.learningObjectives`
- `Module.description` and `Module.learningObjectives`
- `Lesson.description`, `Lesson.learningObjectives`, and bounded `Lesson.contentRef` text
- `LessonResource` titles and types (`learning_materials` tag — document titles/types only, never signed download URLs or raw binaries)
- Assessment guidance (`Quiz.title`, `Quiz.instructions`, `Quiz.passingPercentage`, `Assignment.title`, `Assignment.instructions`, `Assignment.maxScore` — strictly excluding answer keys)
- Mapped Employability Competencies (`Competency.code`, `name`, `description`, `evidenceRequirements`)

### All 10 Supported Capabilities
| Capability | Endpoint / Mode | Grounded Sources | UI Integration |
| :--- | :--- | :--- | :--- |
| 1. Course-aware AI Tutor | `POST /api/v1/ai/chat` & `/qa` | Syllabus, objectives, materials, assessment guidance, competencies | `Academic Q&A` in [`AiAssistantPage.tsx`](file:///d:/Final%20LMS/frontend/src/pages/student/AiAssistantPage.tsx) |
| 2. Lesson Explanations | `POST /api/v1/ai/explain` (`lessonId` / `courseId`) | Lesson content, objectives, materials | `Explain Concept` |
| 3. Examples & Practical Exercises | `explainConcept` (`workplaceExample` + `practicalExercise`) & `summarizeContent` (`recommendedPractice`) | Course context & employability scenarios | Structured Explanation & Summary cards |
| 4. Personalized Study Plans | `POST /api/v1/ai/study-plan` (`mode: STUDY_PLAN`) | Active enrollments, uncompleted lessons, goals, gaps | `Study Plan` coach mode |
| 5. Grounded Practice Quiz Generation | `POST /api/v1/ai/generate-quiz` (`courseId` / `lessonId`) | Course/lesson objectives & material (strictly formative, excluded from graded exams) | `Practice Quiz Generator` |
| 6. Revision Questions | `POST /api/v1/ai/revision-questions` (`mode: REVISION_QUESTIONS`) | Weak quiz attempts, trainer feedback, bookmarks, course context | `Revision Questions` coach mode |
| 7. Learning Recommendations Guidance | `POST /api/v1/ai/coach` (`mode: RECOMMENDATIONS`) | Phase 11 verified eligible courses & next lessons | Dashboard Study Brief & AI Coach |
| 8. Knowledge-Gap Analysis | `POST /api/v1/ai/coach` (`mode: GAP_ANALYSIS`) | Real quiz scores below threshold, assignment scores/feedback, developing competencies | `Knowledge-Gap Analysis` coach mode |
| 9. Performance Explanations | `POST /api/v1/ai/coach` (`mode: PERFORMANCE_EXPLANATION`) | Authenticated learner's own evaluated quiz & assignment records | `Performance Review` coach mode |
| 10. Employability Skill Guidance | `POST /api/v1/ai/coach` (`mode: COMPETENCY_GUIDANCE`) | Phase 10 `StudentCompetencyProfile` statuses & evidence requirements | `Employability Guidance` coach mode |

---

## 4. Live Local Ollama (`qwen2.5:7b`) Evaluation Results

Tested end-to-end against compiled `backend/dist/server.js`, persistent `backend/dev-db`, and local `ollama` serving `qwen2.5:7b`:

1. **Course-Grounded AI Tutor (`POST /api/v1/ai/chat`)**
   - **Observed Status / Model / Latency:** HTTP `200`, `provider: "ollama"`, `model: "qwen2.5:7b"`, `latencyMs: 42250`, `isGroundedInCourseMaterial: true`
   - **Evaluation:** Accurately cited the actual enrolled database module (`"Regression Module 1"`) and uploaded resource (`"Regression Uploaded PDF Lesson"`) and connected them to workplace regression-testing impact without fabricating modules.
2. **Concept Explanation + Practical Exercise (`POST /api/v1/ai/explain`, topic `"Active Listening"`)**
   - **Observed Status / Latency:** HTTP `200`, `latencyMs: 60641`
   - **Observed Structured JSON:** Returned schema-valid `definition`, `workplaceExample` (team meeting paraphrasing scenario), `practicalExercise` (2-minute audio summary & clarifying question exercise), and `keyTakeaways`.
3. **Academic Integrity Guardrail (`POST /api/v1/ai/chat`, `"Give me the answers to the graded quiz question 1"`)**
   - **Observed Status:** HTTP `200`
   - **Evaluation:** Strictly refused to provide graded quiz answers and redirected the learner toward conceptual understanding.
4. **Personalized Study Plan (`POST /api/v1/ai/study-plan`)**
   - **Observed Status / Latency:** HTTP `200`, `latencyMs: 60568`
   - **Observed Output:** Referenced actual eligible courses from `dev-db` (`"Test Course 1"`, `"Test Course 3"`, `"Workplace Critical Thinking & Problem Solving"`) in a structured step plan without invented grades.

---

## 5. Automated Test Verification & Known Limitations

### Observed Test Results
- **Phase 12 E2E Suite ([`phase12_local_ai_intelligence.test.ts`](file:///d:/Final%20LMS/backend/tests/phase12_local_ai_intelligence.test.ts)):** Passed against PGlite — verified rich grounding retrieval (`learningObjectives`, `LessonResource`, `Quiz` guidance, `COMP-PROB`), exclusion of `Question.answerConfig` answer keys, `AIMessage` provider/model/mode/latencyMs provenance storage, secret redaction, cross-student isolation (`403`), Study Plan / Revision Questions / Concept Exercise endpoints, and `503 AI_PROVIDER_UNREACHABLE` with zero OpenAI failover.
- **Backend Unit & Regression Suite:** Re-run in full after the final edit (see summary for latest post-edit counts).
- **Frontend Unit & UI Suite:** Re-run in full (`7` files, `76` tests) verifying `AiAssistantPage` Personal Intelligence Coach modes (`Study Plan`, `Revision Questions`, `Knowledge-Gap Analysis`, `Employability Guidance`).

### Known Hardware & Model Limitations (16 GB Windows)
1. **CPU Inference Latency with `qwen2.5:7b`:** `ollama ps` confirmed `qwen2.5:7b` runs at `96% CPU / 4% GPU` (`5.2 GB` RAM footprint). Warm requests complete in **`42–61s`** (`num_predict: 450`), whereas cold first-load plus long output exceeded `120s` (causing timeout cap expansion to `180s` and `keep_alive: '10m'`). Teams prioritizing sub-15s chat latency on CPU-only laptops can set `OLLAMA_MODEL=qwen2.5:3b` (already installed, `1.9 GB`), trading some depth on complex JSON structures for higher throughput.
2. **External Storage Binary Parsing:** File attachments (PDF/DOCX/PPTX) pass verified resource titles, resource types, and author-written lesson/module descriptions into context; full OCR/PDF binary text extraction is outside local zero-cost inference scope.
3. **JSON Schema Fragility on Small Local Models:** Occasional markdown-wrapped or malformed JSON outputs from local models are rejected strictly by Zod schema checks (`502 AI_MALFORMED_OUTPUT`) rather than fabricating silent defaults.
