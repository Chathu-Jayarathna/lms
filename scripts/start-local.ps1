<#
.SYNOPSIS
    Starts the existing TGL AI-Powered LMS locally on Windows (100% Free Local Operation).
.DESCRIPTION
    Beginner-friendly single-command launcher for Windows:
      1. Verifies Node.js, npm, and Ollama installation.
      2. Ensures backend/.env and frontend/.env exist without overwriting existing files.
      3. Installs workspace packages using npm ci ONLY if node_modules is missing.
      4. Starts local Ollama on 127.0.0.1:11434 and checks that the configured Qwen model is pulled.
      5. Checks ports (5000, 5432, and 5173 in -Dev mode) for conflicts.
      6. Starts TGL LMS (compiled single-origin mode on :5000 by default, or Vite + backend hot-reload with -Dev).
      7. Waits for database, backend, frontend, and AI health before reporting URLs.
#>
param(
    [switch]$Build,
    [switch]$Dev,
    [switch]$AllowRemote,
    [switch]$Foreground
)

$ErrorActionPreference = 'Stop'
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$BackendDir = Join-Path $RepoRoot 'backend'
$FrontendDir = Join-Path $RepoRoot 'frontend'
$BackendEnvPath = Join-Path $BackendDir '.env'
$BackendEnvExamplePath = Join-Path $BackendDir '.env.example'
$FrontendEnvPath = Join-Path $FrontendDir '.env'
$FrontendEnvExamplePath = Join-Path $FrontendDir '.env.example'
$FrontendDistIndex = Join-Path $FrontendDir 'dist\index.html'
$BackendDistServer = Join-Path $BackendDir 'dist\server.js'
$RuntimeDir = Join-Path $RepoRoot '.runtime'
$PidFile = Join-Path $RuntimeDir 'lms.pids.json'
$LogOut = Join-Path $RuntimeDir 'lms-server.out.log'
$LogErr = Join-Path $RuntimeDir 'lms-server.err.log'
$ViteOut = Join-Path $RuntimeDir 'lms-vite.out.log'
$ViteErr = Join-Path $RuntimeDir 'lms-vite.err.log'

