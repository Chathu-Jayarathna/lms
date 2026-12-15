# Phase 7 Report — Student Portal AI Tutor Implementation

**Project:** TGL — AI-Powered Learning Management System (`d:\Final LMS`)  
**Phase:** Phase 7 — Complete Student Portal AI Tutor with Low Latency and High Answer Quality  
**Date:** 2026-12-15  

---

## 1. Executive Summary

Phase 7 upgraded the existing TGL Student Portal AI Tutor into a streaming, low-latency, context-grounded academic assistant integrated directly into the LMS backend, authorization model, curriculum database, and local Ollama (`qwen2.5:7b` primary / `qwen2.5:3b` lighter local fallback) runtime:

- **End-to-End Backend Integration:** Connected the AI Tutor to published courses, modules, lessons, learning resources, certification alignment (`examCode`, `certificationTitle`, `certificationLevel`, `programme`), competency mappings, and the authenticated student's own course progress (`lessonProgress` + evaluated `quizAttempt` percentages).
- **SSE Streaming & Cancellation:** Implemented `POST /api/v1/ai/chat/stream` backed by Ollama NDJSON streaming (`stream: true`) with immediate status acknowledgements, real-time token deltas, `AbortController` client cancellation propagation, partial response preservation on disconnect, and database conversation persistence.
- **Zero-Cost Local AI Discipline:** Operates exclusively against local Ollama (`http://127.0.0.1:11434`, configurable via `.env`), supports switching between installed local Qwen models (`qwen2.5:7b` / `qwen2.5:3b`), and displays explicit service-unavailable / retry feedback without silently switching to a paid provider.

---

## 2. Backend Implementation

### Validation & Model Configuration
- [aiValidation.ts](file:///d:/Final%20LMS/backend/src/validations/aiValidation.ts):
  - Added validated `optionalModelName` across `chatSchema`, `academicQASchema`, `explainConceptSchema`, `summarizeContentSchema`, `generatePracticeQuizSchema`, and `aiCoachRequestSchema` (`^[a-zA-Z0-9._:-]+$`).
  - Kept strict `optionalUuid` preprocessing for `courseId`, `lessonId`, and `conversationId`.

### Provider Service (`aiService.ts`)
- [aiService.ts](file:///d:/Final%20LMS/backend/src/services/aiService.ts):
  - **Concise High-Signal System Prompt:** Tightened `SYSTEM_PROMPT` to minimize prompt-eval latency while enforcing certification-grounded examples, level adaptation via `<student_progress>`, source/course-vs-general separation, honest uncertainty disclosure, prompt-injection defense, academic integrity, and follow-up question suggestions.
  - **Extended GroundingContext:** Added `certificationAlignment`, `difficultyLevel`, and `studentProgressSummary` alongside `courseTitle`, `courseDescription`, `learningObjectives`, `courseContentSummary`, `lessonTitle`, `lessonContent`, `materialsSummary`, `assessmentGuidance`, and `competencySummary`.
  - **Streaming & Lifecycle Controls:** Added `streamOllama`, `streamAcademicQuestion`, `warmLocalModel`, `keep_alive: '15m'`, `num_ctx: 4096`, `AbortSignal` cancellation propagation releasing `activeLocalInferenceCount` immediately, and engine timing telemetry (`ttftMs`, `inferenceMs`, `loadDurationMs`, `promptEvalDurationMs`, `evalDurationMs`, `promptTokens`, `evalTokens`).
  - **Integrity & Certification Safeguards:** Expanded `checkAcademicIntegrity` and added `checkOfficialCertPassClaim` so attempts to obtain graded quiz/exam answer keys or premature official Microsoft certification pass claims are intercepted server-side.

### Retrieval, Caching, Security & Routes
- [aiController.ts](file:///d:/Final%20LMS/backend/src/controllers/aiController.ts):
  - **Authorized Retrieval + Query-Ranked RAG:** Added `buildRankedCourseContextSummary` scoring lessons against query keywords and active `lessonId` focus so prompts receive compact module outlines plus the top relevant lesson materials instead of full raw syllabi dumps.
  - **Safe Structural Course Caching:** Reuses shared `readCache` (`courses:ai-index:*`, 5-minute TTL, auto-invalidated on course mutations) while always verifying student enrollment (`ACTIVE` or `COMPLETED`) and instructor assignments on every request.
  - **Privacy & Content Isolation:** Excludes `DRAFT` courses, unpublished lessons, trainer-only unpublished notes, protected quiz `correctAnswer` fields, and other students' progress/conversations.
  - **Streaming & Duplicate Request Prevention:** Added `streamChat` (`POST /api/v1/ai/chat/stream`), `warmup` (`POST /api/v1/ai/warmup`), and per-user active stream protection (`activeUserStreams` -> `409 AI_DUPLICATE_REQUEST`).
- [aiRoutes.ts](file:///d:/Final%20LMS/backend/src/routes/aiRoutes.ts): Registered `POST /api/v1/ai/warmup` and `POST /api/v1/ai/chat/stream` behind `authenticateUser`, `aiRateLimiter`, and Zod validation.

---

## 3. Frontend Student AI Tutor Upgrades

- [AiAssistantPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/student/AiAssistantPage.tsx):
  - Consumes SSE from `/api/v1/ai/chat/stream` with live token rendering, blinking stream cursor, and graceful JSON fallback.
  - Connects `location.state.lessonId` (passed from [CourseLearningPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/student/CourseLearningPage.tsx)) and renders a **Lesson Focus** `<Select>` populated dynamically from `/api/v1/courses/:courseId`.
  - Exposes a **Local Model (Zero-Cost Ollama)** selector when multiple installed Ollama models (`qwen2.5:7b` vs `qwen2.5:3b`) are detected from `/api/v1/ai/status`.
  - Adds **Stop** (`AbortController.abort()`) preserving partial streamed output, **Retry Question** / **Retry Connection** controls, session history switching, new conversation resets, and `First token` / `Total` / `Cached Context` latency telemetry badges.

---

## 4. Verification Summary

- [phase7_ai_tutor_streaming_and_quality.test.ts](file:///d:/Final%20LMS/backend/tests/phase7_ai_tutor_streaming_and_quality.test.ts): **3 / 3** E2E tests passed (SSE streaming + progress grounding + cache hits + multi-turn history; 403/404 unauthorized & draft isolation + integrity/exam-claim blocks; clean `AI_MODEL_NOT_FOUND` / `AI_PROVIDER_UNREACHABLE` handling).
- [AiTutorStreaming.test.tsx](file:///d:/Final%20LMS/frontend/src/pages/student/AiTutorStreaming.test.tsx): **1 / 1** UI test passed (local Qwen model selector, lesson focus binding, SSE token streaming with metrics badges, offline error + Retry recovery).
