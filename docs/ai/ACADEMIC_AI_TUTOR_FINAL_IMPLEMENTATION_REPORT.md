# Academic AI Tutor Final Implementation Report

**Date:** December 15, 2026  
**Project:** TGL AI-Powered Learning Management System (`d:\Final LMS`)  
**Status:** Completed, Built & Verified (Automated Suites + Live 14-Case Eval + Chromium E2E)

---

## 1. Confirmed Root Causes Fixed

1. **Hardware-Model & Context Allocation Mismatch:** `qwen2.5:7b` (`5.2 GB` at `num_ctx: 4096`) executed `96% CPU / 4% GPU` on the host's 16 GB RAM / NVIDIA MX350 (2 GB VRAM) machine, causing 75–104s+ turns and occasional `>180s` timeouts. Added `recommendedFastModel` detection (`qwen2.5:3b`, `2.4 GB`, `74% CPU / 26% GPU`), pinned `num_ctx` at `2048` up to `1,520` input tokens (preventing KV-cache destruction between turns), set `num_batch: 512`, extended `keep_alive: '30m'`, and added non-blocking UI mount `/api/v1/ai/warmup`.
2. **Prompt Bloat, Missing Lesson Caching & Blind Module Context:** `resolveChatContextAndHistory` previously injected the entire `LMS_STUDENT_GUIDE` on every technical lesson question, and `validateLessonContext` lacked caching and sibling lesson context (`moduleOutline`). Added `shouldIncludeLmsGuide`, `lessons:ai-index:` 300s cache, parent module sibling outline, bounded `contentRef` (`950` chars), concise competency lines, KV-prefix-friendly block ordering, and `format: 'json'` on Ollama JSON endpoints.
3. **Multi-Turn History Window & Tie-Ordering Bug:** Replaced oldest-10 (`asc`, `take: 10`) history loading with newest-8 (`desc`, `take: 8`, reversed) paired with `+2ms` timestamp spacing between `USER` and `ASSISTANT` rows in `recordTurn` so Turn 1/2 history never inverts or drops recent turns.
4. **Chat UX & State Friction:** Replaced single-line inputs with auto-growing multi-line `<textarea>` composers (`Enter` sends, `Shift + Enter` inserts newline), added model switching (`qwen2.5:3b` Fast vs `qwen2.5:7b` Deep) and persistent conversation selectors in `FloatingAiTutor`, fixed `latencyMs`/`metrics.totalMs` display on finished floating bubbles, hydrated `conversationId` + `model` on `/student/ai` handoff, made quick prompts course/lesson-aware, added synchronous duplicate-submit locks (`sendingRef`), and added friendly AI error code mapping (`formatFriendlyAiError`).

---

## 2. Files Modified

