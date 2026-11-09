# Ollama & Qwen Local AI Setup Guide for Windows

**Document ID:** `OLLAMA_WINDOWS_SETUP.md`  
**Target Environment:** Windows 10 / 11 (x64)  
**System Hardware Profile:** 16 GB Total RAM, ~5 GB Free Physical RAM, Zero-Budget Constraint  
**Target Models:**  
- **Primary:** `qwen2.5:7b` (High-fidelity reasoning, employability scenarios)
- **Low-Memory Alternative:** `qwen2.5:3b` (Ultra-fast, low memory footprint, recommended for 16GB multi-tasking)  
**Official Reference:** [https://ollama.com/download/windows](https://ollama.com/download/windows)  

---

## 1. System Memory Analysis & Model Sizing

### 1.1. Host Memory Verification
* **Measured Total RAM:** ~15.74 GB
* **Measured Free RAM:** ~5.04 GB (before local model load)
* **Budget:** \$0.00 (Free, open-source local inference)

### 1.2. Model Sizing Matrix for 16 GB Systems

| Model | Disk Footprint | Working RAM (Quantized Q4_K_M) | Recommended System Context | Performance on 16GB RAM |
| :--- | :--- | :--- | :--- | :--- |
| **`qwen2.5:7b`** | ~4.7 GB | ~5.5 GB – 7.5 GB | Dedicated AI execution, deep reasoning, structured JSON output | **Viable, but near capacity.** If other apps (browsers, IDE, LMS dev server) use >10 GB RAM, inference may page to disk and slow down. |
| **`qwen2.5:3b`** | ~1.9 GB | ~2.5 GB – 3.8 GB | Concurrent multi-tasking (LMS dev servers, database, browser open) | **Optimal & Fast.** Comfortably resides within free memory with zero disk paging, generating 25–45 tokens/sec on modern CPUs. |

> [!TIP]
> **Recommendation:**  
> First try `qwen2.5:7b`. If inference is sluggish or system memory pressure causes stuttering while running the LMS servers, seamlessly switch to `qwen2.5:3b`. Both models belong to Alibaba Cloud's state-of-the-art open-source Qwen2.5 family and excel at instructional following and structured JSON schema generation.

---

## 2. Official Windows Installation

Ollama runs natively on Windows 10 and 11 as a background service and system tray application.

### Method A: Automated via Windows Package Manager (winget)
Open **PowerShell** (as Administrator or standard user) and run:

```powershell
winget install Ollama.Ollama --accept-source-agreements --accept-package-agreements
```

### Method B: Direct Official Web Download
1. Navigate to the official download portal:  
   👉 [https://ollama.com/download/windows](https://ollama.com/download/windows)
2. Click **Download for Windows** to download `OllamaSetup.exe`.
3. Run `OllamaSetup.exe` and follow the standard on-screen installation wizard.
4. Once installed, Ollama will automatically launch and minimize to the Windows System Tray (an icon with an alpaca/llama).

---

## 3. Verifying the Ollama Service

When installed and running, Ollama hosts an HTTP REST server listening on localhost port `11434`.

### Step 3.1: Check Service Listener via PowerShell
```powershell
Get-NetTCPConnection -LocalPort 11434 -ErrorAction SilentlyContinue | Select-Object LocalAddress, LocalPort, State
```
*Expected output: `State: Listen` on `127.0.0.1:11434`.*

### Step 3.2: Query the Health Endpoint
In PowerShell or browser, query the root endpoint:
```powershell
Invoke-RestMethod -Uri "http://127.0.0.1:11434"
```
*Expected response: `"Ollama is running"`.*

### Step 3.3: Starting Ollama Manually if Not Running
If port 11434 is not listening:
1. Search **Ollama** in the Windows Start menu and launch it.
2. Or start it from PowerShell:
   ```powershell
   ollama serve
   ```

---

## 4. Downloading the Qwen2.5 Models

Once the Ollama daemon is running, pull the desired model.

### 4.1. Pull Preferred Model (`qwen2.5:7b`)
In your terminal, execute:
```powershell
ollama pull qwen2.5:7b
```
*Ollama downloads the 4.7 GB model layers directly from the official Ollama registry with an interactive progress bar.*

### 4.2. Pull Lightweight Alternative (`qwen2.5:3b`)
If you want a lightning-fast model or need to conserve RAM:
```powershell
ollama pull qwen2.5:3b
```
*Ollama downloads the 1.9 GB model layers in under 2 minutes on standard broadband.*

### 4.3. List Installed Models
```powershell
ollama list
```
*Expected output displays `qwen2.5:7b` and/or `qwen2.5:3b` with size and last modified date.*

---

## 5. Testing the Model Locally

### 5.1. Interactive Terminal Test (CLI)
You can converse with the model directly from PowerShell:
```powershell
ollama run qwen2.5:7b "Explain the importance of active listening in team conflict resolution."
```
*Type `/bye` to exit the interactive prompt.*

### 5.2. API Test via PowerShell (REST Endpoint)
Test the exact endpoint that the TGL LMS backend communicates with:

```powershell
$body = @{
    model = "qwen2.5:7b"
    messages = @(
        @{
            role = "user"
            content = "Explain emotional intelligence in workplace communication in 2 sentences."
        }
    )
    stream = $false
} | ConvertTo-Json -Depth 5

$response = Invoke-RestMethod -Method Post -Uri "http://127.0.0.1:11434/api/chat" -ContentType "application/json" -Body $body
$response.message.content
```

*Expected output: A coherent, educational 2-sentence explanation generated entirely offline without calling OpenAI or external cloud APIs.*

---

## 6. Memory & Performance Tuning for 16 GB Systems

1. **Keep-Alive Management:**
   By default, Ollama retains models in RAM for 5 minutes after a request. To conserve memory when idle:
   ```env
   OLLAMA_KEEP_ALIVE=5m
   ```
2. **Context Window Configuration:**
   For local inference, a context window of 4,096 tokens (`num_ctx: 4096`) provides ample headroom for course grounding and multi-turn student dialogue while capping RAM consumption.
3. **Switching Between 7B and 3B:**
   To switch models in the LMS, simply update `OLLAMA_MODEL` in `backend/.env`:
   ```env
   # In backend/.env
   OLLAMA_MODEL=qwen2.5:3b
   ```
   No database migration or code change is required.

---

## 7. Troubleshooting

| Issue | Root Cause | Solution |
| :--- | :--- | :--- |
| **`ollama : The term 'ollama' is not recognized`** | Path not yet refreshed in the current terminal session. | Close and re-open PowerShell, or add `$env:LOCALAPPDATA\Programs\Ollama` to your user PATH. |
| **`Connection refused: http://127.0.0.1:11434`** | Ollama background daemon is closed. | Launch Ollama from the Windows Start menu or run `ollama serve` in a terminal. |
| **Model response is very slow (<5 tokens/sec)** | System RAM is exhausted and paging to hard drive. | Switch to `qwen2.5:3b` via `ollama pull qwen2.5:3b` and set `OLLAMA_MODEL=qwen2.5:3b`. |
| **`model 'qwen2.5:7b' not found`** | The model has not been downloaded yet. | Run `ollama pull qwen2.5:7b` while connected to the internet. |
| **CORS error if frontend queries Ollama directly** | Ollama restricts origins by default. | The LMS architecture routes all requests through the Express backend proxy (`/api/v1/ai/*`), avoiding browser CORS restrictions. |
