# Academic AI Tutor Root Cause Audit & Baseline Analysis

**Date:** December 15, 2026  
**System:** TGL AI-Powered LMS (`d:\Final LMS`)  
**Scope:** End-to-End Academic AI Tutor Audit (`FloatingAiTutor.tsx`, `AiTutorContext.tsx`, `AiAssistantPage.tsx`, `aiRoutes.ts`, `aiValidation.ts`, `aiController.ts`, `aiService.ts`, `env.ts`)

---

## 1. Host Hardware & Ollama Runtime Environment Inspection

- **Physical Memory:** 16,119 MB (~16 GB RAM) Windows host
- **GPU Hardware (`nvidia-smi`):** NVIDIA GeForce MX350 with **2,048 MiB VRAM**
- **Installed Local Ollama Models (`ollama list`):**
  - `qwen2.5:3b` (`1.9 GB`)
  - `qwen2.5:7b` (`4.7 GB`)
- **Active Config (`backend/.env`):** `AI_PROVIDER=ollama`, `OLLAMA_BASE_URL=http://127.0.0.1:11434`, `OLLAMA_MODEL=qwen2.5:7b`
- **Observed `ollama ps` Memory/Compute Split at `num_ctx: 4096`:**
  - `qwen2.5:7b`: **5.2 GB runtime memory**, executing **`96% CPU / 4% GPU`**
  - `qwen2.5:3b`: **2.5 GB runtime memory**, executing **`74% CPU / 26% GPU`**

---

## 2. Empirical Baseline Performance Measurements (Pre-Optimization)

Measured directly against the live `http://127.0.0.1:5000/api/v1/ai/chat/stream` SSE endpoint (`student@tgl.local`, AB-900 Lesson 1.1: `"Lesson 1.1: Copilot Architecture & Microsoft Graph Grounding"`):

| Model & Scenario | Context Retrieval | Prompt Tokens | Load Duration | Prompt Eval | TTFT (First Token) | Generated Tokens | Total Time | Follow-ups Parsed |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `qwen2.5:7b` — Lesson Explanation (cold prompt) | 18 ms | 1,022 | 19 ms | 27,088 ms | **27,212 ms** | 248 | **75,453 ms (75.5s)** | 0 |
| `qwen2.5:7b` — Follow-up Example (warm KV cache) | 52 ms | 1,288 | 14 ms | 1,723 ms | **2,171 ms** | 336 | **92,480 ms (92.5s)** | 0 |
| `qwen2.5:7b` — LMS Navigation Help (prefix miss) | 20 ms | 660 | 51 ms | 31,640 ms | **31,822 ms** | 289 | **103,674 ms (103.7s)** | 0 |
| `qwen2.5:3b` — Lesson Explanation (model swap + cold prompt) | 55 ms | 1,022 | **13,330 ms** | 29,785 ms | **43,188 ms** | 173 | **79,107 ms (79.1s)** | 0 |
| `qwen2.5:3b` — Follow-up Example (warm KV cache) | 37 ms | 1,213 | 7 ms | 800 ms | **847 ms** | 289 | **57,686 ms (57.7s)** | 0 |
| `qwen2.5:3b` — LMS Navigation Help (prefix miss) | 0 ms | 660 | 21 ms | 14,622 ms | **14,713 ms** | 295 | **65,264 ms (65.3s)** | 0 |

In prior live Chromium UI verification (`student@tgl.local`), two `qwen2.5:7b` SSE requests exceeded `180s` (`AI_REQUEST_TIMEOUT`) under combined cold model/prompt pressure before succeeding on retry.

---

## 3. Confirmed Root Causes Across the Request Lifecycle

### Root Cause 1 — Hardware/Model Mismatch & Oversized Fixed `num_ctx: 4096` (`backend/.env`, `aiService.ts`)
- `qwen2.5:7b` requires ~5.2 GB at `num_ctx: 4096` on a laptop with only **2 GB VRAM**, forcing 96% CPU execution (~3.7–5.1 tokens/sec) and 75–104s+ responses (up to `>180s` timeouts under load).
- Even `qwen2.5:3b` (`1.9 GB` weights) expands to `2.5 GB` with `num_ctx: 4096` KV cache, forcing 74% CPU offload instead of fitting largely inside the 2 GB VRAM + fast cache.
- Neither `FloatingAiTutor` nor `AiAssistantPage` invokes `/api/v1/ai/warmup` proactively on portal/workspace open, leaving the first request to absorb a ~13s+ cold model load penalty.
- Structured JSON endpoints (`explainConcept`, `summarizeContent`, `generatePracticeQuiz`) call Ollama without `format: 'json'`, risking malformed JSON parse errors.

### Root Cause 2 — Prompt Bloat, Missing Lesson Caching & Unnecessary KV Prefix Invalidation (`aiController.ts`, `aiService.ts`)
- **Universal Portal Guide Injection:** `resolveChatContextAndHistory()` injects the full ~1,100-character `LMS_STUDENT_GUIDE` (plus 6 unrelated programme/course enrollments when fallback applies) into **every** technical lesson/course question, inflating cold prompts to **1,022 tokens** (`27s–30s` `promptEvalDurationMs` on CPU!).
- **No Lesson Cache & Missing Parent Module Outline:** Unlike `validateCourseContext` (which caches for 300s via `readCache`), `validateLessonContext()` runs fresh multi-join Prisma queries on every follow-up turn inside a lesson AND omits sibling lessons from the parent module (`moduleOutline`). Consequently, asking *"Summarise this module"* inside a lesson only retrieves that single lesson.
- **Unbounded `contentRef` & Unstable System Prompt Ordering:** `validateLessonContext` injects raw `lesson.contentRef` without bounded excerpting, and placing dynamic fields (`Current Student Screen`) early breaks Ollama KV prefix caching when switching screens or queries (`1,723ms` hit vs `31,640ms` miss on `7b`; `800ms` vs `14,622ms` on `3b`).

