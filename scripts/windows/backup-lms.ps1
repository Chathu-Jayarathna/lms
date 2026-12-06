<#
.SYNOPSIS
    Creates a verified database and file storage backup snapshot for TGL LMS.
.DESCRIPTION
    Safely pauses the LMS if running (to guarantee lock-free consistent snapshot of PGlite & files),
    runs SHA-256 verified JSON export (all LMS & StoredFile tables + uploads) via backend db:backup,
    copies the raw PGlite dev-db directory, and restarts the LMS automatically if it was running.
#>
param(
    [string]$OutputDir
)

$ErrorActionPreference = 'Stop'
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$BackendDir = Join-Path $RepoRoot 'backend'
if (-not $OutputDir) {
    $OutputDir = Join-Path $BackendDir 'backups'
}

# Detect if LMS is currently running on port 5000
$wasRunning = $false
try {
    $null = Invoke-RestMethod -Uri 'http://127.0.0.1:5000/api/v1/health' -TimeoutSec 2 -ErrorAction Stop
    $wasRunning = $true
} catch {}

if ($wasRunning) {
    Write-Host '[Backup] Temporarily stopping LMS server for consistent database snapshot...' -ForegroundColor Yellow
    & (Join-Path $PSScriptRoot 'stop-lms.ps1')
    Start-Sleep -Seconds 1
}

try {
    New-Item -ItemType Directory -Force -Path $OutputDir | Out-Null
    Write-Host '[Backup] Running SHA-256 verified logical & file storage backup...' -ForegroundColor Cyan
    Push-Location $BackendDir
    try {
        $env:UPLOAD_DIR = (Join-Path $BackendDir 'uploads')
        npx tsx src/scripts/backupRestore.ts backup "$OutputDir"
        if ($LASTEXITCODE -ne 0) {
            throw "Logical backup failed with exit code $LASTEXITCODE"
        }
    } finally {
        Pop-Location
    }

    # Find the newly created backup-* folder and add a raw PGlite physical copy
    $latestBackup = Get-ChildItem -Path $OutputDir -Directory -Filter 'backup-*' | Sort-Object LastWriteTime -Descending | Select-Object -First 1
    $devDbPath = Join-Path $BackendDir 'dev-db'
    if ($latestBackup -and (Test-Path $devDbPath)) {
        $rawCopyDest = Join-Path $latestBackup.FullName 'dev-db-raw'
        Copy-Item -Path $devDbPath -Destination $rawCopyDest -Recurse -Force
        Write-Host "[Backup] Physical PGlite snapshot saved to: $rawCopyDest" -ForegroundColor Green
    }

    Write-Host "[Backup] Completed successfully at: $($latestBackup.FullName)" -ForegroundColor Green
} finally {
    if ($wasRunning) {
        Write-Host '[Backup] Restarting TGL LMS...' -ForegroundColor Yellow
        & (Join-Path $PSScriptRoot 'start-lms.ps1')
    }
}
