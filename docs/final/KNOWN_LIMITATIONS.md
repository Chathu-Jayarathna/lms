# Known Limitations & Zero-Cost Audit — TGL AI-Powered LMS

**Assessment Date:** 2026-12-06  
**Principle:** Transparent disclosure of every zero-cost dependency, hardware constraint, residual advisory, and operational boundary.

---

## 1. Zero-Cost Audit (Part 5)

**Confirmation:** **No mandatory paid API, subscription, or commercial SaaS service is required** to install, run, evaluate, back up, or access the TGL LMS locally or over Cloudflare Tunnel.

| Layer | Component / Service | Cost Model | Requirement Status | Notes & Possible Charges |
| :--- | :--- | :--- | :--- | :--- |
| **Frontend Runtime** | React 19, Vite 6, Tailwind CSS, Lucide Icons (`frontend/package.json`) | Open Source (\$0) | Required (compiled statically) | Zero runtime licensing cost. |
| **Backend Runtime** | Node.js LTS, Express 4, Prisma 6, Zod, Helmet, Multer, Bcryptjs | Open Source (\$0) | Required | Zero licensing cost. |
| **Database** | PostgreSQL 15+ or embedded `@electric-sql/pglite` (`backend/dev-db`) | Open Source (\$0) | Required (`PGlite` dev fallback / PostgreSQL prod) | \$0 locally; managed cloud DB if later chosen would incur third-party fees. |
| **AI Inference** | Local Ollama (`http://127.0.0.1:11434`, `qwen2.5:7b` / `qwen2.5:3b`) | Open Source (\$0) | Required for AI features | **\$0 API charges.** Uses local electricity/CPU/RAM. `openai` npm SDK is installed solely as an *optional* `AI_PROVIDER=openai` toggle and is never invoked in default `ollama` mode. |
| **File Storage** | Local disk (`UPLOAD_DIR` / `backend/uploads`) + `StoredFile` metadata | Local Disk (\$0) | Required | Zero S3/Supabase fees. Limited by host disk space. |
| **PDF Certificates** | Built-in zero-dependency `%PDF-1.4` writer (`certificateService.ts`) | Native Code (\$0) | Built-in | Zero external PDF API cost. |
| **Malware Scan** | Built-in magic-byte & heuristic scanner; optional `clamscan` CLI | Open Source (\$0) | Built-in / Optional (`ENABLE_CLAMAV_SCAN=false`) | Zero paid AV API cost. |
| **Remote HTTPS Access** | Cloudflare Quick Tunnel (`*.trycloudflare.com`) or Free Named Tunnel | Free Tier (\$0) | Optional | Quick Tunnel: **\$0, no domain required**. Named Tunnel: **\$0 Cloudflare plan**, requires owning a domain (~USD \$10–15/yr if purchased). |
| **Email Transport** | Built-in `EMAIL_PROVIDER=test` (log stub); optional `smtp` / `resend` | \$0 in `test` / Free SMTP | Optional | Password reset emails only log cleanly in `test` mode; external delivery requires free/paid SMTP or Resend credentials. |

---

## 2. Local Hardware & Hosting Requirements

- **Minimum Tested Host:** Windows 10/11 (or Linux/Docker host), **16 GB RAM**, Node.js `v20+` (`v24.20.0` verified), ~**8–10 GB free disk** (dependencies + `qwen2.5:7b` `4.7 GB` + `qwen2.5:3b` `1.9 GB` + `dev-db` + `uploads`).
- **RAM Budget Warning:** `qwen2.5:7b` consumes **`5.2 GB` live RAM** when active; running heavy background applications alongside PostgreSQL, Node.js, and Ollama on a 16 GB machine can trigger swapping unless `qwen2.5:3b` (`1.9 GB`) is selected for lighter footprints.

---

## 3. Documented Operational & Product Limitations

1. **CPU AI Latency & Concurrency (`qwen2.5:7b`):**
   - Running `qwen2.5:7b` on `96% CPU / 4% GPU` produced **`12.8s – 82.9s`** response times in live testing, with `MAX_CONCURRENT_LOCAL_INFERENCES = 2` returning `429 AI_LOCAL_BUSY` under heavier AI bursts. Multi-user classrooms running simultaneous AI Tutor queries will experience queueing unless switched to `qwen2.5:3b` or GPU hardware.
2. **Empty-Course AI Prompt Boundary:**
   - Verified live: when a course has populated modules/lessons (`sourcesCount > 0`), `qwen2.5:7b` refuses nonexistent topics cleanly (*"Module 99: Quantum Reactor Maintenance"*). However, on a test course with **zero modules/lessons** (`isGrounded: false`), while the academic integrity check still blocked quiz answer keys, the LLM still fabricated a response to the nonexistent module prompt.
3. **Uploaded PDF/DOCX Full-Text Not Indexed for AI RAG:**
   - AI grounding injects lesson descriptions, objectives, `ARTICLE` text, and `LessonResource` titles/types, but does not parse binary PDF/DOCX file bodies for chunked semantic retrieval.
4. **Remote Hosting Availability & URL Lifespan:**
   - Zero-cost Quick Tunnels (`*.trycloudflare.com`) assign a **temporary** URL that changes after every restart, require the local **Windows PC to stay powered on and awake**, and depend on **home/local internet reliability**. Permanent 24/7 cloud hosting with GPU AI + persistent DB is not achievable permanently at \$0/month without paid/free-tier trade-offs.
5. **Production Dependency Audit Backlog:**
   - `npm audit --omit=dev` shows `0` critical, **`6` high**, and **`2` moderate** advisories (`prisma`, `@prisma/config`, `deepmerge-ts`, `effect`, `ws`, `zod` v3, `ip-address`, `qs`). Addressing direct `prisma` and `zod` entries requires planned major version upgrades (`zod@4`, `prisma@7`).
6. **Host Tools Not Active During Automated Test Pass:**
   - `cloudflared` and `clamscan` binaries are not pre-installed on this Windows test host, and `EMAIL_PROVIDER` remains `test` without live SMTP credentials.
7. **Windows Sandbox Testing Limitation:**
   - Running Supertest backend suites inside the restricted Windows sandbox fails with `EACCES` on ephemeral loopback binds; full backend verification runs unsandboxed cleanly (`34/34` suites).

---

## 4. Recommended Future Improvements

1. Add a deterministic backend guard in `aiController.chat` when `courseId` resolves to zero modules/lessons so unsupported course-module queries refuse cleanly without LLM improvisation.
2. Add lightweight PDF/DOCX text extraction (e.g., `pdf-parse`) into `LessonResource` metadata so AI grounding covers uploaded reading materials as well as titles/articles.
3. Add optional Server-Sent Events (SSE) streaming for `/api/v1/ai/chat` to improve perceived responsiveness during 15–60s CPU inferences.
4. Plan coordinated major upgrades for `zod` (`4.x`) and `prisma` (`7.x`) to clear the remaining 8 runtime npm advisories.
5. Add automated scheduled off-host replication (USB / private cloud sync) for `backups/` archives in single-PC Windows deployments.
