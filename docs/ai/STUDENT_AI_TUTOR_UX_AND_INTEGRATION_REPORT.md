# Student AI Tutor UX & Integration Report

**Date:** December 15, 2026  
**Scope:** Floating AI Tutor Button, Persistent Cross-Page Drawer, Real LMS Integration, and Local Ollama (`qwen2.5:7b`) Streaming Experience  
**Status:** Implemented & Verified (Live Chromium + Automated Vitest)

---

## 1. Executive Summary

The TGL LMS Student Portal now includes a global, floating circular AI Tutor button (**"Ask AI Tutor"**) anchored cleanly in the bottom-right corner across all authenticated Student Portal pages (and intentionally hidden on `/student/ai` and excluded from Admin and Trainer portals). Clicking the button opens a responsive slide-over drawer (`TGL AI Tutor`) backed by `AiTutorProvider`, Server-Sent Events (SSE) streaming via `/api/v1/ai/chat/stream`, local Ollama (`qwen2.5:7b`), authorized course/lesson context retrieval, and an integrated `<lms_platform_guide>` portal knowledge block.

---

## 2. Implemented Architecture & Files Modified

### Frontend
- **`frontend/src/context/AiTutorContext.tsx`** (`AiTutorProvider`, `useAiTutorDrawer`)
  - Manages persistent drawer state, conversation history (`sessionStorage` keyed per student ID via `tgl_student_ai_drawer_v1:<userId>`), route-based context detection (`describeStudentRoute(pathname)`), authorized enrolled course/lesson selectors (`/api/v1/student/courses`, `/api/v1/courses/:id`), Ollama provider health checks (`/api/v1/ai/status`), and SSE streaming (`POST /api/v1/ai/chat/stream`) with `AbortController`, stop generation, and retry recovery.
- **`frontend/src/components/ai/FloatingAiTutor.tsx`** (`FloatingAiTutor`)
  - Circular gradient trigger button (`aria-label="Ask AI Tutor"`, accessible hover/focus tooltip `"Ask AI Tutor"`, keyboard Escape handling).
  - Slide-over dialog drawer (`role="dialog"`, `aria-label="TGL AI Tutor Assistant"`) displaying local model health badge (`qwen2.5:7b`), automatic `Context: <current screen>` indicator, course/lesson selectors, quick prompts tailored to course vs. general LMS usage, streaming status indicator with **Stop** button, completed-response **Copy** action (`✓ Copied` feedback), error banner with **Retry Last Question**, and follow-up question chips.
  - Intentionally hides itself when `location.pathname.startsWith('/student/ai')`.
- **`frontend/src/components/layouts/StudentLayout.tsx`**
  - Wraps Student Portal routes with `<AiTutorProvider>` and renders `<FloatingAiTutor />` strictly for students without modifying Admin or Trainer layouts.
- **`frontend/src/pages/student/AiAssistantPage.tsx`**
  - Updated to pass `pageContext: 'AI Tutor Full Workspace'` to `/api/v1/ai/chat/stream` and add message timestamps and one-click **Copy** controls matching the floating drawer UX.

### Backend
- **`backend/src/validations/aiValidation.ts`**
  - Extended `chatSchema` and `academicQASchema` with optional `pageContext` (`z.string().trim().max(200).optional()`).
- **`backend/src/services/aiService.ts`**
  - Extended `GroundingContext` (`programmeTitle`, `lmsPlatformContext`, `pageContext`), updated `SYSTEM_PROMPT` to answer LMS portal usage questions from verified `<lms_platform_guide>` instructions, and injected `Current Student Screen` into `buildContextBlock`.
- **`backend/src/controllers/aiController.ts`**
  - Added `LMS_STUDENT_GUIDE`, a 60-second `readCache`-backed per-student portal snapshot (`ai-student-portal-ctx:${user.id}`) summarizing approved programmes and active enrollments, and `pageContext` forwarding across `resolveChatContextAndHistory`, `chat`, and `streamChat`.