### Root Cause 3 — Broken Multi-Turn Window Ordering (`aiController.ts:666-674`)
- `resolveChatContextAndHistory()` loads conversation history with:
  ```ts
  messages: { orderBy: { createdAt: 'asc' }, take: 10 }
  ```
- Once a conversation exceeds 5 turns (10 messages), Prisma returns only the **oldest 10** messages and silently drops the most recent messages, breaking follow-up pronouns (`"make it simpler"`, `"explain the second point"`) in longer study sessions.

### Root Cause 4 — Verbose Un-Tailored Responses Exhausting `max_tokens: 450` Before Follow-Ups (`aiService.ts`)
- All 6 baseline queries produced `followUpsCount: 0` because verbose introductions + nested lists consumed tokens before the model emitted `Suggested Follow-up Questions:`, or responses ended mid-thought.
- Every prompt shared one rigid `max_tokens: 450, temperature: 0.3` profile regardless of whether the student asked a quick definition, procedural step-by-step question, or practice quiz.

### Root Cause 5 — Frontend Chat UX & State Friction (`FloatingAiTutor.tsx`, `AiTutorContext.tsx`, `AiAssistantPage.tsx`)
- **Single-Line Inputs (`<input>`):** Neither `FloatingAiTutor` nor `AiAssistantPage` uses a `<textarea>`, preventing `Shift + Enter` multi-line formatting and hurting readability for longer questions.
- **No Model Switcher or Warmup in Floating Drawer:** Students using the floating drawer cannot switch to the faster local `qwen2.5:3b` model (`qwen2.5:7b` is locked server-side), nor do drawer/workspace opens trigger non-blocking warmup.
- **Conversation Selector Hidden Inside Courses:** `FloatingAiTutor.tsx` replaces the conversation history selector with the lesson dropdown whenever a course is active, preventing switching or clearing conversations mid-course.
- **Unparsed Saved Follow-Ups & Incomplete Workspace Handoff:** `AiTutorContext.selectConversation()` does not extract `Suggested Follow-up Questions:` from saved messages or preserve `provider`/`model`/`latencyMs` pills consistently; clicking *"Open Full AI Workspace"* from `FloatingAiTutor` does not pass `conversationId` or `selectedModel` to `AiAssistantPage`.
- **Generic Static Quick Prompts:** Quick prompts do not interpolate the active course/lesson title on `AiAssistantPage` or `FloatingAiTutor`.

---

## 4. Prioritized Remediation Plan

1. **Performance & Hardware Optimization (`backend/.env`, `env.ts`, `aiService.ts`, `aiController.ts`):**
   - Set recommended 16 GB / 2 GB-VRAM local default to `qwen2.5:3b` (keeping `qwen2.5:7b` installed & selectable per request when deeper synthesis is desired, and documenting both transparently).
   - Size `num_ctx` dynamically (`2048` compact default, scaling up to `3072` for longer multi-turn/course retrieval) + `num_batch: 512` + `keep_alive: '30m'`.
   - Gate `LMS_STUDENT_GUIDE` injection cleanly to portal/workflow questions (`shouldIncludeLmsGuide`) or when no course/lesson is bound (~300–400 prompt tokens saved per academic turn).
   - Cache `validateLessonContext` (`lessons:ai-index:...`, 300s TTL) + include parent `moduleOutline` + bounded excerpting (`MAX_LESSON_CONTENT_CHARS`).
   - Stabilize `SYSTEM_PROMPT` and static context prefix ordering to maximize Ollama KV cache reuse, and enable `format: 'json'` for structured JSON endpoints.
   - Add adaptive generation budgets (`num_predict` & `temperature`) by question intent so answers finish cleanly with actionable follow-ups without truncating mid-response.
2. **Conversation Memory & Context Fixes (`aiController.ts`):**
   - Fetch recent messages using `orderBy: { createdAt: 'desc' }, take: 8` reversed cleanly in memory, preserving recent follow-up fidelity without token explosion.
3. **Frontend Chat UX & Flow (`AiTutorContext.tsx`, `FloatingAiTutor.tsx`, `AiAssistantPage.tsx`):**
   - Multi-line `<textarea>` (`Enter` sends, `Shift+Enter` adds newline), synchronous double-submit lock, model selector (`qwen2.5:3b` Fast vs `qwen2.5:7b` Detailed) in both UIs, always-accessible History + Clear controls, contextual lesson/course quick prompts, follow-up chip extraction on reloaded history, live elapsed timer badge, and full `conversationId`/`model` handoff between `FloatingAiTutor` and `AiAssistantPage`.
4. **Empirical Verification & Real Evaluation Dataset:**
   - Re-run the exact same live benchmark (`benchmark_ai_tutor.mjs optimized`) + expanded evaluation dataset (`Course Understanding`, `Explanation Quality`, `Conversation Follow-Ups`, `LMS Knowledge`, `Accuracy & Safety`) + Playwright/Chromium E2E + backend/frontend Vitest suites.
