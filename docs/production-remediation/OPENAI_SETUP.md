# OpenAI API Configuration & Operational Guide

**System:** Thakral Global Learning (TGL) LMS — Academic AI Tutor  
**Provider:** Official OpenAI API (`openai` SDK v4)  
**Configured Model:** `gpt-4o-mini` (or configurable via `OPENAI_MODEL`)  
**Official Reference:** [https://platform.openai.com/api-keys](https://platform.openai.com/api-keys)  

---

## 1. Overview

The TGL LMS Academic AI Tutor uses a direct, genuine server-side integration with the official OpenAI API using the Node.js `openai` SDK. The integration provides multi-turn academic Q&A, structured concept breakdowns with workplace examples, course reading summarization, and formative practice question generation.

When an API key is not configured or is left as a placeholder, the LMS operates in **Standby Mode** (`503 AI_PROVIDER_UNCONFIGURED`), communicating clearly to users that provider credentials need to be set rather than producing fabricated or fake responses.

---

## 2. Where the Environment Configuration Belongs

The OpenAI API key is a server-side secret and **must never be added to frontend code, browser storage, or committed to Git**.

- **Local Development Environment File:**  
  `backend/.env`  
  *(Target Path: `d:\Final LMS\backend\.env`)*
- **Reference Template:**  
  `backend/.env.example`

### Required Environment Variables

Add or update the following variables inside `backend/.env`:

```bash
# OpenAI API Secret Key (Server-side ONLY - starts with sk-...)
OPENAI_API_KEY=your_openai_api_key_here

# OpenAI Model Identifier (default: gpt-4o-mini)
OPENAI_MODEL=gpt-4o-mini
```

> [!IMPORTANT]
> **API Key vs. ChatGPT Subscription:**  
> A personal ChatGPT Plus/Team subscription does **not** include OpenAI API credits. The OpenAI API operates on a separate developer platform with metered usage. You must have an active billing method or prepaid credits on the OpenAI developer platform for requests to succeed.

---

## 3. Step-by-Step Instructions to Obtain & Configure an API Key

### Step 3.1: Obtain Your Key from the OpenAI Platform
1. Navigate to the official OpenAI developer portal: [https://platform.openai.com/](https://platform.openai.com/).
2. Sign in or create a developer account.
3. Open the **API Keys** management dashboard: [https://platform.openai.com/api-keys](https://platform.openai.com/api-keys).
4. Click **Create new secret key**:
   - **Name:** e.g., `tgl-lms-academic-tutor`
   - **Permissions:** Default permissions (Model capabilities: Chat completions write/read).
5. Copy the generated key immediately (it begins with `sk-` or `sk-proj-`). Store it securely in a password manager.

### Step 3.2: Verify Account Credits and Billing
1. Navigate to **Billing & Usage**: [https://platform.openai.com/account/billing/overview](https://platform.openai.com/account/billing/overview).
2. Ensure you have purchased prepaid credits or added a valid credit card.
3. Under **Limits**, configure a monthly usage ceiling (e.g., $10–$50) to prevent unexpected overages.

### Step 3.3: Set the Secret in `backend/.env`
Open `backend/.env` in your text editor and update `OPENAI_API_KEY`:

```bash
OPENAI_API_KEY=sk-proj-abc123yourActualKeyHere
OPENAI_MODEL=gpt-4o-mini
```

Save the file.

---

## 4. Restarting the Application After Configuration

Because the development backend runs with hot reloading via `tsx watch`, editing `backend/.env` automatically reloads the environment. However, to guarantee a fresh server process restart:

```powershell
# From the project root:
npm run dev
```

Or to run just the backend server:
```powershell
npm run dev:backend
```

---

## 5. How to Verify That the Provider Is Initialized

### Method A: Query the Health & AI Status Endpoint
You can check the provider status via HTTP GET without needing to log in:

```bash
curl http://localhost:5000/api/v1/ai/status
```

**Expected Response when configured:**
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

If the key is missing or is still a placeholder, it returns:
```json
{
  "success": true,
  "data": {
    "status": "standby",
    "isConfigured": false,
    "message": "AI provider credentials (OPENAI_API_KEY) are not configured. The service is currently in unconfigured standby mode."
  }
}
```

### Method B: Run the Dedicated OpenAI Provider Smoke Test
The codebase includes an opt-in CLI smoke test script that verifies real network connectivity and completions with the OpenAI API:

```powershell
npm run test:ai:smoke
```

- When configured with a valid key, this script executes an actual chat completion with OpenAI and prints the latency and response.
- When unconfigured or invalid, it prints a clear diagnostic notice without crashing.

---

## 6. How to Test a Real AI Request in the Web Interface

1. Start the development environment: `npm run dev`.
2. Open your browser and navigate to: [http://localhost:5173/login](http://localhost:5173/login).
3. Sign in using valid student credentials:
   - **Email:** `student@tgl.local`
   - **Password:** `Password123!`
4. Click **AI Learning Assistant** in the left navigation sidebar (or navigate directly to [`/student/ai`](http://localhost:5173/student/ai)).
5. In the message input, type an academic question, for example:
   > *"What is the 5 Whys framework and how does it help in root cause analysis?"*
6. Click **Send** (or press Enter).
7. The real OpenAI API response will appear in the chat stream, and the turn will be persisted in your conversation history.

---

## 7. Key Rotation and Replacement

To rotate or replace an API key:
1. Generate a new secret key at [https://platform.openai.com/api-keys](https://platform.openai.com/api-keys).
2. Update `OPENAI_API_KEY` in `backend/.env`.
3. Restart the backend process (or call `aiService.resetClient()`).
4. Run `npm run test:ai:smoke` to verify that the new key functions.
5. In the OpenAI Platform dashboard, delete/revoke the retired key.

---

## 8. Production Deployment Secrets Configuration

When deploying TGL LMS to staging or production, inject `OPENAI_API_KEY` using the platform's secret manager:

### Docker Compose
In your production `docker-compose.yml`, pass the host environment variable:
```yaml
services:
  backend:
    environment:
      - OPENAI_API_KEY=${OPENAI_API_KEY}
      - OPENAI_MODEL=${OPENAI_MODEL:-gpt-4o-mini}
```

### AWS ECS / Fargate
Store the key in **AWS Systems Manager Parameter Store** or **AWS Secrets Manager** as `arn:aws:ssm:...:parameter/tgl/OPENAI_API_KEY`, and map it into the task definition `secrets` block.

### Google Cloud Run
Store the key in **Google Cloud Secret Manager**:
```bash
gcloud secrets create OPENAI_API_KEY --data-file=-
gcloud run services update tgl-backend --set-secrets="OPENAI_API_KEY=OPENAI_API_KEY:latest"
```

### Kubernetes (K8s)
Create a Kubernetes secret:
```bash
kubectl create secret generic tgl-ai-secrets --from-literal=OPENAI_API_KEY=sk-proj-...
```
And reference it in your deployment container `env`:
```yaml
- name: OPENAI_API_KEY
  valueFrom:
    secretKeyRef:
      name: tgl-ai-secrets
      key: OPENAI_API_KEY
```

---

## 9. Troubleshooting & Diagnostics

| Status Code | Error Code | Common Cause | Resolution |
| :--- | :--- | :--- | :--- |
| **401 Unauthorized** | `AI_AUTH_FAILED` | The configured key is invalid, expired, or deleted on the OpenAI dashboard. | Verify the key at [platform.openai.com/api-keys](https://platform.openai.com/api-keys) and update `backend/.env`. |
| **429 Too Many Requests** | `AI_RATE_LIMIT_EXCEEDED` | Account credit balance is \$0.00, or organizational usage rate limit reached. | Add prepaid credits or update billing at [platform.openai.com/settings/organization/billing/](https://platform.openai.com/settings/organization/billing/). |
| **422 Unprocessable** | `VALIDATION_ERROR` | Empty prompt string, prompt exceeds 4,000 characters, or invalid UUID. | Ensure `message` contains 1–4,000 characters. `courseId: ""` is now accepted as optional. |
| **503 Service Unavailable** | `AI_PROVIDER_UNCONFIGURED` | `OPENAI_API_KEY` is empty or matches placeholder string. | Provide a genuine secret key in `backend/.env` and restart the backend. |
| **504 Gateway Timeout** | `AI_REQUEST_TIMEOUT` | Provider latency exceeded 25 seconds. | Retry the prompt. Verify network routing and outbound firewall rules. |
| **502 Bad Gateway** | `AI_NETWORK_ERROR` / `AI_PROVIDER_OUTAGE` | OpenAI API service outage or outbound network connection blocked. | Check OpenAI status at [status.openai.com](https://status.openai.com). |

