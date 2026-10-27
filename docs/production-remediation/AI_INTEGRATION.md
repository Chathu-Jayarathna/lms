# Genuine AI-Powered Learning Assistant Integration

## 1. Architectural Overview & Provider Configuration

The Thakral Global Learning (TGL) LMS integrates with OpenAI (`gpt-4o-mini` default model, configurable via `OPENAI_MODEL`) to deliver curriculum-grounded, pedagogical academic assistance for Employability Skills development.

### Provider Integration Architecture

```
                                  ┌───────────────────────────────────┐
                                  │      Client (Student Portal)      │
                                  └─────────────────┬─────────────────┘
                                                    │ Authenticated HTTP
                                                    ▼
                                  ┌───────────────────────────────────┐
                                  │   aiController.ts (Validation)    │
                                  │ - Role verification (Student/Inst)│
                                  │ - Active enrollment enforcement   │
                                  │ - Conversation IDOR checks        │
                                  └─────────────────┬─────────────────┘
                                                    │ Grounding Context
                                                    ▼
                                  ┌───────────────────────────────────┐
                                  │      aiService.ts (Pipeline)      │
                                  │ 1. Redact tokens & credentials    │
                                  │ 2. Check academic integrity guard │
                                  │ 3. Build delimited context block  │
                                  │ 4. Dispatch with 15s timeout      │
                                  └─────────────────┬─────────────────┘
                                                    │ HTTPS (Bearer Auth)
                                                    ▼
                                  ┌───────────────────────────────────┐
                                  │      OpenAI Chat Completions      │
                                  │     (api.openai.com/v1/chat)      │
                                  └───────────────────────────────────┘
```

### Environment Configuration & Secrets Management

API credentials are kept strictly on the server and are never exposed to client browsers or client bundles:

```env
# Backend Environment Configuration
OPENAI_API_KEY=sk-...               # OpenAI Provider API Key (never sent to client)
OPENAI_MODEL=gpt-4o-mini            # Model identifier (defaults to gpt-4o-mini)
```

Configuration state can be queried safely by clients via `GET /api/v1/ai/status`, which returns:

```json
{
  "success": true,
  "data": {
    "status": "operational",
    "provider": "openai",
    "model": "gpt-4o-mini",
    "isConfigured": true,
    "message": "AI Learning Assistant is online and operational."
  }
}
```

---

## 2. Elimination of Fabricated Responses & Error Taxonomy

Prior implementations fell back to `generatePedagogicalFallback`—generating predefined template strings when API keys were missing, malformed, or when the provider experienced errors. This simulated feature completion while hiding real outages.

### Truth-in-Reporting Principles

1. **Zero Mock Fallbacks**: When OpenAI credentials are unconfigured or when the provider fails, the system **never** fabricates a simulated response. It returns an honest, actionable HTTP error.
2. **Standardized Error Taxonomy**:

| Error Condition | HTTP Status | Error Code | Client UI Experience |
3. **Provider Unconfigured** | `503 Service Unavailable` | `AI_PROVIDER_UNCONFIGURED` | Displays an informative standby banner: *"AI Learning Assistant is currently in standby mode because provider credentials are not configured on the server."*
| **Provider Auth Failure** | `502 Bad Gateway` | `AI_AUTH_FAILED` | Informs user of server credential mismatch and provides a retry button.
| **Rate Limit / Quota Exceeded** | `429 Too Many Requests` | `AI_RATE_LIMIT_EXCEEDED` | Displays: *"AI provider rate limit or quota exceeded. Please wait a moment and try again."* with a retry action.
| **Provider Outage** | `502 Bad Gateway` | `AI_PROVIDER_OUTAGE` | Informs user of upstream provider disruption.
| **Request Timeout** | `504 Gateway Timeout` | `AI_REQUEST_TIMEOUT` | Dispatched if OpenAI takes longer than 15 seconds; prompts user to retry.
| **Malformed Output** | `502 Bad Gateway` | `AI_MALFORMED_OUTPUT` | Dispatched if structured outputs (explanations, summaries, quizzes) fail Zod validation.

---

## 3. Grounding & Verified Source Citations

When learners interact with the AI assistant, their questions can be anchored in verified course materials:

### Curriculum Structure Extraction

