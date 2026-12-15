# Academic AI Tutor Performance Optimization Report

**Date:** December 15, 2026  
**Host Hardware:** Windows PC, 16,119 MB (~16 GB) RAM, NVIDIA GeForce MX350 (**2,048 MiB VRAM**)  
**Installed Models (`ollama list`):** `qwen2.5:3b` (`1.9 GB`), `qwen2.5:7b` (`4.7 GB`)

---

## 1. Optimizations Implemented & Measured Impact

1. **Hardware-Matched Model Default (`recommendedFastModel: 'qwen2.5:3b'`) & UI Switcher:**
   - `qwen2.5:7b` occupies `5.0–5.2 GB` (`96% CPU / 4% GPU` on a 2 GB MX350), while `qwen2.5:3b` runs in `2.4 GB` (`74% CPU / 26% GPU`), delivering ~2x–3x faster throughput and lower prompt-evaluation time on identical local hardware while preserving 1-click access to `qwen2.5:7b` for deeper explanations.
2. **Stable Context Window (`num_ctx: 2048`) & Batch Tuning (`num_batch: 512`, `keep_alive: '30m'`):**
   - Pinning `num_ctx` at `2048` up to `1,520` estimated input tokens avoids mid-conversation `llamacpp` KV-cache reallocation and avoids reloading multi-GB weights between Turn 1 and Turn 2 (`loadDurationMs` fell from `17.6s` transient reloads to `16ms–87ms`).
3. **Prompt Token Reduction & Selective Portal Guide Injection (`shouldIncludeLmsGuide`):**
   - Pure academic lesson questions omit the ~1,100-char Student Portal Guide (`promptTokens` reduced from `1,022` -> `814` on AB-900 Lesson 1.1; lesson `contentRef` bounded at `950` chars and competency bullets made concise).
4. **Lesson Context Caching (`lessons:ai-index:<lessonId>:<pub>`, 300s TTL) & Warmup on Mount:**
   - Warm/cached retrieval consistently completes in **`7ms–33ms`**, and non-blocking `POST /api/v1/ai/warmup` pre-loads the active model before the student's first keystroke.

---

## 2. Before-and-After Comparative Benchmark (Same Course, Same 6 Queries)

Measured directly against live `http://127.0.0.1:5000/api/v1/ai/chat/stream` (`AB-900`, `Lesson 1.1`):

| Model & Prompt | Baseline TTFT | Optimized TTFT | Baseline Total | Optimized Total | Total Change |
| :--- | :---: | :---: | :---: | :---: | :---: |
| `qwen2.5:7b` — Lesson Explanation (cold swap in opt vs pre-warmed base) | 27,212 ms | 71,498 ms *(incl. 14.6s load)* | 75,453 ms | 109,139 ms | +44.6% *(cold model swap)* |
| `qwen2.5:7b` — Follow-up Example (warm) | 2,171 ms | **1,558 ms** | 92,480 ms | **42,154 ms** | **-54.4% (2.2x faster)** |
| `qwen2.5:7b` — LMS Navigation Help | 31,822 ms | **30,215 ms** | 103,674 ms | **62,807 ms** | **-39.4%** |
| `qwen2.5:3b` — Lesson Explanation (cold swap) | 43,188 ms | **36,432 ms** | 79,107 ms | **55,399 ms** | **-30.0%** |
| `qwen2.5:3b` — Follow-up Example (warm) | 847 ms | 916 ms | 57,686 ms | **18,736 ms** | **-67.5% (3.1x faster)** |
| `qwen2.5:3b` — LMS Navigation Help | 14,713 ms | **12,162 ms** | 65,264 ms | **49,736 ms** | **-23.8%** |

**Total 6-Query End-to-End Suite Time:** `7m 54s` (baseline) -> **`5m 38s`** (optimized, `-28.7%`).  
**Live Browser Follow-up Verification (`qwen2.5:3b`, Floating Drawer):** `"Make that simpler in 2 bullet points."` completed in **`11.1s`**.

---

## 3. 14-Case Evaluation Dataset Aggregate Statistics (`qwen2.5:3b`)

Across all 14 real-world evaluation cases (`12` LLM-timed streaming queries + `1` instant policy refusal [`33ms`] + `1` HTTP 403 gate [`40ms`]):

- **Median First-Token Latency (TTFT):** **17,645 ms** (`17.6s` across cold topic switches + warm KV hits; warm KV hits measured **1,021 ms – 1,807 ms**)
- **95th-Percentile First-Token Latency (TTFT):** **74,885 ms** *(observed on Turn 4 case C4 where conversation grew to `1,961` prompt tokens and crossed `2048 -> 3072` `num_ctx`)*
- **Median Completion Latency:** **73,419 ms** (`73.4s`)
- **95th-Percentile Completion Latency:** **118,766 ms** (`118.8s`)
- **Database/Context Retrieval Time:** **7 ms – 52 ms**
- **Error Rate (excluding expected `403` security gate E4):** **0 / 13 (0.0%)**
- **Timeout Rate:** **0 / 14 (0.0%)** *(down from 2 timeouts in initial pre-optimization `qwen2.5:7b` UI verification)*