function New-RandomHexSecret {
    param([int]$ByteCount = 32)
    $bytes = New-Object byte[] $ByteCount
    [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
    return ([System.BitConverter]::ToString($bytes) -replace '-', '').ToLowerInvariant()
}

function Read-EnvValue {
    param([string]$FilePath, [string]$Key, [string]$DefaultValue = '')
    if (-not (Test-Path $FilePath)) { return $DefaultValue }
    foreach ($line in Get-Content $FilePath) {
        if ($line -match "^\s*$([regex]::Escape($Key))=(.*)$") {
            return $matches[1].Trim().Trim('"').Trim("'")
        }
    }
    return $DefaultValue
}

Write-Host '============================================================' -ForegroundColor Cyan
Write-Host '  TGL AI-Powered LMS - Windows Local Startup' -ForegroundColor Cyan
Write-Host '============================================================' -ForegroundColor Cyan

# 1. Verify required software
$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
$npmCmd = Get-Command npm -ErrorAction SilentlyContinue
if (-not $nodeCmd -or -not $npmCmd) {
    throw 'Node.js LTS and npm are required. Install from https://nodejs.org/ and reopen PowerShell.'
}
Write-Host "[1/6] Software verified: Node $(& $nodeCmd.Source -v), npm $(& $npmCmd.Source -v)" -ForegroundColor Green

# 2. Verify environment files without overwriting existing files
New-Item -ItemType Directory -Force -Path $RuntimeDir | Out-Null
New-Item -ItemType Directory -Force -Path (Join-Path $BackendDir 'uploads') | Out-Null

if (-not (Test-Path $BackendEnvPath)) {
    if (-not (Test-Path $BackendEnvExamplePath)) {
        throw "Missing both $BackendEnvPath and $BackendEnvExamplePath."
    }
    $template = Get-Content $BackendEnvExamplePath -Raw
    $template = $template.Replace('replace_with_a_secure_random_jwt_secret_min_32_chars', (New-RandomHexSecret 32))
    $template = $template.Replace('replace_with_a_secure_random_webhook_secret_min_32_chars', (New-RandomHexSecret 32))
    Set-Content -Path $BackendEnvPath -Value $template -Encoding UTF8
    Write-Host '      Created backend/.env from backend/.env.example with fresh random secrets.' -ForegroundColor Yellow
}
if (-not (Test-Path $FrontendEnvPath) -and (Test-Path $FrontendEnvExamplePath)) {
    Copy-Item -Path $FrontendEnvExamplePath -Destination $FrontendEnvPath
    Write-Host '      Created frontend/.env from frontend/.env.example.' -ForegroundColor Yellow
}
Write-Host '[2/6] Environment files verified (existing files preserved).' -ForegroundColor Green

# 3. Verify dependencies using existing package-lock.json
$nodeModulesDir = Join-Path $RepoRoot 'node_modules'
if (-not (Test-Path $nodeModulesDir)) {
    Write-Host '[3/6] Installing workspace packages from package-lock.json (npm ci)...' -ForegroundColor Yellow
    Push-Location $RepoRoot
    try {
        & $npmCmd.Source ci
        if ($LASTEXITCODE -ne 0) { throw "npm ci failed with exit code $LASTEXITCODE" }
    } finally {
        Pop-Location
    }
} else {
    Write-Host '[3/6] Workspace node_modules already present.' -ForegroundColor Green
}

# 4. Ensure Ollama daemon & configured Qwen model are ready
$ollamaBaseUrl = Read-EnvValue -FilePath $BackendEnvPath -Key 'OLLAMA_BASE_URL' -DefaultValue 'http://127.0.0.1:11434'
$ollamaModel = Read-EnvValue -FilePath $BackendEnvPath -Key 'OLLAMA_MODEL' -DefaultValue 'qwen2.5:7b'
$aiProvider = Read-EnvValue -FilePath $BackendEnvPath -Key 'AI_PROVIDER' -DefaultValue 'ollama'
$ollamaPid = $null
$ollamaStartedByScript = $false
$ollamaTags = $null

if ($aiProvider -eq 'ollama') {
    try {
        $ollamaTags = Invoke-RestMethod -Uri "$ollamaBaseUrl/api/tags" -TimeoutSec 2 -ErrorAction Stop
        Write-Host "[4/6] Ollama daemon already running at $ollamaBaseUrl" -ForegroundColor Green
    } catch {
        $ollamaCmd = Get-Command ollama -ErrorAction SilentlyContinue
        if (-not $ollamaCmd) {
            Write-Warning 'Ollama executable not found. Download free from https://ollama.com/download/windows (AI features will show unavailable until installed).'
        } else {
            Write-Host "[4/6] Starting local Ollama daemon on $ollamaBaseUrl..." -ForegroundColor Yellow
            $env:OLLAMA_HOST = '127.0.0.1:11434'
            $ollamaProc = Start-Process -FilePath $ollamaCmd.Source -ArgumentList 'serve' -WindowStyle Hidden -PassThru
            $ollamaPid = $ollamaProc.Id
            $ollamaStartedByScript = $true
            $waitAi = (Get-Date).AddSeconds(15)
            while ((Get-Date) -lt $waitAi) {
                Start-Sleep -Milliseconds 500
                try {
                    $ollamaTags = Invoke-RestMethod -Uri "$ollamaBaseUrl/api/tags" -TimeoutSec 2 -ErrorAction Stop
                    break
                } catch {}
            }
        }
    }

    if ($ollamaTags -and $ollamaTags.models) {
        $installedNames = @($ollamaTags.models | ForEach-Object { $_.name })
        if ($installedNames -contains $ollamaModel) {
            Write-Host "      Verified local AI model installed: $ollamaModel" -ForegroundColor Green
        } else {
            Write-Warning "Configured model '$ollamaModel' was not found in Ollama. Run: ollama pull $ollamaModel (Installed: $($installedNames -join ', '))"
        }
    }
} else {
    Write-Host "[4/6] AI_PROVIDER configured as '$aiProvider' (skipping local Ollama boot)." -ForegroundColor Gray
}

# 5. Port & running instance conflict checks
$existingHealth = $null
try {
    $existingHealth = Invoke-RestMethod -Uri 'http://127.0.0.1:5000/api/v1/health' -TimeoutSec 2 -ErrorAction Stop
} catch {}

if ($existingHealth -and $existingHealth.success -and $existingHealth.data.service -eq 'tgl-lms-backend') {
    Write-Host '[5/6] Existing TGL LMS instance already running on http://127.0.0.1:5000.' -ForegroundColor Green
    if ($Dev) {
        $viteAlive = $false
        try {
            $r = Invoke-WebRequest -Uri 'http://localhost:5173/' -UseBasicParsing -TimeoutSec 2 -ErrorAction Stop
            if ($r.StatusCode -eq 200) { $viteAlive = $true }
        } catch {}
        if ($viteAlive) {
            Write-Host '      Vite Dev UI already active at http://localhost:5173' -ForegroundColor Green
            exit 0
        }
        Write-Warning 'Backend is already running on :5000. Run scripts\stop-local.ps1 first if you want a clean -Dev restart.'
        exit 0
    }
    Write-Host '      App URL: http://127.0.0.1:5000' -ForegroundColor White
    exit 0
}

$port5000 = Get-NetTCPConnection -LocalPort 5000 -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
if ($port5000) {
    $conflictProc = Get-Process -Id $port5000.OwningProcess -ErrorAction SilentlyContinue
    throw "Port 5000 is already occupied by another process (PID $($port5000.OwningProcess) - $($conflictProc.ProcessName)). Stop that process before starting TGL LMS."
}
if ($Dev) {
    $port5173 = Get-NetTCPConnection -LocalPort 5173 -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($port5173) {
        $conflictVite = Get-Process -Id $port5173.OwningProcess -ErrorAction SilentlyContinue
        throw "Port 5173 is already occupied by another process (PID $($port5173.OwningProcess) - $($conflictVite.ProcessName))."
    }
}

$port5432 = Get-NetTCPConnection -LocalPort 5432 -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
if ($port5432) {
    Write-Host '[5/6] Database port 5432 is active; backend will connect to the active PostgreSQL service.' -ForegroundColor Cyan
} else {
    Write-Host '[5/6] Ports clear; backend will auto-boot embedded persistent PGlite (backend/dev-db) on :5432.' -ForegroundColor Green
}

# 6. Build bundles cleanly when needed (or run -Dev hot reload)
if (-not $Dev) {
    if ($Build -or (-not (Test-Path $FrontendDistIndex)) -or (-not (Test-Path $BackendDistServer))) {
        Write-Host '[6/6] Building backend TypeScript and frontend Vite production bundles...' -ForegroundColor Yellow
        Push-Location $RepoRoot
        try {
            & $npmCmd.Source run build
            if ($LASTEXITCODE -ne 0) { throw "Build failed with exit code $LASTEXITCODE" }
        } finally {
            Pop-Location
        }
    } else {
        Write-Host '[6/6] Compiled bundles verified (use -Build to recompile).' -ForegroundColor Green
    }
} else {
    Write-Host '[6/6] Starting Vite dev server + tsx watch backend (-Dev mode)...' -ForegroundColor Yellow
}

$bindHost = if ($AllowRemote) { '0.0.0.0' } else { '127.0.0.1' }
$env:HOST = $bindHost
$env:PORT = '5000'
$env:SERVE_FRONTEND = if ($Dev) { 'false' } else { 'true' }
$env:UPLOAD_DIR = (Join-Path $BackendDir 'uploads')

if ($Foreground -and (-not $Dev)) {
    Write-Host "Launching TGL LMS in foreground on http://${bindHost}:5000 (Ctrl+C to stop)..." -ForegroundColor Cyan
    Push-Location $BackendDir
    try {
        & $nodeCmd.Source $BackendDistServer
    } finally {
        Pop-Location
    }
    exit 0
}

$lmsProc = $null
$viteProc = $null

if ($Dev) {
    $tsxCli = Join-Path $RepoRoot 'node_modules\tsx\dist\cli.mjs'
    $viteCli = Join-Path $RepoRoot 'node_modules\vite\bin\vite.js'
    $lmsProc = Start-Process -FilePath $nodeCmd.Source `
        -ArgumentList "`"$tsxCli`"", 'watch', 'src/server.ts' `
        -WorkingDirectory $BackendDir `
        -RedirectStandardOutput $LogOut `
        -RedirectStandardError $LogErr `
        -NoNewWindow `
        -PassThru

    $viteProc = Start-Process -FilePath $nodeCmd.Source `
        -ArgumentList "`"$viteCli`"", '--host', '127.0.0.1', '--port', '5173' `
        -WorkingDirectory $FrontendDir `
        -RedirectStandardOutput $ViteOut `
        -RedirectStandardError $ViteErr `
        -NoNewWindow `
        -PassThru
} else {
    $lmsProc = Start-Process -FilePath $nodeCmd.Source `
        -ArgumentList "`"$BackendDistServer`"" `
        -WorkingDirectory $BackendDir `
        -RedirectStandardOutput $LogOut `
        -RedirectStandardError $LogErr `
        -WindowStyle Hidden `
        -PassThru
}

$pidState = @{
    lmsPid                = $lmsProc.Id
    vitePid               = if ($viteProc) { $viteProc.Id } else { $null }
    ollamaPid             = $ollamaPid
    ollamaStartedByScript = $ollamaStartedByScript
    mode                  = if ($Dev) { 'dev' } else { 'single-origin' }
    bindHost              = $bindHost
    port                  = 5000
    startedAt             = (Get-Date).ToString('o')
}
$pidState | ConvertTo-Json | Set-Content -Path $PidFile -Encoding UTF8

# Wait for backend health (including database connection)
$ready = $false
$deadline = (Get-Date).AddSeconds(35)
while ((Get-Date) -lt $deadline) {
    if ($lmsProc.HasExited) {
        $errTail = if (Test-Path $LogErr) { Get-Content $LogErr -Tail 25 | Out-String } else { '' }
        throw "Backend exited prematurely (code $($lmsProc.ExitCode)).`n$errTail"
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
    throw "Backend did not become healthy within 35s. Check logs: $LogOut and $LogErr"
}

if ($Dev) {
    $viteReady = $false
    $viteDeadline = (Get-Date).AddSeconds(20)
    while ((Get-Date) -lt $viteDeadline) {
        if ($viteProc.HasExited) {
            $vErr = if (Test-Path $ViteErr) { Get-Content $ViteErr -Tail 20 | Out-String } else { '' }
            throw "Vite dev server exited prematurely (code $($viteProc.ExitCode)).`n$vErr"
        }
        Start-Sleep -Milliseconds 400
        try {
            $vr = Invoke-WebRequest -Uri 'http://127.0.0.1:5173/' -UseBasicParsing -TimeoutSec 2 -ErrorAction Stop
            if ($vr.StatusCode -eq 200) {
                $viteReady = $true
                break
            }
        } catch {}
    }
    if (-not $viteReady) {
        Write-Warning "Vite dev UI did not respond within 20s. Check logs: $ViteOut and $ViteErr"
    }
}

$aiStatusMsg = 'Unavailable'
try {
    $aiCheck = Invoke-RestMethod -Uri 'http://127.0.0.1:5000/api/v1/ai/status' -TimeoutSec 3 -ErrorAction Stop
    if ($aiCheck.data.isConfigured) {
        $aiStatusMsg = "$($aiCheck.data.status) ($($aiCheck.data.provider) / $($aiCheck.data.model))"
    } else {
        $aiStatusMsg = "$($aiCheck.data.status): $($aiCheck.data.message)"
    }
} catch {}

Write-Host ''
Write-Host 'TGL LMS STARTED SUCCESSFULLY' -ForegroundColor Green
if ($Dev) {
    Write-Host '  Frontend (Vite Dev) : http://127.0.0.1:5173 (or http://localhost:5173)' -ForegroundColor White
    Write-Host '  Backend API         : http://127.0.0.1:5000' -ForegroundColor White
} else {
    Write-Host '  LMS App & API       : http://127.0.0.1:5000' -ForegroundColor White
}
Write-Host "  Health Endpoint     : http://127.0.0.1:5000/api/v1/health" -ForegroundColor White
Write-Host "  Local AI Status     : $aiStatusMsg" -ForegroundColor White
Write-Host "  PIDs Tracked        : $PidFile" -ForegroundColor Gray
Write-Host ''
Write-Host 'To stop only LMS services: powershell -ExecutionPolicy Bypass -File scripts\stop-local.ps1' -ForegroundColor Gray
