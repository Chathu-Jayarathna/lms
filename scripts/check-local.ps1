<#
.SYNOPSIS
    Verifies local Windows prerequisites, frontend, backend, database, storage, and Ollama AI health.
#>
$ErrorActionPreference = 'Continue'
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$BackendDir = Join-Path $RepoRoot 'backend'
$BackendEnvPath = Join-Path $BackendDir '.env'
$FrontendEnvPath = Join-Path $RepoRoot 'frontend\.env'
$UploadsDir = Join-Path $BackendDir 'uploads'
$DevDbDir = Join-Path $BackendDir 'dev-db'

$failures = 0

function Write-Check {
    param([string]$Label, [bool]$Ok, [string]$Detail)
    if ($Ok) {
        Write-Host ("[PASS] {0,-26} {1}" -f $Label, $Detail) -ForegroundColor Green
    } else {
        Write-Host ("[FAIL] {0,-26} {1}" -f $Label, $Detail) -ForegroundColor Red
        $script:failures++
    }
}

Write-Host '============================================================' -ForegroundColor Cyan
Write-Host '  TGL AI-Powered LMS - Local Environment Health Check' -ForegroundColor Cyan
Write-Host '============================================================' -ForegroundColor Cyan

# 1. Toolchain & Env Files
$nodeVer = try { (& node -v) } catch { $null }
$npmVer = try { (& npm -v) } catch { $null }
Write-Check -Label 'Node.js & npm' -Ok ($null -ne $nodeVer -and $null -ne $npmVer) -Detail "node=$nodeVer, npm=$npmVer"
Write-Check -Label 'Environment Files' -Ok ((Test-Path $BackendEnvPath) -and (Test-Path $FrontendEnvPath)) -Detail "backend/.env=$(Test-Path $BackendEnvPath), frontend/.env=$(Test-Path $FrontendEnvPath)"

# 2. Frontend Reachability (:5000 single-origin or :5173 Vite dev)
$frontendUrl = 'http://127.0.0.1:5000/'
$frontendOk = $false
$frontendDetail = 'Not reachable on :5000 or :5173'
try {
    $res5000 = Invoke-WebRequest -Uri $frontendUrl -UseBasicParsing -TimeoutSec 3 -ErrorAction Stop
    if ($res5000.StatusCode -eq 200 -and $res5000.Content -match '<div id="root"') {
        $frontendOk = $true
        $frontendDetail = 'http://127.0.0.1:5000/ serving built SPA (HTTP 200)'
    }
} catch {}
if (-not $frontendOk) {
    foreach ($devUrl in @('http://127.0.0.1:5173/', 'http://localhost:5173/')) {
        try {
            $res5173 = Invoke-WebRequest -Uri $devUrl -UseBasicParsing -TimeoutSec 2 -ErrorAction Stop
            if ($res5173.StatusCode -eq 200) {
                $frontendOk = $true
                $frontendDetail = "$devUrl serving Vite Dev UI (HTTP 200)"
                break
            }
        } catch {}
    }
}
Write-Check -Label 'Frontend UI' -Ok $frontendOk -Detail $frontendDetail

# 3. Backend API & Database Connection
$backendOk = $false
$dbOk = $false
$backendDetail = 'Unreachable at http://127.0.0.1:5000/api/v1/health'
$dbDetail = 'Disconnected'
try {
    $health = Invoke-RestMethod -Uri 'http://127.0.0.1:5000/api/v1/health' -TimeoutSec 3 -ErrorAction Stop
    if ($health.success) {
        $backendOk = $true
        $backendDetail = "status=$($health.data.status), env=$($health.data.environment), uptime=$([math]::Round($health.data.uptime))s"
        if ($health.data.database.connected) {
            $dbOk = $true
            $dbEngine = if (Test-Path $DevDbDir) { 'PostgreSQL / PGlite (backend/dev-db)' } else { 'PostgreSQL' }
            $dbDetail = "$dbEngine connected ($($health.data.database.latencyMs)ms latency)"
        }
    }
} catch {}
Write-Check -Label 'Backend REST API' -Ok $backendOk -Detail $backendDetail
Write-Check -Label 'Database Connection' -Ok $dbOk -Detail $dbDetail

# 4. File Storage Writability Check
$storageOk = $false
$storageDetail = "Missing directory $UploadsDir"
if (Test-Path $UploadsDir) {
    $probeFile = Join-Path $UploadsDir ".check-local-probe.tmp"
    try {
        Set-Content -Path $probeFile -Value 'ok' -ErrorAction Stop
        Remove-Item -Path $probeFile -Force -ErrorAction Stop
        $fileCount = (Get-ChildItem -Recurse $UploadsDir -File -ErrorAction SilentlyContinue | Measure-Object).Count
        $storageOk = $true
        $storageDetail = "$UploadsDir writable ($fileCount persisted files)"
    } catch {
        $storageDetail = "Directory exists but write probe failed: $($_.Exception.Message)"
    }
}
Write-Check -Label 'Local File Storage' -Ok $storageOk -Detail $storageDetail

# 5. Ollama & Backend AI Status
$ollamaCmd = Get-Command ollama -ErrorAction SilentlyContinue
$ollamaVer = if ($ollamaCmd) { 'installed' } else { 'missing' }
$ollamaOk = $false
$ollamaDetail = "Ollama unreachable at http://127.0.0.1:11434 ($ollamaVer)"
try {
    $tags = Invoke-RestMethod -Uri 'http://127.0.0.1:11434/api/tags' -TimeoutSec 3 -ErrorAction Stop
    $models = @($tags.models | ForEach-Object { $_.name })
    $ollamaOk = $models.Count -gt 0
    $ollamaDetail = "Online ($ollamaVer) models=[$($models -join ', ')]"
} catch {}
Write-Check -Label 'Ollama Daemon & Models' -Ok $ollamaOk -Detail $ollamaDetail

$backendAiOk = $false
$backendAiDetail = 'Backend /api/v1/ai/status unreachable'
if ($backendOk) {
    try {
        $ai = Invoke-RestMethod -Uri 'http://127.0.0.1:5000/api/v1/ai/status' -TimeoutSec 3 -ErrorAction Stop
        $backendAiOk = [bool]$ai.data.isConfigured
        $backendAiDetail = "provider=$($ai.data.provider), model=$($ai.data.model), status=$($ai.data.status)"
    } catch {}
}
Write-Check -Label 'LMS AI Integration' -Ok $backendAiOk -Detail $backendAiDetail

Write-Host '------------------------------------------------------------' -ForegroundColor Cyan
if ($failures -eq 0) {
    Write-Host 'ALL LOCAL CHECKS PASSED - TGL LMS IS READY.' -ForegroundColor Green
    exit 0
} else {
    Write-Host "$failures CHECK(S) FAILED. Run .\scripts\start-local.ps1 or inspect logs in .runtime\." -ForegroundColor Red
    exit 1
}