1. **Course Grounding**:
   - The server queries `prisma.course` ensuring active enrollment (`EnrollmentStatus.ACTIVE`).
   - Retrieves all published modules and lessons:
     ```ts
     const course = await prisma.course.findUnique({
       where: { id: courseId },
       include: {
         modules: {
           where: { publicationStatus: 'PUBLISHED' },
           include: {
             lessons: { where: { publicationStatus: 'PUBLISHED' } },
           },
         },
       },
     });
     ```
   - Extracts module titles and lesson outlines into `<curriculum_structure>` XML blocks.
   - Generates verified source references (`sources: Array<{ title: string; ref: string }>`).

2. **Lesson Grounding**:
   - Validates active enrollment in the parent course.
   - Injects the lesson's title and `contentRef` into delimited `<course_context>` tags.
   - Attaches precise lesson citations.

3. **General Knowledge Transparency**:
   - If a student asks a general question without `courseId` or `lessonId`, the response sets `isGroundedInCourseMaterial: false` and `sources: []`.
   - The UI displays an explicit disclaimer: *"This response is based on general vocational knowledge rather than specific verified course materials."*

---

## 4. Multi-Turn Conversation History & Persistence

### Conversation Loading & Follow-ups

When a user continues an existing conversation (`conversationId` provided in request):
1. Verifies conversation ownership (`conversation.userId === user.id`).
2. Loads the last 10 turns from `prisma.aIMessage` ordered chronologically.
3. Maps past turns into `{ role: 'user' | 'assistant', content }` and passes them to OpenAI before the user's latest prompt.
4. Allows learners to ask natural follow-up questions (e.g. *"Can you give me a template for that?"* or *"What did you mean in step 2?"*).
5. Persists both the user's prompt and the assistant's reply atomically in `prisma.aIMessage`.

### IDOR Protection Matrix

| Endpoint | Method | Permission Enforcement |
|:---|:---:|:---|
| `/api/v1/ai/conversations` | `GET` | Filtered strictly to `where: { userId: user.id }`. |
| `/api/v1/ai/conversations/:id` | `GET` | Validates `conv.userId === user.id` (or `ADMIN`). Rejects with `403 Forbidden` on mismatch. |
| `/api/v1/ai/conversations/:id` | `DELETE` | Validates `conv.userId === user.id` (or `ADMIN`). Rejects with `403 Forbidden` on mismatch. |
| `/api/v1/ai/chat` (append) | `POST` | Validates `conv.userId === user.id`. Rejects with `403 Forbidden` if another student's conversation is targeted. |

---

## 5. Academic Integrity Guardrails

Per requirement **FR-05.5**, the AI assistant must not solve active assessments or quizzes:

```ts
checkAcademicIntegrity(input: string): boolean {
  const prohibitedPatterns = [
    /give me (the )?answers? to (the )?(quiz|test|exam|assessment)/i,
    /what (is|are) the answers? to (question|q\d+)/i,
    /solve this (graded|active) (test|quiz|exam)/i,
    /cheat on (the )?(quiz|test|exam)/i,
    /tell me the answer for question \d+/i,
  ];
  return prohibitedPatterns.some((pattern) => pattern.test(input));
}
```

When triggered, the assistant politely and immediately declines to give direct answers, citing academic integrity principles and directing the learner to review study materials.

---

## 6. Assessment Isolation for Practice Quizzes

The AI practice quiz generator (`/api/v1/ai/generate-quiz`) produces formative self-study questions. To preserve examination integrity:
- Practice questions are explicitly tagged with `isPractice: true`.
- They are **never** persisted to official `Quiz`, `Question`, or `QuizAttempt` database tables.
- Official instructor assessments and grading pipelines remain completely isolated from AI-generated practice questions.

---

## 7. Automated Testing & Verification

The AI integration is guarded by a comprehensive regression suite in `backend/tests/ai.test.ts`:

1. **Status Endpoint Tests**: Verifies operational and unconfigured reporting.
2. **Academic Q&A & Multi-turn Chat Tests**: Verifies single turn and multi-turn message history persistence.
3. **Course & Lesson Context Authorization Tests**: Verifies 403 rejection for non-enrolled students and verified citation generation for enrolled students.
4. **Structured Output Validation Tests**: Verifies concept explanations and content summaries against Zod schemas.
5. **Formative Practice Quiz Tests**: Verifies practice question structure and asserts non-interaction with official `Quiz` tables.
6. **IDOR Defense Tests**: Verifies cross-student access rejection on list, view, and deletion.
7. **Failure Mode Tests**: Asserts 503 on unconfigured provider, 502 on auth failure, 429 on rate limit, 502 on outage, 504 on timeout, and 502 on malformed output.
8. **Conditional Live Smoke Test**: Runs live OpenAI API integration only when a genuine `sk-...` key is present in the environment (`describe.runIf(hasLiveKey)`).
