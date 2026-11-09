# Migration Audit: Transitioning TGL LMS from Paid OpenAI to Free Local AI (Ollama)

**Document ID:** `FREE_AI_MIGRATION_AUDIT.md`  
**Phase:** Audit and Migration Preparation  
**System:** Thakral Global Learning (TGL) Learning Management System  
**Current Date:** November 9, 2026  
**Status:** Audit Completed — Migration Architecture Ready for Implementation  
**Operational Declaration:** *This phase is strictly an audit and migration preparation. The local AI Tutor replacement is not yet claimed as operational until Ollama integration and local runtime verification are executed.*

---

## 1. Executive Summary & Problem Statement

### 1.1. Context & Business Requirement Change
The TGL LMS AI Academic Tutor was previously integrated with the OpenAI API using the official `openai` SDK (`openai@^4.86.1` / `openai@^7.47.0`). While the code implementation is architecturally complete (supporting multi-turn chat, concept explanations, content summarization, and formative practice question generation), **the operational budget for the project is zero**.

When tested with a live OpenAI API key, OpenAI's API gateway returned:
```
HTTP 429 Too Many Requests
"You have no credits remaining. Add credits to continue using the API at https://platform.openai.com/settings/organization/billing/."
```

Because OpenAI operates on a metered, paid commercial developer tier, it requires ongoing financial outlays, credit top-ups, or active credit card billing. The user has mandated a strict **zero-budget constraint**:
* The LMS AI Tutor must **not** depend on paid OpenAI API usage, paid subscriptions, or metered token credits.
* The LMS AI Tutor must be migrated to **Ollama** with an open-source, locally hosted language model (e.g., `llama3.2`, `mistral`, `phi3`).
* All existing frontend features, backend routes, PostgreSQL persistence, authentication, authorization, and pedagogical course grounding must be preserved.
* The architecture must become **provider-independent**, with Ollama as the default primary provider and OpenAI retained solely as an optional, disabled-by-default alternative.

---

## 2. Audit of Existing OpenAI Integration

### 2.1. Operational Status Evaluation: Complete, Incomplete, or Broken?
| Dimension | Status | Detailed Finding |
| :--- | :--- | :--- |
| **Code Implementation** | **Complete** | All routes (`/chat`, `/qa`, `/explain`, `/summarize`, `/generate-quiz`, `/conversations`), controllers, services, database models (`AIConversation`, `AIMessage`), and frontend views (`AiAssistantPage.tsx`) are fully coded and tested with mocked units. |
| **Provider Handshake** | **Authenticated** | The OpenAI API successfully received credentials without returning HTTP 401 (Unauthorized). |
| **Functional Delivery** | **Blocked / Broken** | **Broken for zero-budget operation.** OpenAI returns HTTP 429 (`insufficient_quota` / no credits remaining). In zero-budget environments, the AI Assistant cannot generate live responses and reports quota exhaustion. |
| **Provider Coupling** | **Tightly Coupled** | The backend is hard-coded to check `env.OPENAI_API_KEY`. If absent or placeholder, it forces the entire subsystem into Standby Mode (`503 AI_PROVIDER_UNCONFIGURED`). |