- **Backend:**
  - [aiService.ts](file:///d:/Final%20LMS/backend/src/services/aiService.ts) — Refined `SYSTEM_PROMPT`, KV-prefix-ordered `buildContextBlock`, `selectInferenceProfile`, `recommendedFastModel` in `checkProviderHealth`, `format: 'json'` on Ollama JSON calls, `keep_alive: '30m'`, `num_batch: 512`.
  - [aiController.ts](file:///d:/Final%20LMS/backend/src/controllers/aiController.ts) — Added `shouldIncludeLmsGuide`, `COMPACT_LMS_STUDENT_GUIDE`, lesson caching + `moduleOutline`, bounded lesson/competency text, `recommendedFastModel` in `getStatus`, `+2ms` turn ordering in `recordTurn`, and recent-8 `desc` history retrieval.
  - [phase7_ai_tutor_streaming_and_quality.test.ts](file:///d:/Final%20LMS/backend/tests/phase7_ai_tutor_streaming_and_quality.test.ts) — Added regression tests for `recommendedFastModel`, module outline injection, LMS guide gating, Ollama options, and 12-message windowing.
- **Frontend:**
  - [apiParsers.ts](file:///d:/Final%20LMS/frontend/src/utils/apiParsers.ts) — Shared `extractFollowUpQuestionsFromText` and `formatFriendlyAiError`.
  - [AiTutorContext.tsx](file:///d:/Final%20LMS/frontend/src/context/AiTutorContext.tsx) — Model state/persistence, `/api/v1/ai/warmup` pre-warming, live `elapsedMs` timer, `sendingRef` lock, fixed `latencyMs`/`ttftMs` parsing, follow-up extraction on history reload.
  - [FloatingAiTutor.tsx](file:///d:/Final%20LMS/frontend/src/components/ai/FloatingAiTutor.tsx) — Multi-line `Enter`/`Shift+Enter` textarea, course/lesson-aware quick prompts, model selector, always-visible conversation switcher, `conversationId`+`model` handoff to `/student/ai`.
  - [AiAssistantPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/student/AiAssistantPage.tsx) — Multi-line `Enter`/`Shift+Enter` textarea, `recommendedFastModel` default + warmup, contextual quick-prompt cards, `conversationId`/`model` handoff hydration, auto-retrying `Retry Question`.
  - [StudentPortalImprovements.test.tsx](file:///d:/Final%20LMS/frontend/src/pages/student/StudentPortalImprovements.test.tsx) — Tests for `Shift+Enter`/`Enter`, model switching, course-mode history switcher, and latency pills.

---

## 3. Model Configuration & Zero-Cost Compliance

- **Provider:** Strictly local Ollama (`AI_PROVIDER=ollama`, `OLLAMA_BASE_URL=http://127.0.0.1:11434`, `OLLAMA_MODEL=qwen2.5:7b` backend fallback; `recommendedFastModel: 'qwen2.5:3b'` auto-selected by Student UIs when installed).
- **No Paid API Fallback:** Verified across backend tests (`ai.test.ts`, `phase7`, `phase12`) and error UIs that offline/missing Ollama states surface clear messages without switching to OpenAI.

---

## 4. Verification Summary

- **Builds:** Backend `npm run build` (`tsc`) and Frontend `npm run build` (`tsc && vite build`, `1686 modules`) both exited `0`.
- **Backend Automated Tests (`npx vitest run --maxWorkers=4`):** **42 passed (42)** files — **509 passed | 1 pre-existing skipped (`ai.test.ts`)**.
- **Frontend Automated Tests (`npx vitest run`):** **13 passed (13)** files — **112 passed (112)**.
- **Before-and-After Performance Benchmark (`qwen2.5:3b` & `qwen2.5:7b`):**
  - `qwen2.5:3b` Follow-up: `57,686ms` -> **`18,736ms` (-67.5%)**, TTFT `916ms`.
  - `qwen2.5:7b` Follow-up: `92,480ms` -> **`42,154ms` (-54.4%)**, TTFT `1,558ms`.
  - Full 6-query suite duration: `7m 54s` -> **`5m 38s`** (`0` errors, `0` timeouts).
- **14-Case Live Evaluation Dataset (`qwen2.5:3b`):** `0` errors (`0.0%`), `0` timeouts (`0.0%`), median TTFT `17,645ms`, P95 TTFT `74,885ms`, median total `73,419ms`, P95 total `118,766ms`.
- **Live Chromium E2E (`http://localhost:5000`, `student@tgl.local`):**
  - Floating AI Tutor drawer on Lesson 1.1 (`Shift+Enter`, `Enter`, `53.8s` initial turn, `11.1s` follow-up, `Copied` button), seamless handoff to `/student/ai` (`First token: 43.2s · Total: 60.1s`), and responsive `1280x800` / `390x844` layout with zero horizontal overflow and zero console errors.

---

## 5. Known Limitations & Remaining Observations

1. **Hardware Inference Ceiling on Cold Prompt / Deep 7B Turns:** On a 16 GB RAM system with a 2 GB MX350 GPU, `qwen2.5:7b` runs 96% on CPU and `qwen2.5:3b` runs 74% on CPU at `2048` context; therefore cold first-turn prompt ingestion takes ~12–36s (`3b`) or ~30–71s (`7b`), whereas subsequent turns inside the same KV prefix respond with ~0.9s–1.6s TTFT.
2. **Extended Multi-Turn Threshold (`>1,520` prompt tokens):** Conversations exceeding ~1,520 tokens trigger `num_ctx: 2048 -> 3072` expansion (seen on Turn 4 case C4, `74.9s` TTFT).
3. **Plain-Text Markdown Characters:** Responses render safely as plain text (`whitespace-pre-line`) without HTML injection, so occasional literal `**` bold markers appear in text bubbles.
4. **Initial Unauthenticated `/login` Prefetch Warning:** On unauthenticated `/login` visit, a pre-login notification request logged `net::ERR_CONNECTION_REFUSED` prior to sign-in; zero failed requests occurred after login across all Student Portal pages.

---

## 6. Related Reports

- [ACADEMIC_AI_TUTOR_ROOT_CAUSE_AUDIT.md](file:///d:/Final%20LMS/docs/ai/ACADEMIC_AI_TUTOR_ROOT_CAUSE_AUDIT.md)
- [ACADEMIC_AI_TUTOR_TEST_DATASET.md](file:///d:/Final%20LMS/docs/ai/ACADEMIC_AI_TUTOR_TEST_DATASET.md)
- [ACADEMIC_AI_TUTOR_PERFORMANCE_REPORT.md](file:///d:/Final%20LMS/docs/ai/ACADEMIC_AI_TUTOR_PERFORMANCE_REPORT.md)
- [ACADEMIC_AI_TUTOR_ANSWER_QUALITY_REPORT.md](file:///d:/Final%20LMS/docs/ai/ACADEMIC_AI_TUTOR_ANSWER_QUALITY_REPORT.md)
