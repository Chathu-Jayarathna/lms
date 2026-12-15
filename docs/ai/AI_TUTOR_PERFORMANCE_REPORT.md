# Phase 7 Report — AI Tutor Performance & Latency Optimization

**Project:** TGL — AI-Powered Learning Management System (`d:\Final LMS`)  
**Phase:** Phase 7 — AI Tutor Performance Analysis  
**Date:** 2026-12-15  

---

## 1. Host Machine & Runtime Environment

All baseline and post-optimization benchmarks were measured directly on this Windows host running the local Ollama daemon (`http://127.0.0.1:11434`) with no GPU offloading beyond the local system runner and no paid cloud APIs:

- **Processor Architecture:** Intel64 Family 6 Model 140 (`AMD64`, **8 logical CPU cores**)
- **System RAM:** 16 GB Windows environment
- **Installed Local Ollama Models:** `qwen2.5:7b` (4.68 GB) and `qwen2.5:3b` (1.93 GB)
- **Database / Runtime Stack:** Node.js + Express + Prisma (`PGlite` for isolated reproducible LMS benchmark execution)

---

## 2. Measured Baseline vs. Post-Optimization Latency

### Baseline Measurements (Before Phase 7 Optimization)
Direct Ollama `/api/chat` benchmark measured un-streamed full blocking (`stream: false`) and heavy system prompts vs warm streaming (`task-16390`):

| Metric | `qwen2.5:7b` Cold Non-Stream (Baseline) | `qwen2.5:7b` Warm Stream | `qwen2.5:3b` Cold Non-Stream (Baseline) | `qwen2.5:3b` Warm Stream |
|---|---|---|---|---|
| **Model Load Duration** | `25,322.5 ms` | `16.4 ms` | `11,342.2 ms` | `5.4 ms` |
| **Prompt Evaluation Latency** | `3,856.1 ms` (312 tokens) | `5,268.2 ms` (48 tokens) | `8,382.7 ms` (312 tokens) | `2,403.3 ms` (48 tokens) |
| **Token Generation Latency** | `40,128.9 ms` (250 tokens) | `41,243.9 ms` (250 tokens) | `40,785.6 ms` (250 tokens) | `39,556.7 ms` (250 tokens) |
| **Time to First Token Visible to Student** | **`69,435 ms` (blocking)** | **`5,354 ms`** (`-92.3%`) | **`60,522 ms` (blocking)** | **`2,427 ms`** (`-96.0%`) |
| **Total End-to-End Time** | `69,435 ms` | `46,585 ms` | `60,522 ms` | `41,984 ms` |

### End-to-End LMS API (`/api/v1/ai/chat/stream`) Measured Results After Optimization
Measured through the full LMS pipeline (JWT Auth -> Enrollment RBAC -> Cached/Ranked Curriculum RAG -> System Prompt -> Live Ollama SSE Stream -> DB Turn Persistence):

| Test Scenario | Model | Retrieval (`retrievalMs`) | Cache Hit | Model Load (`loadDurationMs`) | Time to First Token (`ttftMs`) | Total End-to-End (`totalMs`) | Tokens (Prompt / Output) |
|---|---|---|---|---|---|---|---|
| **1. Course Question (Cold Index + Cold 7B)** | `qwen2.5:7b` | `18 ms` | `false` | `14,592 ms` | `22,701 ms` | `100,005 ms` | `585 / 450` |
| **2. Lesson Explanation (Lesson Focus + Warm 7B)** | `qwen2.5:7b` | `15 ms` | `false` | `16 ms` | `14,038 ms` | `95,648 ms` | `398 / 450` |
| **3–4. Cert Follow-Up (Warm 7B + KV Reuse + Cached RAG)** | `qwen2.5:7b` | `12 ms` | **`true`** | `13 ms` | **`3,501 ms`** | `58,725 ms` | `1072 / 273` |
| **5. Out-of-Scope Query (Model Switch to 3B)** | `qwen2.5:3b` | `7 ms` | **`true`** | `11,837 ms` | `29,590 ms` | `56,303 ms` | `583 / 165` |
| **6. Ambiguous Query (Warm 3B)** | `qwen2.5:3b` | `40 ms` | `false` (TTL expired at 309s) | `12 ms` | **`5,795 ms`** | `81,357 ms` | `572 / 450` |
| **10. Academic Integrity Policy Block** | deterministic | `7 ms` | **`true`** | `0 ms` | **`1 ms`** | **`7 ms`** | `0` (no LLM wait) |

---

## 3. Optimizations Implemented & Observed Impact

1. **Progressive SSE Token Streaming (`/api/v1/ai/chat/stream`):** Eliminated all-or-nothing blocking on 16 GB CPU inference. On warm multi-turn conversation (`Case 3–4`), students receive the first word in **`3.50 s`** (compared to **`69.4 s`** blocking cold baseline), with immediate pre-generation status feedback after **`12 ms`** of LMS retrieval.
2. **Warm Weight Retention & Right-Sized Context (`keep_alive: '15m'`, `num_ctx: 4096`):** Eliminates the **`11.3 s – 25.3 s`** model load penalty across active study sessions (dropping reload overhead to **`12–16 ms`**).
3. **Query-Ranked Curriculum Retrieval & Structural Cache (`readCache` `courses:ai-index:*`):** Keeps database retrieval latency to **`7–18 ms`** (vs repeated 5-relation Prisma joins) and selects only the top 4–6 relevant lessons + compact module directory rather than sending an entire 10-module syllabus in every prompt.
4. **Concise High-Signal System Prompt & Early Deterministic Guards:** Trimmed redundant prompt text while enforcing citation/integrity rules; academic integrity violations and invalid exam-pass claims resolve in **`~7 ms`** with zero wasted inference cycles.
5. **Cancellation & Duplicate Request Protection:** Client cancellation aborts the upstream Ollama `fetch()` call via `AbortSignal` and immediately releases `activeLocalInferenceCount` + `activeUserStreams`, preventing stale background jobs from saturating the 8-core CPU.
6. **Hardware Constraint Observation (Honest Limitation):** On an 8-core Intel CPU-only laptop without dedicated CUDA/VRAM acceleration, full 450-token generation still takes **~40–81 seconds** at ~5.5–6.2 tokens/sec. Streaming + warm KV cache make interaction feel responsive (~3.5–5.8 s TTFT), and students can switch to `qwen2.5:3b` when preferring faster local generation.