---

## 3. Privacy, Security & Academic Integrity Enforcement

- **Authorized Content Only:** Students can only bind course/lesson context for courses belonging to their approved programme enrollments; unenrolled courses return `403`, and draft courses/lessons return `404` (`phase7_ai_tutor_streaming_and_quality.test.ts`).
- **Academic Integrity Guardrails:** Direct requests for graded quiz answer keys are refused locally without invoking the LLM, and questions asking the AI to certify official Microsoft exam pass status are refused cleanly without fabricated claims.
- **Role Isolation:** `<FloatingAiTutor />` is mounted only inside `StudentLayout.tsx`; live browser inspection confirmed zero floating AI trigger buttons or dialogs in `/admin/dashboard` or `/instructor/dashboard`.
- **Zero-Cost Local AI Policy:** Connects directly to local Ollama (`http://127.0.0.1:11434`, `qwen2.5:7b`) with zero silent paid API fallback. When timed out or unavailable, clean actionable error messages and **Retry Last Question** are displayed.

---

## 4. Verification Results

### Automated Tests
- **Backend (`backend/tests/phase7_ai_tutor_streaming_and_quality.test.ts`):** All 4 tests passed, including `<lms_platform_guide>` + `Current Student Screen` system context injection on `/api/v1/ai/chat/stream`, multi-turn history persistence, authorization boundaries, academic integrity refusal, and offline SSE error events.
- **Frontend (`frontend/src/pages/student/StudentPortalImprovements.test.tsx`):** Verified floating button visibility on `/student/dashboard`, automatic hide on `/student/ai`, absence on Admin/Trainer routes, SSE streaming (`event: delta` + `event: done`), `Copy` button feedback, cross-page conversation retention to `/student/my-courses`, and SSE error retry recovery.

### Live Chromium & Ollama Verification (`http://localhost:5000`, `student@tgl.local`)
- **Context Retrieval Speed:** `Retrieved authorized context in 17ms` – `35ms` observed across live `/api/v1/ai/chat/stream` queries.
- **Live Lesson Question (`"Explain the topic in my current lesson."` on AB-900 Lesson 1.1):**
  - Model: Ollama `qwen2.5:7b`.
  - Cold-load first attempt timed out on initial model load/generation; clicking **Retry Last Question** completed cleanly with grounded explanation referencing `"Lesson 1.1: Copilot Architecture & Microsoft Graph Grounding"` and `"Module 1: Copilot & Agent Ecosystem Overview"`.
- **Cross-Page Persistence & LMS Guidance Question (`"Where can I see my course progress and upcoming assignments?"` after navigating to `/student/dashboard`):**
  - Drawer retained open state and prior conversation automatically, updating screen context to `Context: Student Dashboard`.
  - Returned step-by-step TGL Student Dashboard instructions explaining where course progress bars and upcoming assignments appear; **Copy** action displayed `✓ Copied`.
- **Responsive Mobile Drawer (`390x844`):** Drawer rendered at `351px` width (`x: 12px`, `y: 192px`, `height: 640px`) inside mobile viewport without horizontal clipping.

---

## 5. Known Limitations & Recommendations

- On a 16 GB RAM Windows machine running `qwen2.5:7b` locally without dedicated high-VRAM GPU acceleration, cold-loading `qwen2.5:7b` or generating long multi-paragraph answers can occasionally exceed the streaming timeout (`OLLAMA_TIMEOUT_MS` default `180000ms`), requiring one retry click (`Retry Last Question`). Selecting `qwen2.5:3b` in `.env` (`OLLAMA_MODEL=qwen2.5:3b`) provides noticeably faster responses where lower latency is preferred over 7B depth.
- While live elapsed duration badges appear during streaming (`Retrieved authorized context in ...ms`), total turn duration on finished message bubbles depends on `telemetry.totalMs` emitted in the `done` event.
