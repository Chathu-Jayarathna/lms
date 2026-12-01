<#
.SYNOPSIS
    Starts the TGL AI-Powered LMS locally on Windows (16 GB RAM, Zero-Cost Ollama + Persistent PGlite).
.DESCRIPTION
    1. Starts Ollama bound strictly to 127.0.0.1:11434 if not already running.
    2. Optionally rebuilds backend & frontend bundles (-Build).
    3. Starts the compiled Express backend (which also serves frontend/dist on http://127.0.0.1:5000).
    4. Waits for /api/v1/health HTTP 200 and records process IDs in .runtime/lms.pids.json.
#>
param(
    [switch]$Build,
    [switch]$LocalOnly = $true,
    [switch]$Foreground
)

$ErrorActionPreference = 'Stop'
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$BackendDir = Join-Path $RepoRoot 'backend'
$FrontendDistIndex = Join-Path $RepoRoot 'frontend\dist\index.html'
$BackendDistServer = Join-Path $BackendDir 'dist\server.js'
$RuntimeDir = Join-Path $RepoRoot '.runtime'
$PidFile = Join-Path $RuntimeDir 'lms.pids.json'
$LogOut = Join-Path $RuntimeDir 'lms-server.out.log'
$LogErr = Join-Path $RuntimeDir 'lms-server.err.log'

New-Item -ItemType Directory -Force -Path $RuntimeDir | Out-Null
New-Item -ItemType Directory -Force -Path (Join-Path $BackendDir 'uploads') | Out-Null

Write-Host '============================================================' -ForegroundColor Cyan
Write-Host '  TGL AI-Powered LMS - Windows Zero-Cost Startup' -ForegroundColor Cyan
Write-Host '============================================================' -ForegroundColor Cyan

# 1. Start Ollama bound strictly to loopback 127.0.0.1:11434
$ollamaRunning = $false
try {
    $null = Invoke-RestMethod -Uri 'http://127.0.0.1:11434/api/tags' -TimeoutSec 2 -ErrorAction Stop
    $ollamaRunning = $true
    Write-Host '[1/3] Ollama daemon already running on http://127.0.0.1:11434' -ForegroundColor Green
} catch {
    Write-Host '[1/3] Starting Ollama daemon on http://127.0.0.1:11434...' -ForegroundColor Yellow
}

$ollamaPid = $null
if (-not $ollamaRunning) {
    $ollamaCmd = Get-Command ollama -ErrorAction SilentlyContinue
    if (-not $ollamaCmd) {
        Write-Warning 'Ollama executable not found in PATH. Install from https://ollama.com/download/windows'
    } else {
        $env:OLLAMA_HOST = '127.0.0.1:11434'
        $ollamaProc = Start-Process -FilePath $ollamaCmd.Source -ArgumentList 'serve' -WindowStyle Hidden -PassThru
        $ollamaPid = $ollamaProc.Id
        $deadline = (Get-Date).AddSeconds(15)
        while ((Get-Date) -lt $deadline) {
            Start-Sleep -Milliseconds 500
            try {
                $null = Invoke-RestMethod -Uri 'http://127.0.0.1:11434/api/tags' -TimeoutSec 2 -ErrorAction Stop
                $ollamaRunning = $true
                break
            } catch {}
        }
        if ($ollamaRunning) {
            Write-Host "      Ollama ready (PID $ollamaPid, loopback-only)." -ForegroundColor Green
        } else {
            Write-Warning 'Ollama started but did not respond to /api/tags within 15s (continuing LMS boot).'
        }
    }
}

# 2. Build production bundles if missing or -Build specified
if ($Build -or (-not (Test-Path $FrontendDistIndex)) -or (-not (Test-Path $BackendDistServer))) {
    Write-Host '[2/3] Building backend TypeScript and frontend Vite bundles...' -ForegroundColor Yellow
    Push-Location $RepoRoot
    try {
        npm run build
        if ($LASTEXITCODE -ne 0) {
            throw "Build failed with exit code $LASTEXITCODE"
        }
    } finally {
        Pop-Location
    }
    Write-Host '      Build completed cleanly.' -ForegroundColor Green
} else {
    Write-Host '[2/3] Existing production bundles verified (use -Build to rebuild).' -ForegroundColor Green
}

# 3. Check if LMS is already listening on port 5000
$existingHealth = $false
try {
    $h = Invoke-RestMethod -Uri 'http://127.0.0.1:5000/api/v1/health' -TimeoutSec 2 -ErrorAction Stop
    if ($h.success) {
        $existingHealth = $true
        Write-Host '[3/3] TGL LMS is already running on http://127.0.0.1:5000' -ForegroundColor Green
        exit 0
    }
} catch {}

# 4. Launch single-origin Express server (serves frontend/dist + /api/v1 + auto-starts persistent PGlite)
$nodeCmd = (Get-Command node -ErrorAction Stop).Source
$bindHost = if ($LocalOnly) { '127.0.0.1' } else { '0.0.0.0' }

$env:HOST = $bindHost
$env:PORT = '5000'
$env:SERVE_FRONTEND = 'true'
$env:UPLOAD_DIR = (Join-Path $BackendDir 'uploads')
if (-not $env:AI_PROVIDER) { $env:AI_PROVIDER = 'ollama' }
if (-not $env:OLLAMA_BASE_URL) { $env:OLLAMA_BASE_URL = 'http://127.0.0.1:11434' }
if (-not $env:OLLAMA_MODEL) { $env:OLLAMA_MODEL = 'qwen2.5:7b' }

Write-Host "[3/3] Starting TGL LMS server on http://${bindHost}:5000..." -ForegroundColor Yellow

if ($Foreground) {
    Push-Location $BackendDir
    try {
        & $nodeCmd $BackendDistServer
    } finally {
        Pop-Location
    }
    exit 0
}

$lmsProc = Start-Process -FilePath $nodeCmd `
    -ArgumentList "`"$BackendDistServer`"" `
    -WorkingDirectory $BackendDir `
    -RedirectStandardOutput $LogOut `
    -RedirectStandardError $LogErr `
    -WindowStyle Hidden `
    -PassThru

$pidState = @{
    lmsPid    = $lmsProc.Id
    ollamaPid = $ollamaPid
    bindHost  = $bindHost
    port      = 5000
    startedAt = (Get-Date).ToString('o')
}
$pidState | ConvertTo-Json | Set-Content -Path $PidFile -Encoding UTF8

# Wait for /api/v1/health
$ready = $false
$waitUntil = (Get-Date).AddSeconds(30)
while ((Get-Date) -lt $waitUntil) {
    if ($lmsProc.HasExited) {
        $errTail = if (Test-Path $LogErr) { Get-Content $LogErr -Tail 20 | Out-String } else { '' }
        throw "LMS server exited prematurely (code $($lmsProc.ExitCode)).`n$errTail"
    }
    Start-Sleep -Milliseconds 600
    try {
        $res = Invoke-RestMethod -Uri 'http://127.0.0.1:5000/api/v1/health' -TimeoutSec 2 -ErrorAction Stop
        if ($res.success -and $res.data.database.connected) {
            $ready = $true
            break
        }
    } catch {}
}

if (-not $ready) {
    throw "TGL LMS did not pass health check within 30s. Check logs: $LogOut and $LogErr"
}

Write-Host ''
Write-Host 'TGL LMS STARTED SUCCESSFULLY' -ForegroundColor Green
Write-Host "  Web App & API : http://127.0.0.1:5000" -ForegroundColor White
Write-Host "  Health Probe  : http://127.0.0.1:5000/api/v1/health" -ForegroundColor White
Write-Host "  AI Status     : http://127.0.0.1:5000/api/v1/ai/status" -ForegroundColor White
Write-Host "  Server PID    : $($lmsProc.Id)" -ForegroundColor Gray
Write-Host "  Logs          : $LogOut" -ForegroundColor Gray