### 2.2. Root Architectural Blockers to Free Usage
1. **Mandatory Secret Validation in `aiService.ts`:**
   In [aiService.ts](file:///d:/Final%20LMS/backend/src/services/aiService.ts), `isConfigured()` strictly checks:
   ```typescript
   isConfigured(): boolean {
     const key = env.OPENAI_API_KEY;
     if (!key || key === 'placeholder-key' || key.includes('placeholder')) return false;
     return true;
   }
   ```
   If this key is missing, any call to `getClient()` throws an HTTP 503 `ApiError.serviceUnavailable()`.
2. **Hardcoded OpenAI SDK Instantiation:**
   `getClient()` directly instantiates `new OpenAI({ apiKey: env.OPENAI_API_KEY, ... })`. There is no abstraction layer allowing an alternate, local provider.
3. **Hardcoded Status Controller:**
   In [aiController.ts](file:///d:/Final%20LMS/backend/src/controllers/aiController.ts), `getStatus()` returns a static JSON payload:
   ```typescript
   provider: 'openai',
   model: env.OPENAI_MODEL,
   message: isConfigured ? '...' : 'AI provider credentials (OPENAI_API_KEY) are not configured...'
   ```
4. **Hardcoded Frontend UI Banner:**
   In [AiAssistantPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/student/AiAssistantPage.tsx), the standby banner displays:
   `The AI Assistant is currently in standby mode because server provider credentials (OPENAI_API_KEY) are not configured...`
5. **Admin Health Telemetry Coupling:**
   In [adminUserController.ts](file:///d:/Final%20LMS/backend/src/controllers/adminUserController.ts), lines 508–511 explicitly check `env.OPENAI_API_KEY`.

---

## 3. Comprehensive Inventory of Components & Files Involved

### 3.1. Files Directly Involved in AI Subsystem
```
D:\Final LMS\
├── backend\
│   ├── package.json                         # "openai" dependency, "test:ai:smoke" script
│   ├── .env / .env.example                  # OPENAI_API_KEY, OPENAI_MODEL
│   ├── src\
│   │   ├── config\env.ts                    # Zod env schema (validates OPENAI_API_KEY, OPENAI_MODEL)
│   │   ├── controllers\
│   │   │   ├── aiController.ts              # Endpoints for chat, QA, explain, summarize, quiz, conversations
│   │   │   └── adminUserController.ts       # System health monitor reporting aiService status
│   │   ├── routes\
│   │   │   └── aiRoutes.ts                  # REST route definitions (/status, /chat, /qa, /explain, etc.)
│   │   ├── services\
│   │   │   └── aiService.ts                 # Direct OpenAI SDK wrapper, prompt templates, Socratic logic
│   │   ├── utils\
│   │   │   └── logger.ts                    # Redacts "openai_api_key" from error logs
│   │   ├── validations\
│   │   │   └── aiValidation.ts              # Input schemas (chatSchema, explainConceptSchema, etc.)
│   │   └── scripts\
│   │       └── openaiSmokeTest.ts           # Standalone CLI smoke test for OpenAI
│   └── tests\
│       └── ai.test.ts                       # 32 unit/integration tests referencing callOpenAI & OpenAI SDK
├── frontend\
│   └── src\
│       └── pages\
│           └── student\
│               └── AiAssistantPage.tsx      # Student AI Tutor UI, standby banner with OPENAI_API_KEY text
└── docs\
    └── production-remediation\
        ├── OPENAI_SETUP.md                  # OpenAI-specific configuration guide
        ├── AI_TUTOR_IMPLEMENTATION_REPORT.md# Previous OpenAI implementation report
        └── AI_INTEGRATION.md                # Legacy architectural diagram referencing OpenAI
```

### 3.2. Detailed Component Audit

| Component | Current State | Required Modification for Ollama Migration |
| :--- | :--- | :--- |
| **`backend/src/config/env.ts`** | Defines `OPENAI_API_KEY` and `OPENAI_MODEL`. No provider selector. | Add `AI_PROVIDER` (`'ollama' \| 'openai'`, default `'ollama'`). Add `OLLAMA_BASE_URL` (default `http://localhost:11434`), `OLLAMA_MODEL` (default `llama3.2`). Make `OPENAI_API_KEY` purely optional with no startup blocker. |
| **`backend/src/services/aiService.ts`** | Monolithic class binding pedagogical prompts directly to `OpenAI` client. | Extract provider execution into a clean `AIProvider` Strategy pattern. Refactor `aiService` to coordinate prompts, grounding, integrity, and JSON validation through the active `AIProvider`. |
| **`backend/src/controllers/aiController.ts`** | Static references to `provider: 'openai'`. | Read dynamic provider information from `aiService.getProviderInfo()`. Dynamic standby messages based on whether Ollama daemon or OpenAI is active. |
| **`backend/src/controllers/adminUserController.ts`** | Checks `!!env.OPENAI_API_KEY`. | Change check to `aiService.isConfigured()` and report active provider (`ollama` vs `openai`). |
| **`frontend/.../AiAssistantPage.tsx`** | Hardcoded banner mentioning `OPENAI_API_KEY`. | Dynamically adapt warning banner based on `res.data.provider` and `res.data.message` from `GET /api/v1/ai/status`. |
| **`backend/src/scripts/`** | `openaiSmokeTest.ts` | Retain `openaiSmokeTest.ts` for optional verification, and create `aiSmokeTest.ts` (or `ollamaSmokeTest.ts`) to test Ollama connectivity. |
| **`backend/tests/ai.test.ts`** | Spies on `aiService.callOpenAI`. | Update unit tests to spy on provider-independent method (`callProvider` / `generateCompletion`), add tests for Ollama provider path and fallback logic. |
| **`backend/prisma/schema.prisma`** | Normalized models `AIConversation` and `AIMessage`. | **No changes required.** Database schema is already 100% provider-agnostic. |
| **`backend/src/validations/aiValidation.ts`** | Zod input validation schemas. | **No changes required.** Schemas validate client input payloads and are provider-independent. |
| **`backend/src/routes/aiRoutes.ts`** | REST endpoints. | **No changes required.** API contracts remain identical. |

---

## 4. Dependencies Audit

### 4.1. Can the `openai` Dependency Be Removed?
* **Analysis:**
  - The `openai` npm package (`openai@^4.86.1` / `^7.47.0`) is only needed if `AI_PROVIDER=openai` is selected.
  - Ollama communicates over standard HTTP REST (`http://localhost:11434/api/chat` or `http://localhost:11434/v1/chat/completions`) using native Node.js `fetch`.
* **Recommendation:**
  - Per requirement 7: *"Retain OpenAI as an optional provider only if it is useful and disabled by default. Do not delete the existing OpenAI implementation until the replacement is working."*
  - **Do NOT uninstall `openai` yet.** Keep the package installed so that OpenAI remains an optional secondary provider that can be enabled by administrators via `AI_PROVIDER=openai`.
  - Ensure that when `AI_PROVIDER=ollama` (the default), the `OpenAI` client is **never** instantiated, `OPENAI_API_KEY` is **never** inspected or validated, and **no** network requests to `api.openai.com` are ever made.

---

## 5. Proposed Provider-Independent Architecture

### 5.1. Architectural Diagram

```
                                  ┌─────────────────────────────────────────┐
                                  │         Client (Student Portal)         │
                                  │      (frontend/AiAssistantPage.tsx)     │
                                  └────────────────────┬────────────────────┘
                                                       │ HTTP REST (/api/v1/ai/chat)
                                                       ▼
                                  ┌─────────────────────────────────────────┐
                                  │           Express AI Router             │
                                  │            (aiRoutes.ts)                │
                                  └────────────────────┬────────────────────┘
                                                       │ JWT Auth & Validation
                                                       ▼
                                  ┌─────────────────────────────────────────┐
                                  │             aiController                │
                                  │  - Validates user & course grounding    │
                                  │  - Loads history from PostgreSQL        │
                                  │  - Saves turns to AIMessage model       │
                                  └────────────────────┬────────────────────┘
                                                       │ Grounded Messages
                                                       ▼
                                  ┌─────────────────────────────────────────┐
                                  │              aiService                  │
                                  │  - System Prompt (Socratic Pedagogy)    │
                                  │  - Context Tagging (<course_context>)   │
                                  │  - Academic Integrity Guard (No cheats) │
                                  │  - RFC 8259 JSON Output Validation      │
                                  └────────────────────┬────────────────────┘
                                                       │ Dispatches to active provider
                                                       ▼
                                  ┌─────────────────────────────────────────┐
                                  │         AIProvider Interface            │
                                  │  - generateCompletion(messages, options)│
                                  │  - isConfigured(): boolean              │
                                  │  - checkHealth(): Promise<HealthStatus> │
                                  └──────────────┬───────────────────┬──────┘
                                                 │                   │
                     (Default / Free Provider)   │                   │  (Optional / Disabled)
                     AI_PROVIDER=ollama          │                   │  AI_PROVIDER=openai
                                                 ▼                   ▼
                               ┌─────────────────────────┐ ┌─────────────────────────┐
                               │     OllamaProvider      │ │     OpenAIProvider      │
                               │                         │ │                         │
                               │ • Local daemon          │ │ • Cloud API             │
                               │   http://localhost:11434│ │   api.openai.com        │
                               │ • Zero Cost / Free      │ │ • Paid credits required │
                               │ • Model: llama3.2       │ │ • Model: gpt-4o-mini    │
                               │ • Native HTTP fetch     │ │ • Official openai SDK   │
                               │ • Never calls OpenAI    │ │ • Disabled by default   │
                               └─────────────────────────┘ └─────────────────────────┘
```

### 5.2. Design of Provider Contracts

```typescript
export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ChatOptions {
  temperature?: number;
  max_tokens?: number;
}

export interface ProviderInfo {
  provider: 'ollama' | 'openai';
  model: string;
  isConfigured: boolean;
  endpoint?: string;
  statusMessage: string;
}

export interface AIProvider {
  readonly id: 'ollama' | 'openai';
  isConfigured(): boolean;
  getProviderInfo(): ProviderInfo;
  checkHealth(): Promise<{ isHealthy: boolean; message: string; models?: string[] }>;
  generateCompletion(messages: ChatMessage[], options?: ChatOptions): Promise<string>;
}
```

### 5.3. Ollama Provider Implementation Design
* **Target Protocol:** HTTP POST to `${OLLAMA_BASE_URL}/api/chat` (native Ollama API) or `${OLLAMA_BASE_URL}/v1/chat/completions`.
* **Zero API Key Requirement:** Authentication headers are omitted; local daemon operates on loopback network.
* **Stream Handling:** Non-streaming (`"stream": false`) to match the existing synchronous LMS response pipeline.
* **Timeout Configuration:** Configurable timeout (default: 60 seconds) using `AbortSignal.timeout(60000)` to accommodate local CPU/GPU inference latency.
* **Error Classification:**
  - `ECONNREFUSED` / Network failure: Translated to HTTP 503 `AI_PROVIDER_UNREACHABLE` with actionable advice: *"Local Ollama server is not running on http://localhost:11434. Start Ollama (`ollama serve`) to enable local AI tutoring."*
  - `model 'llama3.2' not found`: Translated to HTTP 503 `AI_MODEL_NOT_FOUND`: *"Configured model 'llama3.2' is not pulled. Run `ollama pull llama3.2` on the host."*
  - Timeout: Translated to HTTP 504 `AI_REQUEST_TIMEOUT`.

---

## 6. Migration Risks & Mitigations

| Risk | Description | Severity | Mitigation Strategy |
| :--- | :--- | :--- | :--- |
| **1. Local Host Resources** | Ollama runs on local CPU/RAM/VRAM. Large models (e.g. 70B) cause out-of-memory or high latency. | High | Default to lightweight, highly capable models: **`llama3.2` (3B)** or **`mistral:7b`** which comfortably run on standard developer machines. |
| **2. Daemon Availability** | If the host does not have Ollama installed or running (`ollama serve`), requests will fail. | Medium | Implement proactive health check (`GET /api/tags`). Return clear, helpful error messages detailing exact terminal commands to start Ollama. |
| **3. Structured JSON Adherence** | Smaller local LLMs occasionally add conversational preamble or markdown backticks around JSON outputs. | Medium | Enhance the JSON post-processing parser in `aiService.ts` to extract JSON from markdown code blocks or curly-brace boundaries (`/\{[\s\S]*\}/`) before schema parsing. |
| **4. Regression in Existing Features** | Refactoring `aiService.ts` might destabilize existing validation, course grounding, or chat history persistence. | High | Preserve all existing helper methods (`buildContextBlock`, `checkAcademicIntegrity`, `sanitizeInput`, schemas). Keep database queries and controllers intact. |
| **5. Accidental OpenAI Invocations** | Code might accidentally fall back to OpenAI, triggering costs or errors. | High | Strictly isolate provider branches. In `aiService.ts`, if `env.AI_PROVIDER === 'ollama'`, the `OpenAI` client is **never** instantiated or invoked under any circumstance. |

---

## 7. Exact Implementation Plan

### Step 1: Environment & Configuration Updates
1. Update [backend/src/config/env.ts](file:///d:/Final%20LMS/backend/src/config/env.ts):
   ```typescript
   AI_PROVIDER: z.enum(['ollama', 'openai']).default('ollama'),
   OLLAMA_BASE_URL: z.string().default('http://localhost:11434'),
   OLLAMA_MODEL: z.string().default('llama3.2'),
   OPENAI_API_KEY: z.string().optional().default(''),
   OPENAI_MODEL: z.string().default('gpt-4o-mini'),
   ```
2. Update [backend/.env.example](file:///d:/Final%20LMS/backend/.env.example) and root [.env.example](file:///d:/Final%20LMS/.env.example):
   Document `AI_PROVIDER=ollama`, `OLLAMA_BASE_URL`, and `OLLAMA_MODEL` as the primary configuration, marking OpenAI as optional.
3. Update [backend/.env](file:///d:/Final%20LMS/backend/.env) and root [.env](file:///d:/Final%20LMS/.env):
   Set `AI_PROVIDER=ollama`, `OLLAMA_BASE_URL=http://localhost:11434`, `OLLAMA_MODEL=llama3.2`.

### Step 2: Implement Provider Abstraction
1. Create `backend/src/services/ai/aiProviderInterface.ts`:
   Define `AIProvider`, `ChatMessage`, `ChatOptions`, and `ProviderInfo`.
2. Create `backend/src/services/ai/ollamaProvider.ts`:
   Implement HTTP client connecting to `${env.OLLAMA_BASE_URL}/api/chat`, model checking via `/api/tags`, and error mapping.
3. Create `backend/src/services/ai/openAIProvider.ts`:
   Encapsulate the existing working OpenAI SDK logic within the provider interface, disabled unless `AI_PROVIDER === 'openai'`.
4. Refactor [backend/src/services/aiService.ts](file:///d:/Final%20LMS/backend/src/services/aiService.ts):
   Act as the coordinator. Delegate chat completions to the active provider selected by `env.AI_PROVIDER`. Retain all pedagogical prompts, course grounding, academic integrity filters, and JSON schemas.

### Step 3: Controller & Health Updates
1. Refactor [backend/src/controllers/aiController.ts](file:///d:/Final%20LMS/backend/src/controllers/aiController.ts):
   Make `getStatus()` query `aiService.getProviderInfo()` and `aiService.checkHealth()`. Return dynamic provider details (`provider: 'ollama'`, `model: 'llama3.2'`, status, and instructions if unreachable).
2. Refactor [backend/src/controllers/adminUserController.ts](file:///d:/Final%20LMS/backend/src/controllers/adminUserController.ts):
   Report `aiService.getProviderInfo()` in the system diagnostics payload.

### Step 4: Frontend UI Adaptation
1. Update [frontend/src/pages/student/AiAssistantPage.tsx](file:///d:/Final%20LMS/frontend/src/pages/student/AiAssistantPage.tsx):
   Replace hardcoded `OPENAI_API_KEY` warning with dynamic message from `/api/v1/ai/status`. If provider is Ollama and status is unconfigured/standby, display guidance: *"Local AI Tutor (Ollama) is not reachable on http://localhost:11434. Ensure Ollama is running (`ollama serve`)."*

### Step 5: Verification & Smoke Test Script
1. Create `backend/src/scripts/aiSmokeTest.ts`:
   A unified CLI smoke test (`npm run test:ai:smoke`) that inspects `env.AI_PROVIDER`. When Ollama is active, tests local Ollama handshake and chat completion.
2. Update [backend/tests/ai.test.ts](file:///d:/Final%20LMS/backend/tests/ai.test.ts):
   Ensure all 32 tests pass using provider-independent mocking, testing both Ollama and OpenAI provider pathways.

---

## 8. Summary of Inspected vs. Changed Components

### What Was Inspected:
* `backend/package.json` & root `package.json` (OpenAI SDK dependencies and smoke test scripts).
* `backend/src/config/env.ts` (Zod environment variable schema and validation).
* `backend/src/services/aiService.ts` (Complete OpenAI integration, error handling, prompts, and JSON parsers).
* `backend/src/controllers/aiController.ts` & `backend/src/routes/aiRoutes.ts` (API routes and controller handlers).
* `backend/src/controllers/adminUserController.ts` (Admin health check telemetry).
* `frontend/src/pages/student/AiAssistantPage.tsx` (Student UI, mode selectors, and standby alert).
* `backend/prisma/schema.prisma` (`AIConversation` and `AIMessage` database models).
* `backend/tests/ai.test.ts` (Automated test suites).
* Host system environment (Verified port 11434 status and Ollama executable availability).

### What Was Changed in this Phase:
* **Zero code deleted**: As instructed, no existing working OpenAI code was deleted.
* **Audit Document Authored**: Created this comprehensive audit report at `docs/production-remediation/FREE_AI_MIGRATION_AUDIT.md`.
* **Migration Strategy Established**: Designed the provider-independent architecture, Ollama provider specifications, and exact implementation sequence.

---

## 9. Conclusion & Operational Declaration

The audit is complete. The architectural blueprint cleanly separates educational logic from provider transports, establishing **Ollama as the default, zero-cost provider** while preserving existing investments.

**Operational Confirmation:**
* The AI Tutor is **not** claimed as functional on Ollama yet.
* This phase marks the completion of the audit and migration preparation.
* Ready to proceed with Step 1 of the implementation plan upon user confirmation.
