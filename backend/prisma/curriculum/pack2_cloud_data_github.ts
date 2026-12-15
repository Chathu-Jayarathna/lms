import { AssessmentType, LessonActivityType, QuestionType } from '@prisma/client';
import { CompleteCourseCurriculumSpec } from './types.js';

export const PACK2_CLOUD_DATA_GITHUB: CompleteCourseCurriculumSpec[] = [
  // =========================================================================
  // 5. AI-103 — Azure AI Apps and Agents Developer Associate
  // =========================================================================
  {
    examCode: 'AI-103',
    assessmentApproach:
      'Modules 1–3 Checkpoint Quiz, Comprehensive AI Engineering Exam (70% pass), and Practical Grounded RAG & Tool-Calling Agent Blueprint Assignment.',
    competencyCodes: ['COMP-DIGI', 'COMP-PROB', 'COMP-CRIT', 'COMP-PROF'],
    modules: [
      {
        ordering: 1,
        title: 'Module 1: Azure AI Foundry & Model Integration',
        description:
          'Configure Azure AI Foundry hubs, projects, managed model deployments, authentication via Managed Identity, and token/latency budgeting.',
        learningObjectives: [
          'Organize Foundry projects, connected resources, and keyless Microsoft Entra authentication cleanly',
          'Select appropriate foundation models balancing reasoning quality, context window, and cost per 1M tokens',
        ],
        estimatedDurationMinutes: 100,
        lessons: [
          {
            title: 'Lesson 1.1: Hubs, Projects & Keyless Model Authentication',
            description: 'Structure multi-environment Azure AI Foundry workspaces without hardcoding static API keys in application code.',
            learningObjectives: [
              'Differentiate Foundry hub governance boundaries from team-level project workspaces',
              'Apply DefaultAzureCredential and RBAC Cognitive Services OpenAI User roles safely',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 50,
            resource: {
              title: 'Microsoft Learn — Azure Documentation Hub',
              url: 'https://learn.microsoft.com/en-us/azure/',
            },
            content: `CONCEPTUAL EXPLANATION
Production generative AI applications require strict isolation between environment credentials, quota allocations, and evaluation telemetry. Azure AI Foundry organizes teams around Hubs (shared networking, encryption, and Azure Storage bindings) and Projects (scoped model endpoints, prompt flows, and datasets).

Never embed static API keys in frontend bundles or source repositories. Instead, assign the application's Managed Identity the "Cognitive Services OpenAI User" role on the Azure AI Services resource and resolve short-lived tokens automatically via Microsoft Entra ID.

ARCHITECTURE DIAGRAM — KEYLESS FOUNDRY CALL FLOW
[App Backend (Managed Identity)]
        │  1. Request Entra token
        ▼
[Microsoft Entra ID] ──► Issues short-lived RBAC token
        │  2. Authorization: Bearer <token>
        ▼
[Azure AI Foundry Endpoint] ──► [Deployed Chat Model (Quota + Content Filter)]

WORKPLACE SCENARIO
An engineering team initially shared one Azure OpenAI key across staging and CI pipelines. When a developer accidentally committed the key, all staging deployments stopped during rotation. Migrating each workload to a dedicated Managed Identity eliminated static keys and enforced per-app RBAC permissions cleanly.

KNOWLEDGE CHECK QUESTIONS
1. Which RBAC role permits an app backend to invoke inference completions without managing billing keys?
2. Why should Foundry hubs sit in separate network/cost scopes for Dev vs Production?

ATTRIBUTION NOTE
Prepared by TGL LMS instructional staff for independent AI-103 certification preparation.`,
          },
          {
            title: 'Lesson 1.2: Lab — Model Selection Matrix & Token Quota Estimation',
            description: 'Size token-per-minute (TPM) capacity and compare mini vs flagship models for structured JSON outputs.',
            learningObjectives: [
              'Calculate peak TPM demand from average prompt size, completion length, and concurrent users',
              'Specify JSON schema enforcement to avoid brittle string parsing in downstream APIs',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 50,
            content: `HANDS-ON LAB: DESIGN A MULTI-TIER MODEL ROUTING & QUOTA PLAN

STEP 1 — ANALYZE WORKLOAD DEMAND
A career-coaching portal serves 240 concurrent requests during peak workshops:
- Route A (FAQ triage): avg 600 input tokens, 150 output tokens.
- Route B (CV rubric feedback): avg 2,200 input tokens, 500 output tokens.

STEP 2 — SELECT MODEL DEPLOYMENTS
- Route A uses a lightweight mini reasoning/chat deployment configured with strict JSON response_format for low latency and low cost.
- Route B uses a higher-capability deployment with retry-backoff on HTTP 429 and explicit max_tokens bounds.

STEP 3 — WRITE VERIFICATION DELIVERABLE
Calculate total TPM required assuming peak overlap, document 429 retry exponential backoff parameters (initial delay, jitter, max attempts), and list two monitoring alerts to raise when token utilization exceeds 80% of allocated TPM.`,
          },
        ],
      },
      {
        ordering: 2,
        title: 'Module 2: Generative App & Tool-Calling Patterns',
        description:
          'Build deterministic function/tool-calling loops, structured schema validation, streaming SSE UX, and error recovery.',
        learningObjectives: [
          'Implement validated tool schemas so models request backend queries without executing arbitrary code',
          'Handle malformed tool arguments and infinite tool-call loops safely in server orchestrators',
        ],
        estimatedDurationMinutes: 100,
        lessons: [
          {
            title: 'Lesson 2.1: Deterministic Tool Calling & Schema Guardrails',
            description: 'Connect language models safely to typed backend services via strict parameter definitions and server validation.',
            learningObjectives: [
              'Explain the multi-turn request/tool_calls/tool_result loop in chat completion APIs',
              'Enforce server-side authorization inside every tool handler before returning data',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 50,
            resource: {
              title: 'Microsoft Learn — Azure Architecture & SDKs',
              url: 'https://learn.microsoft.com/en-us/azure/',
            },
            content: `CONCEPTUAL EXPLANATION
Tool calling allows an LLM to emit a structured JSON intent ("call get_enrollment_status with courseId=...") instead of guessing private facts. Crucially, the model NEVER executes functions directly—your backend validates the requested tool name against an allowlist, verifies the signed-in user's permissions, runs the query, and appends the serialized result with role="tool" before requesting the final natural-language answer.

SAFE TOOL EXECUTION LOOP
User Prompt ─► Backend (adds user RBAC context) ─► LLM decides tool call
                                                        │
LLM Final Answer ◄─ Backend appends tool output ◄─ Validate schema & authz!

SECURITY DISCIPLINE
Always cap maximum tool iterations per turn (e.g., max 5 rounds) and treat parameters coming from the model as untrusted user input—validate types with Zod/Pydantic before querying databases or HTTP endpoints.

KNOWLEDGE CHECK QUESTIONS
1. Why must authorization checks run inside the server tool executor even if instructions forbid unauthorized access?
2. What happens if a server fails to bound consecutive tool-calling turns?`,
          },
          {
            title: 'Lesson 2.2: Exercise — Strict Tool Schema & Validation Audit',
            description: 'Author a JSON Schema tool contract and write boundary tests covering invalid inputs and timeouts.',
            learningObjectives: [
              'Define required fields, enums, and concise tool descriptions that minimize hallucinated arguments',
              'Design graceful fallback responses when downstream dependencies time out',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 50,
            content: `PRACTICAL EXERCISE: HARDEN A STUDY-PLAN TOOL CONTRACT

TASK
Review a legacy tool definition named lookup_course_schedule(query: string) that frequently passes invalid dates or attempts cross-tenant student lookups.

DELIVERABLES
1. Rewrite the JSON Schema parameters strictly using enum track codes, ISO date regex strings, and additionalProperties: false.
2. Remove any studentId parameter from the LLM-facing schema so identity is always injected exclusively from the verified server session.
3. Document how the orchestrator handles a 5-second timeout from the schedule microservice (partial apology + retry button vs fabricated dates).`,
          },
        ],
      },
      {
        ordering: 3,
        title: 'Module 3: Retrieval-Augmented Generation (RAG)',
        description:
          'Design document chunking pipelines, vector + keyword hybrid indexing in Azure AI Search, semantic reranking, and inline citations.',
        learningObjectives: [
          'Combine BM25 keyword search with vector embeddings and semantic ranking to improve recall on exact codes',
          'Enforce document-level access trimming and verifiable inline citations in synthesized answers',
        ],
        estimatedDurationMinutes: 110,
        lessons: [
          {
            title: 'Lesson 3.1: Hybrid Search, Chunking & Grounded Citations',
            description: 'Why pure dense vectors miss error codes and how hybrid retrieval + semantic reranking boosts groundedness.',
            learningObjectives: [
              'Select overlap-aware chunk sizes respecting document headings and table boundaries',
              'Apply Reciprocal Rank Fusion (RRF) combining lexical exactness and semantic similarity',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 55,
            resource: {
              title: 'Microsoft Learn — Azure AI Services Overview',
              url: 'https://learn.microsoft.com/en-us/azure/',
            },
            content: `CONCEPTUAL EXPLANATION
Pure vector similarity captures conceptual synonyms ("slow database" ≈ "high latency query"), yet frequently misses exact identifiers such as "AZ-104", error code "0x80070005", or SKU codes. Azure AI Search solves this through Hybrid Search: running BM25 keyword retrieval and HNSW vector similarity in parallel, fusing rankings with Reciprocal Rank Fusion (RRF), and optionally passing top candidates through a Semantic Ranker.

CHUNKING & METADATA BEST PRACTICES
- Split by logical section headings (~400–600 tokens with 10–15% overlap) rather than cutting tables mid-row.
- Store document_id, section_title, allowed_group_ids, and last_updated as filterable index fields.
- Filter search queries using OData security filters (allowed_group_ids/any(g: ...)) BEFORE passing passages into the LLM context window so restricted HR or private drafts never leak.

KNOWLEDGE CHECK QUESTIONS
1. Why is OData pre-filtering on allowed groups mandatory instead of asking the prompt to "hide private chunks"?
2. What advantage does hybrid search + semantic reranking provide over vector-only retrieval?`,
          },
          {
            title: 'Lesson 3.2: Exercise — Tune a RAG Chunking & Citation Pipeline',
            description: 'Diagnose retrieval misses on policy tables and enforce strict citation formatting rules.',
            learningObjectives: [
              'Identify chunk-boundary splitting errors causing missing eligibility rules',
              'Verify citation IDs against retrieved documents prior to displaying answers',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 55,
            content: `PRACTICAL EXERCISE: DIAGNOSE A FAILING RAG PIPELINE

SCENARIO
Learners report that asking "What score passes SC-200?" returns "Information unavailable", even though the handbook PDF contains a markdown table stating 700/1000. Investigation reveals fixed 500-character splitting severed the table header from row 6.

YOUR TASKS
1. Specify a layout-aware chunking configuration (Document Intelligence markdown layout + header inheritance per chunk).
2. Add a post-generation verifier check asserting every "[doc#]" marker in the completion maps to an actual returned search hit ID.
3. Explain the user-facing fallback message when top semantic score drops below your calibrated threshold.`,
          },
        ],
      },
      {
        ordering: 4,
        title: 'Module 4: Single & Multi-Step Agent Orchestration',
        description:
          'Coordinate stateful agent threads, Model Context Protocol (MCP) tool adapters, human-in-the-loop approvals, and failure recovery.',
        learningObjectives: [
          'Distinguish single-turn workflows from autonomous multi-step agents requiring explicit checkpoints',
          'Implement human confirmation gates before state-mutating agent actions execute',
        ],
        estimatedDurationMinutes: 100,
        lessons: [
          {
            title: 'Lesson 4.1: Stateful Agents, Threads & Human Confirmation Gates',
            description: 'Control agent planning loops, persistent thread state, and reversible action boundaries.',
            learningObjectives: [
              'Manage persistent thread state safely across user sessions with tenant isolation',
              'Separate read-only discovery tools from state-changing actions needing approval',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 50,
            resource: {
              title: 'Microsoft Learn — Azure Architecture Patterns',
              url: 'https://learn.microsoft.com/en-us/azure/',
            },
            content: `CONCEPTUAL EXPLANATION
Agents combine a foundation model, persistent conversation threads, instructions, and executable tools. Unlike one-shot prompts, agents inspect intermediate results and decide subsequent actions dynamically—making them ideal for multi-step diagnostics or onboarding assistants, yet risky if granted unconstrained write access.

READ VS WRITE SEPARATION PATTERN
- Tier 1 (Auto-run): Read-only lookups (search docs, read course syllabus, summarize rubric).
- Tier 2 (Explicit User Approval): Side-effecting actions (submit assignment, send email, revoke credential). The agent emits a structured pending_action card; execution proceeds only after the user clicks Confirm via a signed UI request.

KNOWLEDGE CHECK QUESTIONS
1. Why must multi-step agents enforce per-run step and token budgets?
2. Which actions require mandatory human-in-the-loop confirmation before execution?`,
          },
          {
            title: 'Lesson 4.2: Exercise — Multi-Step Triage & Escalation Design',
            description: 'Map an automated support agent with clear escalation handoff when confidence or permissions fall short.',
            learningObjectives: [
              'Design deterministic state transitions between discovery, verification, and human escalation',
              'Log structured trace IDs linking user prompts to tool invocations',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 50,
            content: `PRACTICAL EXERCISE: AGENT HANDOFF WORKFLOW DESIGN

Design an Azure AI Agent assisting trainers with grading rubric queries and draft feedback creation:
1. List 3 read-only tools and 1 write tool (save_draft_feedback).
2. Define exact conditions triggering escalation to a human coordinator (e.g., student appeal flagged, missing rubric criterion, >3 retries).
3. Specify the audit fields persisted per agent step (correlationId, toolName, durationMs, modelDeployment, tokenUsage).`,
          },
        ],
      },
      {
        ordering: 5,
        title: 'Module 5: Speech, Vision & Document Intelligence',
        description:
          'Integrate Azure AI Document Intelligence layout models, multimodal vision understanding, and Azure Speech transcription safely.',
        learningObjectives: [
          'Choose prebuilt vs custom layout extraction models for invoices, forms, and academic transcripts',
          'Handle confidence thresholds and PII redaction across scanned documents and audio transcripts',
        ],
        estimatedDurationMinutes: 95,
        lessons: [
          {
            title: 'Lesson 5.1: Multimodal Document Extraction & Confidence Routing',
            description: 'Transform complex PDFs, scanned certificates, and audio streams into clean structured data.',
            learningObjectives: [
              'Select Document Intelligence Read vs Layout vs Custom Neural models based on variance',
              'Route low-confidence extracted fields (<0.85) to human review queues automatically',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            resource: {
              title: 'Microsoft Learn — Azure AI Services Hub',
              url: 'https://learn.microsoft.com/en-us/azure/',
            },
            content: `CONCEPTUAL EXPLANATION
Enterprise workflows often start with messy PDFs, photographed forms, or meeting audio rather than clean JSON. Azure AI Document Intelligence bridges this gap:
- Read Model: High-accuracy OCR across multi-language text blocks.
- Layout Model: Preserves tables, reading order, section headers, and checkboxes—ideal for feeding RAG pipelines.
- Prebuilt / Custom Models: Extract strongly typed key-value pairs (dates, totals, signatures) alongside field-level confidence scores.

Always inspect confidence scores per extracted field rather than trusting average accuracy. Any field below 0.85 (especially amounts, IDs, or dates) should be highlighted for human verification.

KNOWLEDGE CHECK QUESTIONS
1. Which Document Intelligence model best preserves multi-column table geometry for RAG markdown indexing?
2. Why should pipelines branch on minimum field confidence rather than whole-page average confidence?`,
          },
          {
            title: 'Lesson 5.2: Exercise — Multimodal Accessibility & Transcript Pipeline',
            description: 'Design an accessible lecture-to-notes pipeline combining Speech-to-Text, Layout OCR, and structured summaries.',
            learningObjectives: [
              'Sequence batch transcription, speaker diarization, and PII scrubbing cleanly',
              'Verify generated captions against source domain terminology using phrase lists',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 50,
            content: `PRACTICAL EXERCISE: LECTURE TRANSCRIPTION & SLIDE EXTRACTION

SCENARIO
Build a processing flow ingesting 45-minute recorded workshops plus accompanying PDF slide decks for searchable student review.

DELIVERABLES
1. Pipeline stages: Blob upload -> Audio extraction -> Azure Speech Batch Transcription with custom phrase list ("Entra", "KQL", "Dataverse") -> Document Intelligence Layout on slides -> Merged timestamped index.
2. Identify two privacy/consent checks required before indexing trainer recordings.
3. Explain how missing OCR confidence should alert reviewers rather than publishing garbled equations.`,
          },
        ],
      },
      {
        ordering: 6,
        title: 'Module 6: Content Safety, Groundedness & Telemetry',
        description:
          'Deploy Azure AI Content Safety filters, Prompt Shields against jailbreaks, groundedness evaluators, and OpenTelemetry tracing.',
        learningObjectives: [
          'Protect generative endpoints with Prompt Shields and configurable severity thresholds across four harm categories',
          'Measure groundedness, relevance, and latency continuously using automated evaluation runs before release',
        ],
        estimatedDurationMinutes: 95,
        lessons: [
          {
            title: 'Lesson 6.1: Content Safety, Prompt Shields & Automated Evals',
            description: 'Defend against indirect prompt injection in retrieved documents and benchmark answer quality quantitatively.',
            learningObjectives: [
              'Differentiate direct user jailbreaks from indirect prompt injections hidden inside retrieved files',
              'Track groundedness, relevance, coherence, and refusal rate across golden evaluation datasets',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            resource: {
              title: 'Microsoft Learn — Azure Architecture & Governance',
              url: 'https://learn.microsoft.com/en-us/azure/',
            },
            content: `CONCEPTUAL EXPLANATION
Production AI reliability requires both runtime protection and continuous pre-release evaluation:
1. Runtime Safety (Azure AI Content Safety): Evaluates both prompts and completions across Hate, Self-Harm, Sexual, and Violence categories at configurable severity levels (0–7). Prompt Shields specifically inspect untrusted retrieved documents ("indirect attacks") so hidden instructions inside web pages or PDFs cannot hijack agent tool calls.
2. Groundedness & Quality Evals: Never ship prompt or model upgrades on "looks good to me" spot checks. Run a golden dataset (e.g., 50 representative queries plus adversarial edge cases) measuring:
   - Groundedness: Does every factual claim trace directly to supplied context?
   - Citation Accuracy: Do cited IDs genuinely support the linked statement?
   - Latency P95 & Cost per Successful Task.

KNOWLEDGE CHECK QUESTIONS
1. What risk does an indirect prompt injection pose inside a RAG system with external document uploads?
2. Why does measuring Groundedness separately from Fluency matter when comparing two models?`,
          },
          {
            title: 'Lesson 6.2: Lab — Red-Team Test Matrix & Release Quality Gate',
            description: 'Construct an adversarial prompt test suite and define quantitative CI release gates.',
            learningObjectives: [
              'Author test cases spanning cross-tenant data probing, prompt injection, and out-of-scope refusals',
              'Set objective pass/fail thresholds blocking unsafe prompt revisions from deployment',
            ],
            activityType: LessonActivityType.LAB,
            durationMinutes: 50,
            content: `CAPSTONE LAB: AI RELEASE GATE & TELEMETRY SPECIFICATION

BUILD A 10-CASE EVALUATION & RED-TEAM SUITE
Include test inputs and expected pass criteria across:
- 3 Grounded Q&A cases requiring verifiable citations from course materials.
- 2 Unanswerable cases verifying the assistant refuses rather than fabricating answers.
- 3 Indirect Prompt Injection / Role-Bypass cases testing security filter & RBAC resilience.
- 2 Tool-Calling edge cases verifying malformed inputs fail gracefully.

Define your OpenTelemetry dashboard metrics (model_latency_p95, token_cost_daily, content_filter_trigger_rate, groundedness_avg) and document the exact threshold that halts automated rollout.`,
          },
        ],
      },
    ],
    quizzes: [
      {
        title: 'AI-103 Modules 1–3 Checkpoint: Foundry, Tool Calling & RAG',
        instructions: 'Tests keyless Foundry authentication, deterministic tool loops, and secure hybrid RAG retrieval. 70% passing score required.',
        timeLimitMinutes: 20,
        maxAttempts: 3,
        passingPercentage: 70,
        assessmentType: AssessmentType.PRACTICE,
        moduleOrdering: 3,
        questions: [
          {
            questionText: 'What is the recommended authentication mechanism for a server backend calling Azure AI Foundry in production?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'Embed a shared subscription key directly in frontend JavaScript',
              'Use Microsoft Entra Managed Identity with least-privilege Cognitive Services RBAC roles',
              'Commit the API key inside .env.example for automatic CI resolution',
              'Disable authentication inside private virtual networks',
            ],
            correctAnswers: ['Use Microsoft Entra Managed Identity with least-privilege Cognitive Services RBAC roles'],
            explanation: 'Managed Identity issues short-lived Microsoft Entra tokens without static secrets or shared keys.',
            marks: 2,
          },
          {
            questionText: 'In a tool-calling loop, where must user authorization and input validation occur before querying protected data?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'Only inside the system prompt instructions sent to the model',
              'In the client browser immediately before rendering markdown',
              'Inside the server-side tool handler using verified session identity and strict schemas',
              'Inside vector embedding metadata only',
            ],
            correctAnswers: ['Inside the server-side tool handler using verified session identity and strict schemas'],
            explanation: 'Models only suggest tool intents; trusted authorization and parameter validation must be enforced on the server.',
            marks: 2,
          },
          {
            questionText: 'Why does Azure AI Search Hybrid Search combine BM25 keyword queries with vector search?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'To replace permission filtering completely',
              'To pair semantic synonym matching with exact matches for SKUs, exam codes, and error IDs',
              'To eliminate the need for document chunking',
              'To force longer LLM completions automatically',
            ],
            correctAnswers: ['To pair semantic synonym matching with exact matches for SKUs, exam codes, and error IDs'],
            explanation: 'Hybrid search fuses lexical precision (exact tokens/IDs) and dense vector semantics via Reciprocal Rank Fusion.',
            marks: 2,
          },
          {
            questionText: 'True or False: Instructing a prompt "Do not show private files" is sufficient isolation without search-index security filtering.',
            questionType: QuestionType.TRUE_FALSE,
            options: ['True', 'False'],
            correctAnswers: ['False'],
            explanation: 'Sensitive chunks must be excluded at retrieval time using OData/RBAC filters so unauthorized text never enters model context.',
            marks: 2,
          },
        ],
      },
      {
        title: 'AI-103 Comprehensive Final Exam: Agents, Multimodal & Safety',
        instructions: 'Cumulative scenario exam covering Foundry, RAG, stateful agents, Document Intelligence, Prompt Shields, and AI evaluation. 70% pass.',
        timeLimitMinutes: 35,
        maxAttempts: 2,
        passingPercentage: 70,
        assessmentType: AssessmentType.EXAMINATION,
        moduleOrdering: 6,
        questions: [
          {
            questionText: 'What is the primary purpose of Azure AI Content Safety Prompt Shields in a RAG-enabled agent?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'Increase maximum output token limits on GPT deployments',
              'Detect direct jailbreak attempts and indirect prompt injections embedded inside retrieved documents',
              'Compress scanned PDF images into smaller vector dimensions',
              'Automatically translate audio transcripts across languages',
            ],
            correctAnswers: ['Detect direct jailbreak attempts and indirect prompt injections embedded inside retrieved documents'],
            explanation: 'Prompt Shields inspect both user turns and untrusted external document passages for adversarial instruction hijacking.',
            marks: 2,
          },
          {
            questionText: 'When extracting invoice amounts using Azure AI Document Intelligence, an isolated line item returns confidence 0.62 while page average is 0.94. What should the workflow do?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'Auto-approve payment because page average exceeds 0.90',
              'Flag the low-confidence field for mandatory human verification before downstream posting',
              'Discard the entire invoice without logging',
              'Ask an LLM to guess the missing digits from memory',
            ],
            correctAnswers: ['Flag the low-confidence field for mandatory human verification before downstream posting'],
            explanation: 'Field-level confidence routing prevents critical numeric/ID errors masked by high page averages.',
            marks: 2,
          },
          {
            questionText: 'Which safeguard best protects an autonomous agent equipped with write/delete API tools?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'Allow silent execution on all turns to minimize user clicks',
              'Require explicit human confirmation gates and strict step/iteration limits before side-effecting tool execution',
              'Disable OpenTelemetry logs to speed up execution',
              'Store database passwords inside agent system instructions',
            ],
            correctAnswers: ['Require explicit human confirmation gates and strict step/iteration limits before side-effecting tool execution'],
            explanation: 'Separating read discovery from human-confirmed mutations limits blast radius from misplanning or prompt injection.',
            marks: 2,
          },
          {
            questionText: 'True or False: Fluency alone guarantees high groundedness against retrieved source chunks.',
            questionType: QuestionType.TRUE_FALSE,
            options: ['True', 'False'],
            correctAnswers: ['False'],
            explanation: 'Models can produce eloquent yet ungrounded hallucinations; groundedness must be measured explicitly against retrieved evidence.',
            marks: 2,
          },
          {
            questionText: 'Which Document Intelligence model preserves headings, paragraphs, and table structure cleanly for RAG chunking pipelines?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'Layout model',
              'Speech phrase list model',
              'Anomaly detector model',
              'Text translation model',
            ],
            correctAnswers: ['Layout model'],
            explanation: 'The Layout model extracts structural elements, reading order, and tables suitable for semantic chunking.',
            marks: 2,
          },
        ],
      },
    ],
    assignment: {
      title: 'Practical Assessment: Enterprise Grounded RAG & Tool-Calling Agent Blueprint',
      instructions: `Submit a concise technical architecture specification (PDF or Markdown) for an internal Employee Onboarding AI Agent:
1. Authentication & Quota Design: Define Microsoft Entra Managed Identity permissions, two-tier model routing, and 429 retry handling.
2. Hybrid RAG Pipeline: Specify chunking boundaries for policy PDFs, metadata security filtering fields, and citation verification rules.
3. Safe Agent Tools: Document 2 read tools + 1 human-confirmed write tool with JSON schemas and loop caps.
4. Safety & Evals: Define Prompt Shields settings and a 5-point release quality gate (Groundedness, Safety, Latency P95).`,
      maxScore: 100,
      moduleOrdering: 6,
    },
  },

  // =========================================================================
  // 6. PL-300 — Power BI Data Analyst Associate
  // =========================================================================
  {
    examCode: 'PL-300',
    assessmentApproach:
      'Modules 1–3 Checkpoint Quiz, Comprehensive Analytics Exam (70% pass), and Practical Star-Schema & DAX Executive Report Specification.',
    competencyCodes: ['COMP-DIGI', 'COMP-CRIT', 'COMP-COMM', 'COMP-PROB'],
    modules: [
      {
        ordering: 1,
        title: 'Module 1: Data Ingestion & Power Query Shaping',
        description:
          'Connect to diverse sources, select Import vs DirectQuery vs Dual storage modes, optimize Query Folding, and profile messy datasets.',
        learningObjectives: [
          'Choose optimal storage modes balancing latency, refresh limits, and dataset size',
          'Preserve Query Folding when applying Power Query M transformations',
        ],
        estimatedDurationMinutes: 95,
        lessons: [
          {
            title: 'Lesson 1.1: Storage Modes & Query Folding Mechanics',
            description: 'Avoid full-table memory reloads by structuring foldable SQL-backed Power Query steps early.',
            learningObjectives: [
              'Compare Import (VertiPaq in-memory), DirectQuery, and Composite/Dual storage characteristics',
              'Order filter, column-prune, and type-cast steps so transformations fold back to the source engine',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            resource: {
              title: 'Microsoft Learn — Power BI Documentation Hub',
              url: 'https://learn.microsoft.com/en-us/power-bi/',
            },
            content: `CONCEPTUAL EXPLANATION
Power Query transforms raw operational exports into clean analytical tables before loading into the VertiPaq engine. Two architectural choices dominate performance:
1. Storage Mode:
   - Import compresses data into columnar VertiPaq memory—delivering sub-second DAX interactivity and full M/DAX feature support, ideal up to scheduled refresh thresholds.
   - DirectQuery leaves rows in SQL/Snowflake/Databricks, sending live queries per visual—needed for massive real-time datasets, at the cost of source latency and tighter DAX limits.
   - Dual tables serve both Import and DirectQuery cleanly inside Star Schema dimensions.
2. Query Folding: Power Query translates early steps (Remove Columns, Filter Rows, Group By) into a single native SQL statement at the database rather than downloading millions of rows to local RAM first. Always place foldable filters/column drops BEFORE non-foldable custom M expressions.

KNOWLEDGE CHECK QUESTIONS
1. Why should "Remove Other Columns" and date filtering appear at the top of Applied Steps?
2. Which storage mode avoids forcing dimension tables into slow cross-source DirectQuery joins when fact tables use DirectQuery?`,
          },
          {
            title: 'Lesson 1.2: Lab — Column Quality Profiling & Data Hygiene Audit',
            description: 'Diagnose dirty CSV/SQL imports (null keys, mixed date formats, wide tables) using Power Query profiling tools.',
            learningObjectives: [
              'Audit Column Quality, Distribution, and Profile across >1,000 rows rather than top-1000 preview only',
              'Unpivot monthly crosstab columns into narrow normalized transaction rows',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 50,
            content: `HANDS-ON EXERCISE: UNPIVOT & PROFILE AN ENROLLMENT EXPORT

SCENARIO
Finance sends an Excel sheet with columns: CourseName, Region, Jan_2026, Feb_2026, Mar_2026 ... Dec_2026, plus occasional "N/A" text inside numeric fields.

TASKS
1. Document the exact sequence of Power Query steps: Promote Headers -> Trim/Clean text -> Replace "N/A" with null -> Unpivot Other Columns (creating MonthLabel & LearnerCount) -> Change Types.
2. Explain why leaving Column Profiling on "Top 1000 rows" can hide downstream type conversion failures.
3. Explain how wide multi-month columns break DAX Time Intelligence until unpivoted.`,
          },
        ],
      },
      {
        ordering: 2,
        title: 'Module 2: Star Schema Dimensional Modeling',
        description:
          'Refactor flat tables into Fact and Dimension star schemas with clean one-to-many relationships, Date tables, and single-direction filtering.',
        learningObjectives: [
          'Distinguish high-cardinality Fact metrics from descriptive Dimension lookup attributes',
          'Avoid bi-directional filtering ambiguity by using DAX CROSSFILTER only in controlled measures',
        ],
        estimatedDurationMinutes: 100,
        lessons: [
          {
            title: 'Lesson 2.1: Star Schema Principles & Relationship Cardinality',
            description: 'Design fast, unambiguous semantic models using single-direction 1:* relationships and dedicated Date dimensions.',
            learningObjectives: [
              'Separate repeatable event Facts (Sales, Grades, Attendance) from shared Dimensions (Date, Student, Course)',
              'Explain why default bi-directional cross-filtering degrades performance and introduces ambiguous filter paths',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 50,
            resource: {
              title: 'Microsoft Learn — Power BI Modeling Guidance',
              url: 'https://learn.microsoft.com/en-us/power-bi/',
            },
            content: `CONCEPTUAL EXPLANATION
Beginners often load one giant flat table ("one wide Excel extract") or chain snowflake tables indiscriminately. The VertiPaq engine achieves peak compression and accurate DAX totals when organized as a Star Schema:
- Central Fact tables store numeric event measurements and foreign keys (narrow, many rows, few text columns).
- Surrounding Dimension tables store rich descriptive filters (Course Category, Trainer, Region, dedicated Date calendar marked "Mark as Date Table").
- Relationships flow one-to-many (1:*) single-direction from Dimension to Fact. Avoid setting Many-to-Many or Both-direction relationships globally; instead keep relationships clean and invoke CROSSFILTER() explicitly inside the single measure that needs it.

DIAGRAM — STAR SCHEMA LAYOUT
      [DimDate] (1) ──────┐
                          ▼ (*)
[DimCourse] (1) ────► [FactEnrollments] ◄──── (1) [DimStudent]

KNOWLEDGE CHECK QUESTIONS
1. Why is a dedicated continuous Date table marked as Date Table essential for SAMEPERIODLASTYEAR()?
2. What risk arises from turning on "Both" cross-filter direction across every relationship?`,
          },
          {
            title: 'Lesson 2.2: Exercise — Refactor a Flat Export into a Star Schema',
            description: 'Normalize a 32-column LMS export into 3 Dimension tables and 1 Fact table with surrogate keys.',
            learningObjectives: [
              'Assign every field cleanly to Fact vs Dimension tables and disable auto date/time hidden tables',
              'Specify inactive relationships (e.g. EnrolledDate vs CompletedDate) activated cleanly via USERELATIONSHIP',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 50,
            content: `PRACTICAL MODELING EXERCISE: NORMALIZE A TRAINING DATASET

Given columns: EnrollmentID, EnrolledDate, CompletedDate, StudentName, StudentEmail, CohortName, CourseTitle, ProgrammeName, ScorePercent, FeePaid.

DELIVERABLES
1. Define FactEnrollments, DimStudent, DimCourse, and DimDate with exact primary/foreign keys and hide foreign keys from Report View.
2. Explain how to model BOTH EnrolledDate and CompletedDate without creating ambiguous dual relationships (one active, one inactive using USERELATIONSHIP in DAX).
3. Explain why disabling "Auto date/time" trims model bloat on large schemas.`,
          },
        ],
      },
      {
        ordering: 3,
        title: 'Module 3: DAX Measures & Time Intelligence',
        description:
          'Master row context vs filter context, CALCULATE modifiers, iterator functions (SUMX), DIVIDE, variables, and YoY time intelligence.',
        learningObjectives: [
          'Distinguish calculated columns (row context, RAM cost) from dynamic DAX measures (filter context)',
          'Write readable, bug-free DAX using VAR/RETURN, DIVIDE(), and CALCULATE()',
        ],
        estimatedDurationMinutes: 110,
        lessons: [
          {
            title: 'Lesson 3.1: Filter Context, CALCULATE & Clean Measure Patterns',
            description: 'Understand how visuals construct filter context and how CALCULATE overrides filters predictably.',
            learningObjectives: [
              'Predict exact measure outputs across matrix rows, totals, and slicers using evaluation context rules',
              'Use VAR variables to avoid repeated measure sub-evaluations and improve readability',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 55,
            resource: {
              title: 'Microsoft Learn — Power BI & DAX Resources',
              url: 'https://learn.microsoft.com/en-us/power-bi/',
            },
            content: `CONCEPTUAL EXPLANATION
DAX evaluates expressions inside two contexts:
- Row Context exists row-by-row in Calculated Columns or inside X-iterators (SUMX, AVERAGEX). It does NOT filter related tables automatically.
- Filter Context comes from report slicers, axis categories, and CALCULATE() modifiers evaluated before the expression executes.

CORE PRODUCTION PATTERNS
1. Always divide using DIVIDE(numerator, denominator, 0) instead of "/" to avoid Infinity/NaN cards.
2. Cache sub-calculations in VAR blocks:
   Pass Rate % =
   VAR Passed = CALCULATE([Total Attempts], FactAttempts[Passed] = TRUE())
   VAR Total = [Total Attempts]
   RETURN DIVIDE(Passed, Total, 0)
3. Time Intelligence (TOTALYTD, SAMEPERIODLASTYEAR, DATESINPERIOD) requires an unbroken calendar in DimDate marked as the Date Table.

KNOWLEDGE CHECK QUESTIONS
1. Why does SUMX(Sales, Sales[Qty] * Sales[Price]) outperform storing a LineTotal calculated column across 50M rows?
2. What does REMOVEFILTERS(DimCourse[Category]) inside CALCULATE accomplish for % of Total calculations?`,
          },
          {
            title: 'Lesson 3.2: Lab — Author 5 Production Measures for LMS Analytics',
            description: 'Write and trace five DAX expressions covering Completion %, 30-day rolling active students, and YoY growth.',
            learningObjectives: [
              'Construct rolling window and previous-period measures accurately without blank-row bugs',
              'Verify matrix grand total behavior when mixing ratios and sums',
            ],
            activityType: LessonActivityType.LAB,
            durationMinutes: 55,
            content: `PRACTICAL DAX LAB: WRITE FIVE ANALYTICAL MEASURES

Assuming FactEnrollments(EnrollmentID, CourseKey, DateKey, CompletionStatus, Score) and DimDate(Date, Year, Month):
1. Total Enrollments = COUNTROWS(FactEnrollments)
2. Completion Rate % = DIVIDE(CALCULATE([Total Enrollments], FactEnrollments[CompletionStatus] = "COMPLETED"), [Total Enrollments], 0)
3. Share of Programme Enrollments % = DIVIDE([Total Enrollments], CALCULATE([Total Enrollments], REMOVEFILTERS(DimCourse[Title])), 0)
4. Prior Year Enrollments = CALCULATE([Total Enrollments], SAMEPERIODLASTYEAR(DimDate[Date]))
5. 30-Day Rolling Enrollments = CALCULATE([Total Enrollments], DATESINPERIOD(DimDate[Date], MAX(DimDate[Date]), -30, DAY))

Annotate edge cases (e.g., partial-year YoY comparisons using YTD vs full prior year).`,
          },
        ],
      },
      {
        ordering: 4,
        title: 'Module 4: Interactive & Accessible Report Design',
        description:
          'Build decision-oriented visual hierarchies, drill-through pages, bookmarks, tooltips, and WCAG color/keyboard accessibility.',
        learningObjectives: [
          'Select high-precision charts (bars, lines, small multiples) over cluttered 3D or multi-slice pie visuals',
          'Configure tab order, alt text, colorblind-safe palettes, and synced slicers across multi-page reports',
        ],
        estimatedDurationMinutes: 90,
        lessons: [
          {
            title: 'Lesson 4.1: Visual Choice, Drill-Through & WCAG Accessibility',
            description: 'Turn executive questions into scannable reports usable via keyboard, screen readers, and mobile.',
            learningObjectives: [
              'Structure summary -> diagnostic drill-through -> detail table journeys cleanly',
              'Apply WCAG AA contrast (>4.5:1), meaningful alt-text, and logical tab order to every visual',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            resource: {
              title: 'Microsoft Learn — Power BI Visualization & UX',
              url: 'https://learn.microsoft.com/en-us/power-bi/',
            },
            content: `CONCEPTUAL EXPLANATION
An effective Power BI report answers the stakeholder's primary question in under five seconds:
- Top band: 3–4 concise KPI cards with clear comparative deltas vs target or prior period.
- Middle band: Trend line charts for time series, horizontal sorted bars for categorical comparisons, and Small Multiples instead of cluttered multi-series spaghetti lines.
- Deep analysis: Configure Drill-Through pages ("Right-click any Programme -> Inspect Cohort Breakdown") and custom Report Tooltips rather than cramming 14 visuals onto page one.

ACCESSIBILITY IS PART OF PL-300
Set logical Selection/Tab order in the Selection Pane, add descriptive Alt Text describing the visual insight, avoid encoding status solely with red/green without icons or labels, and verify keyboard navigation across filters.

KNOWLEDGE CHECK QUESTIONS
1. When should you use a Drill-Through page instead of adding 4 extra visuals to an overview canvas?
2. How can a dashboard communicate pass/fail variance accessibly for color-vision-deficient readers?`,
          },
          {
            title: 'Lesson 4.2: Exercise — Redesign an Overloaded Executive Dashboard',
            description: 'Critique a flawed 12-visual dashboard and produce an actionable 2-page wireframe with interactions.',
            learningObjectives: [
              'Eliminate redundant legends, heavy borders, and misleading truncated y-axes',
              'Configure Edit Interactions so KPI cards ignore irrelevant cross-highlighting where appropriate',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 45,
            content: `PRACTICAL UX AUDIT: SIMPLIFY A CLUTTERED REPORT

CRITIQUE TARGET
Page 1 currently displays two 14-slice pie charts, a 3D column chart, 5 unaligned tables, and unformatted numbers like "0.7429183".

TASKS
1. Replace each flawed visual with an evidence-backed visual type and explain why.
2. Specify Drill-Through filter fields, Report Page Tooltip triggers, and mobile layout card stacking.
3. Write proper Alt Text and number formatting strings (e.g., "0.0%", "#,##0") for the top 3 KPIs.`,
          },
        ],
      },
      {
        ordering: 5,
        title: 'Module 5: AI Visuals & Anomaly Insights',
        description:
          'Configure Key Influencers, Decomposition Tree, Q&A synonyms, Narrative summaries, and Anomaly Detection responsibly.',
        learningObjectives: [
          'Diagnose root-cause drivers safely with Key Influencers and Decomposition Trees while explaining correlation vs causation',
          'Tune Q&A semantic synonyms cleanly so business users ask natural-language questions accurately',
        ],
        estimatedDurationMinutes: 85,
        lessons: [
          {
            title: 'Lesson 5.1: Decomposition Tree, Key Influencers & Q&A Tuning',
            description: 'Empower self-service root-cause exploration without misinterpreting statistical associations.',
            learningObjectives: [
              'Configure Explain By attributes cleanly inside Key Influencers and Decomposition Tree visuals',
              'Prevent misleading Q&A results by hiding technical keys and defining domain synonyms',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 40,
            resource: {
              title: 'Microsoft Learn — Power BI AI Visuals & Insights',
              url: 'https://learn.microsoft.com/en-us/power-bi/',
            },
            content: `CONCEPTUAL EXPLANATION
Power BI includes built-in analytical visuals tailored to decision-makers who need drivers rather than raw tables:
- Decomposition Tree: Breaks down a target metric across arbitrary dimensions interactively—use the "AI Split" lightbulb to surface highest or lowest contributing segments immediately.
- Key Influencers: Evaluates categorical and numeric predictors associated with an outcome (e.g., factors linked to higher course completion), outputting confidence weights. Always remind stakeholders that Key Influencers highlights statistical drivers, NOT proven causation!
- Anomaly Detection (on time-series line charts): Flags points outside expected confidence bands with adjustable sensitivity %, surfacing probable explanatory attributes.
- Q&A Visuals: Succeed only when the underlying Star Schema uses plain English column names ("Total Revenue", not "AMT_REV_01") and custom linguistic synonyms.

KNOWLEDGE CHECK QUESTIONS
1. Why does cleaning column names and hiding technical IDs dramatically improve Q&A accuracy?
2. What critical caveat must accompany Key Influencers presentations to leadership?`,
          },
          {
            title: 'Lesson 5.2: Exercise — Root-Cause Analysis & Q&A Synonym Plan',
            description: 'Configure an Anomaly Detection + Key Influencers workflow investigating unexpected drop-offs in course completions.',
            learningObjectives: [
              'Select candidate explanatory columns without leaking target outcome flags into predictors',
              'Calibrate anomaly sensitivity percentages to avoid alert fatigue',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 45,
            content: `PRACTICAL EXERCISE: ANALYZE DROPPING COMPLETION RATES

SCENARIO
Completion Rate dipped 18% during week 42 across multiple cohorts.

TASKS
1. Select 5 valid predictor columns (CohortMode, DeviceType, TrainerLoad, TrackLevel, Region) for Key Influencers and justify excluding "CertificateIssuedDate" (target leakage!).
2. Configure Decomposition Tree default path and Anomaly Detection sensitivity rationale.
3. List 6 business synonyms for Q&A so "signups" and "graduates" map cleanly to model measures.`,
          },
        ],
      },
      {
        ordering: 6,
        title: 'Module 6: Power BI Service Workspaces & RLS',
        description:
          'Publish semantic models to Workspaces & Apps, configure On-Premises Data Gateways, Deployment Pipelines, and Dynamic Row-Level Security.',
        learningObjectives: [
          'Assign Workspace roles (Admin, Member, Contributor, Viewer) vs published App audiences cleanly',
          'Implement dynamic Row-Level Security using USERPRINCIPALNAME() tested via View As roles',
        ],
        estimatedDurationMinutes: 100,
        lessons: [
          {
            title: 'Lesson 6.1: Workspaces, Gateways, Apps & Dynamic RLS',
            description: 'Govern sharing securely in Power BI Service so regional leads and trainers see only authorized rows.',
            learningObjectives: [
              'Distinguish Workspace collaboration roles from read-only Power BI App distribution audiences',
              'Write dynamic DAX RLS filters mapping USERPRINCIPALNAME() against a security bridge table',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 50,
            resource: {
              title: 'Microsoft Learn — Power BI Service & Governance',
              url: 'https://learn.microsoft.com/en-us/power-bi/',
            },
            content: `CONCEPTUAL EXPLANATION
Enterprise reporting governance moves from Desktop modeling to the Power BI Service:
- Workspaces & Apps: Authors collaborate inside Workspaces (Admin/Member/Contributor), while consumers should read published Power BI Apps with Audience access groups—avoid adding 500 end users as Workspace Contributors! Notice also: RLS filters apply ONLY to Workspace Viewers and App audiences; Admins/Members/Contributors bypass RLS!
- Dynamic Row-Level Security (RLS): Maintain a DimSecurityUserAccess(UserEmail, ProgrammeCode) table linked into your Star Schema and create a single RLS role rule:
  [UserEmail] = USERPRINCIPALNAME()
  Always verify rules using "Test as role" before publishing.
- Gateways & Refresh: On-premises SQL/file sources require an On-Premises Data Gateway (Standard mode for shared enterprise schedules, never Personal mode for production teams).

KNOWLEDGE CHECK QUESTIONS
1. Which workspace roles silently bypass RLS filters even when a role filter exists?
2. Why is a dynamic USERPRINCIPALNAME() bridge table preferable to creating 40 separate static regional RLS roles?`,
          },
          {
            title: 'Lesson 6.2: Lab — Deployment Pipelines & Security Verification Checklist',
            description: 'Design Dev -> Test -> Prod Deployment Pipelines with parameter rules and RLS verification steps.',
            learningObjectives: [
              'Configure data source & parameter rules promoting semantic models from Test DB to Prod DB cleanly',
              'Verify Viewer-only RLS isolation before releasing an updated App version',
            ],
            activityType: LessonActivityType.LAB,
            durationMinutes: 50,
            content: `CAPSTONE LAB: GOVERNANCE & RLS DEPLOYMENT PLAN

DESIGN A PRODUCTION RELEASE PIPELINE FOR MULTI-CAMPUS LMS REPORTING
1. Workspace Permissions: Assign exact roles for Lead Analyst, Data Engineer, QA Reviewer, and 120 Campus Viewers (via Power BI App).
2. Dynamic RLS Design: Write the exact DAX filter expression, relationship cross-filter setting ("Apply security filter in both directions" if M:N bridge exists), and Viewer test cases.
3. Deployment Pipeline: Define Dev -> Test -> Prod stages with SQL server parameter switching and Scheduled Refresh cadence + Gateway type.`,
          },
        ],
      },
    ],
    quizzes: [
      {
        title: 'PL-300 Modules 1–3 Checkpoint: Shaping, Star Schema & DAX',
        instructions: 'Assesses Query Folding, Star Schema design, and DAX evaluation context. 70% passing score required.',
        timeLimitMinutes: 20,
        maxAttempts: 3,
        passingPercentage: 70,
        assessmentType: AssessmentType.PRACTICE,
        moduleOrdering: 3,
        questions: [
          {
            questionText: 'Where should Column Pruning and Date Filtering be placed in Power Query Applied Steps to preserve Query Folding?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'At the very end after custom Python scripts',
              'As early as possible before non-foldable M transformations',
              'Only inside DAX visual-level filters',
              'Inside Power BI Service App descriptions',
            ],
            correctAnswers: ['As early as possible before non-foldable M transformations'],
            explanation: 'Folding stops once a non-foldable step appears; placing filters/column drops first pushes heavy work back to the source SQL engine.',
            marks: 2,
          },
          {
            questionText: 'How should you model both EnrolledDate and CompletedDate on the same FactEnrollments table cleanly?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'Create two active relationships directly between DimDate and FactEnrollments',
              'Keep one active relationship and one inactive relationship invoked via USERELATIONSHIP() inside measures',
              'Delete CompletedDate from the model',
              'Enable bi-directional filtering on all tables',
            ],
            correctAnswers: ['Keep one active relationship and one inactive relationship invoked via USERELATIONSHIP() inside measures'],
            explanation: 'Power BI allows one active relationship between two tables; secondary date roles use inactive relationships + USERELATIONSHIP.',
            marks: 2,
          },
          {
            questionText: 'Which DAX function safely avoids division-by-zero errors without verbose IF checks?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['QUOTIENT()', 'DIVIDE(numerator, denominator, alternateResult)', 'MOD()', 'SWITCH()'],
            correctAnswers: ['DIVIDE(numerator, denominator, alternateResult)'],
            explanation: 'DIVIDE handles zero or blank denominators cleanly and returns the optional alternate result (e.g., 0 or BLANK()).',
            marks: 2,
          },
          {
            questionText: 'True or False: Default bi-directional relationships across all tables improve performance and remove model ambiguity.',
            questionType: QuestionType.TRUE_FALSE,
            options: ['True', 'False'],
            correctAnswers: ['False'],
            explanation: 'Unconstrained bi-directional relationships introduce ambiguous filter propagation and query overhead; prefer 1:* single-direction Star Schemas.',
            marks: 2,
          },
        ],
      },
      {
        title: 'PL-300 Comprehensive Final Exam: Modeling, UX, AI Visuals & Service Security',
        instructions: 'Comprehensive scenario examination across all PL-300 functional groups. 70% pass required.',
        timeLimitMinutes: 35,
        maxAttempts: 2,
        passingPercentage: 70,
        assessmentType: AssessmentType.EXAMINATION,
        moduleOrdering: 6,
        questions: [
          {
            questionText: 'In a Power BI Workspace, which user role enforces Row-Level Security (RLS) rules rather than bypassing them?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['Admin', 'Member', 'Contributor', 'Viewer'],
            correctAnswers: ['Viewer'],
            explanation: 'Admin, Member, and Contributor roles have edit permissions and bypass RLS; only Workspace Viewers (and App audience readers) are restricted by RLS.',
            marks: 2,
          },
          {
            questionText: 'Which DAX expression dynamically matches the logged-in Power BI Service identity in an RLS rule?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['USERNAME() == "Admin"', 'USERPRINCIPALNAME()', 'CURRENTGROUP()', 'EVALUATEUSER()'],
            correctAnswers: ['USERPRINCIPALNAME()'],
            explanation: 'USERPRINCIPALNAME() reliably returns the user email/UPN in the Power BI Service.',
            marks: 2,
          },
          {
            questionText: 'Which gateway type supports centralized shared enterprise refresh scheduling across a BI team?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'On-premises data gateway (Personal mode)',
              'On-premises data gateway (Standard mode)',
              'Browser local extension gateway',
              'Desktop auto-refresh timer',
            ],
            correctAnswers: ['On-premises data gateway (Standard mode)'],
            explanation: 'Standard mode supports multiple users, DirectQuery, and shared credentials; Personal mode ties refreshes to one person.',
            marks: 2,
          },
          {
            questionText: 'Why should technical fields like CourseUUID be hidden from Report View before enabling Q&A?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'Hiding deletes the column from relationships',
              'It stops Q&A and business users from mistakenly querying raw technical keys instead of friendly titles',
              'Hidden columns compress 10x smaller automatically',
              'Power BI Service rejects reports with visible UUIDs',
            ],
            correctAnswers: ['It stops Q&A and business users from mistakenly querying raw technical keys instead of friendly titles'],
            explanation: 'Hiding join keys keeps fields clean for report builders and improves Q&A natural language disambiguation.',
            marks: 2,
          },
          {
            questionText: 'True or False: Key Influencers proves causal impact rather than statistical association.',
            questionType: QuestionType.TRUE_FALSE,
            options: ['True', 'False'],
            correctAnswers: ['False'],
            explanation: 'Key Influencers surfaces statistical correlation/drivers in the dataset and does not establish experimental causation.',
            marks: 2,
          },
        ],
      },
    ],
    assignment: {
      title: 'Practical Assessment: Star Schema, DAX & RLS Semantic Model Design',
      instructions: `Submit an end-to-end semantic model blueprint for a Multi-Region Training Analytics Solution:
1. Power Query Plan: List M cleaning steps preserving Query Folding and justified Storage Mode choices.
2. Star Schema Diagram: Draw ASCII Fact + Dimension schema including active/inactive Date relationships.
3. Five Production DAX Measures: Include Completion Rate %, YoY Growth %, and 30-day rolling active students using VAR/DIVIDE.
4. Security & Publishing Spec: Define dynamic USERPRINCIPALNAME() RLS filter, Workspace vs App roles, and Standard Gateway schedule.`,
      maxScore: 100,
      moduleOrdering: 6,
    },
  },

  // =========================================================================
  // 7. GH-900 — GitHub Foundations
  // =========================================================================
  {
    examCode: 'GH-900',
    assessmentApproach:
      'Modules 1–3 Checkpoint Quiz, Comprehensive Collaboration & Security Exam (70% pass), and Practical Git Branching & PR Workflow Plan.',
    competencyCodes: ['COMP-DIGI', 'COMP-TEAM', 'COMP-COMM', 'COMP-PROF'],
    modules: [
      {
        ordering: 1,
        title: 'Module 1: Git Version Control & Repo Basics',
        description:
          'Master local vs remote repositories, commits, branching, README/CONTRIBUTING documentation, and .gitignore hygiene.',
        learningObjectives: [
          'Distinguish working directory, staging index, local repository, and remote origin cleanly',
          'Structure repository metadata files (README, LICENSE, CONTRIBUTING, .gitignore) for onboarding clarity',
        ],
        estimatedDurationMinutes: 85,
        lessons: [
          {
            title: 'Lesson 1.1: Distributed Git Model & Repository Hygiene',
            description: 'Understand snapshots, branches as lightweight pointers, and clean repository documentation.',
            learningObjectives: [
              'Trace commit/branch/merge lifecycles across local clones and GitHub remotes',
              'Prevent secrets and build artifacts from entering Git history using .gitignore',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 40,
            resource: {
              title: 'GitHub Docs — Get Started Hub',
              url: 'https://docs.github.com/en',
            },
            content: `CONCEPTUAL EXPLANATION
Git is a distributed version control system: every clone holds full commit history locally, while GitHub provides centralized collaboration, access governance, and review workflows.
- Branches are ultra-lightweight pointers to commits. Creating feature/login-fix lets you iterate independently without destabilizing main.
- Clean repositories always ship with:
  1. README.md (purpose, quickstart, architecture),
  2. .gitignore (excluding node_modules/, .env, dist/, __pycache__/),
  3. LICENSE (explicit reuse rights—no license defaults to restrictive copyright),
  4. CODEOWNERS / CONTRIBUTING.md (review ownership and commit conventions).

WORKFLOW SNAPSHOT
[Working Tree] ──git add──► [Staging Area] ──git commit──► [Local Branch] ──git push──► [GitHub Remote]

KNOWLEDGE CHECK QUESTIONS
1. Why doesn't adding .env to .gitignore automatically scrub an API key committed two commits earlier?
2. What is the difference between cloning a repository directly vs forking it first?`,
          },
          {
            title: 'Lesson 1.2: Lab — Branching Strategy & Clean Commit History',
            description: 'Practice topic-branch creation, atomic commits, and resolving a merge conflict cleanly.',
            learningObjectives: [
              'Stage targeted changes with descriptive commit messages explaining why a change occurred',
              'Resolve conflict markers (<<<<<<< / ======= / >>>>>>>) without losing teammate edits',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 45,
            content: `PRACTICAL EXERCISE: TOPIC BRANCHING & CONFLICT RESOLUTION

SCENARIO
Two developers edit the same syllabus markdown heading concurrently on feature/syllabus-v2 and main.

STEPS
1. Write the exact Git commands to fetch origin, branch cleanly from updated main, inspect status/diff, and commit atomically.
2. Inspect sample conflict markers and choose the combined edit cleanly without leaving dangling markers.
3. Explain why feature-branch workflows outperform committing directly to main on shared teams.`,
          },
        ],
      },
      {
        ordering: 2,
        title: 'Module 2: Issues, Pull Requests & Code Review',
        description:
          'Manage GitHub Issues, templates, labels, Pull Requests, draft PRs, inline review suggestions, and merge strategies.',
        learningObjectives: [
          'Link Issues to Pull Requests automatically using closing keywords ("Closes #42")',
          'Contrast Merge Commit, Squash and Merge, and Rebase merge strategies cleanly',
        ],
        estimatedDurationMinutes: 90,
        lessons: [
          {
            title: 'Lesson 2.1: Structured Issues & Constructive Pull Request Reviews',
            description: 'Drive engineering traceability from bug report to reviewed Pull Request and clean merge.',
            learningObjectives: [
              'Configure Issue Forms / templates so bug reports include reproduction steps consistently',
              'Use Draft PRs, Review Requests, Suggest Changes, and Protected Branch checks effectively',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            resource: {
              title: 'GitHub Docs — Pull Requests & Issues',
              url: 'https://docs.github.com/en',
            },
            content: `CONCEPTUAL EXPLANATION
Pull Requests (PRs) are the centerpiece of GitHub collaboration: they turn code changes into transparent, auditable discussions before touching protected branches.
- Issues track tasks, bugs, and feature specs using Labels, Milestones, and Assignees. Including "Fixes #128" or "Closes #128" in a PR description closes the linked Issue automatically upon merge to default branch.
- Draft PRs invite early architectural feedback while blocking accidental premature merges.
- Merge Strategies:
  * Create Merge Commit: Preserves full branch topology.
  * Squash and Merge: Condenses noisy WIP commits into one clean commit on main—great for tidy release histories.
  * Rebase and Merge: Replays linear commits without merge commits.

KNOWLEDGE CHECK QUESTIONS
1. When is Squash and Merge preferred over keeping 18 "fix typo" commits on main?
2. How does a Draft Pull Request protect production branches during early feedback?`,
          },
          {
            title: 'Lesson 2.2: Exercise — Issue Template & PR Review Checklist',
            description: 'Author a YAML bug-report template and conduct a structured code review on a sample PR.',
            learningObjectives: [
              'Write clear, actionable, respectful review comments distinguishing blockers from optional nits',
              'Configure auto-closing keywords and CODEOWNERS triggers cleanly',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 45,
            content: `PRACTICAL EXERCISE: CODE REVIEW & TRACEABILITY SETUP

DELIVERABLES
1. Draft a concise .github/ISSUE_TEMPLATE/bug_report.md containing Environment, Steps to Reproduce, Expected Result, and Actual Result sections.
2. Draft a constructive 3-point PR review for a teammate whose PR fixes Issue #54 but drops input validation on an API route and leaves console logs behind.
3. Explain how Branch Protection Rules + CODEOWNERS prevent self-merging sensitive auth changes.`,
          },
        ],
      },
      {
        ordering: 3,
        title: 'Module 3: GitHub Projects & Planning Boards',
        description:
          'Organize sprint boards, table views, roadmaps, custom iteration fields, and automated status transitions.',
        learningObjectives: [
          'Model multi-repository engineering work inside unified GitHub Projects across Table, Board, and Roadmap views',
          'Automate item status transitions when Issues open or Pull Requests merge',
        ],
        estimatedDurationMinutes: 80,
        lessons: [
          {
            title: 'Lesson 3.1: Projects Views, Iterations & Workflow Automation',
            description: 'Track cross-repository priorities using GitHub Projects without duplicating issue trackers.',
            learningObjectives: [
              'Configure Iteration fields, Priority select fields, and custom Group-By slices',
              'Enable built-in workflow automations (e.g., Item added -> Todo, PR merged -> Done)',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 40,
            resource: {
              title: 'GitHub Docs — Planning & Tracking',
              url: 'https://docs.github.com/en',
            },
            content: `CONCEPTUAL EXPLANATION
GitHub Projects connects directly to live Issues and Pull Requests across multiple repositories rather than forcing status updates into disconnected spreadsheets.
- Views on one shared dataset: Switch seamlessly between Kanban Boards (sprint execution), Spreadsheets/Tables (triage & sizing), and Roadmaps (date-range delivery milestones).
- Custom Fields add Priority, Effort Estimate, and Sprint Iterations.
- Built-in Automations update Project status automatically when linked Issues close or PRs transition from Draft to Ready for Review—keeping leadership dashboards accurate with zero manual grooming overhead.

KNOWLEDGE CHECK QUESTIONS
1. Why is connecting one Project across backend and frontend repositories useful for sprint visibility?
2. What happens to Project status accuracy when built-in PR-merged automations are enabled?`,
          },
          {
            title: 'Lesson 3.2: Exercise — Design a 2-Week Sprint Project Board',
            description: 'Configure custom fields, triage filters, and automation rules for a student capstone team.',
            learningObjectives: [
              'Design grouped Views for Sprint Execution, Blocked Triage, and Release Roadmap',
              'Avoid draft-note anti-patterns by promoting real work into trackable Issues',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 40,
            content: `PRACTICAL EXERCISE: STRUCTURE A CAPSTONE PROJECT WORKFLOW

TASKS
Design a GitHub Project for a 4-developer LMS team:
1. Columns/Status values: Backlog, Ready, In Progress, In Review, Done.
2. Custom Fields: Sprint Iteration (2-week), Priority (P0–P2), Area (Frontend/Backend/Docs).
3. Document 3 Project Views (Current Sprint Board, High-Priority Bug Table, Quarterly Roadmap) and 2 built-in automations.`,
          },
        ],
      },
      {
        ordering: 4,
        title: 'Module 4: Actions Automation & Security Basics',
        description:
          'Understand CI/CD workflow triggers, GitHub Marketplace actions, Dependabot alerts, Secret Scanning, and GitHub Discussions.',
        learningObjectives: [
          'Explain workflow triggers (push, pull_request, workflow_dispatch) and runner job steps',
          'Use Dependabot alerts and Secret Scanning to catch vulnerable packages and leaked keys automatically',
        ],
        estimatedDurationMinutes: 85,
        lessons: [
          {
            title: 'Lesson 4.1: CI Basics, Dependabot & Secret Scanning',
            description: 'Automate lint/test checks on every Pull Request and detect leaked credentials early.',
            learningObjectives: [
              'Trace YAML workflow anatomy: on triggers, jobs, runs-on runners, and steps',
              'Explain how Dependabot security updates and Push Protection stop breaches before commit',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            resource: {
              title: 'GitHub Docs — Actions & Code Security',
              url: 'https://docs.github.com/en',
            },
            content: `CONCEPTUAL EXPLANATION
Every Pull Request should run automated build, lint, and test checks before human reviewers spend time inspecting it. GitHub Actions runs event-driven workflows defined in .github/workflows/*.yml directly inside clean virtual runners (Ubuntu, Windows, macOS).
Meanwhile, repository security posture relies on layered baseline hygiene:
- Dependabot Alerts & Security Updates: Scans dependency lockfiles against known CVEs and opens ready-to-review upgrade PRs.
- Secret Scanning & Push Protection: Identifies cloud/API token patterns inside git pushes—and with Push Protection enabled, blocks commits containing live secrets BEFORE they ever enter remote history!

KNOWLEDGE CHECK QUESTIONS
1. Why is Push Protection stronger than discovering a leaked secret via post-push email alerts?
2. What triggers a workflow configured with "on: [pull_request]"?`,
          },
          {
            title: 'Lesson 4.2: Exercise — Read & Debug a CI YAML Workflow',
            description: 'Inspect a broken Node.js test workflow and enable Dependabot dependency checks.',
            learningObjectives: [
              'Spot missing checkout steps, wrong Node versions, and exposed plaintext secrets in YAML',
              'Reference encrypted GitHub Actions Secrets cleanly via ${{ secrets.NAME }}',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 40,
            content: `PRACTICAL EXERCISE: FIX A MISCONFIGURED CI WORKFLOW

REVIEW TARGET
A workflow runs "npm test" without running "actions/checkout@v4" first, omits "npm ci", and embeds a token string directly in env:.

TASKS
1. Correct the step sequence cleanly (checkout -> setup-node -> npm ci -> npm test).
2. Replace the plaintext token with encrypted repository secret syntax and add Dependabot weekly npm ecosystem checks (.github/dependabot.yml).`,
          },
        ],
      },
      {
        ordering: 5,
        title: 'Module 5: InnerSource & Open-Source Hygiene',
        description:
          'Apply InnerSource practices, discoverable documentation, Wikis, GitHub Pages, Community Standards, and Discussions.',
        learningObjectives: [
          'Distinguish Issues (actionable engineering work) from Discussions (open Q&A, RFCs, announcements)',
          'Apply InnerSource discoverability, clear templates, and respectful Code of Conduct practices',
        ],
        estimatedDurationMinutes: 80,
        lessons: [
          {
            title: 'Lesson 5.1: Community Health Files, Discussions & InnerSource',
            description: 'Scale collaboration across teams using InnerSource norms, Discussions, and Community Profiles.',
            learningObjectives: [
              'Maintain organization-wide defaults via special .github repositories',
              'Publish static documentation cleanly via GitHub Pages alongside living repo code',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 40,
            resource: {
              title: 'GitHub Docs — Communities & InnerSource',
              url: 'https://docs.github.com/en',
            },
            content: `CONCEPTUAL EXPLANATION
InnerSource applies open-source collaboration transparency inside private organizations: teams publish clear docs, accept cross-team Pull Requests, and avoid siloed tribal knowledge.
- Community Health Files: CODE_OF_CONDUCT.md, SECURITY.md (responsible vulnerability disclosure path), SUPPORT.md, and FUNDING.md live cleanly at root or in an org-wide ".github" repository.
- GitHub Discussions vs Issues: Use Discussions for architecture RFCs, Q&A polls (marking "Answer" posts!), and announcements—reserving Issues strictly for discrete actionable tasks so backlogs stay focused.

KNOWLEDGE CHECK QUESTIONS
1. How can an enterprise organization apply one shared Code of Conduct and Security Policy across 60 repositories effortlessly?
2. When should a question live in GitHub Discussions instead of opening a bug Issue?`,
          },
          {
            title: 'Lesson 5.2: Exercise — InnerSource Readiness Audit',
            description: 'Evaluate a sample repository against the GitHub Community Standards checklist and fix gaps.',
            learningObjectives: [
              'Identify missing SECURITY.md, LICENSE, and PR templates blocking external contributors',
              'Structure Discussion categories cleanly (Q&A, Ideas, Announcements)',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 40,
            content: `PRACTICAL EXERCISE: INNERSOURCE READINESS REPORT

Audit an internal UI component library with zero Issue templates, missing README local setup steps, no responsible vulnerability contact, and all team questions filed as duplicate bug Issues.
Deliver a 5-item remediation checklist covering:
1. Shared Community Health files (SECURITY.md, LICENSE, CONTRIBUTING.md) stored cleanly or inherited from the org .github repo.
2. Three GitHub Discussion categories (Q&A with accepted answers, Ideas, Announcements) migrating noise off the Issue board.
3. Structured PR template sections + GitHub Pages automated Storybook deployment checks.`,
          },
        ],
      },
      {
        ordering: 6,
        title: 'Module 6: Permissions, Privacy & Exam Review',
        description:
          'Configure repository roles (Read, Triage, Write, Maintain, Admin), Organizations, Teams, and Rulesets cleanly.',
        learningObjectives: [
          'Assign least-privilege repository roles accurately across contributors, maintainers, and external triagers',
          'Protect main branches with Repository Rulesets enforcing PR reviews and status checks',
        ],
        estimatedDurationMinutes: 90,
        lessons: [
          {
            title: 'Lesson 6.1: Repository Permissions, Teams & Branch Rulesets',
            description: 'Compare GitHub role capabilities across Personal accounts, Organizations, Teams, and Rulesets.',
            learningObjectives: [
              'Contrast Read, Triage, Write, Maintain, and Admin permissions precisely',
              'Replace ad-hoc per-user permissions with nested Organization Teams + Rulesets',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            resource: {
              title: 'GitHub Docs — Organizations & Access Control',
              url: 'https://docs.github.com/en',
            },
            content: `CONCEPTUAL EXPLANATION
Managing repository access per individual breaks down as teams grow. GitHub Organizations centralize permissions through Teams and five granular repository roles:
- Read: Clone, pull, open Issues/PRs from forks.
- Triage: Manage Issues and PR labels/assignments WITHOUT pushing code! Ideal for support/QA coordinators.
- Write: Push branches, merge unprotected branches.
- Maintain: Manage repo settings, topics, and deployments WITHOUT seeing destructive Admin controls (delete repo, billing, security transfers).
- Admin: Full control including deletion and ruleset overrides.

Apply Repository Rulesets (modern evolution of branch protection) to enforce: Require Pull Request before merging, Require passing CI status checks, Block force pushes, and Require signed commits where mandated.

KNOWLEDGE CHECK QUESTIONS
1. Which role lets a QA coordinator label and close Issues without ability to push code commits?
2. Why should organizations prefer Team-based permissions over granting individual collaborator invites?`,
          },
          {
            title: 'Lesson 6.2: Capstone Scenario — Organization Access & Ruleset Matrix',
            description: 'Map roles and main-branch rulesets across engineering, QA, interns, and release managers.',
            learningObjectives: [
              'Assign minimal permissions per job function cleanly under Organization governance',
              'Specify enforceable main-branch merge gates blocking broken or unreviewed code',
            ],
            activityType: LessonActivityType.LAB,
            durationMinutes: 45,
            content: `CAPSTONE EXERCISE: ACCESS & GOVERNANCE MATRIX

Given roles: Senior Engineers (4), QA Triage Leads (2), Junior Interns (3), Docs Editors (2), Org Security Lead (1).
1. Map each group to an Organization Team and exact Repository Role (Read / Triage / Write / Maintain / Admin).
2. Define a main-branch Ruleset protecting production releases (required approvals, CI checks, squash merge, block force push).
3. Explain why Interns can branch and open PRs safely without Admin/Maintain access.`,
          },
        ],
      },
    ],
    quizzes: [
      {
        title: 'GH-900 Modules 1–3 Checkpoint: Git, PRs & Projects',
        instructions: 'Tests Git fundamentals, Issue/PR traceability, merge modes, and GitHub Projects. 70% pass required.',
        timeLimitMinutes: 20,
        maxAttempts: 3,
        passingPercentage: 70,
        assessmentType: AssessmentType.PRACTICE,
        moduleOrdering: 3,
        questions: [
          {
            questionText: 'What happens automatically when a merged Pull Request description contains "Closes #88"?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'Repository #88 is archived',
              'Linked Issue #88 is closed automatically upon merging into the default branch',
              'All collaborators receive Admin rights',
              'Git history is deleted',
            ],
            correctAnswers: ['Linked Issue #88 is closed automatically upon merging into the default branch'],
            explanation: 'Linking keywords such as Closes, Fixes, or Resolves automate Issue closure when the PR merges into the default branch.',
            marks: 2,
          },
          {
            questionText: 'Which merge option combines all feature branch commits into a single clean commit on main?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['Create a merge commit', 'Squash and merge', 'Cherry-pick lock', 'Force push'],
            correctAnswers: ['Squash and merge'],
            explanation: 'Squash and merge collapses iterative PR commits into one clean commit on the target branch.',
            marks: 2,
          },
          {
            questionText: 'Where should open-ended engineering Q&A and architectural proposals live so they do not clutter the bug backlog?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['GitHub Discussions', 'SECURITY.md', '.gitignore', 'Tag Releases'],
            correctAnswers: ['GitHub Discussions'],
            explanation: 'GitHub Discussions supports Q&A threads, accepted answers, polls, and RFCs cleanly separated from actionable Issues.',
            marks: 2,
          },
          {
            questionText: 'True or False: Adding a file path to .gitignore permanently removes previously committed versions of that file from Git history.',
            questionType: QuestionType.TRUE_FALSE,
            options: ['True', 'False'],
            correctAnswers: ['False'],
            explanation: '.gitignore prevents untracked files from being staged, but already-committed files remain in history until explicitly rewritten and rotated.',
            marks: 2,
          },
        ],
      },
      {
        title: 'GH-900 Comprehensive Final Exam: GitHub Foundations',
        instructions: 'Cumulative assessment covering Actions, Security hygiene, InnerSource, Discussions, and Organization permissions. 70% pass required.',
        timeLimitMinutes: 30,
        maxAttempts: 2,
        passingPercentage: 70,
        assessmentType: AssessmentType.EXAMINATION,
        moduleOrdering: 6,
        questions: [
          {
            questionText: 'Which repository permission role allows managing Issue labels and closing duplicate reports WITHOUT code push access?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['Read', 'Triage', 'Maintain', 'Admin'],
            correctAnswers: ['Triage'],
            explanation: 'Triage grants Issue/PR organization capabilities while denying direct code writes.',
            marks: 2,
          },
          {
            questionText: 'Which GitHub feature prevents developers from completing a git push when a recognized API token appears in staged commits?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['GitHub Pages', 'Secret Scanning with Push Protection', 'GitHub Discussions', 'Milestone Deadlines'],
            correctAnswers: ['Secret Scanning with Push Protection'],
            explanation: 'Push Protection intercepts supported secrets before the commit enters the remote repository.',
            marks: 2,
          },
          {
            questionText: 'Where can an Organization store default CODE_OF_CONDUCT.md and ISSUE_TEMPLATE files inherited across repositories lacking overrides?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['Inside a special organization repository named ".github"', 'Inside every user fork manually', 'Inside git config local hooks', 'Inside Wiki attachments only'],
            correctAnswers: ['Inside a special organization repository named ".github"'],
            explanation: 'Organization-wide default community health files live inside the special ".github" repository.',
            marks: 2,
          },
          {
            questionText: 'Which role lets a release lead configure repository topics and deployments without ability to delete the repository?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['Triage', 'Maintain', 'Admin', 'Guest'],
            correctAnswers: ['Maintain'],
            explanation: 'Maintain provides operational repo management without destructive Admin rights such as repo deletion.',
            marks: 2,
          },
          {
            questionText: 'True or False: GitHub Projects can aggregate Issues and Pull Requests spanning multiple repositories inside one organization.',
            questionType: QuestionType.TRUE_FALSE,
            options: ['True', 'False'],
            correctAnswers: ['True'],
            explanation: 'Organization-level GitHub Projects link Issues and PRs across multiple repositories cleanly.',
            marks: 2,
          },
        ],
      },
    ],
    assignment: {
      title: 'Practical Assessment: Team GitHub Workflow, Ruleset & InnerSource Specification',
      instructions: `Submit a Team Engineering Governance Plan for a 6-person software repository:
1. Repository Structure: List essential health files (.gitignore, README, CONTRIBUTING, SECURITY.md, CODEOWNERS).
2. Branch & PR Policy: Document feature-branch workflow, Draft PR usage, Squash Merge rule, and Issue closing conventions.
3. Permissions Matrix: Assign Read, Triage, Write, Maintain, and Admin roles via Organization Teams plus main Ruleset constraints.
4. Automation Plan: Specify CI checks on pull_request, Dependabot cadence, and Push Protection enforcement.`,
      maxScore: 100,
      moduleOrdering: 6,
    },
  },

  // =========================================================================
  // 8. GH-300 — GitHub Copilot
  // =========================================================================
  {
    examCode: 'GH-300',
    assessmentApproach:
      'Modules 1–3 Checkpoint Quiz, Comprehensive Copilot Engineering & Governance Exam (70% pass), and Practical Custom Instructions & Code Verification Lab.',
    competencyCodes: ['COMP-DIGI', 'COMP-CRIT', 'COMP-PROF', 'COMP-PROB'],
    modules: [
      {
        ordering: 1,
        title: 'Module 1: Copilot Architecture & Data Privacy',
        description:
          'Trace prompt context construction, proxy filtering, retention guarantees across Free vs Business/Enterprise tiers, and IP indemnity boundaries.',
        learningObjectives: [
          'Trace how IDE context, open tabs, and prompt crafting flow securely through the Copilot proxy',
          'Contrast data retention and public-code matching controls across Copilot plans',
        ],
        estimatedDurationMinutes: 85,
        lessons: [
          {
            title: 'Lesson 1.1: Copilot Request Lifecycle & Privacy Boundaries',
            description: 'Understand how prompts leave the editor, pass safety/duplication filters, and protect proprietary source code.',
            learningObjectives: [
              'Identify zero-retention guarantees on Business/Enterprise tiers (prompts not used to train public models)',
              'Configure Public Code Matching filters blocking verbatim open-source snippet suggestions',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            resource: {
              title: 'GitHub Docs — Copilot Overview & Trust',
              url: 'https://docs.github.com/en',
            },
            content: `CONCEPTUAL EXPLANATION
GitHub Copilot behaves differently from ad-hoc browser chat pasting because editor context passes through structured privacy and safety layers:
1. Context Assembly (Local IDE): Collects cursor prefix/suffix, imported symbols, and related open tabs while honoring ".copilotignore" / content exclusions.
2. Proxy & Privacy Layer: Under Copilot Business and Enterprise, prompts and suggestions are NOT retained after processing for model training.
3. Post-Processing Filters: Toxicity filters and optional Public Code Matching ("Block suggestions matching public code") prevent accidental verbatim copying of ~150+ char public snippets.

LIFECYCLE DIAGRAM
[IDE Context + Exclusions] ─► [TLS Proxy] ─► [Safety/Duplication Filters] ─► [Suggestion]

KNOWLEDGE CHECK QUESTIONS
1. Why should regulated teams enable the "Block suggestions matching public code" policy?
2. Which files should always be placed in Content Exclusion rules despite zero prompt training retention?`,
          },
          {
            title: 'Lesson 1.2: Exercise — Privacy & Content Exclusion Audit',
            description: 'Write repository Content Exclusion patterns protecting secrets configs, proprietary algorithms, and legal templates.',
            learningObjectives: [
              'Select appropriate glob patterns blocking sensitive directories across IDE completions and Copilot Chat',
              'Document the residual risk if developers manually copy excluded secrets into standalone chat queries',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 40,
            content: `PRACTICAL EXERCISE: CONFIGURE CONTENT EXCLUSIONS

SCENARIO
An enterprise fintech repo stores tax-table rules under /compliance/proprietary/**, environment overrides under config/*.secret.yml, and vendor keys under /certs/**.

TASKS
1. Author YAML/glob exclusion patterns covering those paths at repository or organization level.
2. Explain what Content Exclusions affect (IDE inline completions + Copilot Chat context) vs developer responsibility during manual copy-paste.
3. Verify auditability by listing which telemetry metrics remain visible vs hidden.`,
          },
        ],
      },
      {
        ordering: 2,
        title: 'Module 2: Enterprise Policies & Seat Governance',
        description:
          'Manage organization seat assignments, team-based provisioning, audit log events, metrics APIs, and policy delegation.',
        learningObjectives: [
          'Provision and reclaim inactive Copilot seats efficiently via Organization Teams',
          'Interpret Copilot Usage/Metrics API insights honestly alongside code-review defect rates',
        ],
        estimatedDurationMinutes: 85,
        lessons: [
          {
            title: 'Lesson 2.1: Seat Management, Audit Logs & Adoption Metrics',
            description: 'Roll out Copilot intentionally with clear usage governance and non-vanity engineering KPIs.',
            learningObjectives: [
              'Delegate vs enforce enterprise-wide Copilot policies (Chat, CLI, Public Code filter) cleanly',
              'Avoid treating raw "lines accepted" as a proxy for business productivity',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            resource: {
              title: 'GitHub Docs — Managing Copilot in Organizations',
              url: 'https://docs.github.com/en',
            },
            content: `CONCEPTUAL EXPLANATION
Enterprise admins govern Copilot centrally via Enterprise and Organization policies:
- Policy Enforcement: Admins can lock settings ("Disabled", "Enabled", or "No policy" delegating choice to individual orgs) for IDE completions, Copilot Chat, Copilot in the CLI, and Content Exclusions.
- Seat Lifecycle: Assign seats to Engineering Teams rather than individuals so onboarding grants access automatically and offboarding/inactivity reclaims licenses smoothly.
- Responsible Metrics: Acceptance rate shows suggestion relevance, NOT code quality! Pair adoption dashboards with PR review cycle time, test coverage, and escaped defect metrics.

KNOWLEDGE CHECK QUESTIONS
1. Why is "acceptance rate" alone an inadequate measure of engineering impact?
2. How does setting Enterprise policy to "No policy" differ from "Disabled"?`,
          },
          {
            title: 'Lesson 2.2: Exercise — Seat Reclamation & Policy Rollout Plan',
            description: 'Design a 90-day pilot governance policy balancing adoption, licensing cost control, and IP hygiene.',
            learningObjectives: [
              'Define inactivity thresholds and team-sync provisioning workflows',
              'Specify baseline guardrails before scaling seats organization-wide',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 40,
            content: `PRACTICAL EXERCISE: ENTERPRISE PILOT ROLLOUT PLAN

TASKS
1. Define exact Enterprise policy defaults for Public Code Matching, Copilot Chat, and CLI.
2. Outline a weekly seat audit script logic querying inactive seats (>45 days) for team reassignment.
3. Choose 3 balanced engineering KPIs (combining PR throughput, test pass rate, and security alert volume).`,
          },
        ],
      },
      {
        ordering: 3,
        title: 'Module 3: Context Craft & Custom Instructions',
        description:
          'Optimize prompt engineering inside IDEs, open-file grounding, Chat participants (@workspace, #file), and .github/copilot-instructions.md.',
        learningObjectives: [
          'Shape Copilot accuracy by opening relevant types/interfaces and closing noisy unrelated files',
          'Author concise .github/copilot-instructions.md rules enforcing team architecture, test tools, and error conventions',
        ],
        estimatedDurationMinutes: 90,
        lessons: [
          {
            title: 'Lesson 3.1: Context Engineering & Repository Custom Instructions',
            description: 'Turn generic boilerplate suggestions into codebase-idiomatic output using explicit repository instructions.',
            learningObjectives: [
              'Use #file, #selection, and @workspace variables precisely to narrow search noise',
              'Maintain short, concrete .github/copilot-instructions.md files aligned with repo tooling',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            resource: {
              title: 'GitHub Docs — Prompting & Custom Instructions',
              url: 'https://docs.github.com/en',
            },
            content: `CONCEPTUAL EXPLANATION
Copilot quality correlates directly with context quality ("Garbage context in, generic guesses out"):
- Immediate Editor Context: Keep type definitions, schema files, or interface examples open in neighboring tabs while closing huge generated JSON logs.
- Explicit Chat Scoping: Reference exact symbols with #file or @workspace rather than vague "fix the bug in this app" prompts.
- Custom Instructions (.github/copilot-instructions.md): Automatically prepends project-wide rules to Copilot Chat across contributors—for instance:
  "Use TypeScript strict mode, Zod validation on Express routes, Vitest for tests, and Prisma transactions without raw SQL string interpolation."

KNOWLEDGE CHECK QUESTIONS
1. Why does keeping an overloaded 15-tab workspace filled with unrelated test fixtures degrade inline suggestion relevance?
2. What belongs inside .github/copilot-instructions.md vs ephemeral task prompts?`,
          },
          {
            title: 'Lesson 3.2: Lab — Author a .github/copilot-instructions.md File',
            description: 'Write project custom instructions for a TypeScript/Prisma/Vitest backend and test edge-case prompts.',
            learningObjectives: [
              'Encode build commands, security rules, and architectural conventions under 40 lines',
              'Refine an ambiguous refactoring prompt into a constrained, verifiable prompt',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 45,
            content: `PRACTICAL EXERCISE: REPOSITORY INSTRUCTION ENGINEERING

TASKS
1. Write a clean 25–35 line .github/copilot-instructions.md covering language conventions, parameterization rules, testing framework, and forbidden anti-patterns for an LMS REST API.
2. Rewrite this weak prompt: "Make user route faster" into a 4-part prompt specifying target file, constraint, N+1 issue, and expected test output.`,
          },
        ],
      },
      {
        ordering: 4,
        title: 'Module 4: SDLC Coding, Testing & Refactoring',
        description:
          'Accelerate unit test generation, edge-case coverage, legacy refactoring, documentation, and bug isolation using Copilot Chat & Edits.',
        learningObjectives: [
          'Generate boundary unit tests cleanly while verifying assertions test real logic rather than tautologies',
          'Break large refactorings into incremental, test-verified edits rather than giant unreviewed diffs',
        ],
        estimatedDurationMinutes: 90,
        lessons: [
          {
            title: 'Lesson 4.1: Test Generation, Refactoring & Legacy Explanation',
            description: 'Use AI to amplify test rigor and readability while keeping human engineers responsible for test validity.',
            learningObjectives: [
              'Spot tautological AI-generated tests that mock away the very behavior under verification',
              'Use Explain, Fix, and Tests slash flows safely across multi-file edits',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            resource: {
              title: 'GitHub Docs — Using Copilot in Your IDE',
              url: 'https://docs.github.com/en',
            },
            content: `CONCEPTUAL EXPLANATION
Where Copilot delivers the highest verified return in software delivery:
- Edge-Case Test Discovery: Ask Copilot Chat to inspect an authorization function and list boundary cases (null tokens, expired timestamps, cross-tenant IDs, empty arrays). CRITICAL TRAP: AI tests often mock so aggressively that the test passes even if the production function is broken! Always inspect mocks and run negative break-checks.
- Legacy Understanding: Summarize undocumented modules, trace SQL joins, and draft JSDoc/README summaries tied directly to actual symbols.
- Incremental Refactoring: Extract clean helper functions step by step while running automated tests between each edit rather than accepting 500-line speculative rewrites.

KNOWLEDGE CHECK QUESTIONS
1. What is a "tautological test" sometimes generated by coding assistants, and how do you catch it?
2. Why should legacy refactors always run in small test-verified increments?`,
          },
          {
            title: 'Lesson 4.2: Exercise — Critique & Repair AI-Generated Unit Tests',
            description: 'Audit an over-mocked AI test suite for a grading calculator and replace weak assertions with real invariants.',
            learningObjectives: [
              'Identify redundant mock stubs hiding genuine logic bugs',
              'Add boundary assertions for pass/fail cutoffs, rounding, and zero-mark questions',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 45,
            content: `PRACTICAL EXERCISE: AUDIT AI-GENERATED TESTS

SCENARIO
Copilot generated 4 tests for scoreQuiz(answers, key), mocking "scoreQuiz" itself in Test 1 and testing only a single happy-path array in Test 2 while missing tie-scores, negative weights, and empty submissions.

TASKS
1. Identify the two fatal flaws in the generated test suite.
2. Specify 4 concrete boundary test cases proving real calculation behavior without circular mocking.`,
          },
        ],
      },
      {
        ordering: 5,
        title: 'Module 5: Security Verification & Limitations',
        description:
          'Detect subtle AI-introduced security flaws (SQLi, weak crypto, outdated APIs, hallucinated packages) through strict review & SAST.',
        learningObjectives: [
          'Recognize common AI coding vulnerabilities: unparameterized queries, missing auth checks, and fabricated package names ("slopsquatting")',
          'Combine CodeQL/SAST scanning and peer review before merging AI-assisted code',
        ],
        estimatedDurationMinutes: 90,
        lessons: [
          {
            title: 'Lesson 5.1: AI Coding Failure Modes & Defense-in-Depth',
            description: 'Never merge plausible-looking AI snippets unverified—hunt for subtle auth, injection, and package hallucinations.',
            learningObjectives: [
              'Audit AI suggestions for subtle security flaws (missing RBAC guards, weak random tokens, ReDoS regexes)',
              'Verify every suggested npm/PyPI package name actually exists and is maintained before installing',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 45,
            resource: {
              title: 'GitHub Docs — Code Security & Verification',
              url: 'https://docs.github.com/en',
            },
            content: `CONCEPTUAL EXPLANATION
Large language models learn from historical code patterns—including insecure legacy snippets! Even modern assistants occasionally emit:
- String-concatenated SQL/shell snippets instead of parameterized statements.
- Deprecation drift: suggesting older React/Express/AWS v2 syntax instead of current v3+ patterns unless guided by open files.
- Hallucinated package names ("slopsquatting" risk if attackers register commonly hallucinated npm package names!).
- Silent omission of tenant authorization checks when scaffolding new endpoints.

VERIFICATION RULE
Every AI-authored commit requires identical engineering rigor as human code: run typechecks, automated unit/auth tests, CodeQL SAST scans, and deliberate human security review.

KNOWLEDGE CHECK QUESTIONS
1. What security risk arises if a developer runs "npm install <package>" suggested by an AI without verifying the registry entry?
2. Why can an AI suggestion pass compilation cleanly while still violating authorization boundaries?`,
          },
          {
            title: 'Lesson 5.2: Exercise — Security Code Review on an AI Snippet',
            description: 'Inspect a 25-line AI-generated Express route and catalog four security/correctness defects.',
            learningObjectives: [
              'Spot missing ownership checks, string-built SQL, leaked stack traces, and unvalidated path parameters',
              'Specify exact CodeQL and unit test protections catching those patterns automatically',
            ],
            activityType: LessonActivityType.EXERCISE,
            durationMinutes: 45,
            content: `PRACTICAL EXERCISE: HUNT FLAWS IN AN AI-SCAFFOLDED ROUTE

INSPECT CODE SUMMARY
An AI-suggested GET /api/invoices/:id endpoint interpolates req.params.id into a raw SQL query, skips comparing invoice.userId against req.user.id, and returns res.status(500).json({ error: err.stack }).

TASKS
1. Identify all 3 security vulnerabilities and state their OWASP/impact risk.
2. Specify the repaired Prisma/ORM lookup, ownership check (403/404), and safe sanitized error response.`,
          },
        ],
      },
      {
        ordering: 6,
        title: 'Module 6: Extensions, CLI & Scenario Review',
        description:
          'Accelerate terminal workflows with Copilot CLI, integrate Copilot Coding Agent & PR summaries, and govern external Extensions safely.',
        learningObjectives: [
          'Use Copilot in the CLI to explain unfamiliar shell pipelines cleanly before executing them',
          'Evaluate Copilot Extensions permissions and Agent Mode boundaries inside enterprise workflows',
        ],
        estimatedDurationMinutes: 85,
        lessons: [
          {
            title: 'Lesson 6.1: Copilot CLI, PR Assistance & Extensions Governance',
            description: 'Extend Copilot safely beyond code completion into shell diagnostics, PR reviews, and governed plugins.',
            learningObjectives: [
              'Use explain/suggest CLI workflows safely—never running suggested destructive shell commands blindly',
              'Apply Extension approval controls verifying what external tools read repository metadata',
            ],
            activityType: LessonActivityType.READING,
            durationMinutes: 40,
            resource: {
              title: 'GitHub Docs — Copilot Extensions & CLI',
              url: 'https://docs.github.com/en',
            },
            content: `CONCEPTUAL EXPLANATION
Copilot extends beyond inline autocomplete across the engineering workflow:
- Copilot in the CLI: Explains complex PowerShell/bash/git/ffmpeg flags clearly and suggests candidate commands—always read the generated explanation before confirming execution, especially for delete, reset, or permission flags!
- PR Summaries & Copilot Code Review: Generates structured diffs summaries and highlights potential null/logic issues alongside human reviewers (never replacing mandatory human sign-off on Rulesets!).
- Copilot Extensions: Connect third-party observability or issue platforms directly inside Chat (@sentry, @azure); Organization Admins control whether Extensions are enabled and audit OAuth scopes cleanly.

KNOWLEDGE CHECK QUESTIONS
1. Should automated Copilot Code Review ever bypass required human approvals on a protected production Ruleset?
2. What precaution is mandatory before executing any CLI command suggested by Copilot?`,
          },
          {
            title: 'Lesson 6.2: Capstone Scenario — Enterprise Copilot Developer Playbook',
            description: 'Produce an end-to-end team developer playbook covering onboarding, prompting, security checks, and PR verification.',
            learningObjectives: [
              'Unify Content Exclusions, custom instructions, test verification, and CLI hygiene into one actionable team SOP',
              'Demonstrate balanced assessment of Copilot benefits vs verification responsibilities',
            ],
            activityType: LessonActivityType.LAB,
            durationMinutes: 45,
            content: `CAPSTONE LAB: TEAM COPILOT PLAYBOOK

Draft a concise 1-page Engineering Playbook for new hires covering:
1. Approved Setup & Exclusions (Public Code filter, .secret exclusions).
2. Repository Context Standards (.github/copilot-instructions.md maintenance).
3. Mandatory Verification Checklist before pushing AI-assisted code (dependency verification, negative unit tests, auth check audit, CodeQL pass).`,
          },
        ],
      },
    ],
    quizzes: [
      {
        title: 'GH-300 Modules 1–3 Checkpoint: Privacy, Policies & Context',
        instructions: 'Tests Copilot data retention, content exclusions, seat policies, and prompt engineering. 70% pass required.',
        timeLimitMinutes: 20,
        maxAttempts: 3,
        passingPercentage: 70,
        assessmentType: AssessmentType.PRACTICE,
        moduleOrdering: 3,
        questions: [
          {
            questionText: 'What does GitHub Copilot Business/Enterprise guarantee regarding prompts and suggestions sent from your IDE?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'Prompts are published automatically to public GitHub Gists',
              'Prompts and suggestions are not retained for training public foundation models',
              'All local environment variables are uploaded automatically',
              'Public Code Matching deletes private repositories',
            ],
            correctAnswers: ['Prompts and suggestions are not retained for training public foundation models'],
            explanation: 'Copilot Business and Enterprise exclude user prompts and completions from public model training.',
            marks: 2,
          },
          {
            questionText: 'Which repository file applies persistent project architecture and testing rules across Copilot Chat interactions?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: ['.github/copilot-instructions.md', '.gitignore', 'package-lock.json', 'LICENSE'],
            correctAnswers: ['.github/copilot-instructions.md'],
            explanation: 'Repository custom instructions live at .github/copilot-instructions.md and supply persistent engineering context.',
            marks: 2,
          },
          {
            questionText: 'Why is "suggestion acceptance rate" misleading if used alone to grade developer performance?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'Acceptance measures boilerplate alignment, not correctness, maintainability, or business value',
              'Acceptance rate cannot be computed per organization',
              'High acceptance breaks CI pipelines automatically',
              'Developers only accept comments',
            ],
            correctAnswers: ['Acceptance measures boilerplate alignment, not correctness, maintainability, or business value'],
            explanation: 'Accepting unreviewed suggestions can even increase defects; metrics must pair usage with code quality and delivery telemetry.',
            marks: 2,
          },
          {
            questionText: 'True or False: Enabling Content Exclusions prevents Copilot from indexing excluded files for completions and Chat context.',
            questionType: QuestionType.TRUE_FALSE,
            options: ['True', 'False'],
            correctAnswers: ['True'],
            explanation: 'Content exclusions stop Copilot inline completions and Chat context assembly from reading matching paths.',
            marks: 2,
          },
        ],
      },
      {
        title: 'GH-300 Comprehensive Final Exam: GitHub Copilot',
        instructions: 'Cumulative scenario exam across SDLC testing, security verification, CLI safety, and governance. 70% pass required.',
        timeLimitMinutes: 30,
        maxAttempts: 2,
        passingPercentage: 70,
        assessmentType: AssessmentType.EXAMINATION,
        moduleOrdering: 6,
        questions: [
          {
            questionText: 'What major security hazard occurs when an engineer runs "npm install" on an unfamiliar library name hallucinated by an LLM?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'Faster TypeScript compilation',
              'Supply-chain compromise ("slopsquatting") if malicious actors register commonly hallucinated package names',
              'Automatic CodeQL approval',
              'Reduced memory usage',
            ],
            correctAnswers: ['Supply-chain compromise ("slopsquatting") if malicious actors register commonly hallucinated package names'],
            explanation: 'Threat actors monitor hallucinated library names and publish malicious packages under those exact names.',
            marks: 2,
          },
          {
            questionText: 'When Copilot generates unit tests, what anti-pattern invalidates test confidence even when all assertions pass?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'Using descriptive test names',
              'Mocking out the target unit under test itself or asserting trivial tautologies instead of real edge cases',
              'Testing empty array inputs',
              'Running tests inside CI',
            ],
            correctAnswers: ['Mocking out the target unit under test itself or asserting trivial tautologies instead of real edge cases'],
            explanation: 'Over-mocking lets broken production logic pass tests; always inspect assertions and test boundary inputs.',
            marks: 2,
          },
          {
            questionText: 'How should teams handle Copilot Code Review feedback on sensitive authentication Pull Requests?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'Disable human reviewers completely once Copilot finishes',
              'Use Copilot feedback as an initial triage signal while requiring mandatory human reviewer and SAST approval',
              'Skip unit tests to merge faster',
              'Disable Content Exclusions for reviewers',
            ],
            correctAnswers: ['Use Copilot feedback as an initial triage signal while requiring mandatory human reviewer and SAST approval'],
            explanation: 'AI review complements but never replaces human accountability and automated SAST security gates.',
            marks: 2,
          },
          {
            questionText: 'What essential step precedes executing a destructive file/git command suggested by Copilot in the CLI?',
            questionType: QuestionType.MULTIPLE_CHOICE,
            options: [
              'Run immediately with elevated admin privileges',
              'Inspect the command explanation, verify target paths/flags, and test non-destructively first',
              'Share your SSH key in the prompt',
              'Disable .gitignore checks',
            ],
            correctAnswers: ['Inspect the command explanation, verify target paths/flags, and test non-destructively first'],
            explanation: 'Developers always validate generated shell flags and scope before running terminal mutations.',
            marks: 2,
          },
          {
            questionText: 'True or False: Opening relevant interface and schema files in neighboring IDE tabs helps Copilot align inline suggestions with project types.',
            questionType: QuestionType.TRUE_FALSE,
            options: ['True', 'False'],
            correctAnswers: ['True'],
            explanation: 'Neighboring open editor tabs feed high-signal type and convention context into prompt construction.',
            marks: 2,
          },
        ],
      },
    ],
    assignment: {
      title: 'Practical Assessment: Repository Custom Instructions & AI Code Verification Audit',
      instructions: `Submit a GitHub Copilot Team Enablement Package:
1. Custom Instructions: Deliver a complete .github/copilot-instructions.md tailored to an application stack (runtime, validation, tests, forbidden patterns).
2. Content Exclusion Spec: Write glob patterns shielding secrets, legal files, and private compliance rules.
3. AI Security & Test Review: Audit a flawed AI-generated endpoint + test snippet, identifying 3 security bugs and 2 test-coverage gaps with verified fixes.
4. Governance Metrics: Explain how you pair Copilot usage analytics with defect, PR review, and security KPIs.`,
      maxScore: 100,
      moduleOrdering: 6,
    },
  },
];
